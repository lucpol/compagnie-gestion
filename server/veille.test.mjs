import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur, nettoyerVeille, ouvrirBase, pdfVeille } from './app.mjs';

const JETON = 'v'.repeat(40);
const PDF = Buffer.from('%PDF-1.7\n' + 'x'.repeat(200)).toString('base64');
let base, serveur, cookie;
beforeAll(async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'cg-'));
  writeFileSync(join(dossier, 'index.html'), '<h1>appli</h1>');
  serveur = creerServeur({ db: ouvrirBase(':memory:'), dossierStatique: dossier, dossierVeille: join(dossier, 'veille'), jetonVeille: JETON });
  await new Promise((r) => serveur.listen(0, r));
  base = `http://localhost:${serveur.address().port}`;
  const c = await fetch(`${base}/api/connexion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiant: 'lucpol', motDePasse: '1234' }) });
  cookie = c.headers.get('set-cookie').split(';')[0];
  await fetch(`${base}/api/mot-de-passe`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ actuel: '1234', nouveau: 'rideau-rouge' }) });
});
afterAll(() => serveur.close());

const deposer = (corps, jeton = JETON) => fetch(`${base}/api/veille`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps),
});

const NUMERO = {
  date: '2026-12-11', titre: 'Veille du vendredi 11 décembre 2026', aRetenir: ['Culture et santé : 17 février'],
  articles: [{ theme: 'Aides', titre: 'Culture et santé 2027', lien: 'https://exemple.fr/a' }, { theme: 'x', titre: 'Lien piégé', lien: 'javascript:alert(1)' }],
  actions: [{ action: 'Appeler deux partenaires', responsable: 'Directeur de la diffusion', echeance: '8 janv. 2027', section: '1' }],
  pdf: PDF,
};

describe('veille du vendredi', () => {
  it('nettoie un numéro et refuse les liens qui ne sont pas http(s)', () => {
    const n = nettoyerVeille(NUMERO);
    expect(n.id).toBe(20261211);
    expect(n.articles[1].lien).toBe('');
    expect(nettoyerVeille({ ...NUMERO, date: '11/12/2026' })).toBeNull();
    expect(nettoyerVeille({ ...NUMERO, titre: ' ' })).toBeNull();
    expect(pdfVeille(Buffer.from('<html>').toString('base64'))).toBeNull();
  });

  it('refuse un dépôt sans le bon jeton', async () => {
    expect((await deposer(NUMERO, 'mauvais'.repeat(6))).status).toBe(401);
  });

  it('enregistre le numéro, le synchronise et sert son PDF aux comptes connectés', async () => {
    const r = await deposer(NUMERO);
    expect(await r.json()).toEqual({ ok: true, id: 20261211 });
    const sync = await (await fetch(`${base}/api/sync`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ depuis: 0, changements: [] }) })).json();
    const fiche = sync.changements.find((c) => c.collection === 'newsletters');
    expect(fiche.donnees).toMatchObject({ id: 20261211, titre: NUMERO.titre, pdf: 'api/veille/2026-12-11.pdf' });
    expect((await fetch(`${base}/api/veille/2026-12-11.pdf`)).status).toBe(401);
    const pdf = await fetch(`${base}/api/veille/2026-12-11.pdf`, { headers: { Cookie: cookie } });
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
    expect((await pdf.text()).startsWith('%PDF-')).toBe(true);
    expect((await fetch(`${base}/api/veille/2026-12-18.pdf`, { headers: { Cookie: cookie } })).status).toBe(404);
  });

  it('refuse un numéro sans PDF', async () => {
    expect((await deposer({ ...NUMERO, pdf: '' })).status).toBe(400);
  });
});
