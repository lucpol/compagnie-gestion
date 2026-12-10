import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';

/** Réglages du site public (textes communs à toutes les pages), gardés dans les réglages sous la clé « site ». */
export interface SiteReglages {
  /** Petite ligne au-dessus du titre de l'accueil (catégorie et publics). */
  surtitre?: string;
  /** Grande phrase de la page d'accueil. */
  accroche: string;
  /** Paragraphe sous l'accroche. */
  introduction: string;
  /** Chemins par public sur l'accueil, un par ligne : titre | texte | page | libellé du lien. */
  publics?: string;
  /** Photo de l'accueil : fichier ou lien | crédit. */
  photoAccueil: string;
  /** Présentation de la compagnie (page « La compagnie »). Vide : celle de la charte. */
  presentation: string;
  /** Biographie de l'auteur. */
  auteur: string;
  /** Actions culturelles, une par ligne : titre | description. */
  actionsCulturelles: string;
  /** Texte de la page pour les établissements scolaires. */
  scolaires: string;
  /** Partenaires et soutiens de la compagnie, séparés par des virgules. */
  partenaires: string;
  /** Contact presse (nom, e-mail, téléphone). */
  contactPresse: string;
  /** Nom de domaine du site (sans https://), pour le plan du site et les liens. */
  domaine: string;
  /** Adresse qui reçoit les demandes du formulaire. */
  adresseFormulaire: string;
  /** Hébergeur cité dans les mentions légales. */
  hebergeur: string;
  /** Version de test : affiche en jaune ce qui reste à compléter. */
  brouillon: boolean;
  /** Date de la dernière publication (ISO). */
  publieLe?: string;
}

export const SITE_DEFAUT: SiteReglages = {
  surtitre: 'Compagnie de théâtre pour les scènes, les écoles, les associations et les entreprises',
  accroche: 'Deux pièces pour parler du harcèlement et de l\'autisme, au théâtre comme en classe',
  introduction:
    'La Compagnie Mauteurs fait tourner les pièces de Benjamin Oppert. « #Moustiques », enquête sur le harcèlement, a été créée au Off d\'Avignon 2025. « Je rêvais d\'un autre monde », fable sur l\'autisme, a été accueillie depuis 2022 par une quinzaine de villes et d\'associations.',
  publics:
    'Vous programmez une saison | Théâtre, ville ou festival : deux spectacles déjà joués et salués par la presse, et la captation intégrale sur demande. | pro.html | Ouvrir l\'espace programmateurs\n' +
    'Vous dirigez un collège ou un lycée | « #Moustiques » se joue pour les lycéens, suivie d\'un atelier d\'écriture sur le harcèlement. « Je rêvais d\'un autre monde » est étudié en classe. | etablissements-scolaires.html | Organiser une séance scolaire\n' +
    'Vous accompagnez des personnes handicapées | « Je rêvais d\'un autre monde » a été programmé avec l\'ADAPEI des Landes, l\'APEI Moselle, l\'ADAPEI 63 et d\'autres associations, souvent avec leur ville. | spectacles/je-revais-d-un-autre-monde.html | Découvrir la pièce\n' +
    'Vous êtes une entreprise ou une collectivité employeuse | « #Moustiques » suit le harcèlement jusqu\'au bureau. La représentation peut être suivie d\'un échange avec l\'équipe. | contact.html | Demander une proposition',
  photoAccueil: 'moustiques-lutte.jpg | Mona Le Thanh',
  presentation:
    'Association professionnelle créée en 2023, la Compagnie Mauteurs s\'inscrit dans une démarche citoyenne : sensibiliser tous les publics à de grandes causes par la création, la production et la diffusion de spectacles.\n\nSa première réalisation, « Je rêvais d\'un autre monde », tourne depuis trois ans et traite du handicap, de l\'autisme et de la différence. « #Moustiques », enquête théâtrale sur le harcèlement, a été créée au festival Off d\'Avignon 2025.',
  auteur:
    'Benjamin Oppert, auteur et metteur en scène, voit ses pièces montées par une dizaine de metteurs en scène en France et en Afrique. Ses textes sont travaillés dans les Instituts français de Londres, de Larissa et des Balkans, et dans de nombreux collèges et lycées. « Je rêvais d\'un autre monde » est édité à L\'Avant-Scène Théâtre.',
  actionsCulturelles:
    'Atelier d\'écriture sur le harcèlement | En classe, après « #Moustiques » : les élèves mettent leurs propres mots sur ce qu\'ils ont vu.\n' +
    'Théâtre-forum pour les collectivités | Autour de « #Moustiques » : les participants rejouent une scène et cherchent ensemble comment en changer la fin. C\'est la forme de la commande du Conseil départemental de Seine-et-Marne.\n' +
    'Ateliers d\'écriture et de théâtre | Pour élèves, adultes et familles : écrire et jouer à partir des thèmes des spectacles.\n' +
    'Rencontres et bords de scène | Échange avec l\'équipe artistique après chaque représentation.\n' +
    'Résidences en établissement scolaire | Sur le modèle de la résidence au lycée Newton de Clichy (Région Île-de-France).\n' +
    'Journées de sensibilisation à l\'autisme | Autour du 2 avril et de la semaine du handicap, avec les associations partenaires.',
  scolaires:
    '« #Moustiques » est née d\'une commande du Conseil départemental de Seine-et-Marne pour ses collèges, puis d\'une résidence d\'écriture au lycée Newton de Clichy-la-Garenne. La pièce traite aussi du harcèlement sexuel et au travail : nous la proposons d\'abord aux lycées, en représentation suivie d\'un atelier d\'écriture sur le harcèlement. Pour les collèges, l\'atelier d\'écriture, et la représentation selon l\'âge des élèves.\n\n« Je rêvais d\'un autre monde » est édité à L\'Avant-Scène Théâtre et étudié au collège, au lycée, en hypokhâgne et en institut régional du travail social. Benjamin Oppert peut intervenir en classe avant la représentation pour un atelier d\'écriture sur la différence.\n\nCes offres seront réservables via ADAGE et la part collective du pass Culture (référencement en cours).',
  partenaires: 'Région Île-de-France, Spedidam, Association Traits d\'Union, Théâtre Le Hublot, Fonds Émergence & création du Festival Off Avignon, Fondation ANAIS, ADAPEI des Landes',
  contactPresse: 'Julien Wagner, attaché de presse',
  domaine: 'mauteurs.fr',
  adresseFormulaire: '/api/demande',
  hebergeur: 'Fly.io, Inc., 321 N Clark St, Suite 2550, Chicago, IL 60654, États-Unis (serveurs à Paris)',
  brouillon: true,
};

/** Textes par défaut des versions précédentes : s'ils sont restés tels quels dans les réglages, le nouveau texte les remplace. */
const ANCIENS_DEFAUTS: Partial<Record<keyof SiteReglages, string[]>> = {
  photoAccueil: ['moustiques-3.jpg | [crédit photo à confirmer]', 'moustiques-lutte.jpg | Photo : Mona Le Thanh'],
  accroche: ['Un théâtre citoyen, qui fait entendre ce qu\'on tait'],
  introduction: ['La Compagnie Mauteurs crée et fait tourner des pièces de Benjamin Oppert sur le harcèlement, l\'autisme et la différence. Pour les théâtres, les collèges et lycées, les collectivités, les associations et les entreprises.'],
  publics: ['Vous programmez une saison | Théâtre, ville ou festival : deux spectacles déjà joués et salués par la presse, et la captation intégrale sur demande. | pro.html | Ouvrir l\'espace programmateurs\n' +
    'Vous dirigez un collège ou un lycée | « #Moustiques » est née d\'une commande pour les collèges et se prolonge par un atelier de théâtre-forum. « Je rêvais d\'un autre monde » est étudié en classe. | etablissements-scolaires.html | Organiser une séance scolaire\n' +
    'Vous accompagnez des personnes handicapées | « Je rêvais d\'un autre monde » a été programmé avec l\'ADAPEI des Landes, l\'APEI Moselle, l\'ADAPEI 63 et d\'autres associations, souvent avec leur ville. | spectacles/je-revais-d-un-autre-monde.html | Découvrir la pièce\n' +
    'Vous êtes une entreprise ou une collectivité employeuse | « #Moustiques » suit le harcèlement jusqu\'au bureau. La représentation peut être suivie d\'un échange avec l\'équipe. | contact.html | Demander une proposition'],
  actionsCulturelles: ['Théâtre-forum sur le harcèlement | En collège et lycée, autour de #Moustiques : les élèves rejouent des situations et cherchent ensemble comment en sortir. Né d\'une commande du Conseil départemental de Seine-et-Marne.\n' +
    'Ateliers d\'écriture et de théâtre | Pour élèves, adultes et familles : écrire et jouer à partir des thèmes des spectacles.\n' +
    'Rencontres et bords de scène | Échange avec l\'équipe artistique après chaque représentation.\n' +
    'Résidences en établissement scolaire | Sur le modèle de la résidence au lycée Newton de Clichy (Région Île-de-France).\n' +
    'Journées de sensibilisation à l\'autisme | Autour du 2 avril et de la semaine du handicap, avec les associations partenaires.'],
  scolaires: ['« #Moustiques » est née d\'une commande du Conseil départemental de Seine-et-Marne pour du théâtre-forum en collège, puis d\'une résidence d\'écriture au lycée Newton de Clichy-la-Garenne. La pièce traite aussi du harcèlement sexuel et au travail : nous la proposons d\'abord aux lycées, et aux collèges sous forme d\'atelier de théâtre-forum, où les élèves rejouent une scène pour en changer la fin.\n\n« Je rêvais d\'un autre monde » est édité à L\'Avant-Scène Théâtre et étudié au collège, au lycée, en hypokhâgne et en institut régional du travail social. Benjamin Oppert peut intervenir en classe avant la représentation pour un atelier d\'écriture sur la différence.', 'Les deux spectacles se jouent en salle comme dans les établissements, sur des plateaux modestes. « Je rêvais d\'un autre monde » est au programme d\'élèves de collèges, lycées, hypokhâgne et instituts de travail social. « #Moustiques » s\'adresse aux élèves dès 10 ans et peut être suivi d\'un atelier de théâtre-forum.\n\nLes séances peuvent être financées par la part collective du pass Culture (via ADAGE).'],
};

/** Réglages enregistrés complétés par les valeurs par défaut ; un ancien texte par défaut laissé tel quel prend le nouveau. */
export function avecDefauts(enregistres: Partial<SiteReglages> = {}): SiteReglages {
  const r = { ...SITE_DEFAUT, ...enregistres };
  for (const [cle, anciens] of Object.entries(ANCIENS_DEFAUTS) as [keyof SiteReglages, string[]][]) {
    if (anciens.includes(String(r[cle]))) (r as unknown as Record<string, unknown>)[cle] = SITE_DEFAUT[cle];
  }
  return r;
}

export function useSiteReglages(): SiteReglages {
  return useLiveQuery(async () => avecDefauts(((await db.reglages.get('site'))?.valeur as Partial<SiteReglages>) ?? {}), [], SITE_DEFAUT);
}

export const enregistrerSiteReglages = (s: SiteReglages) => db.reglages.put({ cle: 'site', valeur: s });
