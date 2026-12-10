import Dexie, { type Transaction } from 'dexie';
import { db, nouvelId, TABLES_SYNCHRO, type BaseCompagnie, type TableSynchro } from '../db';

/**
 * Synchronisation avec le serveur.
 * - Chaque modification locale marque la fiche « à envoyer » (gardé dans localStorage pour survivre
 *   à une fermeture hors connexion).
 * - Régulièrement : on envoie les fiches marquées, on reçoit tout ce qui a changé depuis la dernière fois.
 * - En cas de conflit, la dernière modification reçue par le serveur l'emporte.
 */

const CLE_A_ENVOYER = 'synchro-a-envoyer';
const CLE_VERSION = 'synchro-version';
const CLE_TABLES = 'synchro-tables';

/**
 * Version du serveur déjà reçue. Si la liste des tables synchronisées a changé depuis (nouvelle version de l'outil,
 * par exemple l'onglet Newsletter), on repart de 0 : une ancienne version de l'appli a pu avancer la version
 * en ignorant les fiches d'une table qu'elle ne connaissait pas, qui ne seraient alors jamais reçues.
 */
function versionRecue(): number {
  const tables = TABLES_SYNCHRO.join(',');
  if (localStorage.getItem(CLE_TABLES) !== tables) {
    localStorage.setItem(CLE_TABLES, tables);
    localStorage.removeItem(CLE_VERSION);
  }
  return Number(localStorage.getItem(CLE_VERSION) ?? 0);
}

type Etat = { statut: 'inactif' | 'en cours' | 'ok' | 'hors ligne' | 'erreur' | 'deconnecte'; derniere?: string; erreur?: string };
let etat: Etat = { statut: 'inactif' };
const abonnes = new Set<(e: Etat) => void>();
export const etatSynchro = () => etat;
export function suivreSynchro(f: (e: Etat) => void) { abonnes.add(f); return () => { abonnes.delete(f); }; }
function changerEtat(e: Etat) { etat = e; abonnes.forEach((f) => f(e)); }

/** Clé « table|id » → génération (incrémentée à chaque modification locale). */
const aEnvoyer = new Map<string, number>(Object.entries(JSON.parse(localStorage.getItem(CLE_A_ENVOYER) ?? '{}')));
const enregistrerAEnvoyer = () => localStorage.setItem(CLE_A_ENVOYER, JSON.stringify(Object.fromEntries(aEnvoyer)));

let minuterie: ReturnType<typeof setTimeout> | undefined;
let actif = false;
let persistancePrevue = false;

function marquer(table: string, id: unknown) {
  const cle = `${table}|${id}`;
  aEnvoyer.set(cle, (aEnvoyer.get(cle) ?? 0) + 1);
  // Écriture groupée : un import de milliers de fiches ne réécrit pas la liste à chaque fiche.
  if (!persistancePrevue) { persistancePrevue = true; setTimeout(() => { persistancePrevue = false; enregistrerAEnvoyer(); }, 0); }
  if (actif) { clearTimeout(minuterie); minuterie = setTimeout(() => void synchroniser(), 1500); }
}

const estDistante = (t?: Transaction) => !!(t as unknown as { distante?: boolean })?.distante;

/** Branche les crochets Dexie qui repèrent les modifications locales. À appeler une fois. */
export function brancherSuivi(base: BaseCompagnie = db) {
  for (const nom of TABLES_SYNCHRO) {
    const table = base.table(nom);
    const autoIncr = nom !== 'reglages';
    table.hook('creating', function (cle, obj, tx) {
      let id = cle;
      if (id === undefined && autoIncr) {
        id = nouvelId();
        (obj as { id?: number }).id = id as number;
      }
      if (!estDistante(tx)) marquer(nom, id);
      return id;
    });
    table.hook('updating', (_m, cle, _o, tx) => { if (!estDistante(tx)) marquer(nom, cle); });
    table.hook('deleting', (cle, _o, tx) => { if (!estDistante(tx)) marquer(nom, cle); });
  }
}

export class NonConnecte extends Error {}

let enCours: Promise<void> | null = null;

export function synchroniser(base: BaseCompagnie = db): Promise<void> {
  enCours ??= executer(base).finally(() => { enCours = null; });
  return enCours;
}

async function executer(base: BaseCompagnie) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { changerEtat({ ...etat, statut: 'hors ligne' }); return; }
  changerEtat({ ...etat, statut: 'en cours' });
  // Par lots, pour qu'un gros import (milliers de fiches) ne dépasse pas la taille maximale d'une requête.
  const instantane = new Map([...aEnvoyer].slice(0, TAILLE_LOT));
  const changements = [];
  for (const cle of instantane.keys()) {
    const [table, idTexte] = cle.split('|') as [TableSynchro, string];
    if (!TABLES_SYNCHRO.includes(table)) continue;
    const id = table === 'reglages' ? idTexte : Number(idTexte);
    const donnees = await base.table(table).get(id);
    changements.push({ collection: table, id: idTexte, donnees: donnees ?? null });
  }
  let rep: Response;
  try {
    rep = await fetch('api/sync', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ depuis: versionRecue(), changements }),
    });
  } catch {
    changerEtat({ ...etat, statut: 'hors ligne' });
    return;
  }
  if (rep.status === 401 || rep.status === 403) { changerEtat({ statut: 'deconnecte' }); throw new NonConnecte(); }
  if (!rep.ok) { changerEtat({ ...etat, statut: 'erreur', erreur: `Erreur ${rep.status}` }); return; }
  const { version, changements: recus } = (await rep.json()) as {
    version: number; changements: { collection: TableSynchro; id: string; donnees: unknown }[];
  };

  // Ce qui a été envoyé et n'a pas été retouché entre-temps n'est plus à envoyer.
  for (const [cle, gen] of instantane) if (aEnvoyer.get(cle) === gen) aEnvoyer.delete(cle);
  enregistrerAEnvoyer();

  // On applique ce qui vient du serveur, sauf les fiches modifiées ici entre-temps (elles partiront au prochain tour).
  const aAppliquer = recus.filter((c) => TABLES_SYNCHRO.includes(c.collection) && !aEnvoyer.has(`${c.collection}|${c.id}`));
  if (aAppliquer.length) {
    await base.transaction('rw', TABLES_SYNCHRO.map((t) => base.table(t)), async () => {
      (Dexie.currentTransaction as unknown as { distante: boolean }).distante = true;
      for (const c of aAppliquer) {
        const table = base.table(c.collection);
        const id = c.collection === 'reglages' ? c.id : Number(c.id);
        if (c.donnees == null) await table.delete(id);
        else await table.put(c.donnees);
      }
    });
  }
  localStorage.setItem(CLE_VERSION, String(version));
  changerEtat({ statut: 'ok', derniere: new Date().toISOString() });
  if (aEnvoyer.size && instantane.size === TAILLE_LOT) setTimeout(() => void synchroniser(base).catch(() => undefined), 50);
}

const TAILLE_LOT = 1500;

/** Lance la synchronisation régulière (toutes les 20 s, au retour du réseau, au retour sur l'onglet). */
export function demarrerSynchro() {
  if (actif) return;
  actif = true;
  const tour = () => synchroniser().catch(() => undefined);
  setInterval(tour, 20_000);
  window.addEventListener('online', tour);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tour(); });
}

export const nbAEnvoyer = () => aEnvoyer.size;

/** Oublie l'état de synchronisation et les données locales (changement d'utilisateur, déconnexion). */
export async function oublierDonneesLocales(base: BaseCompagnie = db) {
  aEnvoyer.clear();
  enregistrerAEnvoyer();
  localStorage.removeItem(CLE_VERSION);
  await base.transaction('rw', TABLES_SYNCHRO.map((t) => base.table(t)), async () => {
    (Dexie.currentTransaction as unknown as { distante: boolean }).distante = true;
    for (const t of TABLES_SYNCHRO) await base.table(t).clear();
  });
}
