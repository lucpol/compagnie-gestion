import { db, type BaseCompagnie, nouvelleInstitution, STATUTS, type Statut, type Institution } from '../db';
import { MODELES_PAR_DEFAUT } from './courrier';

const TABLES = ['institutions', 'contacts', 'echanges', 'modeles', 'courriers', 'reglages'] as const;

export interface Sauvegarde {
  application: 'compagnie-gestion';
  version: 1;
  exporteLe: string;
  donnees: Record<(typeof TABLES)[number], unknown[]>;
}

/** Au premier lancement : modèles de courriers par défaut. */
export async function initialiser(base: BaseCompagnie = db) {
  if ((await base.modeles.count()) === 0) await base.modeles.bulkAdd(MODELES_PAR_DEFAUT);
  // Demande au navigateur de ne pas effacer les données en cas de manque de place.
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => undefined);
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
      await base.table(t).clear();
      const lignes = s.donnees[t];
      if (Array.isArray(lignes) && lignes.length) await base.table(t).bulkAdd(lignes);
    }
  });
}

export function telecharger(nomFichier: string, contenu: string, type = 'application/json') {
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
  adresse: 'adresse',
  site: 'siteWeb', 'site web': 'siteWeb', 'site internet': 'siteWeb', siteweb: 'siteWeb',
  email: 'email', 'e-mail': 'email', mail: 'email', courriel: 'email',
  telephone: 'telephone', tel: 'telephone', 'tél': 'telephone',
  statut: 'statut', etat: 'statut',
  tags: 'tags', etiquettes: 'tags', 'mots-cles': 'tags',
  notes: 'notes', remarques: 'notes', commentaire: 'notes', commentaires: 'notes',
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
