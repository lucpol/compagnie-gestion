import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseCompagnie, COMPAGNIE_VIDE, nouveauContact, nouvelEchange, nouvelleInstitution, nouvellePiste, type Echange } from '../db';
import { MODELES_PAR_DEFAUT } from './courrier';
import { calculerNotifications } from './notifications';
import { calculerRelances, chargerRelances, clore, noterRelanceEnvoyee, preparerRelance, reporter, type SourcesRelances } from './relances';

const auj = '2026-12-20';
const inst = (id: number, p = {}) => ({ ...nouvelleInstitution({ nom: `Théâtre ${id}`, ville: 'Melun', email: `accueil${id}@exemple.fr`, statut: 'Contacté', ...p }), id });
const env = (id: number, institutionId: number, date: string, p: Partial<Echange> = {}): Echange => ({ ...nouvelEchange({ date, institutionId, sens: 'envoyé', objet: 'Proposition #Moustiques', ...p }), id });
const vide: SourcesRelances = { echanges: [], institutions: [], contacts: [], pistes: [], pieces: [{ id: 1, titre: '#Moustiques' }, { id: 2, titre: "Je rêvais d'un autre monde" }], oppositions: [], reports: {} };

describe('relances automatiques', () => {
  it('propose une relance 10 jours après un envoi sans réponse, pas avant', () => {
    const s = { ...vide, institutions: [inst(1), inst(2)], echanges: [env(1, 1, '2026-12-10'), env(2, 2, '2026-12-15')] };
    const r = calculerRelances(s, auj);
    expect(r.map((x) => x.institution.id)).toEqual([1]);
    expect(r[0]).toMatchObject({ rang: 1, joursSansReponse: 10, aClore: false, modeleId: 2, email: 'accueil1@exemple.fr' });
  });

  it("une réponse, un rendez-vous ou un statut clos arrêtent les relances", () => {
    const s = {
      ...vide,
      institutions: [inst(1), inst(2), inst(3, { statut: 'Refusé' })],
      echanges: [
        env(1, 1, '2026-12-01'), { ...env(2, 1, '2026-12-05'), sens: 'reçu' as const },
        env(3, 2, '2026-12-01'), { ...env(4, 2, '2026-12-03'), canal: 'Rendez-vous' as const },
        env(5, 3, '2026-12-01'),
      ],
    };
    expect(calculerRelances(s, auj)).toEqual([]);
  });

  it("respecte la date de relance prévue, les reports et la prochaine étape de la piste", () => {
    const s = {
      ...vide,
      institutions: [inst(1), inst(2), inst(3)],
      echanges: [env(1, 1, '2026-12-01', { relanceLe: '2026-12-28' }), env(2, 2, '2026-12-01'), env(3, 3, '2026-12-01')],
      reports: { 2: '2026-12-27' },
      pistes: [{ ...nouvellePiste({ institutionId: 3, etape: 'Contactée', prochaineActionLe: '2027-01-05' }), id: 9 }],
    };
    expect(calculerRelances(s, auj)).toEqual([]);
    expect(calculerRelances(s, '2026-12-28').map((x) => [x.institution.id, x.prevue])).toEqual([[2, false], [1, true]]);
  });

  it('choisit le ton : vague 1, devis, intérêt, puis dernier message et piste à clore', () => {
    const s = {
      ...vide,
      institutions: [inst(1, { tags: ['Vague 1 · groupe A (Île-de-France)', 'Moustiques'] }), inst(2), inst(3, { statut: 'Intéressé' }), inst(4)],
      pistes: [{ ...nouvellePiste({ institutionId: 2, etape: 'Devis envoyé', pieceId: 2 }), id: 7 }],
      echanges: [
        env(1, 1, '2026-11-20'), env(2, 1, '2026-12-01'),
        env(3, 2, '2026-12-01'),
        env(4, 3, '2026-12-01'),
        env(5, 4, '2026-11-01'), env(6, 4, '2026-11-10'), env(7, 4, '2026-11-20'),
      ],
    };
    const r = Object.fromEntries(calculerRelances(s, auj).map((x) => [x.institution.id, x]));
    expect(r[1]).toMatchObject({ rang: 2, modeleId: 25, pieceTitre: '#Moustiques' });
    expect(r[2]).toMatchObject({ rang: 1, modeleId: 51, pieceTitre: "Je rêvais d'un autre monde" });
    expect(r[3]).toMatchObject({ rang: 1, modeleId: 52 });
    expect(r[4]).toMatchObject({ rang: 3, aClore: true, modeleId: undefined });
  });

  it("signale une adresse sur la liste d'opposition au lieu de proposer l'envoi", () => {
    const s = { ...vide, institutions: [inst(1)], echanges: [env(1, 1, '2026-12-01')], oppositions: [{ valeur: 'accueil1@exemple.fr', nom: '', date: '', canal: '', motif: '' }] };
    expect(calculerRelances(s, auj)[0].bloque).toContain('opposition');
  });

  it("remplit le brouillon : titre de la pièce, date et objet du premier envoi", () => {
    const s = { ...vide, institutions: [inst(1, { tags: ['Moustiques'] })], contacts: [{ ...nouveauContact({ institutionId: 1, civilite: 'Madame', nom: 'Durand', email: 'c.durand@exemple.fr' }), id: 3 }], echanges: [env(1, 1, '2026-12-01', { objet: 'Re : Le harcèlement, mis en jeu' })] };
    const [rel] = calculerRelances(s, auj);
    expect(rel.contact?.id).toBe(3);
    const b = preparerRelance(rel, MODELES_PAR_DEFAUT, { ...COMPAGNIE_VIDE, nom: 'Mauteurs', signataire: 'Benjamin Oppert' });
    expect(b.objet).toBe('Relance – #Moustiques, Mauteurs');
    expect(b.corps).toContain('Madame Durand,');
    expect(b.corps).toContain('le 1 décembre 2026');
    expect(b.corps).not.toContain('[titre du spectacle]');
    const rel2 = { ...rel, modeleId: 24 };
    expect(preparerRelance(rel2, MODELES_PAR_DEFAUT, COMPAGNIE_VIDE).objet).toBe('Re : Le harcèlement, mis en jeu');
  });

  it('alimente la cloche, sans compter deux fois une relance prévue', () => {
    const echanges = [env(1, 1, '2026-12-01', { relanceLe: '2026-12-15' }), env(2, 2, '2026-12-01', { relanceLe: '2026-12-15' })];
    const relancesAuto = calculerRelances({ ...vide, institutions: [inst(1)], echanges }, auj);
    const n = calculerNotifications({ newsletters: [], veilleLues: [], demandes: [], actions: [], echanges, appels: [], factures: [], obligations: [], relancesAuto }, auj);
    expect(n.map((x) => [x.titre, x.lien])).toEqual([['1 relance prête à envoyer', '/relances'], ['1 relance à faire', '/']]);
  });

  it('dans la base : noter la relance, la suivante, le dernier message, puis clore', async () => {
    const b = new BaseCompagnie('test-relances-a');
    await b.institutions.put(inst(1));
    await b.pistes.put({ ...nouvellePiste({ institutionId: 1, etape: 'Contactée', pieceId: 1 }), id: 5 });
    await b.pieces.put({ id: 1, titre: '#Moustiques' } as never);
    await b.echanges.put(env(1, 1, '2026-12-01', { relanceLe: '2026-12-16' }));

    let [rel] = await chargerRelances(b, auj);
    expect(rel).toMatchObject({ rang: 1, pieceTitre: '#Moustiques' });
    await noterRelanceEnvoyee(b, rel, 'Relance', auj);
    expect((await b.echanges.get(1))!.relanceFaite).toBe(true);
    expect((await b.pistes.get(5))!.prochaineActionLe).toBe('2026-12-30');
    expect(await chargerRelances(b, '2026-12-29')).toEqual([]);

    [rel] = await chargerRelances(b, '2026-12-30');
    expect(rel.rang).toBe(2);
    await noterRelanceEnvoyee(b, rel, 'Dernier message', '2026-12-30');
    expect(await chargerRelances(b, '2027-01-08')).toEqual([]);
    [rel] = await chargerRelances(b, '2027-01-09');
    expect(rel.aClore).toBe(true);

    await reporter(b, 1, '2027-02-01');
    expect(await chargerRelances(b, '2027-01-10')).toEqual([]);
    await clore(b, rel);
    expect((await b.pistes.get(5))!.etape).toBe('Perdue ou en veille');
    expect((await b.institutions.get(1))!.statut).toBe('En sommeil');
    expect(await chargerRelances(b, '2027-03-01')).toEqual([]);
    b.close();
  });
});
