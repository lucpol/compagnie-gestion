import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur, exporterSauvegarde, jetonValide, ouvrirBase } from './app.mjs';

const JETON = 'j'.repeat(40);
let base, serveur, db, cookie;
beforeAll(async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
  writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
  db = ouvrirBase(':memory:');
  serveur = creerServeur({ db, dossierStatique: dossier, jetonSauvegarde: JETON });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  const c = await fetch(`${base}/api/connexion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiant: 'lucpol', motDePasse: '1234' }) });
  cookie = c.headers.get('set-cookie').split(';')[0];
  await fetch(`${base}/api/mot-de-passe`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ actuel: '1234', nouveau: 'rideau-rouge' }) });
  await fetch(`${base}/api/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ depuis: 0, changements: [
    { collection: 'institutions', id: '7', donnees: { id: 7, nom: 'Le Quai' } },
    { collection: 'institutions', id: '8', donnees: { id: 8, nom: 'Supprimée' } },
    { collection: 'institutions', id: '8', donnees: null },
    { collection: 'oppositions', id: '1', donnees: { id: 1, valeur: 'non@exemple.fr' } },
  ] }) });
});
afterAll(() => serveur.close());

describe('sauvegarde', () => {
  it('exporte au format de restauration de l\'appli, sans les fiches supprimées', () => {
    const s = exporterSauvegarde(db);
    expect(s.application).toBe('compagnie-gestion');
    expect(s.version).toBe(1);
    expect(s.donnees.institutions).toEqual([{ id: 7, nom: 'Le Quai' }]);
    expect(s.donnees.oppositions).toHaveLength(1);
    expect(s.donnees.factures).toEqual([]);
  });

  it('vérifie le jeton', () => {
    expect(jetonValide(JETON, JETON)).toBe(true);
    expect(jetonValide('x'.repeat(40), JETON)).toBe(false);
    expect(jetonValide('court', 'court')).toBe(false);
    expect(jetonValide(JETON, '')).toBe(false);
  });

  it('se télécharge avec le jeton ou une session, jamais sans', async () => {
    expect((await fetch(`${base}/api/sauvegarde`)).status).toBe(401);
    expect((await fetch(`${base}/api/sauvegarde`, { headers: { Authorization: 'Bearer ' + 'x'.repeat(40) } })).status).toBe(401);
    const r = await fetch(`${base}/api/sauvegarde`, { headers: { Authorization: `Bearer ${JETON}` } });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toMatch(/sauvegarde-compagnie-\d{4}-\d{2}-\d{2}\.json/);
    expect((await r.json()).donnees.institutions[0].nom).toBe('Le Quai');
    expect((await fetch(`${base}/api/sauvegarde`, { headers: { Cookie: cookie } })).status).toBe(200);
  });

  it("donne l'état de la sauvegarde automatique, seulement avec une session", async () => {
    // Les tests précédents ont déjà fait une sauvegarde par jeton : on repart d'un état vide.
    db.prepare('DELETE FROM meta').run();
    expect((await fetch(`${base}/api/sauvegarde/etat`)).status).toBe(401);
    expect((await fetch(`${base}/api/sauvegarde/etat`, { headers: { Authorization: `Bearer ${JETON}` } })).status).toBe(401);
    const lire = async () => (await fetch(`${base}/api/sauvegarde/etat`, { headers: { Cookie: cookie } })).json();
    const vide = await lire();
    expect(vide).toEqual({ jetonConfigure: true, derniereAuto: null });
    expect(JSON.stringify(vide)).not.toContain(JETON);
    // Un jeton faux ou une sauvegarde manuelle (session) ne comptent pas comme sauvegarde automatique.
    await fetch(`${base}/api/sauvegarde`, { headers: { Authorization: 'Bearer ' + 'y'.repeat(40) } });
    await fetch(`${base}/api/sauvegarde`, { headers: { Cookie: cookie } });
    expect((await lire()).derniereAuto).toBeNull();
    const avant = new Date().toISOString();
    expect((await fetch(`${base}/api/sauvegarde`, { headers: { Authorization: `Bearer ${JETON}` } })).status).toBe(200);
    const apres = await lire();
    expect(apres.derniereAuto >= avant).toBe(true);
  });

  it("signale un serveur sans jeton configuré", async () => {
    const autre = creerServeur({ db, dossierStatique: mkdtempSync(join(tmpdir(), 'cg-')) });
    await new Promise((r) => autre.listen(0, r));
    const r = await fetch(`http://localhost:${autre.address().port}/api/sauvegarde/etat`, { headers: { Cookie: cookie } });
    expect((await r.json()).jetonConfigure).toBe(false);
    autre.close();
  });
});
