import type { Modele } from '../db';

/**
 * Versions précédentes des modèles par défaut. Un modèle resté identique à l'une d'elles
 * (jamais retouché à la main) est remplacé par sa nouvelle version au lancement.
 * Décembre 2026 : la vague 1 vise d'abord les départements ; écoles et délégations passent en vague 2.
 */
export const ANCIENS_MODELES: Modele[] = [
  {
    id: 20,
    titre: "Vague 1 · A · Département (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Une pièce commandée par un département",
    corps: "{{formule_appel}}\n\n[Une phrase sur le département : son plan de prévention du harcèlement, son catalogue d'actions pour les collèges…]\n\nLe Conseil départemental de Seine-et-Marne m'a commandé une pièce sur le harcèlement, pour du théâtre-forum dans ses collèges. C'est devenu « #Moustiques » : quatre comédiens, vingt personnages, une enquête qui remonte le fil du harcèlement, de la cour de récréation au travail. Elle a été créée au festival Off d'Avignon 2025, pour 20 représentations.\n\nPour vos collèges, je propose l'atelier de théâtre-forum : les élèves rejouent une scène et cherchent comment en changer la fin. Pour les lycées, la représentation suivie de l'atelier.\n\nPourrions-nous en parler 20 minutes au téléphone, pour voir ce qui s'accorde avec vos dispositifs ? Je vous envoie la captation intégrale avant notre échange. Dites-moi simplement quel créneau vous convient dans les deux semaines qui viennent.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}",
  },
  {
    id: 21,
    titre: "Vague 1 · B · Délégation académique EAC (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Une pièce sur le harcèlement pour vos lycées",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'académie : son plan théâtre, son appel à projets d'éducation artistique, une action repérée…]\n\n« #Moustiques » est née d'une commande du Conseil départemental de Seine-et-Marne pour du théâtre-forum en collège, puis d'une résidence d'écriture au lycée Newton de Clichy-la-Garenne [pour Versailles : dans votre académie], soutenue par la Région Île-de-France. La pièce suit le harcèlement de l'enfance au travail, sans pathos : quatre comédiens, vingt personnages, une enquête en fil rouge. Créée au Off d'Avignon 2025, elle se joue suivie d'un atelier d'écriture sur le harcèlement pour les élèves.\n\nSi elle vous semble utile aux lycées de l'académie, accepteriez-vous de la signaler à leurs référents culture ? Répondez à ce message et je vous envoie d'abord la captation intégrale et le kit enseignant, pour que vous jugiez sur pièce.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}",
  },
  {
    id: 22,
    titre: "Vague 1 · C · Lycée (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite pour le Conseil départemental de Seine-et-Marne, puis en résidence au lycée Newton de Clichy-la-Garenne. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, vingt personnages, une enquête sur une personne disparue. RFI y a vu « une pièce qui fait mouche ».\n\nNous la jouons [À CONFIRMER : dans votre établissement ou] dans une salle proche, suivie d'un atelier d'écriture où les élèves mettent leurs propres mots sur ce qu'ils ont vu. Je bâtis la tournée sur deux périodes : ce printemps, et la semaine du jeudi 4 novembre 2027, Journée nationale de lutte contre le harcèlement à l'école. L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 23,
    titre: "Vague 1 · C · Collège, atelier (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite à la demande du Conseil départemental de Seine-et-Marne pour ses collèges. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, vingt personnages, une enquête sur une personne disparue. Elle a été créée au festival Off d'Avignon 2025.\n\nPour vos élèves, je propose un atelier d'écriture sur le harcèlement [À CONFIRMER : durée, nombre d'élèves], à partir de la pièce. [Si l'âge est validé : La représentation est possible pour les 3e.] L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 24,
    titre: "Vague 1 · Relance J+7 (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe vous laisse le teaser de « #Moustiques », pour vous faire une idée : [lien du teaser].\n\nEt une réplique, pour le ton. Dans un couloir de collège, Léo bloque Tom : « C'est partout ma place ici. » Plus tard, la scène se rembobine pour retrouver le moment où quelqu'un aurait pu intervenir. [Établissements : C'est ce moment que l'atelier d'écriture fait reprendre aux élèves.] [Départements : C'est ce moment que les élèves rejouent en théâtre-forum.]\n\n[Établissements : La captation intégrale et le kit enseignant sont ici : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande] [Départements : Je reste disponible pour un appel de 20 minutes.] [Délégations : Un mot en réponse et je vous envoie la captation.]\n\n{{compagnie.signataire}}",
  },
  {
    id: 25,
    titre: "Vague 1 · Relance J+21, dernier message (#Moustiques)",
    categorie: 'Démarchage · vague 1',
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nUne proposition concrète, et ce sera mon dernier message sur « #Moustiques ». [Si la compagnie joue près de chez vous : Nous serons dans le [département] le [date] et le [date] ; une séance chez vous peut s'y ajouter sans frais de route supplémentaires.] [Sinon : Pour deux séances le même jour, le tarif passe à [tarif dégressif], de quoi accueillir deux niveaux.] [Départements : un tarif pour une série de séances dans plusieurs collèges.]\n\nSi l'une de ces options vous intéresse, la captation et le kit enseignant sont ici : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande. Et si je ne m'adresse pas à la bonne personne, dites-moi à qui écrire : je vous en serais reconnaissant.\n\n{{compagnie.signataire}}",
  },
];
