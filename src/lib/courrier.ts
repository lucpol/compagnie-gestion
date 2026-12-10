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
  {
    id: 20,
    titre: "Vague 1 · Département, services éducation et collèges (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Une pièce commandée par un département pour ses collèges",
    corps: "{{formule_appel}}\n\n[Une phrase sur le département : son plan de lutte contre le harcèlement, son offre d'actions éducatives pour les collèges, un appel à projets citoyenneté…]\n\n[Si la Seine-et-Marne a donné son accord : Le Conseil départemental de Seine-et-Marne nous a commandé une pièce sur le harcèlement pour ses collèges.] [Sinon : Un conseil départemental nous a commandé une pièce sur le harcèlement pour ses collèges.] Nous proposons la même formule aux vôtres.\n\nLa pièce s'appelle « #Moustiques » : quatre comédiens, dix-huit personnages, une enquête qui remonte le fil du harcèlement, de la cour de récréation jusqu'au travail. Elle a été créée au festival Off d'Avignon 2025, pour 20 représentations.\n\nAu collège, c'est du théâtre-forum : les comédiens jouent une scène de harcèlement, puis les élèves montent la rejouer et cherchent comment en changer la fin. En option, une représentation de la pièce. [À CONFIRMER : format, prix, classes concernées.]\n\nPourrions-nous en parler 20 minutes au téléphone ? Si vous le souhaitez, je vous envoie la captation intégrale avant notre échange. Dites-moi quel créneau vous convient dans les deux semaines qui viennent.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}\n\n[Envoi au service éducation et collèges, copie au service prévention ou jeunesse. Test A/B de l'objet : la moitié de la liste reçoit « Vos collégiens face au harcèlement : ils rejouent la scène ». Avec l'accord de la Seine-et-Marne, l'objet A devient « La Seine-et-Marne nous a commandé une pièce pour ses collèges ».]",
  },
  {
    id: 21,
    titre: "Vague 2 · B · Délégation académique EAC (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce sur le harcèlement pour vos lycées",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'académie : son plan théâtre, son appel à projets d'éducation artistique, une action repérée…]\n\n« #Moustiques » est née d'une commande du Conseil départemental de Seine-et-Marne pour du théâtre-forum en collège, puis d'une résidence d'écriture au lycée Newton de Clichy-la-Garenne [pour Versailles : dans votre académie], soutenue par la Région Île-de-France. La pièce suit le harcèlement de l'enfance au travail, sans pathos : quatre comédiens, dix-huit personnages, une enquête en fil rouge. Créée au Off d'Avignon 2025, elle se joue suivie d'un atelier d'écriture sur le harcèlement pour les élèves.\n\nSi elle vous semble utile aux lycées de l'académie, accepteriez-vous de la signaler à leurs référents culture ? Répondez à ce message et je vous envoie d'abord la captation intégrale et le kit enseignant, pour que vous jugiez sur pièce.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}",
  },
  {
    id: 22,
    titre: "Vague 2 · C · Lycée (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite pour le Conseil départemental de Seine-et-Marne, puis en résidence au lycée Newton de Clichy-la-Garenne. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, dix-huit personnages, une enquête sur une personne disparue. RFI y a vu « une pièce qui fait mouche ».\n\nNous la jouons [À CONFIRMER : dans votre établissement ou] dans une salle proche, suivie d'un atelier d'écriture où les élèves mettent leurs propres mots sur ce qu'ils ont vu. Je bâtis la tournée sur deux périodes : ce printemps, et la semaine du jeudi 4 novembre 2027, Journée nationale de lutte contre le harcèlement à l'école. L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 23,
    titre: "Vague 2 · C · Collège, atelier (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite à la demande du Conseil départemental de Seine-et-Marne pour ses collèges. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, dix-huit personnages, une enquête sur une personne disparue. Elle a été créée au festival Off d'Avignon 2025.\n\nPour vos élèves, je propose un atelier d'écriture sur le harcèlement [À CONFIRMER : durée, nombre d'élèves], à partir de la pièce. [Si l'âge est validé : La représentation est possible pour les 3e.] L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 24,
    titre: "Vague 1 · Relance J+7, département (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe me permets de revenir vers vous avec la bande-annonce de « #Moustiques » : {{compagnie.site}}/spectacles/moustiques.html#bande-annonce.\n\nUne scène, pour le ton. Dans un couloir de collège, Léo bloque Tom : « C'est partout ma place ici. » En théâtre-forum, c'est ce moment que les élèves reprennent, pour trouver où quelqu'un aurait pu intervenir.\n\nJe reste disponible pour un appel de 20 minutes, à l'heure qui vous arrange. [Élu·e : si le sujet relève de vos services, dites-moi simplement à qui m'adresser.]\n\n{{compagnie.signataire}}",
  },
  {
    id: 25,
    titre: "Vague 1 · Relance J+21, département, dernier message (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nUne proposition concrète, et ce sera mon dernier message sur « #Moustiques ». Pour une série de séances de théâtre-forum dans plusieurs collèges du département, nous proposons [À FOURNIR : tarif pour une série de séances]. [Si une date est prévue près de chez vous : Nous jouerons à [lieu] le [date] ; vos équipes y sont invitées.]\n\nSi je ne m'adresse pas à la bonne personne, dites-moi à qui écrire : je vous en serais reconnaissant.\n\n{{compagnie.signataire}}",
  },
  {
    id: 26,
    titre: "Vague 1 · Option · Département, élu·e éducation et collèges (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Le harcèlement au collège, mis en jeu par les élèves",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'engagement de l'élu·e ou du département : un plan voté, une prise de parole, une action menée dans les collèges…]\n\nJe suis l'auteur et le metteur en scène de « #Moustiques », une pièce sur le harcèlement qu'[un conseil départemental / avec son accord : le Conseil départemental de Seine-et-Marne] nous a commandée pour du théâtre-forum dans ses collèges. Les élèves y rejouent les scènes et cherchent eux-mêmes le moment où l'on aurait pu arrêter l'engrenage. Créée au festival Off d'Avignon 2025, la pièce a été saluée par RFI : « une pièce qui fait mouche ».\n\nJe serais heureux de vous présenter ce dispositif, ou de le présenter aux services qui suivent les collèges, pour voir s'il peut servir la politique de prévention du département. [Si une date est prévue : Je vous invite aussi à la représentation du [date], à [lieu].]\n\nJe vous prie d'agréer, [Madame la Vice-présidente / Monsieur le Vice-président], l'expression de ma haute considération.\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 27,
    titre: "Vague 2 · Relance J+7, établissements et délégations (#Moustiques)",
    categorie: "Démarchage · vague 2",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe vous laisse la bande-annonce de « #Moustiques », pour vous faire une idée : {{compagnie.site}}/spectacles/moustiques.html#bande-annonce.\n\nEt une réplique, pour le ton. Dans un couloir de collège, Léo bloque Tom : « C'est partout ma place ici. » Plus tard, la scène se rembobine pour retrouver le moment où quelqu'un aurait pu intervenir. C'est ce moment que l'atelier d'écriture fait reprendre aux élèves.\n\n[Établissements : La captation intégrale et le kit enseignant sont ici : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande] [Délégations : Un mot en réponse et je vous envoie la captation.]\n\n{{compagnie.signataire}}",
  },
  {
    id: 28,
    titre: "Vague 2 · Relance J+21, établissements, dernier message (#Moustiques)",
    categorie: "Démarchage · vague 2",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nUne proposition concrète, et ce sera mon dernier message sur « #Moustiques ». [Si la compagnie joue près de chez vous : Nous serons dans le [département] le [date] et le [date] ; une séance chez vous peut s'y ajouter sans frais de route supplémentaires.] [Sinon : Pour deux séances le même jour, le tarif passe à [tarif dégressif], de quoi accueillir deux niveaux.]\n\nSi l'une de ces options vous intéresse, la captation et le kit enseignant sont ici : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande. Et si je ne m'adresse pas à la bonne personne, dites-moi à qui écrire : je vous en serais reconnaissant.\n\n{{compagnie.signataire}}",
  },
  {
    id: 30,
    titre: "Handicap et médico-social · Je rêvais d'un autre monde",
    categorie: "Démarchage · handicap",
    objet: "Deux autistes au gouvernement : une pièce pour vos publics",
    corps: "{{formule_appel}}\n\n[Une phrase sur la structure : son projet associatif, une journée ou une action de sensibilisation repérée, ses établissements…]\n\nJe vous écris pour « Je rêvais d'un autre monde », une pièce que j'ai écrite et mise en scène : un pays au bord du précipice confie son gouvernement à deux autistes, Zenitha et Doubist. C'est une farce surréaliste et drôle, travaillée avec une psychologue clinicienne spécialiste de l'autisme. Le texte est édité à L'Avant-Scène Théâtre.\n\nDepuis 2022, la pièce a souvent été accueillie par une association du handicap avec sa ville : l'ADAPEI des Landes à Saint-Pierre-du-Mont, l'ADAPEI 63 à Clermont-Ferrand, l'APEI Moselle à Thionville, l'AFAPEI du Calaisis à Calais. [Autour du 2 avril, Journée mondiale de sensibilisation à l'autisme, si la période s'y prête.]\n\nSi une représentation pour vos familles, vos équipes et le public de votre ville vous intéresse, répondez à ce message : je vous envoie la captation intégrale et une proposition.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 31,
    titre: "Scène ou théâtre · #Moustiques",
    categorie: "Démarchage · scènes et villes",
    objet: "#Moustiques, créé au Off 2025, pour votre saison",
    corps: "{{formule_appel}}\n\n[Une phrase sur le lieu : sa ligne de programmation, un spectacle de la saison qui parle du même public, son action culturelle…]\n\n« #Moustiques » est une enquête théâtrale sur le harcèlement : une personne a disparu, et deux comédiennes et deux comédiens, dans dix-huit rôles, remontent le fil de la cour de récréation jusqu'au bureau. La mise en scène emprunte au cinéma, avec ses retours en arrière et ses arrêts sur image. Créée au Off d'Avignon 2025 (20 représentations), la pièce a été saluée par RFI : « une pièce qui fait mouche, prend à la gorge et nous fait respirer ».\n\nElle peut se jouer en soirée tout public et, le même jour, en séance pour les lycéens, avec un atelier d'écriture en classe.\n\nBande-annonce et dossier : {{compagnie.site}}/spectacles/moustiques.html#bande-annonce\n\nSi elle a sa place dans votre saison [saison], répondez à ce message : je vous envoie la captation intégrale et les conditions.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 32,
    titre: "Ville et association du handicap · Je rêvais d'un autre monde",
    categorie: "Démarchage · scènes et villes",
    objet: "Une date à monter avec une association de votre ville",
    corps: "{{formule_appel}}\n\n[Une phrase sur la ville : sa saison culturelle, sa politique handicap, une association locale repérée (ADAPEI, APEI…)…]\n\n« Je rêvais d'un autre monde » raconte un pays au bord du précipice qui confie son gouvernement à deux autistes. Le Point a écrit : « Écriture à la Ionesco, décor à la Dalí ». La pièce tourne depuis 2022, et souvent sur le même modèle : une ville l'accueille avec l'association du handicap de son territoire, qui fait venir familles, professionnels et bénévoles. C'est ainsi qu'elle a été jouée à Calais, Thionville, Clermont-Ferrand ou Saint-Pierre-du-Mont.\n\n[Si une association locale est identifiée : Je pense à [nom de l'association] pour vous accompagner.]\n\nPour voir la pièce et recevoir une proposition, un mot en réponse suffit : je vous envoie la captation intégrale.\n\nPrésentation : {{compagnie.site}}/spectacles/je-revais-d-un-autre-monde.html\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 33,
    titre: "Entreprise (RH, QVCT, CSE) · #Moustiques",
    categorie: "Démarchage · entreprises",
    objet: "Le harcèlement au travail, vu depuis la scène",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise : sa démarche qualité de vie au travail, son plan de prévention des risques psychosociaux, une semaine dédiée…]\n\n« #Moustiques » est une pièce de théâtre sur le harcèlement qui commence dans un couloir de collège et finit au bureau. Quatre comédiens jouent dix-huit personnages et montrent, sans pathos, comment on devient harceleur, pourquoi on se tait et à quel moment on aurait pu agir. Créée au Off d'Avignon 2025, elle a été saluée par RFI.\n\nPour une entreprise, nous proposons la représentation suivie d'un échange avec l'équipe artistique [À CONFIRMER : durée et format de l'échange]. Elle se joue dans une salle de réunion ou un auditorium [À CONFIRMER : conditions techniques].\n\nSeriez-vous d'accord pour un appel de 20 minutes ? Je vous envoie la captation intégrale avant.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 34,
    titre: "Lieu qui a déjà accueilli une pièce · reprise ou nouvelle pièce",
    categorie: "Démarchage · réseau",
    objet: "Après [titre], une nouvelle pièce pour {{institution.nom}}",
    corps: "{{formule_appel}}\n\nVous avez accueilli « [titre de la pièce déjà jouée] » le [date]. [Un souvenir précis de cette date : la salle, un échange avec le public, un retour reçu.]\n\nDepuis, j'ai créé « #Moustiques », une enquête théâtrale sur le harcèlement, de la cour de récréation au bureau, jouée 20 fois au Off d'Avignon 2025. [Ou : « Je rêvais d'un autre monde » continue de tourner, et une reprise chez vous est possible.]\n\nJe prépare la saison 2027-2028. Est-ce que l'une de ces deux pièces pourrait vous intéresser ? Je vous envoie la captation sur simple réponse.\n\nEt si un ou une collègue d'une autre ville pouvait être intéressé, je vous serais reconnaissant de me donner son nom.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 35,
    titre: "Professionnel venu voir #Moustiques à Avignon 2025",
    categorie: "Démarchage · réseau",
    objet: "#Moustiques, après Avignon : la tournée 2027",
    corps: "{{formule_appel}}\n\nVous étiez à l'Espace Alya en juillet 2025 pour voir « #Moustiques » [date si connue]. Merci encore d'être venu.\n\nDepuis, la pièce part en tournée. Je construis le calendrier 2027-2028 en groupant les dates par région, pour limiter les frais de route des lieux qui l'accueillent.\n\nPour vous remettre la pièce en tête, voici la bande-annonce : {{compagnie.site}}/spectacles/moustiques.html#bande-annonce. La captation intégrale est disponible sur demande.\n\nEst-ce qu'une date chez vous est envisageable ? Un mot en réponse et je vous fais une proposition.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 36,
    titre: "Réponse à une demande reçue par le site",
    categorie: "Devis et contrats",
    objet: "Votre demande pour [titre] · {{compagnie.nom}}",
    corps: "{{formule_appel}}\n\nMerci pour votre message au sujet de « [titre] » [pour période / public indiqué].\n\nComme demandé, voici :\n- la captation intégrale (lien privé, merci de ne pas le diffuser) : [lien de la captation]\n- la fiche technique : [lien ou pièce jointe]\n- [le devis pour la date envisagée / une première estimation, à affiner selon la date et le lieu]\n\nPour vous faire une proposition précise, il me manque [jauge, nombre de séances, lieu exact, contraintes horaires].\n\nJe peux aussi vous appeler : quel moment vous convient ?\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 37,
    titre: "Envoi du devis",
    categorie: "Devis et contrats",
    objet: "Devis [numéro] · [titre] à {{institution.nom}}",
    corps: "{{formule_appel}}\n\nVous trouverez ci-joint le devis [numéro] pour « [titre] » le [date] à {{institution.ville}}.\n\nIl comprend [la cession de la représentation / deux séances le même jour / la représentation et l'atelier]. Les défraiements (transport, repas, hébergement) y sont détaillés. {{compagnie.nom}} n'est pas assujettie à la TVA (article 293 B du CGI).\n\nLe devis est valable jusqu'au [date]. Dès votre accord, je vous envoie le contrat de cession.\n\nJe reste à votre disposition pour l'ajuster.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 38,
    titre: "Envoi du contrat de cession",
    categorie: "Devis et contrats",
    objet: "Contrat de cession · [titre] le [date]",
    corps: "{{formule_appel}}\n\nMerci pour votre accord. Voici le contrat de cession pour « [titre] » le [date] à [lieu], en deux exemplaires.\n\nPouvez-vous me renvoyer un exemplaire signé avant le [date] ? [Signature électronique acceptée.]\n\nPour préparer l'accueil, j'aurai besoin du nom et des coordonnées de votre régisseur ou régisseuse : nous lui enverrons la fiche technique pour caler le montage.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 39,
    titre: "Confirmation de date et feuille de route",
    categorie: "Suivi de date",
    objet: "Feuille de route · [titre] le [date]",
    corps: "{{formule_appel}}\n\nTout est prêt pour « [titre] » le [date] à [lieu]. Voici la feuille de route de l'équipe :\n\n- Arrivée de l'équipe : [heure]\n- Montage : de [heure] à [heure], avec [nom du régisseur ou de la régisseuse]\n- Représentation : [heure] · durée [durée]\n- [Atelier ou rencontre : heure, salle, nombre de participants]\n- Démontage et départ : [heure]\n- Équipe présente : [nombre] personnes ; repas : [prévus par vous / à notre charge] ; hébergement : [lieu]\n- Contact sur place le jour J : [nom, téléphone]\n\nMerci de me signaler tout changement. Nous avons hâte de jouer chez vous.\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
  {
    id: 40,
    titre: "Remerciement après représentation et demande de témoignage",
    categorie: "Suivi de date",
    objet: "Merci pour l'accueil de [titre]",
    corps: "{{formule_appel}}\n\nMerci pour l'accueil d'hier à [lieu]. [Un détail vrai de la soirée : une réaction de la salle, une question au bord de scène, un mot d'un spectateur.]\n\nJ'ai une demande : accepteriez-vous d'écrire deux ou trois phrases sur ce que la représentation a apporté à votre public ? Avec votre accord, je les citerais avec votre nom et votre fonction dans nos dossiers et sur le site. Rien de plus qu'une réponse à ce mail.\n\nEt si vous pensez à un collègue d'une autre structure qui pourrait accueillir la pièce, son nom m'aiderait beaucoup.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 41,
    titre: "Relance de facture",
    categorie: "Relances",
    objet: "Facture [numéro] · [titre] du [date]",
    corps: "{{formule_appel}}\n\nJe me permets de revenir vers vous au sujet de la facture [numéro] du [date d'émission], d'un montant de [montant] €, pour « [titre] » le [date de la représentation].\n\nSauf erreur de ma part, elle reste à régler. La revoici en pièce jointe, avec nos coordonnées bancaires.\n\nSi le paiement est déjà parti, merci de ne pas tenir compte de ce message. Si un document vous manque pour le traiter (bon de commande, numéro d'engagement, dépôt sur Chorus Pro), dites-le-moi et je vous l'envoie.\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
  {
    id: 42,
    titre: "Réponse à un refus · garder le lien",
    categorie: "Démarchage · réponses",
    objet: "Re : [objet]",
    corps: "{{formule_appel}}\n\nMerci d'avoir pris le temps de me répondre, c'est précieux.\n\nJe comprends que [la pièce / la période] ne correspond pas à vos projets [raison donnée, si elle l'a été]. Puis-je vous recontacter pour la saison suivante, ou quand [l'autre pièce / une nouvelle création] sera prête ?\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
  {
    id: 43,
    titre: "Invitation des professionnels à une représentation",
    categorie: "Invitations et nouvelles",
    objet: "Invitation · [titre] le [date] à [ville]",
    corps: "{{formule_appel}}\n\n« [titre] » se joue le [date] à [heure], à [lieu, ville]. Je serais heureux de vous y accueillir pour voir la pièce en salle, avec son public.\n\n[Une phrase sur la pièce, adaptée au destinataire.]\n\nDeux places sont réservées à votre nom. Il suffit de me confirmer votre venue par retour de message. Je vous présenterai l'équipe à l'issue de la représentation.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 44,
    titre: "Presse locale avant une date",
    categorie: "Presse",
    objet: "[titre] le [date] à [ville] : invitation presse",
    corps: "{{formule_appel}}\n\n« [titre] » sera joué le [date] à [lieu, ville]. [Une phrase sur l'angle local : la structure qui accueille, l'association partenaire, les élèves présents, une date liée à une journée nationale.]\n\n[Pour #Moustiques : une enquête théâtrale sur le harcèlement, de l'école au travail, créée au Off d'Avignon 2025 et saluée par RFI.] [Pour Je rêvais : deux autistes à la tête d'un pays au bord du précipice ; une farce surréaliste éditée à L'Avant-Scène Théâtre, saluée par Le Point.]\n\nJe vous propose deux places pour la représentation, une rencontre avec moi ou avec l'équipe, et des photos libres de droits [À CONFIRMER : crédits photo].\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 45,
    titre: "Demande de soutien à une fondation",
    categorie: "Subventions",
    objet: "Demande de soutien · [titre] · {{compagnie.nom}}",
    corps: "{{formule_appel}}\n\n[Une phrase sur la fondation : son appel à projets, ses priorités (handicap, inclusion, prévention, jeunesse…) et ce qui relie le projet à elles.]\n\n{{compagnie.nom}} est une association loi 1901, titulaire de la licence d'entrepreneur de spectacles {{compagnie.licence}}. Nous sollicitons votre soutien pour [le projet : une série de représentations, des ateliers en classe, une tournée dans des établissements…].\n\nCe que le soutien permettrait : [nombre de représentations ou d'ateliers, publics touchés, territoire, période].\n\n[Preuve adaptée : pour Je rêvais, le soutien déjà apporté par la Fondation ANAIS, la Fondation Savart, la Fondation Delta Plus et une dizaine d'associations du handicap ; pour #Moustiques, la commande du Département de Seine-et-Marne et la résidence soutenue par la Région Île-de-France.]\n\nLe dossier complet et le budget sont joints. Je peux vous présenter le projet de vive voix.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 46,
    titre: "Vœux et saison aux contacts",
    categorie: "Invitations et nouvelles",
    objet: "Les spectacles de {{compagnie.nom}} en [année]",
    corps: "{{formule_appel}}\n\n[Une phrase personnelle si vous connaissez la personne.]\n\nVoici où en sont nos deux spectacles pour [année] :\n- « #Moustiques », enquête théâtrale sur le harcèlement : [dates ou nouvelles marquantes].\n- « Je rêvais d'un autre monde », fable sur l'autisme : [dates ou nouvelles marquantes].\n\n[Une nouveauté : un atelier, une captation, une reprise, un texte édité.]\n\nToutes les dates sont sur le site : {{compagnie.site}}\n\nJe vous souhaite une belle année [année].\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}\n\n[Si vous ne souhaitez plus recevoir ces nouvelles, répondez simplement « stop ».]",
  },
  {
    id: 47,
    titre: "Entreprise · avant Préventica (#Moustiques)",
    categorie: "Démarchage · entreprises",
    objet: "Préventica : 15 minutes sur le harcèlement au travail",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise ou la personne : sa démarche de prévention des risques psychosociaux, son rôle au CSE, une action repérée…]\n\nJe serai à Préventica Paris, du 1er au 3 juin, Porte de Versailles. Si vous y venez aussi, je vous propose 15 minutes pour vous présenter « #Moustiques », une pièce de théâtre sur le harcèlement qui commence dans un couloir de collège et finit au bureau.\n\nQuatre comédiens y jouent dix-huit personnages. Ils montrent sans pathos comment on devient harceleur, pourquoi on se tait, et à quel moment on aurait pu agir. Créée au Off d'Avignon 2025, la pièce a été saluée par RFI. En entreprise, elle se joue suivie d'un échange avec l'équipe artistique [À CONFIRMER : format de l'échange].\n\nQuel moment du salon vous arrange ? Si vous n'y êtes pas, un appel de 20 minutes fera aussi bien l'affaire.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}\n\n[Pour Préventica Montpellier (28-30 septembre, Pérols), adapter la première phrase. Vérifier les dates sur le site du salon avant l'envoi.]",
  },
  {
    id: 48,
    titre: "Entreprise · semaine de la QVCT, DRH (#Moustiques)",
    categorie: "Démarchage · entreprises",
    objet: "Et si la prévention passait par le théâtre ?",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise : son accord ou sa démarche QVCT, son plan de prévention, une action prévue pour la semaine de la QVCT…]\n\nÀ l'approche de la semaine pour la qualité de vie et des conditions de travail [À CONFIRMER : dates 2027], je vous propose une autre façon d'ouvrir la discussion sur le harcèlement : une pièce de théâtre, jouée dans vos locaux, puis un échange avec vos équipes.\n\n« #Moustiques » suit le harcèlement de l'école jusqu'au travail. Quatre comédiens, dix-huit personnages : les spectateurs y reconnaissent des situations vécues, sans être montrés du doigt. Créée au festival Off d'Avignon 2025, la pièce a été saluée par RFI : « une pièce qui fait mouche ».\n\nPourrions-nous en parler 20 minutes au téléphone ? Je vous envoie la captation intégrale avant, pour que vous jugiez sur pièce. [Si la semaine est trop proche : la même proposition vaut pour un séminaire, une journée sécurité ou la rentrée.]\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 49,
    titre: "Médico-social · autour du 2 avril (Je rêvais d'un autre monde)",
    categorie: "Démarchage · handicap",
    objet: "2 avril : une pièce drôle et juste sur l'autisme",
    corps: "{{formule_appel}}\n\n[Une phrase sur la structure : ce qu'elle organise pour la Journée mondiale de sensibilisation à l'autisme, ses établissements, ses familles…]\n\nPour le 2 avril, Journée mondiale de sensibilisation à l'autisme, je vous propose « Je rêvais d'un autre monde ». Dans cette farce, un pays au bord du précipice confie son gouvernement à deux autistes, Zenitha et Doubist. On rit beaucoup, et on regarde l'autisme autrement. La pièce a été travaillée avec une psychologue clinicienne spécialiste de l'autisme, et le texte est édité à L'Avant-Scène Théâtre.\n\nDepuis 2022, plusieurs associations l'ont accueillie avec leur ville, pour leurs familles, leurs équipes et le grand public : l'ADAPEI des Landes, l'ADAPEI 63, l'APEI Moselle, l'AFAPEI du Calaisis.\n\nUne date autour du 2 avril est-elle encore possible chez vous ? Sinon, gardons la piste pour la journée de l'an prochain, ou pour la semaine pour l'emploi des personnes handicapées en novembre. Un mot en réponse et je vous envoie la captation intégrale.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 50,
    titre: "Sortie propre · dernier message, piste en veille",
    categorie: "Relances",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe ne vous relance plus au sujet de « [titre] » : je ne veux pas encombrer votre boîte.\n\nSi le sujet revient un jour, tout est ici : [lien vers la page pro de la pièce]. Et si une autre personne de votre structure s'en occupe, son nom m'aiderait beaucoup.\n\nBelle continuation,\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
  {
    id: 51,
    titre: "Relance · devis envoyé, sans réponse",
    categorie: "Relances",
    objet: "Re : devis pour « [titre] »",
    corps: "{{formule_appel}}\n\nJe reviens vers vous au sujet du devis pour « [titre] », envoyé le [date de l'envoi].\n\nS'il faut changer quelque chose (nombre de séances, date, conditions techniques), dites-le-moi : nous pouvons l'adapter à votre budget. Et si la décision dépend d'une autre personne, je peux lui écrire directement.\n\nUn appel de dix minutes suffit souvent pour avancer. Quel moment vous arrange ?\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
  {
    id: 52,
    titre: "Relance · après un premier intérêt",
    categorie: "Relances",
    objet: "Re : « [titre] » chez {{institution.nom}}",
    corps: "{{formule_appel}}\n\nVous m'aviez dit votre intérêt pour « [titre] » et je ne voudrais pas laisser filer l'idée.\n\nPour avancer, il me manque deux choses : la période qui vous conviendrait et le public visé. Avec ça, je vous envoie une proposition chiffrée dans la semaine.\n\nJe peux aussi vous appeler, si c'est plus simple : dites-moi quand.\n\n{{compagnie.signataire}}\n{{compagnie.nom}} · {{compagnie.telephone}}",
  },
];
