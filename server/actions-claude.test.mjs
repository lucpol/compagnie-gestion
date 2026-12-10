import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { actionParClaude, creerServeur, ouvrirBase } from './app.mjs';

const JETON = 'a'.repeat(40);
let base, serveur, cookie;
const json = { 'Content-Type': 'application/json' };

beforeAll(async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
  writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
  serveur = creerServeur({ db: ouvrirBase(':memory:'), dossierStatique: dossier, jetonActions: JETON });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  const c = await fetch(`${base}/api/connexion`, { method: 'POST', headers: json, body: JSON.stringify({ identifiant: 'benjaminoppert', motDePasse: '1234' }) });
  cookie = c.headers.get('set-cookie').split(';')[0];
  await fetch(`${base}/api/mot-de-passe`, { method: 'POST', headers: { ...json, Cookie: cookie }, body: JSON.stringify({ actuel: '1234', nouveau: 'rideau-rouge' }) });
  const action = (id, p) => ({ collection: 'actions', id, donnees: { id, titre: `Action ${id}`, role: 'marketing', etat: 'À faire', journal: [], commentaires: [], ...p } });
  await fetch(`${base}/api/sync`, { method: 'POST', headers: { ...json, Cookie: cookie }, body: JSON.stringify({ depuis: 0, changements: [
    action(1, { aConfierAClaude: true, echeance: '2027-01-10' }),
    action(2, { aConfierAClaude: false }),
    action(3, { aConfierAClaude: true, etat: 'Complétée' }),
  ] }) });
});
afterAll(() => serveur.close());

const appel = (chemin, corps, jeton = JETON) => fetch(`${base}${chemin}`, {
  method: corps === undefined ? 'GET' : 'POST', headers: { ...json, Authorization: `Bearer ${jeton}` }, body: corps === undefined ? undefined : JSON.stringify(corps),
});

describe('actions confiées à Claude', () => {
  it('refuse sans le bon jeton', async () => {
    expect((await appel('/api/claude/actions', undefined, 'b'.repeat(40))).status).toBe(401);
    expect((await fetch(`${base}/api/claude/actions`)).status).toBe(401);
  });

  it('ne renvoie que les actions ouvertes cochées, sans le journal', async () => {
    const r = await (await appel('/api/claude/actions')).json();
    expect(r.actions.map((a) => a.id)).toEqual([1]);
    expect(r.actions[0]).not.toHaveProperty('journal');
    // Aucun paramètre ne permet de voir une action non cochée.
    for (const q of ['?toutes=1', '?confiees=0', '?etat=Complétée']) {
      const ids = (await (await appel(`/api/claude/actions${q}`)).json()).actions.map((a) => a.id);
      expect(ids).toEqual([1]);
    }
  });

  it('lance une action : En cours, case décochée, commentaire et journal, visibles par la synchro', async () => {
    const r = await appel('/api/claude/actions/1/lancer', { commentaire: 'Courrier préparé, à relire.' });
    expect(r.status).toBe(200);
    const sync = await (await fetch(`${base}/api/sync`, { method: 'POST', headers: { ...json, Cookie: cookie }, body: JSON.stringify({ depuis: 0, changements: [] }) })).json();
    const a = sync.changements.find((c) => c.collection === 'actions' && c.id === '1').donnees;
    expect(a).toMatchObject({ etat: 'En cours', aConfierAClaude: false });
    expect(a.commentaires.at(-1).texte).toBe('Claude : Courrier préparé, à relire.');
    expect(a.journal.map((j) => j.texte)[0]).toBe('À faire → En cours : travail lancé par Claude');
    expect((await (await appel('/api/claude/actions')).json()).actions).toHaveLength(0);
  });

  it('commente sans changer l’état, refuse un commentaire vide ou une action inconnue', async () => {
    expect((await appel('/api/claude/actions/2/commenter', { commentaire: 'Recherche faite.' })).status).toBe(200);
    expect((await appel('/api/claude/actions/2/commenter', { commentaire: '  ' })).status).toBe(400);
    expect((await appel('/api/claude/actions/99/lancer', {})).status).toBe(404);
    expect(actionParClaude({ etat: 'En cours', journal: [], commentaires: [] }, { lancer: true, commentaire: '' }).journal).toHaveLength(0);
  });
});
