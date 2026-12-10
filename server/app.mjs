// Serveur de l'outil : comptes, sessions, synchronisation des données (SQLite) et fichiers de l'appli.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize, dirname } from 'node:path';

export const COLLECTIONS = [
  'institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages', 'pieces', 'projets', 'evenements', 'appels',
  'listes', 'oppositions', 'factures', 'analyses', 'demandes', 'pistes', 'operations', 'membres', 'reunions', 'obligations',
  'newsletters', 'actions',
];
const DUREE_SESSION = 30 * 24 * 3600 * 1000;
const MDP_DEFAUT = '1234';
const UTILISATEURS_INITIAUX = ['benjaminoppert', 'lucpol'];

/** Message clair selon l'erreur renvoyée par l'API Claude (clé refusée, limite atteinte, surcharge…). */
export function messageErreurClaude(e) {
  const statut = e?.status;
  if (statut === 401 || statut === 403) return 'Clé API refusée par Anthropic (révoquée ou invalide) : mettez une clé valide sur le serveur (flyctl secrets set ANTHROPIC_API_KEY=…).';
  if (statut === 402 || /credit balance|billing/i.test(String(e?.message))) return 'Crédit API épuisé : rechargez le compte dans la Console Anthropic.';
  if (statut === 429) return 'Trop de demandes d\'un coup : patientez une minute puis réessayez.';
  if (statut === 529 || statut === 503 || statut === 500) return 'Le service Claude est surchargé en ce moment : réessayez dans un instant.';
  return 'L\'assistant n\'a pas pu répondre. Réessayez dans un instant.';
}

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
    CREATE TABLE IF NOT EXISTS visites (
      jour TEXT NOT NULL,
      page TEXT NOT NULL,
      n INTEGER NOT NULL,
      PRIMARY KEY (jour, page)
    );
    -- Valeurs internes du serveur (jamais synchronisées) : heure de la dernière sauvegarde automatique…
    CREATE TABLE IF NOT EXISTS meta (
      cle TEXT PRIMARY KEY,
      valeur TEXT
    );
  `);
  const ajouter = db.prepare('INSERT OR IGNORE INTO utilisateurs (identifiant, mdp, doit_changer, admin) VALUES (?, ?, 1, 1)');
  for (const u of UTILISATEURS_INITIAUX) ajouter.run(u, hacher(MDP_DEFAUT));
  return db;
}

// ---------- sauvegarde ----------
/** Toutes les données partagées, au format des sauvegardes de l'appli (restaurables par Réglages > Restaurer). */
export function exporterSauvegarde(db) {
  const donnees = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
  for (const l of db.prepare('SELECT collection, donnees FROM enregistrements WHERE donnees IS NOT NULL ORDER BY collection, version').all()) {
    if (donnees[l.collection]) donnees[l.collection].push(JSON.parse(l.donnees));
  }
  return { application: 'compagnie-gestion', version: 1, exporteLe: new Date().toISOString(), source: 'serveur', donnees };
}

export const lireMeta = (db, cle) => db.prepare('SELECT valeur FROM meta WHERE cle = ?').get(cle)?.valeur ?? null;
export const ecrireMeta = (db, cle, valeur) => db.prepare('INSERT INTO meta (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur').run(cle, valeur);

/** Compare le jeton reçu au jeton de sauvegarde (32 caractères au moins), en temps constant. */
export function jetonValide(recu, attendu) {
  if (!attendu || attendu.length < 32 || typeof recu !== 'string') return false;
  const a = Buffer.from(recu), b = Buffer.from(attendu);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- assistant de listes (API Claude) ----------
// Seule la phrase tapée et le vocabulaire de l'appli (types, statuts, régions) partent chez Anthropic :
// jamais les fiches. L'appli applique ensuite les critères sur les données de l'appareil.
const MODELE = process.env.MODELE_ASSISTANT || 'claude-sonnet-5-5';

const chaines = (x, max = 60) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.length < 120).slice(0, max) : []);

export function schemaCriteres({ types, statuts, regions }) {
  const liste = (valeurs, description) => ({ type: 'array', description, items: valeurs ? { type: 'string', enum: valeurs } : { type: 'string' } });
  return {
    type: 'object',
    additionalProperties: false,
    required: ['nomListe', 'types', 'regions', 'departements', 'statuts', 'motsCles', 'motsExclus', 'avecEmail', 'max', 'explication'],
    properties: {
      nomListe: { type: 'string', description: 'Nom court et parlant pour la liste.' },
      types: liste(types, 'Types de structures retenus ; vide = tous les types.'),
      regions: liste(regions, 'Régions retenues ; vide = toute la France.'),
      departements: liste(null, 'Codes de départements (« 77 », « 2A », « 974 ») ; vide = pas de condition.'),
      statuts: liste(statuts, 'Statuts de suivi retenus ; vide = tous sauf « Refusé ».'),
      motsCles: liste(null, 'Mots dont au moins un doit figurer dans le nom, la ville, les étiquettes ou les notes ; vide = pas de condition.'),
      motsExclus: liste(null, 'Mots qui écartent une fiche.'),
      avecEmail: { type: 'boolean', description: 'Vrai si la personne ne veut que des fiches avec e-mail.' },
      max: { type: 'integer', description: 'Nombre maximum de fiches demandé ; 0 = pas de limite.' },
      explication: { type: 'string', description: 'Une ou deux phrases en français : ce que la liste contiendra et les limites (par exemple un critère que les fiches ne permettent pas de vérifier).' },
    },
  };
}

const CONSIGNES = `Tu aides une compagnie de théâtre (Mauteurs, deux pièces : « Je rêvais d'un autre monde », sur l'autisme, et « #Moustiques », sur le harcèlement) à fabriquer des listes de diffusion à partir de sa base de structures culturelles.
On te donne une demande en français. Traduis-la en critères de filtrage, en n'utilisant pour les types, régions et statuts que les valeurs autorisées.
Les fiches n'ont que : nom, type, ville, département, région, statut de suivi, étiquettes, notes, e-mail. Une notion qui n'est pas un type (par exemple « jeune public », « danse », « handicap ») devient des mots-clés, avec quelques variantes sans accents ni majuscules (par exemple « jeune public », « jeunesse », « enfance »). Dans ce cas, dis dans l'explication que seules les fiches qui contiennent ces mots ressortiront.
« Programmateurs » = les lieux et organisateurs qui achètent des spectacles (théâtres, scènes, salles, festivals, centres culturels, médiathèques, établissements scolaires, collectivités), pas les compagnies.
N'invente pas de condition que la demande ne contient pas.`;

async function clientParDefaut() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw Object.assign(new Error('Assistant non configuré : la clé ANTHROPIC_API_KEY manque sur le serveur.'), { code: 'SANS_CLE' });
  }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  return new Anthropic();
}

export async function assistantListes(corps, fabrique = clientParDefaut) {
  const demande = typeof corps.demande === 'string' ? corps.demande.trim().slice(0, 1000) : '';
  if (!demande) throw Object.assign(new Error('Écrivez votre demande.'), { code: 'DEMANDE' });
  const vocab = { types: chaines(corps.types), statuts: chaines(corps.statuts), regions: chaines(corps.regions) };
  const client = await fabrique();
  const reponse = await client.messages.create({
    model: MODELE,
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: schemaCriteres(vocab) } },
    system: CONSIGNES,
    messages: [{ role: 'user', content: demande }],
  });
  const texte = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (reponse.stop_reason === 'refusal' || !texte) throw new Error(`Réponse vide (${reponse.stop_reason}).`);
  return { criteres: JSON.parse(texte), usage: reponse.usage };
}

const texte = (description) => ({ type: 'string', description });
const SCORES_PAR_PIECE = {
  type: 'array',
  description: 'Une note par pièce de la compagnie : probabilité d\'intérêt a priori de 0 à 100 (80-100 très probable, 50-79 plausible, 20-49 incertain, 0-19 peu probable).',
  items: {
    type: 'object', additionalProperties: false, required: ['piece', 'score'],
    properties: { piece: texte('Titre exact de la pièce.'), score: { type: 'integer' } },
  },
};

export const SCHEMA_CONSEIL = {
  type: 'object',
  additionalProperties: false,
  required: ['scores', 'raisonScore', 'piece', 'pourquoi', 'angle', 'cible', 'moment', 'financements', 'prochaineEtape', 'objetMail', 'mail', 'aVerifier'],
  properties: {
    scores: SCORES_PAR_PIECE,
    raisonScore: texte('Une phrase qui justifie les notes, à partir du profil et des échanges.'),
    piece: texte('Titre exact de la pièce à proposer en premier.'),
    pourquoi: texte('Pourquoi cette pièce pour cette structure, en deux ou trois phrases.'),
    angle: texte('L\'angle d\'accroche : ce qui va parler à cette structure (public, territoire, thème, dispositif…).'),
    cible: texte('Qui contacter (fonction, ou la personne si elle est connue) et par quel moyen.'),
    moment: texte('Quand la contacter, au regard de son calendrier de programmation et des échanges passés.'),
    financements: { type: 'array', items: { type: 'string' }, description: 'Dispositifs ou partenaires de financement à évoquer, s\'il y en a de pertinents (sinon liste vide).' },
    prochaineEtape: texte('La prochaine action concrète, compte tenu de l\'historique (premier envoi, relance, envoi du dossier, invitation…).'),
    objetMail: texte('Objet du mail proposé.'),
    mail: texte('Brouillon du mail, prêt à relire, signé par la personne indiquée pour la compagnie. Pas de crochets à remplir sauf si une information manque vraiment.'),
    aVerifier: { type: 'array', items: { type: 'string' }, description: 'Points incertains que la compagnie doit vérifier avant d\'envoyer (sinon liste vide).' },
  },
};

const CONSIGNES_CONSEIL = `Tu conseilles une petite compagnie de théâtre qui démarche des lieux et des partenaires pour vendre ses spectacles.
On te donne la fiche d'une structure (type, lieu, statut de suivi, notes), l'historique des échanges avec elle, ses contacts connus, le catalogue des pièces et la compagnie.
Note d'abord, pour chaque pièce, la probabilité d'intérêt de cette structure de 0 à 100 (sois exigeant et réaliste : une fiche pauvre en informations ne mérite pas une note haute). Puis propose une approche sur mesure pour cette structure précise : la pièce la plus pertinente, l'angle, la personne à viser, le moment, les financements possibles (par exemple pass Culture part collective et ADAGE pour les établissements scolaires, dispositifs départementaux et régionaux d'éducation artistique, appels à projets handicap ou prévention du harcèlement), la prochaine étape et un brouillon de mail.
Règles : en français ; ton direct, chaleureux et professionnel ; mail court (moins de 200 mots) ; ne promets rien qui ne figure pas dans les données (dates, prix, distribution) ; tiens compte de ce qui a déjà été échangé ; si une information manque ou est douteuse, mets-la dans « aVerifier » plutôt que de l'inventer.`;

const limiter = (x, n = 4000) => JSON.stringify(x ?? null).slice(0, n);

export async function conseilApproche(corps, fabrique = clientParDefaut) {
  const i = corps.institution;
  if (!i || typeof i.nom !== 'string' || !i.nom.trim()) throw Object.assign(new Error('Fiche institution manquante.'), { code: 'DEMANDE' });
  const contenu = [
    `Structure : ${limiter(i, 6000)}`,
    `Contacts connus : ${limiter(corps.contacts, 3000)}`,
    `Historique des échanges (du plus récent au plus ancien) : ${limiter(corps.echanges, 8000)}`,
    `Pièces de la compagnie : ${limiter(corps.pieces, 12000)}`,
    `Compagnie : ${limiter(corps.compagnie, 2000)}`,
    corps.consigne ? `Précision de la compagnie : ${String(corps.consigne).slice(0, 1000)}` : '',
  ].filter(Boolean).join('\n\n');
  const client = await fabrique();
  const reponse = await client.messages.create({
    model: MODELE,
    max_tokens: 8000,
    output_config: { format: { type: 'json_schema', schema: SCHEMA_CONSEIL } },
    system: CONSIGNES_CONSEIL,
    messages: [{ role: 'user', content: contenu }],
  });
  const t = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (reponse.stop_reason === 'refusal' || !t) throw new Error(`Réponse vide (${reponse.stop_reason}).`);
  return { conseil: JSON.parse(t), usage: reponse.usage };
}

export const SCHEMA_TRI = {
  type: 'object',
  additionalProperties: false,
  required: ['resultats'],
  properties: {
    resultats: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['id', 'scores', 'raison'],
        properties: {
          id: { type: 'integer', description: 'Identifiant de la structure, recopié tel quel.' },
          scores: SCORES_PAR_PIECE,
          raison: texte('Une phrase courte qui justifie les notes à partir du profil (type, public, territoire, mission).'),
        },
      },
    },
  },
};

const CONSIGNES_TRI = `Tu aides une petite compagnie de théâtre à trier une liste de structures à démarcher.
Il s'agit d'un repérage a priori, avant tout contact : à partir du seul profil de chaque structure (type, public, territoire, mission, statut), estime pour CHAQUE pièce de la compagnie la probabilité que la structure s'y intéresse (note de 0 à 100 par pièce), avec une phrase de justification. Une ligne de résultat par structure, identifiant recopié tel quel.
Repères : « #Moustiques » (harcèlement, de l'école au travail, théâtre-forum) parle aux collèges, lycées, départements, réseaux éducatifs, médiathèques, centres sociaux, entreprises et services de prévention ; « Je rêvais d'un autre monde » (autisme, fable politique) parle aux associations et établissements du handicap et du médico-social, écoles de travail social, collectivités engagées sur l'inclusion, scènes tout public.
Sois exigeant et réaliste : une structure dont la fiche dit peu de choses reste dans la zone 30-60 ; une structure qui ne programme pas de spectacles ou a refusé récemment est sous 20. Ne te base que sur les informations fournies. En français.`;

export async function triInteret(corps, fabrique = clientParDefaut) {
  const liste = Array.isArray(corps.institutions) ? corps.institutions.slice(0, 30) : [];
  if (!liste.length) throw Object.assign(new Error('Liste vide.'), { code: 'DEMANDE' });
  const contenu = [
    `Pièces de la compagnie : ${limiter(corps.pieces, 6000)}`,
    corps.consigne ? `Précision de la compagnie : ${String(corps.consigne).slice(0, 1000)}` : '',
    `Structures à noter (${liste.length}) : ${limiter(liste, 60000)}`,
  ].filter(Boolean).join('\n\n');
  const client = await fabrique();
  const reponse = await client.messages.create({
    model: MODELE,
    max_tokens: 8000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA_TRI } },
    system: CONSIGNES_TRI,
    messages: [{ role: 'user', content: contenu }],
  });
  const t = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  if (reponse.stop_reason === 'refusal' || !t) throw new Error(`Réponse vide (${reponse.stop_reason}).`);
  return { resultats: JSON.parse(t).resultats, usage: reponse.usage };
}

// ---------- support : chat d'aide sur l'utilisation de l'outil ----------
// Base de connaissances : les fichiers Markdown de server/support/ (le guide d'utilisateur), envoyés à Claude
// en consignes mises en cache. Seule la conversation part chez Anthropic : aucune fiche de la base.
export const DOSSIER_SUPPORT = join(dirname(fileURLToPath(import.meta.url)), 'support');

export async function chargerGuide(dossier = DOSSIER_SUPPORT) {
  const noms = (await readdir(dossier).catch(() => [])).filter((n) => n.endsWith('.md')).sort();
  const textes = await Promise.all(noms.map((n) => readFile(join(dossier, n), 'utf8')));
  return textes.join('\n\n---\n\n').trim();
}

/** Plafonds de questions (coût) : par personne et par jour, et pour toute la compagnie par mois. */
export const LIMITES_SUPPORT = {
  parJour: Number(process.env.SUPPORT_MAX_JOUR) || 40,
  parMois: Number(process.env.SUPPORT_MAX_MOIS) || 600,
};

const CONSIGNES_SUPPORT = `Tu es l'assistant d'aide de l'outil de gestion de la compagnie de théâtre Mauteurs (application web installable). Tu réponds aux questions des personnes qui l'utilisent : où trouver une fonction, comment faire une tâche pas à pas, que veut dire un écran ou un message.
Règles :
- Réponds en français simple et vouvoie. Va droit au but : une phrase de réponse, puis les étapes numérotées si c'est une manipulation. Moins de 180 mots sauf si la question demande plus.
- Appuie-toi uniquement sur le guide d'utilisateur ci-dessous. Si le guide ne répond pas, dis-le franchement et propose la piste la plus proche ; n'invente jamais un bouton, un onglet ou une fonction.
- Quand tu cites un onglet, mets un lien vers lui au format Markdown avec l'adresse de l'appli précédée de « #», par exemple [Institutions](#/institutions) ou [Réglages](#/reglages).
- Mise en forme autorisée : paragraphes courts, listes, **gras**, liens. Pas de tableaux, pas de titres.
- Tu ne vois pas les données de la compagnie (fiches, factures…) et tu ne peux rien modifier : si on te le demande, explique où le faire dans l'outil.
- Pour une question juridique, fiscale ou sociale, rappelle ce que fait l'outil puis conseille de vérifier auprès d'un expert-comptable ou de l'organisme concerné.
- Pour un bug ou une panne, donne les vérifications simples (connexion, rechargement de la page, synchronisation, sauvegarde) puis conseille de le signaler à la personne qui s'occupe de l'outil, en décrivant l'onglet, ce qui a été fait et le message affiché.`;

/** Garde une conversation propre : rôles alternés, commence et finit par une question, longueur bornée. */
export function nettoyerConversation(messages) {
  const propres = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, m.role === 'user' ? 2000 : 6000) }))
    .slice(-20);
  const fusion = [];
  for (const m of propres) {
    const dernier = fusion[fusion.length - 1];
    if (dernier && dernier.role === m.role) dernier.content += `\n\n${m.content}`;
    else fusion.push({ ...m });
  }
  while (fusion.length && fusion[0].role !== 'user') fusion.shift();
  if (!fusion.length || fusion[fusion.length - 1].role !== 'user') return [];
  return fusion;
}

export async function repondreSupport(corps, guide, fabrique = clientParDefaut) {
  const messages = nettoyerConversation(corps.messages);
  if (!messages.length) throw Object.assign(new Error('Écrivez votre question.'), { code: 'DEMANDE' });
  const page = typeof corps.page === 'string' && /^\/[\w\-/]{0,80}$/.test(corps.page) ? corps.page : '';
  if (page) messages[messages.length - 1].content = `(Page ouverte dans l'outil : ${page})\n\n${messages[messages.length - 1].content}`;
  const client = await fabrique();
  const reponse = await client.messages.create({
    model: MODELE,
    max_tokens: 4000,
    output_config: { effort: 'low' },
    system: [
      { type: 'text', text: CONSIGNES_SUPPORT },
      { type: 'text', text: `Guide d'utilisateur de l'outil :\n\n${guide || '(guide indisponible)'}`, cache_control: { type: 'ephemeral' } },
    ],
    messages,
  });
  const texte = reponse.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (reponse.stop_reason === 'refusal' || !texte) throw new Error(`Réponse vide (${reponse.stop_reason}).`);
  return { reponse: texte, usage: reponse.usage };
}

/** Compte les questions du jour (par personne) et du mois (toute la compagnie) dans la table meta. */
export function quotaSupport(db, identifiant, maintenant = new Date()) {
  const jour = maintenant.toISOString().slice(0, 10);
  const cleJour = `support:jour:${jour}:${identifiant}`;
  const cleMois = `support:mois:${jour.slice(0, 7)}`;
  const nJour = Number(lireMeta(db, cleJour)) || 0;
  const nMois = Number(lireMeta(db, cleMois)) || 0;
  return {
    restantJour: Math.max(0, LIMITES_SUPPORT.parJour - nJour),
    restantMois: Math.max(0, LIMITES_SUPPORT.parMois - nMois),
    compter() { ecrireMeta(db, cleJour, String(nJour + 1)); ecrireMeta(db, cleMois, String(nMois + 1)); },
  };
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
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8',
};

/**
 * Envoie une vidéo par morceaux : les navigateurs (Safari sur iPhone en premier) demandent
 * une plage d'octets (« Range ») et ne lisent pas une vidéo envoyée d'un bloc.
 */
export async function envoyerVideo(req, res, complet, entetes = {}) {
  const taille = (await stat(complet)).size;
  const base = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400', ...entetes };
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) {
    res.writeHead(200, { ...base, 'Content-Length': taille });
    if (req.method === 'HEAD') return res.end();
    return createReadStream(complet).pipe(res);
  }
  let debut, fin;
  if (m[1] === '') { debut = Math.max(0, taille - Number(m[2])); fin = taille - 1; }
  else { debut = Number(m[1]); fin = m[2] === '' ? taille - 1 : Math.min(Number(m[2]), taille - 1); }
  if (debut > fin || debut >= taille) {
    res.writeHead(416, { ...base, 'Content-Range': `bytes */${taille}` });
    return res.end();
  }
  res.writeHead(206, { ...base, 'Content-Range': `bytes ${debut}-${fin}/${taille}`, 'Content-Length': fin - debut + 1 });
  if (req.method === 'HEAD') return res.end();
  return createReadStream(complet, { start: debut, end: fin }).pipe(res);
}

/**
 * En-têtes de sécurité communs : pas d'affichage de l'appli dans un cadre d'un autre site (clic piégé),
 * pas de devinette du type de fichier, adresse d'origine réduite au domaine, et HTTPS imposé en production.
 */
export function entetesSecurite(securise) {
  return {
    'X-Frame-Options': 'SAMEORIGIN',
    'Content-Security-Policy': "frame-ancestors 'self'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...(securise ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
  };
}

// ---------- site public : demandes de devis et publication ----------
const CHAMPS_DEMANDE = { structure: 200, nom: 120, fonction: 120, email: 200, telephone: 40, ville: 120, pieces: 200, objet: 120, periode: 200, message: 5000, page: 200 };

/** Nettoie une demande venue du formulaire du site. Renvoie null si elle est invalide ou vient d'un robot. */
export function nettoyerDemande(corps) {
  if (!corps || typeof corps !== 'object') return null;
  if (corps.site_web) return null; // piège à robots : champ invisible pour un humain
  const d = {};
  for (const [k, max] of Object.entries(CHAMPS_DEMANDE)) d[k] = String(corps[k] ?? '').trim().slice(0, max);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || !d.nom || !d.structure) return null;
  if (corps.consentement !== true && corps.consentement !== 'on') return null;
  return d;
}

/** Chemin de fichier autorisé dans le site publié (pas de « .. », extensions connues). */
export const cheminSiteValide = (c) => typeof c === 'string' && c.length < 200 && /^[a-z0-9][a-z0-9_\-/]*\.(html|xml|txt|jpg|jpeg|png|webp|svg|pdf|css)$/.test(c) && !c.includes('..') && !c.includes('//');

// ---------- veille du vendredi (newsletter) ----------
const champ = (x, max) => String(x ?? '').trim().slice(0, max);
const lienValide = (l) => /^https?:\/\/[^\s]+$/.test(l) ? l : '';

/**
 * Nettoie un numéro de la veille envoyé par la tâche planifiée. Renvoie null s'il est invalide.
 * Le numéro garde : date, titre, points à retenir, articles (thème, titre, lien), actions conseillées (responsable, échéance).
 */
export function nettoyerVeille(corps) {
  if (!corps || typeof corps !== 'object') return null;
  const date = champ(corps.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return null;
  const titre = champ(corps.titre, 200);
  if (!titre) return null;
  const tableau = (x, max) => (Array.isArray(x) ? x.slice(0, max) : []);
  const articles = tableau(corps.articles, 200).map((a) => ({
    theme: champ(a?.theme, 120), titre: champ(a?.titre, 400), resume: champ(a?.resume, 2000), lien: lienValide(champ(a?.lien, 1000)),
  })).filter((a) => a.titre);
  const actions = tableau(corps.actions, 60).map((a) => ({
    action: champ(a?.action, 600), responsable: champ(a?.responsable, 120), echeance: champ(a?.echeance, 60), section: champ(a?.section, 60),
  })).filter((a) => a.action);
  return {
    id: Number(date.replaceAll('-', '')),
    date, titre,
    aRetenir: tableau(corps.aRetenir, 10).map((x) => champ(x, 1200)).filter(Boolean),
    articles, actions,
  };
}

/** Le PDF d'un numéro : un vrai PDF, 15 Mo au plus. */
export function pdfVeille(base64) {
  if (typeof base64 !== 'string' || !base64) return null;
  const octets = Buffer.from(base64, 'base64');
  if (octets.length < 100 || octets.length > 15 * 1024 * 1024 || octets.subarray(0, 5).toString() !== '%PDF-') return null;
  return octets;
}

// ---------- actions confiées à Claude (lecture et lancement par jeton) ----------
const ETATS_OUVERTS = ['À faire', 'En cours', 'En suspens'];
const CHAMPS_ACTION = ['id', 'titre', 'details', 'role', 'etat', 'source', 'origine', 'echeance', 'priorite', 'aConfierAClaude', 'confieeLe', 'commentaires', 'creeLe', 'modifieLe'];

/** Ce qu'un appel par jeton voit d'une action : pas le journal complet, seulement l'utile pour faire le travail. */
export const vueAction = (a) => Object.fromEntries(CHAMPS_ACTION.map((k) => [k, a[k] ?? (k === 'commentaires' ? [] : k === 'aConfierAClaude' ? false : '')]));

/**
 * Seules écritures permises par jeton : ajouter un commentaire, et (lancer) passer l'action « En cours » et décocher la case.
 * Renvoie l'action modifiée, ou null si la demande est invalide.
 */
export function actionParClaude(a, { commentaire, lancer }, quand = new Date().toISOString()) {
  const texte = String(commentaire ?? '').trim().slice(0, 4000);
  if (!a || typeof a !== 'object' || (!texte && !lancer)) return null;
  const journal = Array.isArray(a.journal) ? [...a.journal] : [];
  const commentaires = Array.isArray(a.commentaires) ? [...a.commentaires] : [];
  let r = { ...a, modifieLe: quand };
  if (lancer) {
    const de = a.etat || 'À faire';
    if (de !== 'En cours') journal.push({ date: quand, type: 'etat', de, a: 'En cours', texte: `${de} → En cours : travail lancé par Claude` });
    r = { ...r, etat: 'En cours', aConfierAClaude: false, lanceeParClaudeLe: quand };
  }
  if (texte) {
    commentaires.push({ id: Math.random().toString(36).slice(2, 10), date: quand, texte: `Claude : ${texte}` });
    journal.push({ date: quand, type: 'commentaire', texte: `Commentaire : Claude : ${texte.length > 80 ? `${texte.slice(0, 80)}…` : texte}` });
  }
  return { ...r, journal, commentaires };
}

let dernierIdServeur = 0;
const idServeur = () => (dernierIdServeur = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), dernierIdServeur + 1));

export function creerServeur({ db, dossierStatique, dossierSite = null, hotesSite = [], securise = false, assistant, jetonSauvegarde = '', dossierVeille = null, jetonVeille = '', jetonActions = '', dossierSupport = DOSSIER_SUPPORT }) {
  let guideSupport = null; // chargé à la première question, puis gardé en mémoire
  const echecs = new Map(); // anti force brute : ip -> { n, jusqua }
  const envois = new Map(); // limite des demandes du site : ip -> { n, jusqua }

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

    // Formulaire du site public : ouvert à tous, limité à 5 demandes par heure et par adresse.
    if (chemin === '/api/demande') {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' };
      if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
      if (req.method !== 'POST') return json(res, 405, { erreur: 'Méthode non autorisée.' }, cors);
      const e = envois.get(ip);
      if (e && e.n >= 5 && e.jusqua > Date.now()) return json(res, 429, { erreur: 'Trop de demandes. Écrivez-nous directement par e-mail.' }, cors);
      const d = nettoyerDemande(await lireCorps(req, 20_000));
      if (!d) return json(res, 400, { erreur: 'Merci de remplir la structure, le nom, un e-mail valide et d\'accepter le traitement de vos données.' }, cors);
      envois.set(ip, { n: (e && e.jusqua > Date.now() ? e.n : 0) + 1, jusqua: Date.now() + 3600 * 1000 });
      const id = idServeur();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('INSERT INTO enregistrements (collection, id, donnees, version, modifie_par) VALUES (?, ?, ?, ?, ?)')
          .run('demandes', String(id), JSON.stringify({ id, date: new Date().toISOString(), statut: 'Nouvelle', ...d }), versionMax() + 1, 'site');
        db.exec('COMMIT');
      } catch (err) { db.exec('ROLLBACK'); throw err; }
      return json(res, 200, { ok: true }, cors);
    }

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

    // Sauvegarde quotidienne : téléchargée par la tâche planifiée du poste d'administration avec un jeton
    // (secret SAUVEGARDE_JETON sur Fly), ou par un compte connecté.
    if (chemin === '/api/sauvegarde' && req.method === 'GET') {
      const e = echecs.get(ip);
      if (e && e.n >= 5 && e.jusqua > Date.now()) return json(res, 429, { erreur: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      const entete = String(req.headers.authorization ?? '');
      const parJeton = entete.startsWith('Bearer ') && jetonValide(entete.slice(7), jetonSauvegarde);
      if (!parJeton && !utilisateurCourant(req)) {
        if (entete) { const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1; echecs.set(ip, { n, jusqua: Date.now() + 10 * 60 * 1000 }); }
        return json(res, 401, { erreur: 'Non autorisé.' });
      }
      const jour = new Date().toISOString().slice(0, 10);
      const sauvegarde = exporterSauvegarde(db);
      // On note l'heure de la sauvegarde automatique (par jeton) pour l'afficher dans Réglages.
      if (parJeton) ecrireMeta(db, 'derniere_sauvegarde_auto', sauvegarde.exporteLe);
      return json(res, 200, sauvegarde, { 'Content-Disposition': `attachment; filename="sauvegarde-compagnie-${jour}.json"` });
    }

    // Veille du vendredi : déposée chaque semaine par la tâche planifiée, avec le jeton VEILLE_JETON.
    // Le numéro devient une fiche synchronisée (onglet Newsletter, notification) et son PDF est gardé sur le volume.
    if (chemin === '/api/veille' && req.method === 'POST') {
      const e = echecs.get(ip);
      if (e && e.n >= 5 && e.jusqua > Date.now()) return json(res, 429, { erreur: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      const entete = String(req.headers.authorization ?? '');
      if (!(entete.startsWith('Bearer ') && jetonValide(entete.slice(7), jetonVeille))) {
        const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1; echecs.set(ip, { n, jusqua: Date.now() + 10 * 60 * 1000 });
        return json(res, 401, { erreur: 'Non autorisé.' });
      }
      if (!dossierVeille) return json(res, 503, { erreur: 'Aucun dossier de veille configuré sur le serveur.' });
      const corps = await lireCorps(req, 25 * 1024 * 1024);
      const numero = nettoyerVeille(corps);
      if (!numero) return json(res, 400, { erreur: 'Numéro invalide (date AAAA-MM-JJ et titre obligatoires).' });
      const pdf = pdfVeille(corps.pdf);
      if (!pdf) return json(res, 400, { erreur: 'PDF manquant ou invalide.' });
      await mkdir(dossierVeille, { recursive: true });
      const cible = join(dossierVeille, `${numero.date}.pdf`);
      await writeFile(`${cible}.neuf`, pdf);
      await rename(`${cible}.neuf`, cible);
      const fiche = { ...numero, pdf: `api/veille/${numero.date}.pdf`, recueLe: new Date().toISOString() };
      db.prepare(`INSERT INTO enregistrements (collection, id, donnees, version, modifie_par) VALUES ('newsletters', ?, ?, ?, 'veille')
        ON CONFLICT (collection, id) DO UPDATE SET donnees = excluded.donnees, version = excluded.version, modifie_par = excluded.modifie_par`)
        .run(String(fiche.id), JSON.stringify(fiche), versionMax() + 1);
      return json(res, 200, { ok: true, id: fiche.id });
    }

    // Actions du Suivi des actions, par jeton (ACTIONS_JETON) : Claude lit celles cochées « À confier à Claude »,
    // puis les passe « En cours » et rend compte en commentaire. Rien d'autre n'est lisible ni modifiable par ce jeton.
    const routeAction = chemin.match(/^\/api\/claude\/actions(?:\/(\d{1,20})\/(lancer|commenter))?$/);
    if (routeAction && ['GET', 'POST'].includes(req.method)) {
      const e = echecs.get(ip);
      if (e && e.n >= 5 && e.jusqua > Date.now()) return json(res, 429, { erreur: 'Trop de tentatives. Réessayez dans quelques minutes.' });
      const entete = String(req.headers.authorization ?? '');
      if (!(entete.startsWith('Bearer ') && jetonValide(entete.slice(7), jetonActions))) {
        const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1; echecs.set(ip, { n, jusqua: Date.now() + 10 * 60 * 1000 });
        return json(res, 401, { erreur: 'Non autorisé.' });
      }
      if (!routeAction[1] && req.method === 'GET') {
        const actions = db.prepare("SELECT donnees FROM enregistrements WHERE collection = 'actions' AND donnees IS NOT NULL").all()
          .map((l) => JSON.parse(l.donnees))
          .filter((a) => a.aConfierAClaude === true && ETATS_OUVERTS.includes(a.etat ?? 'À faire'))
          .map(vueAction)
          .sort((a, b) => String(a.echeance || '9').localeCompare(String(b.echeance || '9')));
        return json(res, 200, { actions });
      }
      if (routeAction[1] && req.method === 'POST') {
        const ligne = db.prepare("SELECT donnees FROM enregistrements WHERE collection = 'actions' AND id = ? AND donnees IS NOT NULL").get(routeAction[1]);
        if (!ligne) return json(res, 404, { erreur: 'Action introuvable.' });
        const corps = await lireCorps(req);
        const a = actionParClaude(JSON.parse(ligne.donnees), { commentaire: corps?.commentaire, lancer: routeAction[2] === 'lancer' });
        if (!a) return json(res, 400, { erreur: 'Commentaire vide.' });
        db.prepare("UPDATE enregistrements SET donnees = ?, version = ?, modifie_par = 'claude' WHERE collection = 'actions' AND id = ?")
          .run(JSON.stringify(a), versionMax() + 1, routeAction[1]);
        return json(res, 200, { ok: true, action: vueAction(a) });
      }
      return json(res, 405, { erreur: 'Méthode non permise.' });
    }

    const moi = utilisateurCourant(req);
    if (!moi) return json(res, 401, { erreur: 'Non connecté.' });

    // État de la sauvegarde automatique, pour Réglages (le jeton lui-même n'est jamais renvoyé).
    if (chemin === '/api/sauvegarde/etat' && req.method === 'GET') {
      return json(res, 200, { jetonConfigure: (jetonSauvegarde ?? '').length >= 32, derniereAuto: lireMeta(db, 'derniere_sauvegarde_auto') });
    }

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

    const pdfDemande = chemin.match(/^\/api\/veille\/(\d{4}-\d{2}-\d{2})\.pdf$/);
    if (pdfDemande && req.method === 'GET') {
      if (!dossierVeille) return json(res, 404, { erreur: 'Introuvable.' });
      try {
        const octets = await readFile(join(dossierVeille, `${pdfDemande[1]}.pdf`));
        res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Veille-Mauteurs-${pdfDemande[1]}.pdf"`, 'Cache-Control': 'private, max-age=3600' });
        return res.end(octets);
      } catch { return json(res, 404, { erreur: 'Ce numéro n\'a pas de PDF sur le serveur.' }); }
    }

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

    if (chemin === '/api/site/publier' && req.method === 'POST') {
      if (!dossierSite) return json(res, 503, { erreur: 'Aucun dossier de site configuré sur le serveur.' });
      const { fichiers = [] } = await lireCorps(req, 40 * 1024 * 1024);
      const liste = Array.isArray(fichiers) ? fichiers : [];
      if (!liste.length || !liste.some((f) => f.chemin === 'index.html')) return json(res, 400, { erreur: 'Le site doit contenir une page index.html.' });
      const invalide = liste.find((f) => !cheminSiteValide(f.chemin) || typeof f.contenu !== 'string');
      if (invalide) return json(res, 400, { erreur: `Fichier refusé : ${String(invalide.chemin).slice(0, 80)}` });
      // Écrit la nouvelle version à côté puis l'échange d'un coup : jamais de site à moitié publié.
      const neuf = `${dossierSite}.neuf`, ancien = `${dossierSite}.ancien`;
      await rm(neuf, { recursive: true, force: true });
      for (const f of liste) {
        const cible = join(neuf, f.chemin);
        await mkdir(dirname(cible), { recursive: true });
        await writeFile(cible, f.base64 ? Buffer.from(f.contenu, 'base64') : f.contenu);
      }
      await rm(ancien, { recursive: true, force: true });
      try { await rename(dossierSite, ancien); } catch { /* premier envoi */ }
      await rename(neuf, dossierSite);
      await rm(ancien, { recursive: true, force: true });
      return json(res, 200, { ok: true, fichiers: liste.length, publieLe: new Date().toISOString() });
    }

    if (chemin === '/api/site/visites' && req.method === 'GET') {
      const lignes = db.prepare("SELECT jour, page, n FROM visites WHERE jour >= date('now', '-90 day') ORDER BY jour DESC, n DESC").all();
      return json(res, 200, { visites: lignes });
    }

    if (chemin === '/api/assistant' && req.method === 'POST') {
      const corps = await lireCorps(req, 50_000);
      try {
        return json(res, 200, await assistantListes(corps, assistant));
      } catch (e) {
        if (e.code === 'SANS_CLE') return json(res, 503, { erreur: e.message });
        if (e.code === 'DEMANDE') return json(res, 400, { erreur: e.message });
        console.error(e);
        return json(res, 502, { erreur: messageErreurClaude(e) });
      }
    }

    if (chemin === '/api/tri' && req.method === 'POST') {
      const corps = await lireCorps(req, 400_000);
      try {
        return json(res, 200, await triInteret(corps, assistant));
      } catch (e) {
        if (e.code === 'SANS_CLE') return json(res, 503, { erreur: e.message });
        if (e.code === 'DEMANDE') return json(res, 400, { erreur: e.message });
        console.error(e);
        return json(res, 502, { erreur: messageErreurClaude(e) });
      }
    }

    if (chemin === '/api/conseil' && req.method === 'POST') {
      const corps = await lireCorps(req, 200_000);
      try {
        return json(res, 200, await conseilApproche(corps, assistant));
      } catch (e) {
        if (e.code === 'SANS_CLE') return json(res, 503, { erreur: e.message });
        if (e.code === 'DEMANDE') return json(res, 400, { erreur: e.message });
        console.error(e);
        return json(res, 502, { erreur: messageErreurClaude(e) });
      }
    }

    if (chemin === '/api/support/etat' && req.method === 'GET') {
      const q = quotaSupport(db, moi.identifiant);
      return json(res, 200, { restantJour: q.restantJour, restantMois: q.restantMois, parJour: LIMITES_SUPPORT.parJour });
    }

    if (chemin === '/api/support' && req.method === 'POST') {
      const corps = await lireCorps(req, 100_000);
      const q = quotaSupport(db, moi.identifiant);
      if (!q.restantJour) return json(res, 429, { erreur: `Limite de ${LIMITES_SUPPORT.parJour} questions par jour atteinte : le chat revient demain. Le guide d'utilisateur reste disponible.` });
      if (!q.restantMois) return json(res, 429, { erreur: 'Limite mensuelle de questions atteinte pour la compagnie : le chat revient le mois prochain. Le guide d\'utilisateur reste disponible.' });
      try {
        guideSupport ??= await chargerGuide(dossierSupport);
        const r = await repondreSupport(corps, guideSupport, assistant);
        q.compter();
        return json(res, 200, { reponse: r.reponse, restantJour: q.restantJour - 1 });
      } catch (e) {
        if (e.code === 'SANS_CLE') return json(res, 503, { erreur: e.message });
        if (e.code === 'DEMANDE') return json(res, 400, { erreur: e.message });
        console.error(e);
        return json(res, 502, { erreur: messageErreurClaude(e) });
      }
    }

    return json(res, 404, { erreur: 'Inconnu.' });
  }

  async function fichier(req, res, chemin) {
    const relatif = normalize(decodeURIComponent(chemin)).replace(/^([/\\])+/, '');
    let complet = join(dossierStatique, relatif);
    if (!complet.startsWith(dossierStatique)) { res.writeHead(403); return res.end(); }
    try { if (!(await stat(complet)).isFile()) throw 0; } catch { complet = join(dossierStatique, 'index.html'); }
    const ext = extname(complet);
    if (ext === '.mp4') return envoyerVideo(req, res, complet);
    const cache = complet.includes(`${join(dossierStatique, 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': cache });
    res.end(await readFile(complet));
  }

  const compter = db.prepare('INSERT INTO visites (jour, page, n) VALUES (?, ?, 1) ON CONFLICT (jour, page) DO UPDATE SET n = n + 1');

  /** Sert une page du site public publié (adresses sans « .html » acceptées, page 404 sinon). */
  async function pageSite(req, res, relatif, { noindex }) {
    const r = normalize(decodeURIComponent(relatif)).replace(/^([/\\])+/, '').replace(/\/$/, '/index');
    const essais = r === '' || r === '.' ? ['index.html'] : [r, `${r}.html`, join(r, 'index.html')];
    const entetes = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ...(noindex ? { 'X-Robots-Tag': 'noindex' } : {}) };
    for (const e of essais) {
      const complet = join(dossierSite, e);
      if (!complet.startsWith(dossierSite)) break;
      try {
        if (!(await stat(complet)).isFile()) continue;
        const ext = extname(complet);
        if (ext === '.html' || ext === '.pdf') compter.run(new Date().toISOString().slice(0, 10), `/${e.replace(/(index)?\.html$/, '')}`);
        res.writeHead(200, { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', ...entetes });
        return res.end(await readFile(complet));
      } catch { /* essai suivant */ }
    }
    // Vidéos fournies avec l'outil (public/videos) : trop lourdes pour être publiées avec le site, servies d'ici.
    if (/^videos[/\\][a-z0-9-]+\.(mp4|jpg|vtt)$/i.test(r)) {
      const complet = join(dossierStatique, r);
      try {
        if ((await stat(complet)).isFile()) {
          if (extname(complet) === '.mp4') return envoyerVideo(req, res, complet, entetes);
          res.writeHead(200, { 'Content-Type': TYPES[extname(complet)], ...entetes, 'Cache-Control': 'public, max-age=86400' });
          return res.end(await readFile(complet));
        }
      } catch { /* introuvable : page 404 */ }
    }
    let page404 = null;
    try { page404 = await readFile(join(dossierSite, '404.html')); } catch { /* pas de page */ }
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', ...entetes });
    res.end(page404 ?? 'Page introuvable.');
  }

  return createServer(async (req, res) => {
    // En-têtes de sécurité, sur toutes les réponses (appli, API et site public).
    for (const [k, v] of Object.entries(entetesSecurite(securise))) res.setHeader(k, v);
    const chemin = new URL(req.url, 'http://x').pathname;
    const hote = String(req.headers.host ?? '').split(':')[0].toLowerCase();
    try {
      if (chemin.startsWith('/api/')) await api(req, res, chemin);
      else if (dossierSite && hotesSite.includes(hote)) await pageSite(req, res, chemin, { noindex: false });
      else if (dossierSite && (chemin === '/site' || chemin.startsWith('/site/'))) {
        if (chemin === '/site') { res.writeHead(301, { Location: '/site/' }); res.end(); }
        else await pageSite(req, res, chemin.slice('/site/'.length), { noindex: true });
      }
      else await fichier(req, res, chemin);
    } catch (e) {
      // Adresse mal encodée (« %E0 ») ou corps JSON illisible : erreur de la requête, pas du serveur.
      const malFormee = e instanceof URIError || e instanceof SyntaxError;
      const code = e.code === 413 ? 413 : malFormee ? 400 : 500;
      const message = e.code === 413 ? e.message : malFormee ? 'Requête mal formée.' : 'Erreur du serveur.';
      if (!res.headersSent) json(res, code, { erreur: message });
      if (code === 500) console.error(e);
    }
  });
}
