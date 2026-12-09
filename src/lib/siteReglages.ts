import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';

/** Réglages du site public (textes communs à toutes les pages), gardés dans les réglages sous la clé « site ». */
export interface SiteReglages {
  /** Grande phrase de la page d'accueil. */
  accroche: string;
  /** Paragraphe sous l'accroche. */
  introduction: string;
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
  accroche: 'Un théâtre citoyen, qui fait entendre ce qu\'on tait',
  introduction:
    'La Compagnie Mauteurs crée et fait tourner des pièces de Benjamin Oppert sur le harcèlement, l\'autisme et la différence. Pour les théâtres, les collèges et lycées, les collectivités, les associations et les entreprises.',
  photoAccueil: 'moustiques-3.jpg | [crédit photo à confirmer]',
  presentation:
    'Association professionnelle créée en 2023, la Compagnie Mauteurs s\'inscrit dans une démarche citoyenne : sensibiliser tous les publics à de grandes causes par la création, la production et la diffusion de spectacles.\n\nSa première réalisation, « Je rêvais d\'un autre monde », tourne depuis trois ans et traite du handicap, de l\'autisme et de la différence. « #Moustiques », enquête théâtrale sur le harcèlement, a été créée au festival Off d\'Avignon 2025.',
  auteur:
    'Benjamin Oppert, auteur et metteur en scène, voit ses pièces montées par une dizaine de metteurs en scène en France et en Afrique. Ses textes sont travaillés dans les Instituts français de Londres, de Larissa et des Balkans, et dans de nombreux collèges et lycées. « Je rêvais d\'un autre monde » est édité à L\'Avant-Scène Théâtre.',
  actionsCulturelles:
    'Théâtre-forum sur le harcèlement | En collège et lycée, autour de #Moustiques : les élèves rejouent des situations et cherchent ensemble comment en sortir. Né d\'une commande du Conseil départemental de Seine-et-Marne.\n' +
    'Ateliers d\'écriture et de théâtre | Pour élèves, adultes et familles : écrire et jouer à partir des thèmes des spectacles.\n' +
    'Rencontres et bords de scène | Échange avec l\'équipe artistique après chaque représentation.\n' +
    'Résidences en établissement scolaire | Sur le modèle de la résidence au lycée Newton de Clichy (Région Île-de-France).\n' +
    'Journées de sensibilisation à l\'autisme | Autour du 2 avril et de la semaine du handicap, avec les associations partenaires.',
  scolaires:
    'Les deux spectacles se jouent en salle comme dans les établissements, sur des plateaux modestes. « Je rêvais d\'un autre monde » est au programme d\'élèves de collèges, lycées, hypokhâgne et instituts de travail social. « #Moustiques » s\'adresse aux élèves dès 10 ans et peut être suivi d\'un atelier de théâtre-forum.\n\nLes séances peuvent être financées par la part collective du pass Culture (via ADAGE).',
  partenaires: 'Région Île-de-France, Spedidam, Association Traits d\'Union, Théâtre Le Hublot, Fonds Émergence & création du Festival Off Avignon, Fondation ANAIS, ADAPEI des Landes',
  contactPresse: 'Julien Wagner, attaché de presse',
  domaine: 'mauteurs.fr',
  adresseFormulaire: '/api/demande',
  hebergeur: 'Fly.io, Inc., 321 N Clark St, Suite 2550, Chicago, IL 60654, États-Unis (serveurs à Paris)',
  brouillon: true,
};

export function useSiteReglages(): SiteReglages {
  return useLiveQuery(async () => ({ ...SITE_DEFAUT, ...(((await db.reglages.get('site'))?.valeur as Partial<SiteReglages>) ?? {}) }), [], SITE_DEFAUT);
}

export const enregistrerSiteReglages = (s: SiteReglages) => db.reglages.put({ cle: 'site', valeur: s });
