import { nouvellePiece, type Piece } from '../db';

/**
 * Les deux spectacles de la compagnie Mauteurs, repris des dossiers de présentation
 * (#Moustiques 2026, Je rêvais d'un autre monde V29). Ajoutés au catalogue par le bouton du Catalogue.
 * Ce qui n'est pas dans les dossiers (durée de Je rêvais, fiche technique précise, SACD) reste à compléter.
 */
export const PIECES_MAUTEURS: Piece[] = [
  nouvellePiece({
    titre: '#Moustiques',
    auteur: 'Benjamin Oppert',
    anneeEcriture: '',
    genre: 'Enquête théâtrale sur le harcèlement',
    public: 'Tout public, dès 10 ans (scolaires : collèges et lycées)',
    dureeMinutes: 70,
    nbInterpretes: 4,
    statut: 'Disponible en diffusion',
    surLeSite: true,
    univers: { dominante: '#489890', accent: '#f4c32e' },
    accroche: "Une personne a disparu. A-t-elle été effacée, ou s'est-elle fait disparaître ? Vingt personnages, joués par quatre comédiens, remontent le fil du harcèlement, de la cour de récréation au monde du travail.",
    theme: "le harcèlement, de l'école au travail",
    ageMin: 10,
    citations:
      "L'art de raconter le monde ! Une pièce qui fait mouche, prend à la gorge et nous fait respirer, entre espoir et humour ! (RFI)\n" +
      'Rythme soutenu avec brio et justesse ! Des scènes inspirées des méthodes du cinéma ! (Movifax)\n' +
      'Texte percutant qui interroge avec justesse et nuance les rouages de la violence. Bouleversant et nécessaire ! (Avignon-et-moi.fr)',
    photos:
      'moustiques-3.jpg | [crédit à confirmer]\nmoustiques-1.jpg | [crédit à confirmer]\nmoustiques-2.jpg | [crédit à confirmer]\n' +
      'moustiques-4.jpg | [crédit à confirmer]\nmoustiques-5.jpg | [crédit à confirmer]\nmoustiques-affiche.jpg | [crédit à confirmer]',
    ateliers:
      "Ateliers d'écriture et de théâtre sur le harcèlement, pour élèves, adultes et familles, et théâtre-forum en collège et lycée : les participants rejouent des situations et cherchent ensemble comment en sortir.",
    soutiens: "Région Île-de-France, Spedidam, Association Traits d'Union, Théâtre Le Hublot, Fonds Émergence & création du Festival Off Avignon",
    resume:
      "Vingt personnages, joués par quatre comédiens, se croisent dans des intrigues entremêlées avec une enquête en fil rouge : une personne a disparu. A-t-elle été effacée ou s'est-elle fait disparaître ?\n\n" +
      "La pièce aborde tous les types de harcèlement (physique, moral, verbal, sexuel, cyberharcèlement), de l'enfance au monde du travail. Elle pose le débat sans pathos ni manichéisme : comment devient-on harceleur ? Pourquoi se fait-on harceler ? Entre messages de fond et respirations humoristiques, elle ouvre des chemins pour dépasser collectivement un traumatisme.\n\n" +
      "Née d'une commande d'écriture du Conseil départemental de Seine-et-Marne (théâtre-forum en collèges), prolongée par une résidence au lycée Newton de Clichy-la-Garenne (Région Île-de-France). Créée au festival Off d'Avignon 2025, en tournée depuis.",
    distribution:
      'Texte et mise en scène : Benjamin Oppert\n' +
      'Avec : Magali Faure, Géraldine Moreau-Geoffrey, Günther Vanseveren, Olivier Troyon\n' +
      'Assistants à la mise en scène : Charlotte Lehodey, Kilian Cailliez\n' +
      'Décor : Mona Le Thanh\n' +
      'Musique : Vanseveren, Echoberyl, Fluid Ghost, Yukazu\n' +
      'Régie et création lumières : Johanna Legrand\n' +
      'Relations presse : Julien Wagner',
    ficheTechnique:
      "Scénographie légère, adaptable aux salles des fêtes, théâtres et établissements scolaires. Lumières et musiques créées pour le spectacle (régie : Johanna Legrand). Objets récurrents d'une scène à l'autre.\n" +
      'À compléter : dimensions minimales du plateau, temps de montage et de démontage, besoins lumière et son.',
    notes:
      'Presse :\n' +
      "« L'art de raconter le monde ! Une pièce qui fait mouche, prend à la gorge et nous fait respirer, entre espoir et humour ! » (RFI)\n" +
      '« Rythme soutenu avec brio et justesse ! Des scènes inspirées des méthodes du cinéma ! » (Movifax)\n' +
      '« Enquête théâtrale, texte percutant qui interroge avec justesse et nuance les rouages de la violence. Bouleversant et nécessaire ! » (Avignon-et-moi.fr)\n\n' +
      'Soutiens : Association Traits d\'Union, Théâtre Le Hublot, Spedidam, Région Île-de-France, fonds Émergence & création du festival Off Avignon.\n' +
      'Ateliers proposés : écriture et/ou théâtre sur le harcèlement (adultes, scolaires, familles).\n' +
      "Accroche de l'affiche : « Quand les piqûres du harcèlement deviennent des blessures, balance ton silence ! »\n" +
      'À vérifier : durée (1 h 10) et âge (dès 10 ans) repris de la fiche du Off Avignon 2025, année d\'écriture.',
  }),
  nouvellePiece({
    titre: "Je rêvais d'un autre monde",
    auteur: 'Benjamin Oppert',
    anneeEcriture: '',
    genre: 'Farce sociale surréaliste',
    public: 'Tout public, scolaires (collèges, lycées)',
    dureeMinutes: '',
    nbInterpretes: 3,
    statut: 'Disponible en diffusion',
    surLeSite: true,
    univers: { dominante: '#2f84b3', accent: '#f1803c' },
    accroche: "Dans une société au bord du précipice, deux autistes sont propulsés à la tête du gouvernement. Une farce sociale et surréaliste pour changer le regard sur l'autisme et la différence.",
    theme: "l'autisme, le handicap et la différence",
    citations:
      'Écriture à la Ionesco, décor à la Dalí ! (Le Point)\n' +
      'Surréaliste, humoristique, onirique ! (Sud Ouest)\n' +
      'Éblouissant, bouleversant ! (La Montagne)\n' +
      "Une farce sociale d'un burlesque grinçant, qui a de la verve, de la drôlerie, une force de frappe ! (Gilles Costaz)",
    photos: 'je-revais-1.jpg | [crédit à confirmer]\nje-revais-affiche.jpg | [crédit à confirmer]',
    ateliers: "Rencontres avec l'équipe après les représentations, journées de sensibilisation à l'autisme (2 avril, semaine du handicap) avec les associations partenaires.",
    soutiens: 'Fondation ANAIS, Fondation Savart, Fondation Delta Plus, ADAPEI des Landes, ADAPEI des Pyrénées-Atlantiques, ADAPEI 63, APEI d\'Arras, APEI de Montreuil-sur-Mer, APEI des 2 vallées, ALSEA, Autisme et Familles Hauts-de-France, ALGEEI, La Vie Active',
    resume:
      "Dans une société au bord du précipice, deux autistes sont propulsés à la tête d'un gouvernement. Comment réagira le Peuple ? Quelles vont être ses relations avec deux autistes ? Arriveront-ils à se comprendre ? Et l'amour dans tout ça ?\n\n" +
      "Une pièce pleine d'inventivité et d'humour pour mettre en avant les thèmes de la différence, du handicap et de l'autisme, dans un objectif de partage avec le grand public.\n\n" +
      "Texte édité à L'Avant-Scène Théâtre, au programme d'élèves de collèges, lycées, hypokhâgne et Instituts régionaux du travail social. Création le 7 janvier 2022 à l'Espace Robert Jacobsen de Courtry (77).",
    distribution:
      'Texte et mise en scène : Benjamin Oppert\n' +
      'Assistante à la mise en scène : Thaïs Herbreteau\n' +
      'Avec : Magali Faure (Zenitha), Sébastien Durand (Doubist), Aurélien Charle (Pop)\n' +
      "Mise en scène en collaboration avec une psychologue clinicienne spécialiste de l'autisme",
    ficheTechnique:
      "Une seule scène, pas de changement de décor. Décor construit : un bunker au bord d'une falaise (« des fenêtres comme des yeux, des portes comme des oreilles »).\n" +
      'À compléter : dimensions du décor et du plateau, temps de montage et de démontage, besoins lumière et son.',
    notes:
      'Presse :\n' +
      '« Écriture à la Ionesco, décor à la Dalí ! » ; « Il fait terriblement écho au film Don\'t look up ! » (Baudouin Eschapasse, Le Point)\n' +
      '« Surréaliste, humoristique, onirique ! » (Sud Ouest)\n' +
      '« Éblouissant, bouleversant ! » ; « Des performances poignantes ! » ; « Une mise en scène originale ! » (La Montagne)\n' +
      '« Une farce sociale d\'un burlesque grinçant, qui a de la verve, de la drôlerie, une force de frappe ! » (Gilles Costaz)\n' +
      '« Dans ce fourmillement de clivages et de faux semblants, Benjamin Oppert a bon goût ! » (Jean Talabot)\n\n' +
      "Soutiens : Fondation ANAIS, Fondation Savart, ADAPEI des Landes, ADAPEI des Pyrénées-Atlantiques, Groupement des APEI d'Arras et de Montreuil-sur-Mer, APEI d'Arras, APEI de Montreuil-sur-Mer, APEI des 2 vallées, ALSEA, Autisme et Familles Hauts-de-France, ALGEEI, Fondation Delta Plus, ADAPEI 63, La Vie Active.\n\n" +
      "Déjà programmé par : Mantes-la-Jolie (78), Saint-Pierre-du-Mont (40) avec l'ADAPEI des Landes, Courtry (77), Évry-Courcouronnes (91), ADAPEI 80 avec le Département de la Somme, APEI Moselle avec Thionville (57), AFAPEI du Calaisis avec Calais (62), Traits d'Union (59), ADAPEI 63 avec Clermont-Ferrand, AFIPH (58), Théâtre Les Prairiales à Épernon, Emautis avec Saint-Omer (62), AIDAPHI avec Saint-Jean-de-Braye (45), IADES avec Dourdan (91), Adapei des Pyrénées-Atlantiques avec Pau.\n\n" +
      'À vérifier : durée, année d\'écriture, dépôt SACD (texte édité à L\'Avant-Scène Théâtre).',
  }),
];

const cle = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

const CHAMPS_SITE = ['accroche', 'theme', 'ageMin', 'citations', 'photos', 'ateliers', 'soutiens'] as const;

/**
 * Pour les pièces de Mauteurs déjà au catalogue : les champs du site encore vides, à remplir d'après les dossiers.
 * Ne remplace jamais ce qui a été saisi.
 */
export function complementsSite(catalogue: Piece[]): { id: number; changements: Partial<Piece> }[] {
  const res: { id: number; changements: Partial<Piece> }[] = [];
  for (const p of catalogue) {
    const modele = PIECES_MAUTEURS.find((m) => cle(m.titre) === cle(p.titre));
    if (!modele || p.id == null) continue;
    const changements: Partial<Piece> = {};
    for (const c of CHAMPS_SITE) if ((p[c] === undefined || p[c] === '') && modele[c] !== undefined && modele[c] !== '') (changements as Record<string, unknown>)[c] = modele[c];
    if (Object.keys(changements).length) res.push({ id: p.id, changements });
  }
  return res;
}

/** Pièces de Mauteurs pas encore présentes au catalogue (comparaison sur le titre, sans accents ni #). */
export const piecesManquantes = (catalogue: Pick<Piece, 'titre'>[]) => {
  const presentes = new Set(catalogue.map((p) => cle(p.titre)));
  return PIECES_MAUTEURS.filter((p) => !presentes.has(cle(p.titre)));
};
