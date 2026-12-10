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
  // Décembre 2026 : « vingt personnages » corrigé en « dix-huit ».
  {
    id: 20,
    titre: "Vague 1 · Département, services éducation et collèges (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Une pièce commandée par un département pour ses collèges",
    corps: "{{formule_appel}}\n\n[Une phrase sur le département : son plan de lutte contre le harcèlement, son offre d'actions éducatives pour les collèges, un appel à projets citoyenneté…]\n\n[Si la Seine-et-Marne a donné son accord : Le Conseil départemental de Seine-et-Marne nous a commandé une pièce sur le harcèlement pour ses collèges.] [Sinon : Un conseil départemental nous a commandé une pièce sur le harcèlement pour ses collèges.] Nous proposons la même formule aux vôtres.\n\nLa pièce s'appelle « #Moustiques » : quatre comédiens, vingt personnages, une enquête qui remonte le fil du harcèlement, de la cour de récréation jusqu'au travail. Elle a été créée au festival Off d'Avignon 2025, pour 20 représentations.\n\nAu collège, c'est du théâtre-forum : les comédiens jouent une scène de harcèlement, puis les élèves montent la rejouer et cherchent comment en changer la fin. En option, une représentation de la pièce. [À CONFIRMER : format, prix, classes concernées.]\n\nPourrions-nous en parler 20 minutes au téléphone ? Si vous le souhaitez, je vous envoie la captation intégrale avant notre échange. Dites-moi quel créneau vous convient dans les deux semaines qui viennent.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}\n\n[Envoi au service éducation et collèges, copie au service prévention ou jeunesse. Test A/B de l'objet : la moitié de la liste reçoit « Vos collégiens face au harcèlement : ils rejouent la scène ». Avec l'accord de la Seine-et-Marne, l'objet A devient « La Seine-et-Marne nous a commandé une pièce pour ses collèges ».]",
  },
  {
    id: 21,
    titre: "Vague 2 · B · Délégation académique EAC (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce sur le harcèlement pour vos lycées",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'académie : son plan théâtre, son appel à projets d'éducation artistique, une action repérée…]\n\n« #Moustiques » est née d'une commande du Conseil départemental de Seine-et-Marne pour du théâtre-forum en collège, puis d'une résidence d'écriture au lycée Newton de Clichy-la-Garenne [pour Versailles : dans votre académie], soutenue par la Région Île-de-France. La pièce suit le harcèlement de l'enfance au travail, sans pathos : quatre comédiens, vingt personnages, une enquête en fil rouge. Créée au Off d'Avignon 2025, elle se joue suivie d'un atelier d'écriture sur le harcèlement pour les élèves.\n\nSi elle vous semble utile aux lycées de l'académie, accepteriez-vous de la signaler à leurs référents culture ? Répondez à ce message et je vous envoie d'abord la captation intégrale et le kit enseignant, pour que vous jugiez sur pièce.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}",
  },
  {
    id: 22,
    titre: "Vague 2 · C · Lycée (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite pour le Conseil départemental de Seine-et-Marne, puis en résidence au lycée Newton de Clichy-la-Garenne. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, vingt personnages, une enquête sur une personne disparue. RFI y a vu « une pièce qui fait mouche ».\n\nNous la jouons [À CONFIRMER : dans votre établissement ou] dans une salle proche, suivie d'un atelier d'écriture où les élèves mettent leurs propres mots sur ce qu'ils ont vu. Je bâtis la tournée sur deux périodes : ce printemps, et la semaine du jeudi 4 novembre 2027, Journée nationale de lutte contre le harcèlement à l'école. L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 23,
    titre: "Vague 2 · C · Collège, atelier (#Moustiques)",
    categorie: 'Démarchage · vague 2',
    objet: "Une pièce pour parler du harcèlement en classe",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'établissement : une action contre le harcèlement repérée sur son site, son option théâtre, sa semaine de prévention…]\n\nJe vous écris pour « #Moustiques », une pièce que j'ai écrite à la demande du Conseil départemental de Seine-et-Marne pour ses collèges. Elle suit le harcèlement de la cour de récréation jusqu'au monde du travail : quatre comédiens, vingt personnages, une enquête sur une personne disparue. Elle a été créée au festival Off d'Avignon 2025.\n\nPour vos élèves, je propose un atelier d'écriture sur le harcèlement [À CONFIRMER : durée, nombre d'élèves], à partir de la pièce. [Si l'âge est validé : La représentation est possible pour les 3e.] L'offre sera réservable via ADAGE et le pass Culture (référencement en cours).\n\nRecevez la captation intégrale et le kit enseignant : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}}\n\n[Test A/B de l'objet : la moitié de la liste reçoit « Créée à Avignon, une pièce sur le harcèlement ».]",
  },
  {
    id: 33,
    titre: "Entreprise (RH, QVCT, CSE) · #Moustiques",
    categorie: "Démarchage · entreprises",
    objet: "Le harcèlement au travail, vu depuis la scène",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise : sa démarche qualité de vie au travail, son plan de prévention des risques psychosociaux, une semaine dédiée…]\n\n« #Moustiques » est une pièce de théâtre sur le harcèlement qui commence dans un couloir de collège et finit au bureau. Quatre comédiens jouent vingt personnages et montrent, sans pathos, comment on devient harceleur, pourquoi on se tait et à quel moment on aurait pu agir. Créée au Off d'Avignon 2025, elle a été saluée par RFI.\n\nPour une entreprise, nous proposons la représentation suivie d'un échange avec l'équipe artistique [À CONFIRMER : durée et format de l'échange]. Elle se joue dans une salle de réunion ou un auditorium [À CONFIRMER : conditions techniques].\n\nSeriez-vous d'accord pour un appel de 20 minutes ? Je vous envoie la captation intégrale avant.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 47,
    titre: "Entreprise · avant Préventica (#Moustiques)",
    categorie: "Démarchage · entreprises",
    objet: "Préventica : 15 minutes sur le harcèlement au travail",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise ou la personne : sa démarche de prévention des risques psychosociaux, son rôle au CSE, une action repérée…]\n\nJe serai à Préventica Paris, du 1er au 3 juin, Porte de Versailles. Si vous y venez aussi, je vous propose 15 minutes pour vous présenter « #Moustiques », une pièce de théâtre sur le harcèlement qui commence dans un couloir de collège et finit au bureau.\n\nQuatre comédiens y jouent vingt personnages. Ils montrent sans pathos comment on devient harceleur, pourquoi on se tait, et à quel moment on aurait pu agir. Créée au Off d'Avignon 2025, la pièce a été saluée par RFI. En entreprise, elle se joue suivie d'un échange avec l'équipe artistique [À CONFIRMER : format de l'échange].\n\nQuel moment du salon vous arrange ? Si vous n'y êtes pas, un appel de 20 minutes fera aussi bien l'affaire.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}\n\n[Pour Préventica Montpellier (28-30 septembre, Pérols), adapter la première phrase. Vérifier les dates sur le site du salon avant l'envoi.]",
  },
  {
    id: 48,
    titre: "Entreprise · semaine de la QVCT, DRH (#Moustiques)",
    categorie: "Démarchage · entreprises",
    objet: "Et si la prévention passait par le théâtre ?",
    corps: "{{formule_appel}}\n\n[Une phrase sur l'entreprise : son accord ou sa démarche QVCT, son plan de prévention, une action prévue pour la semaine de la QVCT…]\n\nÀ l'approche de la semaine pour la qualité de vie et des conditions de travail [À CONFIRMER : dates 2027], je vous propose une autre façon d'ouvrir la discussion sur le harcèlement : une pièce de théâtre, jouée dans vos locaux, puis un échange avec vos équipes.\n\n« #Moustiques » suit le harcèlement de l'école jusqu'au travail. Quatre comédiens, vingt personnages : les spectateurs y reconnaissent des situations vécues, sans être montrés du doigt. Créée au festival Off d'Avignon 2025, la pièce a été saluée par RFI : « une pièce qui fait mouche ».\n\nPourrions-nous en parler 20 minutes au téléphone ? Je vous envoie la captation intégrale avant, pour que vous jugiez sur pièce. [Si la semaine est trop proche : la même proposition vaut pour un séminaire, une journée sécurité ou la rentrée.]\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  // Décembre 2026 : lien de la bande-annonce du site à la place de « [lien du teaser] » ; « vingt rôles » corrigé.
  {
    id: 24,
    titre: "Vague 1 · Relance J+7, département (#Moustiques)",
    categorie: "Démarchage · vague 1",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe me permets de revenir vers vous avec le teaser de « #Moustiques » : [lien du teaser].\n\nUne scène, pour le ton. Dans un couloir de collège, Léo bloque Tom : « C'est partout ma place ici. » En théâtre-forum, c'est ce moment que les élèves reprennent, pour trouver où quelqu'un aurait pu intervenir.\n\nJe reste disponible pour un appel de 20 minutes, à l'heure qui vous arrange. [Élu·e : si le sujet relève de vos services, dites-moi simplement à qui m'adresser.]\n\n{{compagnie.signataire}}",
  },
  {
    id: 27,
    titre: "Vague 2 · Relance J+7, établissements et délégations (#Moustiques)",
    categorie: "Démarchage · vague 2",
    objet: "Re : [objet du premier mail]",
    corps: "{{formule_appel}}\n\nJe vous laisse le teaser de « #Moustiques », pour vous faire une idée : [lien du teaser].\n\nEt une réplique, pour le ton. Dans un couloir de collège, Léo bloque Tom : « C'est partout ma place ici. » Plus tard, la scène se rembobine pour retrouver le moment où quelqu'un aurait pu intervenir. C'est ce moment que l'atelier d'écriture fait reprendre aux élèves.\n\n[Établissements : La captation intégrale et le kit enseignant sont ici : {{compagnie.site}}/pro/moustiques.html?objet=captation#demande] [Délégations : Un mot en réponse et je vous envoie la captation.]\n\n{{compagnie.signataire}}",
  },
  {
    id: 31,
    titre: "Scène ou théâtre · #Moustiques",
    categorie: "Démarchage · scènes et villes",
    objet: "#Moustiques, créé au Off 2025, pour votre saison",
    corps: "{{formule_appel}}\n\n[Une phrase sur le lieu : sa ligne de programmation, un spectacle de la saison qui parle du même public, son action culturelle…]\n\n« #Moustiques » est une enquête théâtrale sur le harcèlement : une personne a disparu, et quatre comédiens, dans vingt rôles, remontent le fil de la cour de récréation jusqu'au bureau. La mise en scène emprunte au cinéma, avec ses retours en arrière et ses arrêts sur image. Créée au Off d'Avignon 2025 (20 représentations), la pièce a été saluée par RFI : « une pièce qui fait mouche, prend à la gorge et nous fait respirer ».\n\nElle peut se jouer en soirée tout public et, le même jour, en séance pour les lycéens, avec un atelier d'écriture en classe.\n\nTeaser et dossier : {{compagnie.site}}/spectacles/moustiques.html\n\nSi elle a sa place dans votre saison [saison], répondez à ce message : je vous envoie la captation intégrale et les conditions.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
  {
    id: 35,
    titre: "Professionnel venu voir #Moustiques à Avignon 2025",
    categorie: "Démarchage · réseau",
    objet: "#Moustiques, après Avignon : la tournée 2027",
    corps: "{{formule_appel}}\n\nVous étiez à l'Espace Alya en juillet 2025 pour voir « #Moustiques » [date si connue]. Merci encore d'être venu.\n\nDepuis, la pièce part en tournée. Je construis le calendrier 2027-2028 en groupant les dates par région, pour limiter les frais de route des lieux qui l'accueillent.\n\nPour vous remettre la pièce en tête, voici le teaser : [lien du teaser]. La captation intégrale est disponible sur demande.\n\nEst-ce qu'une date chez vous est envisageable ? Un mot en réponse et je vous fais une proposition.\n\nBien cordialement,\n\n{{compagnie.signataire}}\nAuteur et metteur en scène, {{compagnie.nom}}\n{{compagnie.telephone}} · {{compagnie.email}}",
  },
];
