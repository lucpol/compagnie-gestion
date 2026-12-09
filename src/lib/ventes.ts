import { ETAPES_PISTE, MARCHES, type EtapePiste, type Piste } from '../db';

/** Chance de signer d'une étape (0 à 1). */
export function chance(etape: EtapePiste): number {
  return ETAPES_PISTE.find((e) => e.etape === etape)?.chance ?? 0;
}

export const SIGNEES: EtapePiste[] = ['Contrat signé', 'Jouée'];
export const FERMEES: EtapePiste[] = ['Contrat signé', 'Jouée', 'Perdue ou en veille'];
export const estOuverte = (p: Pick<Piste, 'etape'>) => !FERMEES.includes(p.etape);

/**
 * Objectifs du plan de diffusion 2027-28 (propositions à valider par Benjamin) :
 * dates signées et dates jouées visées chaque mois.
 */
export const OBJECTIFS_MOIS: Record<string, { signees: number; jouees: number }> = {
  '2027-01': { signees: 1, jouees: 0 }, '2027-02': { signees: 2, jouees: 0 }, '2027-03': { signees: 3, jouees: 1 },
  '2027-04': { signees: 3, jouees: 2 }, '2027-05': { signees: 3, jouees: 1 }, '2027-06': { signees: 4, jouees: 0 },
  '2027-07': { signees: 2, jouees: 0 }, '2027-08': { signees: 0, jouees: 0 }, '2027-09': { signees: 3, jouees: 0 },
  '2027-10': { signees: 3, jouees: 3 }, '2027-11': { signees: 2, jouees: 4 }, '2027-12': { signees: 1, jouees: 2 },
  '2028-01': { signees: 0, jouees: 2 }, '2028-02': { signees: 0, jouees: 2 }, '2028-03': { signees: 0, jouees: 3 },
  '2028-04': { signees: 0, jouees: 3 }, '2028-05': { signees: 0, jouees: 3 }, '2028-06': { signees: 0, jouees: 1 },
};

/** Objectifs de dates par pièce (titre contenant…) et par marché. */
export const OBJECTIFS_PIECES: { piece: string; motCle: string; parMarche: Record<(typeof MARCHES)[number], number> }[] = [
  { piece: 'Je rêvais d\'un autre monde', motCle: 'rêvais', parMarche: { 'Scènes, villes, festivals': 5, 'Collèges, lycées, départements': 4, 'Handicap et travail social': 5, Entreprises: 1 } },
  { piece: '#Moustiques', motCle: 'moustiques', parMarche: { 'Scènes, villes, festivals': 3, 'Collèges, lycées, départements': 5, 'Handicap et travail social': 1, Entreprises: 3 } },
];

const montantDe = (p: Piste) => (typeof p.montant === 'number' ? p.montant : Number(String(p.montant).replace(/[^\d.]/g, '')) || 0);

/** Mois « AAAA-MM » à partir de `depuis`, sur `n` mois. */
export function moisSuivants(depuis: string, n: number): string[] {
  const [a, m] = depuis.split('-').map(Number);
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(a, m - 1 + k, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

/** Prévision par mois : dates et montants pondérés par la chance de signer, dates signées, objectifs. */
export function prevision(pistes: Piste[], mois: string[]) {
  return mois.map((m) => {
    const visees = pistes.filter((p) => p.moisVise === m && p.etape !== 'Perdue ou en veille');
    const datesPonderees = visees.reduce((s, p) => s + p.nbDates * chance(p.etape), 0);
    const montantPondere = visees.reduce((s, p) => s + montantDe(p) * chance(p.etape), 0);
    const datesAssurees = visees.filter((p) => SIGNEES.includes(p.etape)).reduce((s, p) => s + p.nbDates, 0);
    const signeesDansLeMois = pistes.filter((p) => SIGNEES.includes(p.etape) && p.signeeLe.startsWith(m)).reduce((s, p) => s + p.nbDates, 0);
    const o = OBJECTIFS_MOIS[m];
    return {
      mois: m, datesPonderees: Math.round(datesPonderees * 10) / 10, montantPondere: Math.round(montantPondere), datesAssurees,
      signeesDansLeMois, objectifSignees: o?.signees ?? null, objectifJouees: o?.jouees ?? null,
    };
  });
}

/** Nombre de pistes et de dates à chaque étape. */
export function entonnoir(pistes: Piste[]) {
  return ETAPES_PISTE.map(({ etape, chance: c }) => {
    const ici = pistes.filter((p) => p.etape === etape);
    return { etape, chance: c, pistes: ici.length, dates: ici.reduce((s, p) => s + p.nbDates, 0) };
  });
}

/** Ce qui demande une action : prochaine action en retard ou absente, option qui arrive à échéance dans 15 jours. */
export function aTraiter(pistes: Piste[], aujourdhui: string) {
  const dans15 = new Date(aujourdhui); dans15.setDate(dans15.getDate() + 15);
  const limite = dans15.toISOString().slice(0, 10);
  const ouvertes = pistes.filter(estOuverte);
  return {
    enRetard: ouvertes.filter((p) => p.prochaineActionLe && p.prochaineActionLe < aujourdhui),
    sansAction: ouvertes.filter((p) => p.etape !== 'Repérée' && !p.prochaineActionLe),
    optionsProches: pistes.filter((p) => p.etape === 'Option posée' && p.echeanceOption && p.echeanceOption <= limite),
  };
}

/** Dates signées (contrat signé ou jouées) face aux objectifs, par pièce et par marché. */
export function avancementParPiece(pistes: Piste[], titreDe: (pieceId?: number) => string) {
  return OBJECTIFS_PIECES.map((o) => {
    const siennes = pistes.filter((p) => titreDe(p.pieceId).toLowerCase().includes(o.motCle));
    return {
      piece: o.piece,
      marches: MARCHES.map((m) => ({
        marche: m, objectif: o.parMarche[m],
        signees: siennes.filter((p) => p.marche === m && SIGNEES.includes(p.etape)).reduce((s, p) => s + p.nbDates, 0),
        ponderees: Math.round(siennes.filter((p) => p.marche === m && p.etape !== 'Perdue ou en veille').reduce((s, p) => s + p.nbDates * chance(p.etape), 0) * 10) / 10,
      })),
    };
  });
}
