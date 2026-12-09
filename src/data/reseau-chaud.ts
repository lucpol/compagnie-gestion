import type { Institution, Statut } from '../db';

/**
 * Réseau chaud de « Je rêvais d'un autre monde » : structures citées dans le dossier de présentation V29
 * (« Le spectacle a été programmé par… » et soutiens), plus le Département de Seine-et-Marne (commande de « Moustiques »).
 * Coordonnées à compléter : le dossier ne donne que les noms.
 */
type Fiche = Pick<Institution, 'nom' | 'type' | 'ville'> & { codeDepartement?: string; statut: Statut; role: string };

const ville = (nom: string, v: string, dep: string, role = 'Ville ayant programmé « Je rêvais d\'un autre monde »'): Fiche =>
  ({ nom, type: 'Collectivité (mairie, département, région)', ville: v, codeDepartement: dep, statut: 'Programmé', role });
const asso = (nom: string, v = '', dep?: string, role = 'Association partenaire de « Je rêvais d\'un autre monde »'): Fiche =>
  ({ nom, type: 'Autre', ville: v, codeDepartement: dep, statut: 'Intéressé', role });
const fondation = (nom: string): Fiche =>
  ({ nom, type: 'Fondation / mécène', ville: '', statut: 'Intéressé', role: 'Soutien de « Je rêvais d\'un autre monde »' });

export const RESEAU_CHAUD: Fiche[] = [
  ville('Ville de Mantes-la-Jolie', 'Mantes-la-Jolie', '78'),
  ville('Ville de Saint-Pierre-du-Mont', 'Saint-Pierre-du-Mont', '40'),
  ville('Ville de Courtry', 'Courtry', '77'),
  ville('Ville d\'Évry-Courcouronnes', 'Évry-Courcouronnes', '91'),
  ville('Ville de Trélon', 'Trélon', '59'),
  ville('Ville de Thionville', 'Thionville', '57', 'Ville (et CCAS) ayant programmé « Je rêvais d\'un autre monde » avec l\'APEI Moselle'),
  ville('Ville de Calais', 'Calais', '62'),
  ville('Ville de Clermont-Ferrand', 'Clermont-Ferrand', '63'),
  ville('Ville de Saint-Omer', 'Saint-Omer', '62'),
  ville('Ville de Saint-Jean-de-Braye', 'Saint-Jean-de-Braye', '45'),
  ville('Ville de Dourdan', 'Dourdan', '91'),
  ville('Ville de Pau', 'Pau', '64'),
  ville('Conseil départemental de la Somme', 'Amiens', '80', 'Partenaire de la représentation avec l\'ADAPEI 80'),
  ville('Conseil départemental de Seine-et-Marne', 'Melun', '77', 'Commanditaire de « Moustiques » (théâtre-forum dans les collèges)'),
  { nom: 'Théâtre Les Prairiales', type: 'Théâtre municipal', ville: 'Épernon', codeDepartement: '28', statut: 'Programmé', role: 'Théâtre ayant programmé « Je rêvais d\'un autre monde »' },
  asso('ADAPEI des Landes', '', '40'),
  asso('ADAPEI 80', '', '80'),
  asso('APEI Moselle', '', '57'),
  asso('AFAPEI du Calaisis', 'Calais', '62'),
  asso('Traits d\'Union', '', '59'),
  asso('ADAPEI 63', '', '63'),
  asso('AFIPH'),
  asso('Emautis', 'Saint-Omer', '62'),
  asso('La Vie Active', '', '62'),
  asso('APEI de Saint-Omer', 'Saint-Omer', '62'),
  asso('AIDAPHI', '', '45'),
  asso('IADES', '', '91'),
  asso('Adapei des Pyrénées-Atlantiques', '', '64'),
  asso('APEI d\'Arras', 'Arras', '62'),
  asso('APEI de Montreuil'),
  asso('APEI des 2 vallées'),
  asso('ALSEA'),
  asso('Autisme et Familles Hauts-de-France'),
  asso('ALGEEI', '', '47'),
  fondation('Fondation ANAIS'),
  fondation('Fondation Savart'),
  fondation('Fondation Delta Plus'),
];

export const TAG_RESEAU_CHAUD = 'réseau chaud';
