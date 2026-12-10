import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chargerGuide, creerServeur, LIMITES_SUPPORT, nettoyerConversation, ouvrirBase, quotaSupport, repondreSupport } from './app.mjs';

let requete = null;
const fauxClaude = async () => ({ messages: { create: async (r) => { requete = r; return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ouvrez [Institutions](#/institutions).' }], usage: {} }; } } });

describe('conversation du chat de support', () => {
  it('garde les rôles alternés, commence et finit par une question', () => {
    expect(nettoyerConversation([
      { role: 'assistant', content: 'Bonjour' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' },
      { role: 'system', content: 'pirate' }, { role: 'assistant', content: 'c' }, { role: 'user', content: ' d ' },
    ])).toEqual([{ role: 'user', content: 'a\n\nb' }, { role: 'assistant', content: 'c' }, { role: 'user', content: 'd' }]);
    expect(nettoyerConversation([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }])).toEqual([]);
    expect(nettoyerConversation('n\'importe quoi')).toEqual([]);
  });

  it('envoie le guide en consignes mises en cache et la page ouverte', async () => {
    const r = await repondreSupport({ messages: [{ role: 'user', content: 'Où sont les fiches ?' }], page: '/carte' }, '# Guide\nTexte', fauxClaude);
    expect(r.reponse).toContain('#/institutions');
    expect(requete.system[1].text).toContain('# Guide');
    expect(requete.system[1].cache_control).toEqual({ type: 'ephemeral' });
    expect(requete.messages[0].content).toContain('/carte');
    await expect(repondreSupport({ messages: [], page: '' }, '', fauxClaude)).rejects.toThrow('Écrivez');
    await repondreSupport({ messages: [{ role: 'user', content: 'x' }], page: 'javascript:alert(1)' }, '', fauxClaude);
    expect(requete.messages[0].content).toBe('x');
  });

  it('lit tous les fichiers Markdown du dossier de support', async () => {
    const d = mkdtempSync(join(tmpdir(), 'sup-'));
    writeFileSync(join(d, '02-b.md'), 'B'); writeFileSync(join(d, '01-a.md'), 'A'); writeFileSync(join(d, 'x.txt'), 'X');
    expect(await chargerGuide(d)).toBe('A\n\n---\n\nB');
    expect(await chargerGuide(join(d, 'absent'))).toBe('');
  });

  it('compte les questions par jour et par mois', () => {
    const db = ouvrirBase(':memory:');
    const q = quotaSupport(db, 'benjaminoppert', new Date('2027-01-05T10:00:00Z'));
    expect(q.restantJour).toBe(LIMITES_SUPPORT.parJour);
    q.compter();
    expect(quotaSupport(db, 'benjaminoppert', new Date('2027-01-05T18:00:00Z')).restantJour).toBe(LIMITES_SUPPORT.parJour - 1);
    expect(quotaSupport(db, 'lucpol', new Date('2027-01-05T18:00:00Z')).restantJour).toBe(LIMITES_SUPPORT.parJour);
    expect(quotaSupport(db, 'lucpol', new Date('2027-01-06T08:00:00Z')).restantMois).toBe(LIMITES_SUPPORT.parMois - 1);
  });
});

describe('route /api/support', () => {
  let base, serveur, db;
  beforeAll(async () => {
    const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
    writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
    db = ouvrirBase(':memory:');
    serveur = creerServeur({ db, dossierStatique: dossier, assistant: fauxClaude });
    await new Promise((r) => serveur.listen(0, r));
    base = `http://localhost:${serveur.address().port}`;
  });
  afterAll(() => serveur.close());
  const appel = async (chemin, corps, cookie) => {
    const rep = await fetch(base + chemin, { method: corps ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
    return { status: rep.status, corps: await rep.json().catch(() => null), cookie: rep.headers.get('set-cookie')?.split(';')[0] };
  };

  it('demande une session, répond, puis s\'arrête à la limite du jour', async () => {
    expect((await appel('/api/support', { messages: [{ role: 'user', content: 'x' }] })).status).toBe(401);
    let c = (await appel('/api/connexion', { identifiant: 'lucpol', motDePasse: '1234' })).cookie;
    await appel('/api/mot-de-passe', { actuel: '1234', nouveau: 'coulisses-42' }, c);
    const r = await appel('/api/support', { messages: [{ role: 'user', content: 'Comment ajouter une fiche ?' }], page: '/' }, c);
    expect(r.status).toBe(200);
    expect(r.corps.reponse).toContain('Institutions');
    expect(r.corps.restantJour).toBe(LIMITES_SUPPORT.parJour - 1);
    expect((await appel('/api/support/etat', null, c)).corps.restantJour).toBe(LIMITES_SUPPORT.parJour - 1);
    const jour = new Date().toISOString().slice(0, 10);
    db.prepare('UPDATE meta SET valeur = ? WHERE cle = ?').run(String(LIMITES_SUPPORT.parJour), `support:jour:${jour}:lucpol`);
    expect((await appel('/api/support', { messages: [{ role: 'user', content: 'encore' }] }, c)).status).toBe(429);
  });
});
