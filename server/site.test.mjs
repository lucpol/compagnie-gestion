import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { cheminSiteValide, creerServeur, nettoyerDemande, ouvrirBase } from './app.mjs';

let base, serveur, cookie;
beforeAll(async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
  writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
  mkdirSync(join(dossier, 'videos'));
  writeFileSync(join(dossier, 'videos', 'piece-bande-annonce.mp4'), Buffer.from('0123456789'));
  writeFileSync(join(dossier, 'videos', 'piece-bande-annonce.vtt'), 'WEBVTT\n');
  serveur = creerServeur({ db: ouvrirBase(':memory:'), dossierStatique: dossier, dossierSite: join(dossier, 'publie'), hotesSite: ['mauteurs.test'] });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  const c = await fetch(`${base}/api/connexion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiant: 'lucpol', motDePasse: '1234' }) });
  cookie = c.headers.get('set-cookie').split(';')[0];
  await fetch(`${base}/api/mot-de-passe`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ actuel: '1234', nouveau: 'rideau-rouge' }) });
});
afterAll(() => serveur.close());

const poster = (chemin, corps, entetes = {}) => fetch(base + chemin, { method: 'POST', headers: { 'Content-Type': 'application/json', ...entetes }, body: JSON.stringify(corps) });

describe('site public', () => {
  it('valide les chemins publiés', () => {
    expect(cheminSiteValide('spectacles/moustiques.html')).toBe(true);
    expect(cheminSiteValide('images/a.jpg')).toBe(true);
    expect(cheminSiteValide('../etc/passwd.txt')).toBe(false);
    expect(cheminSiteValide('a//b.html')).toBe(false);
    expect(cheminSiteValide('script.js')).toBe(false);
  });

  it('publie le site (connecté seulement) et le sert sous /site/ et sur son domaine', async () => {
    const fichiers = [
      { chemin: 'index.html', contenu: '<h1>Accueil Mauteurs</h1>' },
      { chemin: 'spectacles/moustiques.html', contenu: '<h1>Moustiques</h1>' },
      { chemin: '404.html', contenu: '<h1>Introuvable</h1>' },
      { chemin: 'images/p.jpg', contenu: Buffer.from([0xff, 0xd8, 0xff]).toString('base64'), base64: true },
    ];
    expect((await poster('/api/site/publier', { fichiers })).status).toBe(401);
    const rep = await poster('/api/site/publier', { fichiers }, { Cookie: cookie });
    expect(rep.status).toBe(200);
    expect((await poster('/api/site/publier', { fichiers: [{ chemin: '../x.html', contenu: 'x' }, fichiers[0]] }, { Cookie: cookie })).status).toBe(400);

    const accueil = await fetch(`${base}/site/`);
    expect(await accueil.text()).toContain('Accueil Mauteurs');
    expect(accueil.headers.get('x-robots-tag')).toBe('noindex');
    expect(await (await fetch(`${base}/site/spectacles/moustiques`)).text()).toContain('Moustiques');
    const img = await fetch(`${base}/site/images/p.jpg`);
    expect(img.headers.get('content-type')).toBe('image/jpeg');
    expect([...new Uint8Array(await img.arrayBuffer())]).toEqual([0xff, 0xd8, 0xff]);
    const absente = await fetch(`${base}/site/rien`);
    expect(absente.status).toBe(404);
    expect(await absente.text()).toContain('Introuvable');

    const domaine = await new Promise((ok, ko) => {
      const rq = request(`${base}/spectacles/moustiques`, { headers: { Host: 'mauteurs.test' } }, (rp) => { let t = ''; rp.on('data', (m) => { t += m; }); rp.on('end', () => ok({ t, robots: rp.headers['x-robots-tag'] })); });
      rq.on('error', ko); rq.end();
    });
    expect(domaine.t).toContain('Moustiques');
    expect(domaine.robots).toBeUndefined();
    // Sans le domaine, l'outil reste servi à la racine.
    expect(await (await fetch(`${base}/`)).text()).toContain('appli');

    const v = await (await fetch(`${base}/api/site/visites`, { headers: { Cookie: cookie } })).json();
    expect(v.visites.some((x) => x.page === '/spectacles/moustiques')).toBe(true);
  });

  it('enregistre une demande du formulaire et la renvoie à la synchronisation', async () => {
    const ok = { structure: 'Théâtre du Nord', nom: 'Anne Martin', email: 'anne@tdn.fr', objet: 'Séance scolaire', consentement: 'on' };
    expect((await poster('/api/demande', { ...ok, email: 'pas-un-mail' })).status).toBe(400);
    expect((await poster('/api/demande', { ...ok, consentement: undefined })).status).toBe(400);
    expect((await poster('/api/demande', { ...ok, site_web: 'spam' })).status).toBe(400);
    const rep = await poster('/api/demande', { ...ok, message: 'x'.repeat(9000) });
    expect(rep.status).toBe(200);
    expect(rep.headers.get('access-control-allow-origin')).toBe('*');
    const sync = await (await poster('/api/sync', { depuis: 0, changements: [] }, { Cookie: cookie })).json();
    const d = sync.changements.find((c) => c.collection === 'demandes');
    expect(d.donnees).toMatchObject({ statut: 'Nouvelle', structure: 'Théâtre du Nord', email: 'anne@tdn.fr' });
    expect(d.donnees.message).toHaveLength(5000);
    expect(Number(d.id)).toBe(d.donnees.id);
  });

  it('nettoie les demandes', () => {
    expect(nettoyerDemande(null)).toBeNull();
    expect(nettoyerDemande({ structure: ' A ', nom: 'B', email: 'b@c.fr', consentement: true })).toMatchObject({ structure: 'A', nom: 'B', email: 'b@c.fr', message: '' });
  });

  it('sert les vidéos de l\'outil par morceaux, sur le site comme dans l\'appli', async () => {
    for (const chemin of ['/site/videos/piece-bande-annonce.mp4', '/videos/piece-bande-annonce.mp4']) {
      const tout = await fetch(base + chemin);
      expect(tout.status).toBe(200);
      expect(tout.headers.get('accept-ranges')).toBe('bytes');
      expect(await tout.text()).toBe('0123456789');
      const bout = await fetch(base + chemin, { headers: { Range: 'bytes=2-5' } });
      expect(bout.status).toBe(206);
      expect(bout.headers.get('content-range')).toBe('bytes 2-5/10');
      expect(await bout.text()).toBe('2345');
      const fin = await fetch(base + chemin, { headers: { Range: 'bytes=-3' } });
      expect(await fin.text()).toBe('789');
      expect((await fetch(base + chemin, { headers: { Range: 'bytes=20-' } })).status).toBe(416);
    }
    const st = await fetch(`${base}/site/videos/piece-bande-annonce.vtt`);
    expect(st.headers.get('content-type')).toContain('text/vtt');
    expect((await fetch(`${base}/site/videos/../index.html`)).status).not.toBe(206);
  });
});
