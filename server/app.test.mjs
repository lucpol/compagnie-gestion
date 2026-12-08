import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur, ouvrirBase } from './app.mjs';

let base, serveur;
beforeAll(async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
  writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
  serveur = creerServeur({ db: ouvrirBase(':memory:'), dossierStatique: dossier });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
});
afterAll(() => serveur.close());

async function appel(chemin, corps, cookie) {
  const rep = await fetch(base + chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  return { status: rep.status, corps: await rep.json().catch(() => null), cookie: rep.headers.get('set-cookie')?.split(';')[0] };
}

describe('comptes', () => {
  it('refuse un mauvais mot de passe et un accès sans session', async () => {
    expect((await appel('/api/connexion', { identifiant: 'lucpol', motDePasse: 'faux' })).status).toBe(401);
    expect((await appel('/api/sync', { changements: [] })).status).toBe(401);
  });

  it('impose le changement du mot de passe provisoire avant tout accès aux données', async () => {
    const c = await appel('/api/connexion', { identifiant: 'BenjaminOppert ', motDePasse: '1234' });
    expect(c.corps).toEqual({ identifiant: 'benjaminoppert', doitChanger: true });
    expect((await appel('/api/sync', { changements: [] }, c.cookie)).status).toBe(403);
    expect((await appel('/api/mot-de-passe', { actuel: '1234', nouveau: 'court' }, c.cookie)).status).toBe(400);
    const ch = await appel('/api/mot-de-passe', { actuel: '1234', nouveau: 'rideau-rouge' }, c.cookie);
    expect(ch.corps.doitChanger).toBe(false);
    expect((await appel('/api/sync', { changements: [] }, c.cookie)).status).toBe(200);
    expect((await appel('/api/connexion', { identifiant: 'benjaminoppert', motDePasse: '1234' })).status).toBe(401);
    expect((await appel('/api/connexion', { identifiant: 'benjaminoppert', motDePasse: 'rideau-rouge' })).corps.doitChanger).toBe(false);
  });
});

describe('synchronisation', () => {
  it('partage les fiches entre les deux comptes, suppressions comprises', async () => {
    const b = (await appel('/api/connexion', { identifiant: 'benjaminoppert', motDePasse: 'rideau-rouge' })).cookie;
    let l = (await appel('/api/connexion', { identifiant: 'lucpol', motDePasse: '1234' })).cookie;
    await appel('/api/mot-de-passe', { actuel: '1234', nouveau: 'coulisses-42' }, l);

    const envoi = await appel('/api/sync', { depuis: 0, changements: [{ collection: 'institutions', id: '7', donnees: { id: 7, nom: 'Le Quai' } }, { collection: 'pirate', id: '1', donnees: {} }] }, b);
    const v1 = envoi.corps.version;
    const vu = await appel('/api/sync', { depuis: 0, changements: [] }, l);
    expect(vu.corps.changements).toEqual([{ collection: 'institutions', id: '7', donnees: { id: 7, nom: 'Le Quai' } }]);

    await appel('/api/sync', { depuis: v1, changements: [{ collection: 'institutions', id: '7', donnees: null }] }, l);
    const apres = await appel('/api/sync', { depuis: v1, changements: [] }, b);
    expect(apres.corps.changements).toEqual([{ collection: 'institutions', id: '7', donnees: null }]);
  });

  it('sert l\'appli pour toute autre adresse', async () => {
    const rep = await fetch(`${base}/une/page`);
    expect(await rep.text()).toContain('appli');
  });
});
