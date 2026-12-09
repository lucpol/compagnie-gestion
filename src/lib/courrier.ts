import type { Compagnie, Contact, Institution, Modele } from '../db';
import { formatDate, aujourdhui } from '../db';

export interface Contexte {
  contact?: Contact;
  institution?: Institution;
  compagnie: Compagnie;
  date?: string;
}

/** Les variables utilisables dans un modèle, avec leur description (affichées dans l'aide). */
export const VARIABLES: { cle: string; aide: string }[] = [
  { cle: 'formule_appel', aide: '« Madame Dupont, » ou « Madame, Monsieur, »' },
  { cle: 'formule_politesse', aide: 'Formule de fin adaptée à la civilité' },
  { cle: 'contact.civilite', aide: 'Madame / Monsieur' },
  { cle: 'contact.prenom', aide: 'Prénom du contact' },
  { cle: 'contact.nom', aide: 'Nom du contact' },
  { cle: 'contact.fonction', aide: 'Fonction (directrice, programmateur…)' },
  { cle: 'institution.nom', aide: "Nom de l'institution" },
  { cle: 'institution.ville', aide: "Ville de l'institution" },
  { cle: 'institution.adresse', aide: "Adresse postale de l'institution" },
  { cle: 'compagnie.nom', aide: 'Nom de la compagnie (Réglages)' },
  { cle: 'compagnie.signataire', aide: 'Qui signe (Réglages)' },
  { cle: 'compagnie.fonction', aide: 'Fonction du signataire' },
  { cle: 'compagnie.email', aide: 'E-mail de la compagnie' },
  { cle: 'compagnie.telephone', aide: 'Téléphone de la compagnie' },
  { cle: 'compagnie.site', aide: 'Site internet de la compagnie' },
  { cle: 'compagnie.adresse', aide: 'Adresse postale de la compagnie' },
  { cle: 'compagnie.siret', aide: 'SIRET de la compagnie' },
  { cle: 'compagnie.licence', aide: "Licence d'entrepreneur du spectacle" },
  { cle: 'date', aide: 'Date du jour en toutes lettres' },
];

export function formuleAppel(c?: Contact): string {
  if (c?.civilite && c.nom) return `${c.civilite} ${c.nom},`;
  if (c?.civilite) return `${c.civilite},`;
  return 'Madame, Monsieur,';
}

export function formulePolitesse(c?: Contact): string {
  const adresse = c?.civilite ? c.civilite : 'Madame, Monsieur';
  return `Je vous prie d'agréer, ${adresse}, l'expression de mes salutations distinguées.`;
}

export function valeurs(ctx: Contexte): Record<string, string> {
  const { contact: c, institution: i, compagnie: k } = ctx;
  return {
    formule_appel: formuleAppel(c),
    formule_politesse: formulePolitesse(c),
    'contact.civilite': c?.civilite ?? '',
    'contact.prenom': c?.prenom ?? '',
    'contact.nom': c?.nom ?? '',
    'contact.fonction': c?.fonction ?? '',
    'institution.nom': i?.nom ?? '',
    'institution.ville': i?.ville ?? '',
    'institution.adresse': i?.adresse ?? '',
    'compagnie.nom': k.nom,
    'compagnie.signataire': k.signataire,
    'compagnie.fonction': k.fonctionSignataire,
    'compagnie.email': k.email,
    'compagnie.telephone': k.telephone,
    'compagnie.site': k.siteWeb,
    'compagnie.adresse': k.adresse,
    'compagnie.siret': k.siret,
    'compagnie.licence': k.licence,
    date: formatDate(ctx.date ?? aujourdhui()),
  };
}

/**
 * Remplace les {{variables}} d'un texte. Une variable inconnue ou vide est remplacée par
 * « [à compléter : …] » pour qu'aucun trou ne passe inaperçu avant l'envoi.
 */
export function remplir(texte: string, ctx: Contexte, options: { sansDestinataire?: boolean } = {}): string {
  const v = valeurs(ctx);
  return texte.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, cle: string) => {
    const val = v[cle];
    if (val) return val;
    // Message commun (copie cachée) : les champs propres au destinataire restent simplement vides.
    if (options.sansDestinataire && /^(contact|institution)\./.test(cle)) return '';
    return `[à compléter : ${cle}]`;
  });
}

/** Les passages restant à compléter : variables vides et crochets laissés dans le modèle. */
export function aCompleter(texte: string): string[] {
  return [...texte.matchAll(/\[[^\]\n]{2,80}\]/g)].map((m) => m[0]);
}

export function genererCourrier(m: Pick<Modele, 'objet' | 'corps'>, ctx: Contexte) {
  return { objet: remplir(m.objet, ctx), corps: remplir(m.corps, ctx) };
}

export function lienMailto(email: string, objet: string, corps: string): string {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}

/** Modèles fournis au premier lancement. Les [crochets] sont à remplacer à la main. */
export const MODELES_PAR_DEFAUT: Modele[] = [
  {
    id: 1,
    titre: 'Premier contact – proposition de spectacle',
    categorie: 'Démarchage',
    objet: '{{compagnie.nom}} – proposition de [titre du spectacle] pour {{institution.nom}}',
    corps: `{{formule_appel}}

Je me permets de vous écrire au nom de {{compagnie.nom}}, la compagnie que je dirige. Nous créons [titre du spectacle], [une phrase qui dit de quoi parle la pièce et ce qui la rend singulière].

Connaissant la programmation de {{institution.nom}}, [ce qui relie le spectacle à ce lieu : public, ligne artistique, territoire], il me semble que ce spectacle pourrait y trouver sa place.

Vous trouverez ci-joint le dossier artistique ainsi que la fiche technique. [Dates de représentation ou de création à venir, possibilité de venir voir le spectacle.]

Je serais heureux de vous en parler de vive voix, au moment qui vous conviendra.

{{formule_politesse}}

{{compagnie.signataire}}
{{compagnie.fonction}}, {{compagnie.nom}}
{{compagnie.telephone}} – {{compagnie.email}}`,
  },
  {
    id: 2,
    titre: 'Relance après envoi de dossier',
    categorie: 'Démarchage',
    objet: 'Relance – [titre du spectacle], {{compagnie.nom}}',
    corps: `{{formule_appel}}

Je reviens vers vous au sujet de [titre du spectacle], dont je vous ai adressé le dossier le [date de l'envoi].

Avez-vous pu en prendre connaissance ? Je reste à votre disposition pour tout complément, et serais ravi de vous accueillir à l'une de nos prochaines représentations : [dates et lieux].

{{formule_politesse}}

{{compagnie.signataire}}
{{compagnie.nom}} – {{compagnie.telephone}}`,
  },
  {
    id: 3,
    titre: 'Demande de rendez-vous',
    categorie: 'Démarchage',
    objet: 'Demande de rendez-vous – {{compagnie.nom}}',
    corps: `{{formule_appel}}

Je souhaiterais vous rencontrer afin de vous présenter le travail de {{compagnie.nom}} et nos projets pour [saison / période].

Je serai à {{institution.ville}} [dates de disponibilité] et pourrai m'adapter à vos disponibilités, y compris pour un échange téléphonique.

{{formule_politesse}}

{{compagnie.signataire}}
{{compagnie.nom}} – {{compagnie.telephone}}`,
  },
  {
    id: 4,
    titre: 'Remerciement après rendez-vous',
    categorie: 'Suivi',
    objet: 'Merci pour notre échange – {{compagnie.nom}}',
    corps: `{{formule_appel}}

Je tenais à vous remercier pour le temps que vous m'avez accordé [le date / lors de notre rendez-vous].

Comme convenu, [ce qui a été promis : envoi du dossier, d'une captation, de dates…]. [Prochaine étape évoquée ensemble.]

Au plaisir de poursuivre cette conversation.

{{formule_politesse}}

{{compagnie.signataire}}
{{compagnie.nom}}`,
  },
  {
    id: 5,
    titre: 'Invitation à une représentation',
    categorie: 'Diffusion',
    objet: 'Invitation – [titre du spectacle] le [date]',
    corps: `{{formule_appel}}

J'ai le plaisir de vous inviter à la représentation de [titre du spectacle], le [date] à [heure], à [lieu, ville].

[Une ou deux phrases sur le spectacle.]

Deux places sont réservées à votre nom ; il suffit de me confirmer votre venue par retour de message.

{{formule_politesse}}

{{compagnie.signataire}}
{{compagnie.nom}} – {{compagnie.telephone}}`,
  },
  {
    id: 6,
    titre: 'Contrat de cession du droit d\'exploitation d\'un spectacle',
    categorie: 'Contrat',
    objet: 'Contrat de cession – [titre du spectacle] – {{institution.nom}}',
    corps: `CONTRAT DE CESSION DU DROIT D'EXPLOITATION D'UN SPECTACLE

ENTRE LES SOUSSIGNÉS :

{{compagnie.nom}}, {{compagnie.adresse}}
SIRET : {{compagnie.siret}} – Licence d'entrepreneur du spectacle : {{compagnie.licence}}
représentée par {{compagnie.signataire}}, en qualité de {{compagnie.fonction}},
ci-après dénommée « le Producteur »,

ET

{{institution.nom}}, {{institution.adresse}} {{institution.ville}}
SIRET : [SIRET de l'organisateur] – Licence : [licence de l'organisateur]
représenté(e) par [nom et qualité du signataire],
ci-après dénommé(e) « l'Organisateur ».

ARTICLE 1 – OBJET
Le Producteur cède à l'Organisateur le droit d'exploitation du spectacle [titre du spectacle], de [auteur], mis en scène par [metteur en scène], pour [nombre] représentation(s) :
[date(s) et heure(s)] – [lieu, adresse].

ARTICLE 2 – OBLIGATIONS DU PRODUCTEUR
Le Producteur fournit le spectacle entièrement monté et assume la responsabilité artistique des représentations. Il assure la rémunération, les charges sociales et fiscales de son personnel (artistes et techniciens), qu'il emploie en qualité d'employeur.

ARTICLE 3 – OBLIGATIONS DE L'ORGANISATEUR
L'Organisateur fournit le lieu de représentation en ordre de marche, conforme à la fiche technique jointe, ainsi que le personnel d'accueil et de sécurité. Il assure la billetterie, déclare les recettes et acquitte les droits d'auteur auprès de la SACD [ou : les droits d'auteur sont à la charge de …].

ARTICLE 4 – CONDITIONS FINANCIÈRES
En contrepartie, l'Organisateur verse au Producteur la somme de [montant] € HT par représentation, soit [montant total] € HT, [TVA ou mention d'exonération], sur présentation d'une facture.
S'y ajoutent les frais de transport ([montant] €), d'hébergement et de repas ([prise en charge directe / défraiement selon le barème Syndeac]).
Règlement par virement dans les [30] jours suivant la représentation.

ARTICLE 5 – ANNULATION
Le présent contrat se trouverait suspendu ou annulé de plein droit et sans indemnité en cas de force majeure. Toute annulation du fait de l'une des parties entraîne le versement à l'autre d'une indemnité égale à [pourcentage] % du prix de cession.

ARTICLE 6 – ASSURANCES
Chaque partie déclare être assurée pour sa responsabilité civile et les biens dont elle a la charge.

ARTICLE 7 – LITIGES
En cas de litige, les parties s'engagent à rechercher une solution amiable avant toute action devant les tribunaux compétents.

Fait en deux exemplaires, le {{date}}.

Pour le Producteur                                   Pour l'Organisateur
{{compagnie.signataire}}                             [nom]`,
  },
];
