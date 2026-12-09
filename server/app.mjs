// Serveur de l'outil : comptes, sessions, synchronisation des données (SQLite) et fichiers de l'appli.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

export const COLLECTIONS = [
  'institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages', 'pieces', 'projets', 'evenements', 'appels',
  'listes', 'oppositions', 'factures',
];
const DUREE_SESSION = 30 * 24 * 3600 * 1000;
const MDP_DEFAUT = '1234';
const UTILISATEURS_INITIAUX = ['benjaminoppert', 'lucpol'];

export function hacher(mdp, sel = randomBytes(16).toString('hex')) {
  return `${sel}:${scryptSync(mdp, sel, 64).toString('hex')}`;
}

export function verifier(mdp, stocke) {
  const [sel, h] = stocke.split(':');
  const a = Buffer.from(h, 'hex');
  const b = scryptSync(mdp, sel, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function ouvrirBase(chemin) {
  const db = new DatabaseSync(chemin);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS utilisateurs (
      identifiant TEXT PRIMARY KEY,
      mdp TEXT NOT NULL,
      doit_changer INTEGER NOT NULL DEFAULT 1,
      admin INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sessions (
      jeton TEXT PRIMARY KEY,
      identifiant TEXT NOT NULL,
      expire INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS enregistrements (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      donnees TEXT,
      version INTEGER NOT NULL,
      modifie_par TEXT,
      PRIMARY KEY (collection, id)
    );
    CREATE INDEX IF NOT EXISTS idx_version ON enregistrements(version);
  `);
  const ajouter = db.prepare('INSERT OR IGNORE INTO utilisateurs (identifiant, mdp, doit_changer, admin) VALUES (?, ?, 1, 1)');
  for (const u of UTILISATEURS_INITIAUX) ajouter.run(u, hacher(MDP_DEFAUT));
  return db;
}

// ---------- utilitaires HTTP ----------
const json = (res, code, corps, entetes = {}) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...entetes });
  res.end(JSON.stringify(corps));
};

async function lireCorps(req, max = 20 * 1024 * 1024) {
  const morceaux = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    if (taille > max) throw Object.assign(new Error('Requête trop volumineuse'), { code: 413 });
    morceaux.push(m);
  }
  const t = Buffer.concat(morceaux).toString('utf8');
  return t ? JSON.parse(t) : {};
}

const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split(/;\s*/).filter(Boolean).map((c) => {
  const i = c.indexOf('=');
  return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))];
}));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ico': 'image/x-icon',
};

export function creerServeur({ db, dossierStatique, securise = false }) {
  const echecs = new Map(); // anti force brute : ip -> { n, jusqua }

  const cookieSession = (jeton, maxAge) =>
    `session=${jeton}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${securise ? '; Secure' : ''}`;

  function utilisateurCourant(req) {
    const jeton = cookies(req).session;
    if (!jeton) return null;
    const s = db.prepare('SELECT s.identifiant, s.expire, u.doit_changer FROM sessions s JOIN utilisateurs u USING (identifiant) WHERE jeton = ?').get(jeton);
    if (!s || s.expire < Date.now()) return null;
    return { identifiant: s.identifiant, doitChanger: !!s.doit_changer, jeton };
  }

  const versionMax = () => db.prepare('SELECT COALESCE(MAX(version), 0) v FROM enregistrements').get().v;

  async function api(req, res, chemin) {
    const ip = req.headers['fly-client-ip'] ?? req.socket.remoteAddress;

    if (chemin === '/api/connexion' && req.method === 'POST') {
      const e = echecs.get(ip);
      if (e && e.n >= 5 && e.jusqua > Date.now()) return json(res, 429, { erreur: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      const { identifiant = '', motDePasse = '' } = await lireCorps(req, 10_000);
      const u = db.prepare('SELECT * FROM utilisateurs WHERE identifiant = ?').get(String(identifiant).trim().toLowerCase());
      if (!u || !verifier(String(motDePasse), u.mdp)) {
        const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1;
        echecs.set(ip, { n, jusqua: Date.now() + 10 * 60 * 1000 });
        return json(res, 401, { erreur: 'Identifiant ou mot de passe incorrect.' });
      }
      echecs.delete(ip);
      const jeton = randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(jeton, u.identifiant, Date.now() + DUREE_SESSION);
      db.prepare('DELETE FROM sessions WHERE expire < ?').run(Date.now());
      return json(res, 200, { identifiant: u.identifiant, doitChanger: !!u.doit_changer }, { 'Set-Cookie': cookieSession(jeton, DUREE_SESSION / 1000) });
    }

    const moi = utilisateurCourant(req);
    if (!moi) return json(res, 401, { erreur: 'Non connecté.' });

    if (chemin === '/api/moi' && req.method === 'GET') {
      return json(res, 200, { identifiant: moi.identifiant, doitChanger: moi.doitChanger });
    }

    if (chemin === '/api/deconnexion' && req.method === 'POST') {
      db.prepare('DELETE FROM sessions WHERE jeton = ?').run(moi.jeton);
      return json(res, 200, { ok: true }, { 'Set-Cookie': cookieSession('', 0) });
    }

    if (chemin === '/api/mot-de-passe' && req.method === 'POST') {
      const { actuel = '', nouveau = '' } = await lireCorps(req, 10_000);
      const u = db.prepare('SELECT * FROM utilisateurs WHERE identifiant = ?').get(moi.identifiant);
      if (!verifier(String(actuel), u.mdp)) return json(res, 400, { erreur: 'Le mot de passe actuel est incorrect.' });
      const n = String(nouveau);
      if (n.length < 8) return json(res, 400, { erreur: 'Le nouveau mot de passe doit faire au moins 8 caractères.' });
      if (n === MDP_DEFAUT || n === actuel) return json(res, 400, { erreur: 'Choisissez un mot de passe différent de l\'actuel.' });
      db.prepare('UPDATE utilisateurs SET mdp = ?, doit_changer = 0 WHERE identifiant = ?').run(hacher(n), moi.identifiant);
      // Déconnecte les autres appareils, garde celui-ci.
      db.prepare('DELETE FROM sessions WHERE identifiant = ? AND jeton <> ?').run(moi.identifiant, moi.jeton);
      return json(res, 200, { identifiant: moi.identifiant, doitChanger: false });
    }

    if (moi.doitChanger) return json(res, 403, { erreur: 'Changez votre mot de passe pour continuer.' });

    if (chemin === '/api/sync' && req.method === 'POST') {
      const { depuis = 0, changements = [] } = await lireCorps(req);
      const ecrire = db.prepare(`INSERT INTO enregistrements (collection, id, donnees, version, modifie_par) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (collection, id) DO UPDATE SET donnees = excluded.donnees, version = excluded.version, modifie_par = excluded.modifie_par`);
      db.exec('BEGIN IMMEDIATE');
      try {
        let v = versionMax();
        for (const c of Array.isArray(changements) ? changements : []) {
          if (!COLLECTIONS.includes(c.collection) || c.id == null) continue;
          ecrire.run(c.collection, String(c.id), c.donnees == null ? null : JSON.stringify(c.donnees), ++v, moi.identifiant);
        }
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      const lignes = db.prepare('SELECT collection, id, donnees, version FROM enregistrements WHERE version > ? ORDER BY version').all(Number(depuis) || 0);
      return json(res, 200, {
        version: versionMax(),
        changements: lignes.map((l) => ({ collection: l.collection, id: l.id, donnees: l.donnees == null ? null : JSON.parse(l.donnees) })),
      });
    }

    return json(res, 404, { erreur: 'Inconnu.' });
  }

  async function fichier(res, chemin) {
    const relatif = normalize(decodeURIComponent(chemin)).replace(/^([/\\])+/, '');
    let complet = join(dossierStatique, relatif);
    if (!complet.startsWith(dossierStatique)) { res.writeHead(403); return res.end(); }
    try { if (!(await stat(complet)).isFile()) throw 0; } catch { complet = join(dossierStatique, 'index.html'); }
    const ext = extname(complet);
    const cache = complet.includes(`${join(dossierStatique, 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': cache });
    res.end(await readFile(complet));
  }

  return createServer(async (req, res) => {
    const chemin = new URL(req.url, 'http://x').pathname;
    try {
      if (chemin.startsWith('/api/')) await api(req, res, chemin);
      else await fichier(res, chemin);
    } catch (e) {
      if (!res.headersSent) json(res, e.code === 413 ? 413 : 500, { erreur: e.code === 413 ? e.message : 'Erreur du serveur.' });
      if (e.code !== 413) console.error(e);
    }
  });
}
