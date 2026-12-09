import { db, TABLES_SYNCHRO, type BaseCompagnie, nouvelleInstitution, STATUTS, type Statut, type Institution } from '../db';
import { MODELES_PAR_DEFAUT } from './courrier';
import { ANCIENS_MODELES } from './modelesAnciens';

const TABLES = TABLES_SYNCHRO;

export interface Sauvegarde {
  application: 'compagnie-gestion';
  version: 1;
  exporteLe: string;
  donnees: Partial<Record<(typeof TABLES)[number], unknown[]>>;
}

/** Au premier lancement : modèles de courriers par défaut. */
export async function initialiser(base: BaseCompagnie = db) {
  // Identifiants fixes : si deux appareils les créent, ils se confondent au lieu de se dupliquer.
  // Les modèles ajoutés dans une version ultérieure (contrat de cession…) arrivent une seule fois,
  // pour ne pas faire réapparaître un modèle que l'utilisateur a supprimé.
  const r = await base.reglages.get('modelesInstalles');
  const deja = new Set((r?.valeur as number[] | undefined) ?? ((await base.modeles.count()) > 0 ? [1, 2, 3, 4, 5] : []));
  const manquants = MODELES_PAR_DEFAUT.filter((m) => !deja.has(m.id!));
  if (manquants.length) await base.modeles.bulkPut(manquants);
  if (manquants.length || !r) await base.reglages.put({ cle: 'modelesInstalles', valeur: MODELES_PAR_DEFAUT.map((m) => m.id!) });
  await mettreAJourModeles(base);
}

const memeModele = (a: { titre: string; categorie: string; objet: string; corps: string }, b: typeof a) =>
  a.titre === b.titre && a.categorie === b.categorie && a.objet === b.objet && a.corps === b.corps;

/** Remplace un modèle par défaut resté identique à une ancienne version ; un modèle retouché à la main n'est jamais écrasé. */
export async function mettreAJourModeles(base: BaseCompagnie = db) {
  for (const ancien of ANCIENS_MODELES) {
    const actuel = await base.modeles.get(ancien.id!);
    const nouveau = MODELES_PAR_DEFAUT.find((m) => m.id === ancien.id);
    if (actuel && nouveau && memeModele(actuel, ancien) && !memeModele(actuel, nouveau)) {
      await base.modeles.update(ancien.id!, { titre: nouveau.titre, categorie: nouveau.categorie, objet: nouveau.objet, corps: nouveau.corps });
    }
  }
}

export async function exporterTout(base: BaseCompagnie = db): Promise<Sauvegarde> {
  const donnees = {} as Sauvegarde['donnees'];
  for (const t of TABLES) donnees[t] = await base.table(t).toArray();
  return { application: 'compagnie-gestion', version: 1, exporteLe: new Date().toISOString(), donnees };
}

/** Remplace toutes les données par celles de la sauvegarde. */
export async function restaurer(s: Sauvegarde, base: BaseCompagnie = db) {
  if (s?.application !== 'compagnie-gestion' || !s.donnees) {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
  }
  await base.transaction('rw', TABLES.map((t) => base.table(t)), async () => {
    for (const t of TABLES) {
      // La liste d'opposition est permanente : une ancienne sauvegarde la complète sans jamais l'effacer.
      if (t === 'oppositions') {
        const deja = new Set((await base.oppositions.toArray()).map((o) => o.valeur));
        const lignes = (s.donnees.oppositions ?? []) as { valeur: string }[];
        for (const o of lignes) if (!deja.has(o.valeur)) { const { id: _id, ...reste } = o as { id?: number; valeur: string }; await base.table(t).add(reste); }
        continue;
      }
      // delete() plutôt que clear() : les suppressions doivent être vues par la synchronisation.
      await base.table(t).toCollection().delete();
      const lignes = s.donnees[t];
      if (Array.isArray(lignes) && lignes.length) await base.table(t).bulkAdd(lignes);
    }
  });
}

export function telecharger(nomFichier: string, contenu: BlobPart, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- CSV (séparateur « ; », lisible par Excel / LibreOffice en français) ----------

function echapper(v: unknown): string {
  const s = Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function versCsv(lignes: Record<string, unknown>[], colonnes: { cle: string; titre: string }[]): string {
  const entete = colonnes.map((c) => echapper(c.titre)).join(';');
  const corps = lignes.map((l) => colonnes.map((c) => echapper(l[c.cle])).join(';'));
  // BOM pour qu'Excel lise correctement les accents.
  return '﻿' + [entete, ...corps].join('\r\n');
}

/** Lit un CSV séparé par « ; », « , » ou tabulation (détecté sur la première ligne). */
export function lireCsv(texte: string): string[][] {
  const t = texte.replace(/^﻿/, '');
  const premiere = t.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].reduce((best, s) => (premiere.split(s).length > premiere.split(best).length ? s : best), ';');
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let guillemets = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(champ); champ = '';
      if (ligne.some((x) => x.trim())) lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  ligne.push(champ);
  if (ligne.some((x) => x.trim())) lignes.push(ligne);
  return lignes;
}

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Correspondance souple entre les en-têtes d'un tableur et les champs d'une institution. */
const ALIAS: Record<string, keyof Institution> = {
  nom: 'nom', structure: 'nom', institution: 'nom', lieu: 'nom', etablissement: 'nom',
  type: 'type', categorie: 'type',
  ville: 'ville', commune: 'ville',
  departement: 'departement', dept: 'departement',
  region: 'region',
  pays: 'pays',
  adresse: 'adresse',
  site: 'siteWeb', 'site web': 'siteWeb', 'site internet': 'siteWeb', siteweb: 'siteWeb',
  email: 'email', 'e-mail': 'email', mail: 'email', courriel: 'email',
  telephone: 'telephone', tel: 'telephone', 'tél': 'telephone',
  statut: 'statut', etat: 'statut',
  tags: 'tags', etiquettes: 'tags', 'mots-cles': 'tags',
  notes: 'notes', remarques: 'notes', commentaire: 'notes', commentaires: 'notes',
  source: 'sourceDonnees', 'source des donnees': 'sourceDonnees', provenance: 'sourceDonnees',
};

export function institutionsDepuisCsv(texte: string): Institution[] {
  const [entete, ...lignes] = lireCsv(texte);
  if (!entete) return [];
  const champs = entete.map((h) => ALIAS[sansAccents(h)]);
  if (!champs.includes('nom')) throw new Error('Le fichier doit contenir une colonne « Nom ».');
  return lignes
    .map((l) => {
      const inst = nouvelleInstitution();
      const rec = inst as unknown as Record<string, unknown>;
      champs.forEach((champ, i) => {
        const v = (l[i] ?? '').trim();
        if (!champ || !v) return;
        if (champ === 'tags') rec.tags = v.split(/[,|]/).map((x) => x.trim()).filter(Boolean);
        else if (champ === 'statut') {
          const s = STATUTS.find((x) => sansAccents(x) === sansAccents(v));
          if (s) inst.statut = s as Statut;
        } else rec[champ] = v;
      });
      return inst;
    })
    .filter((i) => i.nom);
}
