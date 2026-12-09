import { aujourdhui, db, nouvelleInstitution, type BaseCompagnie, type Institution } from '../db';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';
import { cleGeocodage } from './carte';

/**
 * Pré-remplissage de la base à partir de données publiques gratuites (Licence Ouverte) :
 * – Basilic, base des lieux et équipements culturels (Ministère de la Culture) ;
 * – PLATESV, licences d'entrepreneurs de spectacles vivants valides, catégorie 1 (exploitants de lieux) ;
 * – Liste des festivals en France (spectacle vivant) ;
 * – API Recherche d'entreprises (annuaire-entreprises.data.gouv.fr), sans authentification.
 * Les données sont interrogées depuis le navigateur ; chaque fiche importée garde sa source (RGPD).
 */
export type SourceOD = 'Basilic' | 'PLATESV' | 'Festivals' | 'Entreprises' | 'Ecoles';

export const SOURCES: Record<SourceOD, { nom: string; detail: string; url: string }> = {
  Basilic: { nom: 'Basilic', detail: 'Lieux et équipements culturels labellisés ou recensés (Ministère de la Culture)', url: 'https://www.data.gouv.fr/datasets/61777ddaa9101d073e5506cd' },
  PLATESV: { nom: 'Licences PLATESV', detail: "Exploitants de lieux de spectacles titulaires d'une licence valide (catégorie 1)", url: 'https://www.data.gouv.fr/datasets/5fc9b4729dbf684fecb13bae' },
  Festivals: { nom: 'Festivals', detail: 'Festivals de spectacle vivant (Ministère de la Culture)', url: 'https://www.data.gouv.fr/datasets/62cf95993d99f22480f49334' },
  Ecoles: { nom: 'Collèges et lycées', detail: "Collèges et lycées ouverts, publics et privés, avec e-mail et téléphone de l'établissement (Annuaire de l'éducation, Éducation nationale)", url: 'https://www.data.gouv.fr/datasets/annuaire-de-leducation' },
  Entreprises: { nom: 'Annuaire des entreprises', detail: 'Associations et entreprises du spectacle vivant (codes NAF 90.01Z, 90.02Z, 90.04Z)', url: 'https://recherche-entreprises.api.gouv.fr' },
};

const TABULAIRE = 'https://tabular-api.data.gouv.fr/api/resources';
export const RESSOURCES = {
  Basilic: 'dced78ee-0823-4b61-86e6-57717308d4e4',
  PLATESV: 'fb6c3b2e-da8c-4e69-a719-6a96329e4cb2',
  Festivals: '47ac11c2-8a00-46a7-9fa8-9b802643f975',
  Ecoles: 'b22f04bf-64a8-495d-b8bb-d84dbc4c7983',
};
export const NAF_SPECTACLE = ['90.01Z', '90.02Z', '90.04Z'];

export interface Candidat {
  cle: string;
  source: SourceOD;
  nom: string;
  type: string;
  ville: string;
  codePostal: string;
  codeDepartement: string;
  adresse: string;
  email: string;
  siteWeb: string;
  siret: string;
  naf: string;
  telephone?: string;
  /** Étiquettes ajoutées à la fiche, en plus de « open data ». */
  tags?: string[];
  lat?: number;
  lon?: number;
  /** Ce qui aide à juger : label, discipline, jauge, période… */
  details: string;
}

type Ligne = Record<string, unknown>;
const t = (v: unknown) => (v == null ? '' : String(v).trim());
/** Lit une colonne même si son nom porte un BOM ou des espaces en trop. */
const col = (l: Ligne, nom: string) => t(l[nom] ?? Object.entries(l).find(([k]) => k.replace(/^﻿/, '').trim() === nom)?.[1]);
const nombre = (v: unknown) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n !== 0 ? n : undefined; };
const coords = (v: string) => { const [a, b] = v.split(',').map((x) => nombre(x.trim())); return a && b ? { lat: a, lon: b } : {}; };
export const nomDepartement = (code: string) => NOMS_DEPARTEMENTS.find(([c]) => c === code)?.[1] ?? '';
export const depDepuisCp = (cp: string) => (cp.startsWith('97') ? cp.slice(0, 3) : cp.startsWith('20') ? (Number(cp) < 20200 ? '2A' : '2B') : cp.slice(0, 2));

/** Type d'institution déduit d'un label ou d'un type de lieu. */
export function typeDepuis(texte: string): string {
  const s = texte.toLowerCase();
  if (/sc[eè]ne nationale/.test(s)) return 'Scène nationale';
  if (/conventionn/.test(s)) return 'Scène conventionnée';
  if (/centre dramatique|\bcdn\b|\bcdr\b/.test(s)) return 'CDN';
  if (/festival/.test(s)) return 'Festival';
  if (/m[ée]diath|biblioth/.test(s)) return 'Médiathèque';
  if (/mjc|centre culturel|maison de la culture|espace culturel/.test(s)) return 'Centre culturel / MJC';
  if (/tiers|friche|lieu interm/.test(s)) return 'Lieu intermédiaire / tiers-lieu';
  if (/compagnie/.test(s)) return 'Compagnie / partenaire';
  if (/th[ée][aâ]tre/.test(s)) return 'Théâtre municipal';
  return 'Autre';
}

const SALLE = /\bsalle\b|auditorium|op[ée]ra|cabaret|caf[ée][- ]th[ée][aâ]tre|z[ée]nith|music[- ]hall|ch[aâ]piteau|ar[eè]na|kursaal|casino/i;
const nafSans = (naf?: string) => (naf ?? '').replace(/[.\s]/g, '').toUpperCase();
/** Basilic et PLATESV catégorie 1 recensent des lieux : sans autre indice, c'est une salle, pas « Autre ». */
const typeLieu_ = (ty: string) => (ty === 'Autre' ? 'Salle / lieu de spectacle' : ty);
/**
 * Annuaire des entreprises (codes NAF 90.0x) : 90.04Z = gestion de salles de spectacles ; sinon une structure
 * « Théâtre de… » en 90.01Z est presque toujours une troupe, pas un théâtre qui programme.
 */
export function typeEntreprise(nom: string, naf?: string): string {
  if (/festival/i.test(nom)) return 'Festival';
  if (nafSans(naf) === '9004Z') {
    const d = typeDepuis(nom);
    return ['Autre', 'Compagnie / partenaire', 'Théâtre municipal'].includes(d) ? 'Salle / lieu de spectacle' : d;
  }
  return 'Compagnie / partenaire';
}

/**
 * Nouveau type proposé pour une fiche importée (null : rien à changer). Ne touche que les fiches
 * « Autre » ou « Compagnie / partenaire », et celles de l'annuaire des entreprises classées « Théâtre municipal » d'après leur nom.
 */
export function typeReclasse(i: Pick<Institution, 'idSource' | 'type' | 'nom' | 'notes' | 'naf'>): string | null {
  const source = (i.idSource ?? '').split(':')[0];
  if (!source) return null;
  let nouveau = i.type;
  if (source === 'siren') {
    if (['Autre', 'Compagnie / partenaire', 'Théâtre municipal'].includes(i.type)) nouveau = typeEntreprise(i.nom, i.naf);
  } else if (i.type === 'Autre' || i.type === 'Compagnie / partenaire') {
    const devine = typeDepuis(`${i.nom} ${i.notes}`);
    if (devine !== 'Autre' && devine !== 'Compagnie / partenaire') nouveau = devine;
    else if (SALLE.test(`${i.nom} ${i.notes}`)) nouveau = 'Salle / lieu de spectacle';
    else if (source === 'basilic' || (source === 'platesv' && devine === 'Autre')) nouveau = 'Salle / lieu de spectacle';
  }
  return nouveau !== i.type ? nouveau : null;
}

export function depuisBasilic(l: Ligne): Candidat | null {
  const domaine = col(l, 'Domaine');
  const typeLieu = col(l, 'Type équipement ou lieu');
  if (!/spectacle/i.test(domaine) && !/th[ée][aâ]tre|sc[eè]ne|spectacle/i.test(typeLieu)) return null;
  if (/ferm|sorti/i.test(col(l, 'Demographie_AP'))) return null;
  const label = col(l, 'Label et appellation');
  const jauge = col(l, 'Jauge_du_theatre');
  return {
    cle: `basilic:${col(l, 'Identifiant_deps_a_partir_de_2022') || col(l, '__id')}`, source: 'Basilic',
    nom: col(l, 'Nom'), type: typeLieu_(typeDepuis(`${label} ${typeLieu} ${col(l, 'Nom')}`)),
    ville: col(l, 'libelle_geographique'), codePostal: col(l, 'Code Postal'), codeDepartement: col(l, 'N_Département'),
    adresse: [col(l, 'Adresse'), col(l, 'Complement Adresse'), [col(l, 'Code Postal'), col(l, 'libelle_geographique')].filter(Boolean).join(' ')].filter(Boolean).join('\n'),
    email: '', siteWeb: '', siret: '', naf: '',
    lat: nombre(col(l, 'Latitude')), lon: nombre(col(l, 'Longitude')),
    details: [typeLieu, label, jauge && `jauge ${jauge}`].filter(Boolean).join(' · '),
  };
}

export function depuisPlatesv(l: Ligne): Candidat | null {
  if (col(l, 'statut_recepisse') !== 'Valide' || col(l, 'categorie') !== '1') return null;
  const cp = col(l, 'code_postal_lieu') || col(l, 'code_postal_siret');
  const lieu = col(l, 'nom_lieu');
  const nom = lieu || col(l, 'raison_sociale');
  return {
    cle: `platesv:${col(l, 'numero_recepisse')}`, source: 'PLATESV',
    nom, type: typeLieu_(typeDepuis(`${lieu} ${col(l, 'raison_sociale')}`)),
    ville: '', codePostal: cp, codeDepartement: depDepuisCp(cp), adresse: cp,
    email: '', siteWeb: '', siret: col(l, 'siren_siret'), naf: col(l, 'code_naf_ape'),
    ...coords(col(l, 'geoloc_cp_siret')),
    details: [lieu && lieu !== col(l, 'raison_sociale') && `exploité par ${col(l, 'raison_sociale')}`, col(l, 'type_declarant'), `licence ${col(l, 'numero_recepisse')}`].filter(Boolean).join(' · '),
  };
}

export function depuisFestival(l: Ligne): Candidat | null {
  if (!/spectacle vivant/i.test(col(l, 'Discipline dominante'))) return null;
  const cp = col(l, 'Code postal (de la commune principale de déroulement)');
  const site = col(l, 'Site internet du festival');
  return {
    cle: `festival:${col(l, 'Identifiant')}`, source: 'Festivals',
    nom: col(l, 'Nom du festival'), type: 'Festival',
    ville: col(l, 'Commune principale de déroulement'), codePostal: cp, codeDepartement: depDepuisCp(cp),
    adresse: [col(l, 'Adresse postale'), [cp, col(l, 'Commune principale de déroulement')].filter(Boolean).join(' ')].filter(Boolean).join('\n'),
    email: col(l, 'Adresse e-mail'), siteWeb: site && !/^https?:/.test(site) ? `https://${site}` : site,
    siret: '', naf: '', ...coords(col(l, 'Géocodage xy')),
    details: [col(l, 'Sous-catégorie spectacle vivant'), col(l, 'Période principale de déroulement du festival'), col(l, 'Année de création du festival') && `créé en ${col(l, 'Année de création du festival')}`].filter(Boolean).join(' · '),
  };
}

/**
 * Résultat de l'API Recherche d'entreprises. Écarte les entrepreneurs individuels (personnes physiques)
 * et les unités en diffusion partielle (opposition à la diffusion de leurs données).
 */
export function depuisEntreprise(r: Ligne): Candidat | null {
  const siege = (r.siege ?? {}) as Ligne;
  if (t(r.statut_diffusion) && t(r.statut_diffusion) !== 'O') return null;
  if (t(r.nature_juridique).startsWith('1')) return null;
  if (t(r.etat_administratif) && t(r.etat_administratif) !== 'A') return null;
  const cp = t(siege.code_postal);
  return {
    cle: `siren:${t(r.siren)}`, source: 'Entreprises',
    nom: t(r.nom_complet || r.nom_raison_sociale), type: typeEntreprise(t(r.nom_complet), t(r.activite_principale || siege.activite_principale)),
    ville: t(siege.libelle_commune), codePostal: cp, codeDepartement: t(siege.departement) || depDepuisCp(cp),
    adresse: t(siege.geo_adresse || siege.adresse), email: '', siteWeb: '', siret: t(siege.siret || r.siren), naf: t(r.activite_principale || siege.activite_principale),
    lat: nombre(siege.latitude), lon: nombre(siege.longitude),
    details: [t(r.activite_principale), t(r.nature_juridique) === '9220' ? 'association' : '', t(siege.date_creation) && `créée en ${t(siege.date_creation).slice(0, 4)}`].filter(Boolean).join(' · '),
  };
}

const oui = (v: string) => v === '1' || /^(true|oui)$/i.test(v);

/**
 * Annuaire de l'éducation : collèges et lycées ouverts. Adresse, e-mail et téléphone sont ceux de l'établissement
 * (adresses institutionnelles publiées par l'Éducation nationale), jamais ceux d'une personne.
 */
export function depuisEcole(l: Ligne): Candidat | null {
  const typeEtab = col(l, 'Type_etablissement');
  if (!/^(coll[eè]ge|lyc[eé]e)$/i.test(typeEtab)) return null;
  if (col(l, 'etat') && col(l, 'etat') !== 'OUVERT') return null;
  const cp = col(l, 'Code_postal');
  const ville = col(l, 'Nom_commune');
  const statut = col(l, 'Statut_public_prive');
  const site = col(l, 'Web');
  const sections = [oui(col(l, 'Section_theatre')) && 'section théâtre', oui(col(l, 'Section_arts')) && 'section arts', oui(col(l, 'Section_cinema')) && 'section cinéma'].filter(Boolean) as string[];
  const prioritaire = col(l, 'Appartenance_Education_Prioritaire');
  const dep = col(l, 'Code_departement').replace(/^0(?=\d\d$|\d[AB]$)/, '') || depDepuisCp(cp);
  return {
    cle: `uai:${col(l, 'Identifiant_de_l_etablissement')}`, source: 'Ecoles',
    nom: col(l, 'Nom_etablissement'), type: 'Établissement scolaire',
    ville, codePostal: cp, codeDepartement: dep,
    adresse: [col(l, 'Adresse_1'), col(l, 'Adresse_2'), [cp, ville].filter(Boolean).join(' ')].filter(Boolean).join('\n'),
    email: col(l, 'Mail'), siteWeb: site && !/^https?:/.test(site) ? `https://${site}` : site,
    siret: col(l, 'SIREN_SIRET'), naf: '', telephone: col(l, 'Telephone'),
    tags: [/^coll/i.test(typeEtab) ? 'collège' : 'lycée', statut && statut.toLowerCase(), ...sections, prioritaire && prioritaire.toUpperCase()].filter(Boolean) as string[],
    lat: nombre(col(l, 'latitude')), lon: nombre(col(l, 'longitude')),
    details: [col(l, 'libelle_nature') || typeEtab, statut, col(l, 'Type_contrat_prive') && statut !== 'Public' && col(l, 'Type_contrat_prive').toLowerCase(),
      ...sections, prioritaire && `éducation prioritaire ${prioritaire}`, oui(col(l, 'Segpa')) && 'SEGPA', oui(col(l, 'ULIS')) && 'ULIS',
      col(l, 'Libelle_academie') && `académie de ${col(l, 'Libelle_academie')}`, `UAI ${col(l, 'Identifiant_de_l_etablissement')}`].filter(Boolean).join(' · '),
  };
}

/** Code département de l'annuaire de l'éducation : trois caractères (075, 02A, 971). */
export const depAnnuaire = (dep: string) => (dep.length === 2 ? `0${dep}` : dep);

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** L'institution existe-t-elle déjà ? Même identifiant source, même SIRET/SIREN, ou même nom dans la même ville. */
export function doublon(c: Pick<Candidat, 'cle' | 'siret' | 'nom' | 'ville' | 'codePostal'>, institutions: Institution[]): Institution | undefined {
  const siren = c.siret.replace(/\s/g, '').slice(0, 9);
  const nom = sansAccents(c.nom);
  return institutions.find((i) =>
    i.idSource === c.cle
    || (siren.length === 9 && (i.siret ?? '').replace(/\s/g, '').startsWith(siren) && (c.siret.replace(/\s/g, '').length < 14 || (i.siret ?? '').replace(/\s/g, '') === c.siret.replace(/\s/g, '') || !i.siret))
    || (nom && sansAccents(i.nom) === nom && (!c.ville || !i.ville || sansAccents(i.ville) === sansAccents(c.ville))));
}

/** Fiche institution créée à partir d'un candidat, avec sa source documentée. */
export function versInstitution(c: Candidat, date = aujourdhui()): Institution {
  const i = nouvelleInstitution({
    nom: c.nom, type: c.type, ville: c.ville, adresse: c.adresse, email: c.email, siteWeb: c.siteWeb,
    siret: c.siret || undefined, naf: c.naf || undefined, idSource: c.cle,
    codeDepartement: c.codeDepartement || undefined, departement: nomDepartement(c.codeDepartement),
    telephone: c.telephone ?? '',
    lat: c.lat, lon: c.lon, tags: ['open data', ...(c.tags ?? [])], notes: c.details,
    sourceDonnees: `${SOURCES[c.source].nom} (données publiques, Licence Ouverte), importé le ${date}`,
  });
  // Déjà localisée par la source : pas de nouveau géocodage tant que l'adresse ne change pas.
  if (c.lat != null && c.lon != null) i.geocodeDe = cleGeocodage(i);
  return i;
}

// ---------- Interrogation des sources (depuis le navigateur) ----------

async function json(url: string): Promise<Ligne> {
  const r = await fetch(url);
  if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 1200)); return json(url); }
  if (!r.ok) throw new Error(`Source indisponible (${r.status})`);
  return r.json();
}

/** Toutes les lignes d'une ressource tabulaire data.gouv.fr correspondant aux filtres (pages de 50). */
async function tabulaire(ressource: string, filtres: Record<string, string>, max = 3000): Promise<Ligne[]> {
  const q = new URLSearchParams({ ...filtres, page_size: '50' });
  let url: string | null = `${TABULAIRE}/${ressource}/data/?${q}`;
  const lignes: Ligne[] = [];
  while (url && lignes.length < max) {
    const rep = await json(url);
    lignes.push(...((rep.data as Ligne[]) ?? []));
    url = ((rep.links as Ligne)?.next as string) || null;
  }
  return lignes;
}

export async function chercher(source: SourceOD, dep: string): Promise<Candidat[]> {
  const nom = nomDepartement(dep);
  let res: (Candidat | null)[] = [];
  if (source === 'Basilic') {
    // Filtre côté serveur sur le domaine ; si la source le refuse, on filtre ici (plus lent).
    const lignes = await tabulaire(RESSOURCES.Basilic, { 'N_Département__exact': dep, Domaine__contains: 'Spectacle' })
      .catch(() => tabulaire(RESSOURCES.Basilic, { 'N_Département__exact': dep }));
    res = lignes.map(depuisBasilic);
  }
  if (source === 'PLATESV') res = (await tabulaire(RESSOURCES.PLATESV, { statut_recepisse__exact: 'Valide', categorie__exact: '1', departement_siret__exact: nom })).map(depuisPlatesv);
  if (source === 'Festivals') res = (await tabulaire(RESSOURCES.Festivals, { 'Département principal de déroulement__exact': nom })).map(depuisFestival);
  if (source === 'Ecoles') {
    for (const type of ['Collège', 'Lycée']) {
      res.push(...(await tabulaire(RESSOURCES.Ecoles, { Code_departement__exact: depAnnuaire(dep), Type_etablissement__exact: type, etat__exact: 'OUVERT' })).map(depuisEcole));
    }
  }
  if (source === 'Entreprises') {
    for (let page = 1; page <= 10; page++) {
      const rep = await json(`https://recherche-entreprises.api.gouv.fr/search?${new URLSearchParams({ activite_principale: NAF_SPECTACLE.join(','), departement: dep, etat_administratif: 'A', per_page: '25', page: String(page) })}`);
      res.push(...((rep.results as Ligne[]) ?? []).map(depuisEntreprise));
      if (page >= Number(rep.total_pages ?? 1)) break;
      await new Promise((ok) => setTimeout(ok, 200)); // 7 requêtes par seconde au plus
    }
  }
  return res.filter((c): c is Candidat => !!c && !!c.nom);
}

/** Recherche par nom (auto-complétion de la fiche institution). */
export async function rechercherEntreprise(nom: string, dep?: string): Promise<Candidat[]> {
  const q = new URLSearchParams({ q: nom, per_page: '6' });
  if (dep && /^\d[\dAB]$/.test(dep)) q.set('departement', dep);
  const rep = await json(`https://recherche-entreprises.api.gouv.fr/search?${q}`);
  return ((rep.results as Ligne[]) ?? []).map(depuisEntreprise).filter((c): c is Candidat => !!c);
}

/** Index rapide des structures déjà connues (pour des milliers de fiches). */
export function indexDoublons(institutions: Pick<Institution, 'idSource' | 'siret' | 'nom' | 'ville'>[]) {
  const cles = new Set<string>(), sirets = new Set<string>(), sirens = new Set<string>(), noms = new Map<string, string[]>();
  const ajouter = (i: Pick<Institution, 'idSource' | 'siret' | 'nom' | 'ville'>) => {
    if (i.idSource) cles.add(i.idSource);
    const s = (i.siret ?? '').replace(/\s/g, '');
    if (s.length === 14) sirets.add(s);
    if (s.length >= 9) sirens.add(s.slice(0, 9));
    const n = sansAccents(i.nom);
    if (n) noms.set(n, [...(noms.get(n) ?? []), sansAccents(i.ville ?? '')]);
  };
  institutions.forEach(ajouter);
  const connu = (c: Pick<Candidat, 'cle' | 'siret' | 'nom' | 'ville'>) => {
    if (cles.has(c.cle)) return true;
    const s = c.siret.replace(/\s/g, '');
    if (s.length === 14 && sirets.has(s)) return true;
    if (s.length === 9 && sirens.has(s)) return true;
    const villes = noms.get(sansAccents(c.nom));
    const v = sansAccents(c.ville);
    return !!villes && (!v || villes.some((x) => !x || x === v));
  };
  return { connu, ajouter: (c: Candidat) => ajouter({ idSource: c.cle, siret: c.siret, nom: c.nom, ville: c.ville }) };
}

/** Regroupe les résultats de plusieurs sources : une structure trouvée deux fois n'apparaît qu'une fois. */
export function fusionner(candidats: Candidat[]): Candidat[] {
  const idx = indexDoublons([]);
  return candidats.filter((c) => { if (idx.connu(c)) return false; idx.ajouter(c); return true; });
}

/** Fiche venue d'un import Open Data. */
export const estImportee = (i: Institution) => !!i.idSource || i.tags.includes('open data');

/**
 * Fiches importées, réparties en « intactes » (rien n'y a été ajouté) et « travaillées » :
 * statut changé, ou reliées à un contact, un échange, un courrier, un événement, un appel, une liste, un projet ou une facture.
 */
export async function bilanImportees(base: BaseCompagnie = db) {
  const importees = (await base.institutions.toArray()).filter(estImportee);
  const liees = new Set<number>();
  const ajouter = (id?: number) => { if (id != null) liees.add(id); };
  for (const t of [base.contacts, base.echanges, base.courriers, base.evenements, base.appels, base.factures] as const) {
    await (t as typeof base.contacts).each((x: { institutionId?: number }) => ajouter(x.institutionId));
  }
  await base.listes.each((l) => l.institutionIds.forEach(ajouter));
  await base.projets.each((p) => (p.partenaires ?? []).forEach(ajouter));
  const travaillee = (i: Institution) => liees.has(i.id!) || i.statut !== 'À contacter';
  return { intactes: importees.filter((i) => !travaillee(i)), travaillees: importees.filter(travaillee) };
}

/** Efface des fiches par lots (la suppression part aussi sur le serveur, pour tous les appareils). */
export async function effacerInstitutions(ids: number[], base: BaseCompagnie = db, progres?: (fait: number) => void) {
  for (let k = 0; k < ids.length; k += 1000) {
    await base.institutions.bulkDelete(ids.slice(k, k + 1000));
    progres?.(Math.min(k + 1000, ids.length));
  }
}
