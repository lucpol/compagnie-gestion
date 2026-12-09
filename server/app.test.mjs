import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur, messageErreurClaude, ouvrirBase } from './app.mjs';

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

describe('assistants (API Claude simulée)', () => {
  const faux = (sortie) => async () => ({ messages: { create: async (req) => { faux.derniere = req; return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(sortie) }], usage: {} }; } } });

  it('transforme une phrase en critères avec un schéma limité au vocabulaire', async () => {
    const { assistantListes } = await import('./app.mjs');
    const r = await assistantListes({ demande: 'scènes conventionnées d\'Occitanie jeune public', types: ['Scène conventionnée'], statuts: ['À contacter'], regions: ['Occitanie'] },
      faux({ nomListe: 'Occitanie JP', types: ['Scène conventionnée'], regions: ['Occitanie'], departements: [], statuts: [], motsCles: ['jeune public'], motsExclus: [], avecEmail: false, max: 0, explication: '' }));
    expect(r.criteres.motsCles).toEqual(['jeune public']);
    expect(faux.derniere.model).toBe('claude-sonnet-5-5');
    expect(faux.derniere.output_config.format.schema.properties.types.items.enum).toEqual(['Scène conventionnée']);
    expect(JSON.stringify(faux.derniere.messages)).not.toContain('@');
    await expect(assistantListes({ demande: ' ' }, faux({}))).rejects.toThrow('Écrivez');
  });

  it('refuse sans session et signale une clé absente', async () => {
    expect((await appel('/api/assistant', { demande: 'x' })).status).toBe(401);
    const c = await appel('/api/connexion', { identifiant: 'lucpol', motDePasse: 'coulisses-42' });
    const cle = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const r = await appel('/api/assistant', { demande: 'les festivals' }, c.cookie);
    expect(r.status).toBe(503);
    expect(r.corps.erreur).toContain('ANTHROPIC_API_KEY');
    expect((await appel('/api/conseil', { institution: { nom: 'Le Quai' } }, c.cookie)).status).toBe(503);
    if (cle) process.env.ANTHROPIC_API_KEY = cle;
  });

  it('conseille une approche à partir de la fiche', async () => {
    const { conseilApproche } = await import('./app.mjs');
    const r = await conseilApproche({ institution: { nom: 'Collège Jean Moulin', type: 'Établissement scolaire' }, pieces: [{ titre: '#Moustiques' }] },
      faux({ piece: '#Moustiques', pourquoi: '', angle: '', cible: '', moment: '', financements: [], prochaineEtape: '', objetMail: 'o', mail: 'm', aVerifier: [] }));
    expect(r.conseil.piece).toBe('#Moustiques');
    expect(faux.derniere.messages[0].content).toContain('Collège Jean Moulin');
    await expect(conseilApproche({}, faux({}))).rejects.toThrow('manquante');
  });
});

describe('tri par intérêt', () => {
  it('note une liste (30 au plus par appel) avec une note par pièce', async () => {
    const { triInteret, SCHEMA_TRI } = await import('./app.mjs');
    let req;
    const faux = async () => ({ messages: { create: async (r) => { req = r; return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ resultats: [{ id: 1, scores: [{ piece: '#Moustiques', score: 80 }], raison: 'x' }] }) }] }; } } });
    const r = await triInteret({ institutions: Array.from({ length: 40 }, (_, k) => ({ id: k, nom: `S${k}` })), pieces: [{ titre: '#Moustiques' }] }, faux);
    expect(r.resultats[0].scores[0].score).toBe(80);
    expect(req.messages[0].content).toContain('(30)');
    expect(SCHEMA_TRI.properties.resultats.items.required).toContain('scores');
    await expect(triInteret({ institutions: [] }, faux)).rejects.toThrow('vide');
  });
});

describe('messageErreurClaude', () => {
  it('donne un message clair selon le statut', () => {
    expect(messageErreurClaude({ status: 401 })).toMatch(/Clé API refusée/);
    expect(messageErreurClaude({ status: 429 })).toMatch(/Trop de demandes/);
    expect(messageErreurClaude({ status: 529 })).toMatch(/surchargé/);
    expect(messageErreurClaude(new Error('x'))).toMatch(/n'a pas pu répondre/);
  });
});

describe('sécurité HTTP', () => {
  it('envoie les en-têtes de sécurité sur l\'appli et l\'API', async () => {
    for (const chemin of ['/', '/api/moi']) {
      const rep = await fetch(base + chemin);
      expect(rep.headers.get('x-frame-options')).toBe('SAMEORIGIN');
      expect(rep.headers.get('x-content-type-options')).toBe('nosniff');
      expect(rep.headers.get('content-security-policy')).toBe("frame-ancestors 'self'");
      expect(rep.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    }
  });

  it('répond 400, pas 500, à une adresse mal encodée ou un JSON illisible', async () => {
    expect((await fetch(base + '/%E0%A4%A')).status).toBe(400);
    const rep = await fetch(base + '/api/connexion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{pas du json' });
    expect(rep.status).toBe(400);
  });
});
