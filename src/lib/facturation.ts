import { REGIMES_TVA, type Emetteur, type Facture, type LigneBudget, type LigneFacture, type TypeFacture } from '../db';

const n = (v: number | '') => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** Arrondi au centime (les montants sont calculés ligne par ligne). */
export const centimes = (v: number) => Math.round(v * 100) / 100;

export const euros = (v: number) => (v === 0 ? 0 : v).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export interface Totaux { ht: number; tva: { taux: number; base: number; montant: number }[]; totalTva: number; ttc: number }

/** Totaux d'un document ; hors TVA (franchise, association), le total TTC est le total HT. */
export function totaux(lignes: LigneFacture[], assujetti: boolean): Totaux {
  const parTaux = new Map<number, number>();
  let ht = 0;
  for (const l of lignes) {
    const montant = centimes(n(l.quantite) * n(l.prixUnitaire));
    ht += montant;
    if (assujetti && l.tauxTva) parTaux.set(l.tauxTva, (parTaux.get(l.tauxTva) ?? 0) + montant);
  }
  const tva = [...parTaux].sort((a, b) => a[0] - b[0]).map(([taux, base]) => ({ taux, base: centimes(base), montant: centimes((base * taux) / 100) }));
  const totalTva = centimes(tva.reduce((s, t) => s + t.montant, 0));
  return { ht: centimes(ht), tva, totalTva, ttc: centimes(ht + totalTva) };
}

const PREFIXES: Record<TypeFacture, string> = { devis: 'D', facture: 'F', avoir: 'A' };

/**
 * Prochain numéro, continu et sans trou au sein d'une année : F-2026-001, F-2026-002…
 * (les factures et avoirs doivent suivre une numérotation chronologique continue).
 */
export function prochainNumero(type: TypeFacture, date: string, existants: Pick<Facture, 'type' | 'numero'>[], serie = ''): string {
  const annee = date.slice(0, 4);
  const prefixe = `${PREFIXES[type]}-${serie ? `${serie}-` : ''}${annee}-`;
  const max = existants
    .filter((f) => f.type === type && f.numero.startsWith(prefixe))
    .reduce((m, f) => Math.max(m, Number(f.numero.slice(prefixe.length)) || 0), 0);
  return `${prefixe}${String(max + 1).padStart(3, '0')}`;
}

export const estEmise = (f: Facture) => !!f.numero;

/** Facture émise, non payée, dont l'échéance est passée. */
export const enRetard = (f: Facture, aujourdhui: string) => f.type === 'facture' && f.statut === 'Émise' && !!f.echeance && f.echeance < aujourdhui;

/** Mentions obligatoires en bas d'un document, selon l'émetteur. */
export function mentionsLegales(e: Emetteur, type: TypeFacture, validiteDevisJours = 60): string[] {
  const m: string[] = [];
  if (REGIMES_TVA[e.regimeTva]) m.push(REGIMES_TVA[e.regimeTva]);
  if (type !== 'devis') {
    m.push("En cas de retard de paiement : pénalités au taux d'intérêt de la BCE majoré de 10 points, et indemnité forfaitaire de 40 € pour frais de recouvrement (clients professionnels). Pas d'escompte pour paiement anticipé.");
  } else {
    m.push(`Devis valable ${validiteDevisJours} jours. Bon pour accord : date, signature et cachet du client.`);
  }
  m.push('Opération : prestation de services.');
  const ids = [e.forme === 'Entreprise individuelle' && 'Entrepreneur individuel (EI)', e.siret && `SIRET ${e.siret}`, e.ape && `APE ${e.ape}`, e.licence && `Licence d'entrepreneur du spectacle ${e.licence}`].filter(Boolean).join(' · ');
  if (ids) m.push(ids);
  if (e.iban && type !== 'devis') m.push(`Règlement par virement : IBAN ${e.iban}${e.bic ? ` · BIC ${e.bic}` : ''}`);
  if (e.mentions.trim()) m.push(e.mentions.trim());
  return m;
}

/** Synthèse de l'année : facturé (factures émises moins avoirs), encaissé, reste à encaisser, en retard. */
export function syntheseAnnee(factures: Facture[], annee: string, assujetti: boolean | ((f: Facture) => boolean), aujourdhui: string) {
  const estAssujetti = typeof assujetti === 'function' ? assujetti : () => assujetti;
  const de = factures.filter((f) => f.numero && f.date.startsWith(annee) && f.statut !== 'Annulée');
  const ttc = (f: Facture) => totaux(f.lignes, estAssujetti(f)).ttc;
  const factures_ = de.filter((f) => f.type === 'facture');
  const avoirs = de.filter((f) => f.type === 'avoir').reduce((s, f) => s + ttc(f), 0);
  const facture = factures_.reduce((s, f) => s + ttc(f), 0) - avoirs;
  const encaisse = factures_.filter((f) => f.statut === 'Payée').reduce((s, f) => s + ttc(f), 0);
  const attente = factures_.filter((f) => f.statut === 'Émise');
  return {
    facture: centimes(facture), encaisse: centimes(encaisse), aEncaisser: centimes(attente.reduce((s, f) => s + ttc(f), 0)),
    enRetard: attente.filter((f) => enRetard(f, aujourdhui)),
  };
}

/** Totaux d'un budget de projet. */
export function bilanBudget(lignes: LigneBudget[]) {
  const somme = (sens: LigneBudget['sens'], k: 'prevu' | 'reel') => centimes(lignes.filter((l) => l.sens === sens).reduce((s, l) => s + n(l[k]), 0));
  const r = { depensesPrevues: somme('depense', 'prevu'), recettesPrevues: somme('recette', 'prevu'), depensesReelles: somme('depense', 'reel'), recettesReelles: somme('recette', 'reel') };
  return { ...r, soldePrevu: centimes(r.recettesPrevues - r.depensesPrevues), soldeReel: centimes(r.recettesReelles - r.depensesReelles) };
}
