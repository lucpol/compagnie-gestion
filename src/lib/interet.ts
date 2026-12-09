import { db, maintenant, type Institution, type Interet } from '../db';

const PAR_APPEL = 25;
const borner = (x: unknown) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; };

/** Notes par pièce reçues de Claude → intérêt de la fiche (la meilleure pièce en tête). */
export function versInteret(scores: unknown, raison: unknown, date = maintenant()): Interet | undefined {
  const parPiece = (Array.isArray(scores) ? scores : [])
    .map((x) => ({ piece: String(x?.piece ?? '').trim(), score: borner(x?.score) }))
    .filter((x) => x.piece)
    .sort((a, b) => b.score - a.score);
  if (!parPiece.length) return undefined;
  return { score: parPiece[0].score, piece: parPiece[0].piece, parPiece, raison: String(raison ?? ''), date };
}

/** Ce qui part chez Claude pour le tri rapide : la fiche sans e-mail ni téléphone. */
export const ficheCourte = (i: Institution) => ({
  id: i.id, nom: i.nom, type: i.type, ville: i.ville, departement: i.codeDepartement || i.departement, statut: i.statut,
  etiquettes: i.tags, notes: i.notes.slice(0, 600),
});

/**
 * Tri rapide : note d'intérêt (0-100) de chaque institution, 25 par appel à Claude.
 * La note est enregistrée sur la fiche (champ interet) ; retourne les fiches notées, la meilleure d'abord.
 */
export async function trierParInteret(institutions: Institution[], consigne = '', progres?: (fait: number) => void, arret?: () => boolean) {
  const pieces = (await db.pieces.toArray()).filter((p) => p.statut !== 'Archivée')
    .map((p) => ({ titre: p.titre, genre: p.genre, public: p.public, resume: p.resume.slice(0, 800) }));
  if (!pieces.length) throw new Error('Ajoutez d\'abord vos pièces au catalogue : les notes se donnent pièce par pièce.');
  const notees: Institution[] = [];
  for (let k = 0; k < institutions.length; k += PAR_APPEL) {
    if (arret?.()) break;
    const lot = institutions.slice(k, k + PAR_APPEL);
    const rep = await fetch('api/tri', {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ institutions: lot.map(ficheCourte), pieces, consigne }),
    });
    const r = await rep.json().catch(() => ({}));
    if (!rep.ok) throw new Error(r.erreur ?? `Erreur ${rep.status}`);
    const parId = new Map(lot.map((i) => [i.id!, i]));
    const date = maintenant();
    for (const x of (r.resultats ?? []) as { id: number; scores: unknown; raison: string }[]) {
      const i = parId.get(Number(x.id));
      const interet = versInteret(x.scores, x.raison, date);
      if (!i || !interet) continue;
      await db.institutions.update(i.id!, { interet });
      notees.push({ ...i, interet });
    }
    progres?.(Math.min(k + PAR_APPEL, institutions.length));
  }
  return notees.sort((a, b) => b.interet!.score - a.interet!.score);
}

/** Estimation grossière du coût d'un tri (Sonnet 5.5), en euros. */
export const coutTri = (n: number) => Math.max(0.01, Math.ceil(n / PAR_APPEL) * 0.03);
