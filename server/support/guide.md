# Guide d'utilisateur de l'outil Mauteurs (version de base du chat d'aide)

L'outil de gestion de la compagnie Mauteurs rassemble le carnet d'adresses, le démarchage, les pièces et les ventes, les finances, la vie de l'association, l'image et le site. C'est une application web, installable sur téléphone et ordinateur, qui fonctionne aussi sans connexion.

## Se repérer

- Le menu de gauche (sur ordinateur) a 7 catégories : Accueil, Carnet d'adresses, Démarchage, Pièces et ventes, Finances, Association, Image et site. Réglages est en bas.
- Chaque catégorie a ses sous-onglets en haut de la page.
- Sur téléphone, la barre du bas donne Accueil, Carnet, Démarchage, Finances et « Plus » (toutes les catégories).
- Recherche rapide d'un onglet : Ctrl K (ou Cmd K sur Mac), puis taper son nom.
- Installer l'outil : dans le navigateur, menu « Installer l'application » ou « Ajouter à l'écran d'accueil ».

## Comptes, connexion et synchronisation

- Chaque personne a son compte. Au premier accès, le mot de passe provisoire doit être remplacé (8 caractères minimum). Après 5 essais faux, la connexion est bloquée 10 minutes. La session dure 30 jours.
- Changer son mot de passe ou se déconnecter : [Réglages](#/reglages), partie « Mon compte ».
- Les données sont partagées entre les comptes et recopiées sur chaque appareil. La synchronisation se fait toutes les 20 secondes et après chaque modification ; l'état s'affiche en bas du menu. Si deux personnes modifient la même fiche en même temps, la dernière modification envoyée l'emporte.
- Hors connexion, on peut continuer à travailler : tout part au serveur au retour de la connexion.

## Accueil (/)

[Accueil](#/) montre les relances en retard ou à venir, les dossiers de financement à déposer bientôt, les obligations de l'association, tout ce qui arrive dans les deux prochaines semaines, où en est le démarchage et les derniers échanges. Un bouton « ✓ Fait » marque une obligation comme faite.

## Tableaux de bord (/pilotage)

[Tableaux de bord](#/pilotage) : indicateurs composables (institutions contactées, taux de réponse, programmations, envois par mois, représentations, dossiers de financement, facturation…). On ajoute des indicateurs depuis la liste, on les réordonne avec ↑ ↓, et on peut produire un PDF.

## Agenda (/agenda)

[Agenda](#/agenda) : calendrier du mois avec les dates (représentations, répétitions, résidences…), les dates limites de financement, les tâches et jalons des projets et les relances. Flèches ‹ › pour changer de mois. Cliquer un jour pour voir son détail. Ajouter une date : bouton « + Nouvelle date », remplir la fiche puis Enregistrer.

## Carnet d'adresses

### Institutions (/institutions)

- [Institutions](#/institutions) : théâtres, scènes, festivals, collectivités, établissements scolaires, financeurs… avec type, ville, département, région, statut, priorité, étiquettes et notes.
- Statuts du démarchage : À contacter → Contacté → En discussion → Intéressé → Programmé, ou Refusé, En sommeil.
- Rechercher et filtrer (types à cocher, statuts, départements). « retirer les filtres » remet tout à zéro.
- Le bouton Liste / Carte bascule vers la [carte](#/carte) : départements numérotés, Île-de-France agrandie, cases Étranger et Outre-mer ; un clic sur un département montre ses institutions.
- Cocher des institutions permet de les envoyer vers l'[Envoi groupé](#/envoi) ou de les « Ajouter aux cibles ».
- Fiche d'une institution : coordonnées, SIRET (bouton « Chercher » pour reprendre SIRET, adresse et code NAF depuis l'annuaire des entreprises), contacts, historique des échanges, projets, dates et financements, courriers. En bas, le conseil d'approche (voir Cibles). Enregistrer / Supprimer en haut.
- Ajouter une institution : bouton « + Nouvelle institution » sur la page Institutions, remplir, Enregistrer. Un contact s'ajoute depuis la fiche (« + Contact ») ou par « + Nouveau contact » dans Contacts.

### Contacts (/contacts)

[Contacts](#/contacts) : les personnes, rattachées à une institution, avec civilité (pour les formules de politesse), e-mail, téléphone, fonction. Pour chaque e-mail, l'outil demande son origine (communiquée, publiée, reconstituée) et sa source (règles RGPD). « ⛔ Ne plus solliciter » inscrit la personne sur la liste d'opposition.

### Échanges (/echanges)

[Échanges](#/echanges) (« + Noter un échange ») : l'historique de chaque relation (e-mail, appel, rendez-vous…), avec la prochaine action et une date de relance. Les relances apparaissent sur l'accueil et dans l'agenda. « Pas de relance » retire la date.

## Démarchage

### Cibles (/cibles)

[Cibles](#/cibles) : les institutions ciblées, contactées ou analysées. Le « conseil d'approche » (sur la fiche d'une institution ou depuis Cibles) demande à l'assistant une note d'intérêt pour chaque pièce, l'angle, la personne à viser, le moment, les financements possibles, la prochaine étape et un brouillon de mail. On peut ajouter une précision puis « Refaire l'approche ». Chaque analyse est gardée (onglet « Toutes les analyses »). Le tri par intérêt classe une liste d'institutions par probabilité d'intérêt.

### Listes de diffusion (/listes)

- [Listes de diffusion](#/listes) : « Fabriquer une liste en une phrase » (par exemple « 40 collèges de Seine-et-Marne avec un e-mail »), vérifier l'aperçu, puis « Enregistrer comme liste ».
- « Créer les listes du plan » crée les listes du plan marketing 2027 ; « Créer la liste Vague 1 » crée la liste des conseils départementaux pour #Moustiques.
- Dans « Mes listes », déplier une liste pour voir ses institutions, en retirer, l'envoyer vers l'Envoi groupé ou ouvrir son suivi.

### Courriers (/courriers)

- [Courriers](#/courriers) : les modèles (classés par famille) et les courriers rédigés.
- Les variables comme {{formule_appel}}, {{institution.nom}}, {{compagnie.signataire}} se remplissent toutes seules. Les passages entre [crochets] restent à compléter et sont signalés.
- Rédiger : « ✉ Rédiger un courrier », choisir un modèle, l'institution et le contact, compléter, puis Copier le texte, ouvrir dans la messagerie, ou Imprimer / PDF.
- Après l'envoi, cliquer « ✓ Envoyé par e-mail » ou « ✓ Envoyé par la poste » : l'échange est noté et une relance est programmée.
- Modifier un modèle : l'ouvrir depuis la partie Modèles, puis Enregistrer. « + Nouveau modèle » en crée un.

### Envoi groupé (/envoi)

[Envoi groupé](#/envoi) en 3 étapes : 1. Destinataires (cochés depuis Institutions, Contacts ou une liste ; « Enregistrer comme liste » possible), 2. Message (modèle et variables), 3. Envoyer. Deux modes : même message pour tous en copie cachée (par lots de 40), ou un e-mail personnalisé par destinataire. L'envoi part de votre propre messagerie. Ensuite « ✓ Noter l'envoi dans l'historique » ajoute l'échange à chacun, programme la relance et passe les institutions « À contacter » en « Contacté ». Les adresses sur la liste d'opposition et les adresses reconstituées non vérifiées sont écartées.

### Suivi du démarchage (/demarchage)

[Suivi du démarchage](#/demarchage) : où en est chaque vague (pas encore envoyé, envoyé, relance 1 à faire, relance 2 à faire, sans réponse, a répondu). Relances automatiques à J+ quelques jours puis une seconde après le premier envoi. « ✓ Relancé » note la relance ; on peut noter une réponse. Les ouvertures de mail ne sont pas mesurables.

### Exporter (/export)

[Exporter](#/export) : les cibles en Excel ou en PDF. Ces fichiers contiennent des données personnelles : à garder pour la compagnie.

## Pièces et ventes

### Catalogue (/catalogue)

[Catalogue](#/catalogue) : les pièces (résumé, durée, distribution, fiche technique, statut, dépôt SACD, univers graphique, textes pour le site). « Ajouter les pièces de Mauteurs » crée les fiches des deux pièces (« Je rêvais d'un autre monde » et « #Moustiques »).

### Projets (/projets)

[Projets](#/projets) (« + Nouveau projet ») : chaque création, reprise, tournée ou résidence, avec sa pièce, ses étapes et tâches (échéance, case « jalon »), son budget (prévu / réel, dépenses et recettes par poste) et ses partenaires. Les échéances vont dans l'agenda.

### Ventes (/ventes)

[Ventes](#/ventes) (« + Piste ») : chaque piste est une chance de vendre une pièce à une institution. Étapes : Repérée, Contactée, Intéressée, Option posée, Devis envoyé, Contrat signé, Jouée, ou Perdue ou en veille. L'outil en tire une prévision pondérée par la chance de signer de chaque étape, un entonnoir, les objectifs par pièce et par marché, et la prévision mois par mois.

## Finances

### Devis et factures (/factures)

- [Devis et factures](#/factures) : devis, factures et avoirs numérotés automatiquement à l'émission (par exemple F-M-2027-001 pour l'association, F-B-2027-001 pour l'entreprise individuelle).
- Créer : bouton « + Devis » ou « + Facture », choisir l'émetteur, le client, ajouter des lignes (« + Ligne »), Enregistrer, puis Imprimer / PDF.
- « Transformer en facture » transforme un devis accepté. Une facture émise ne se modifie plus : on la corrige par « Créer un avoir ».
- Les mentions obligatoires (régime de TVA, pénalités de retard, indemnité de 40 €, SIRET, licence, IBAN) viennent des réglages de l'émetteur.

### Comptes et budgets (/comptes)

[Comptes et budgets](#/comptes) : recettes et dépenses par mois, d'où vient l'argent et où il part, budgets des projets (prévu et réalisé), journal des opérations (« + Recette ou dépense »), export Excel, et soldes de banque pour calculer la trésorerie.

### Financements (/financements)

[Financements](#/financements) (« + Appel ou subvention ») : appels à projets, subventions, résidences, aides à l'écriture, avec statut (Repéré, En préparation, Déposé, Accepté, Refusé, Abandonné) et date limite. La date limite va dans l'agenda et un rappel s'affiche sur l'accueil quelques semaines avant.

## Association

- [Association](#/association) : obligations de l'association loi 1901 (bouton pour ajouter les obligations courantes, « ✓ Faite »), membres (export Excel), réunions et assemblées avec procès-verbal à télécharger.
- [RGPD](#/rgpd) : les règles appliquées par l'outil, les adresses à régulariser (adresses reconstituées sans premier contact sous 90 jours), la liste d'opposition (inscrire, retirer, exporter), la mention en bas des envois groupés et le registre du traitement.

## Image et site

- [Site internet](#/site) : textes du site, pièces et dates, puis « Publier le site » ou « Télécharger (.zip) ». Les pages vues des 90 derniers jours s'affichent.
- [Demandes du site](#/demandes) : chaque demande envoyée par le formulaire du site. « Créer la fiche et l'échange » l'ajoute au carnet ; « Écarter » la met de côté.
- [Charte graphique](#/charte) : logo, couleurs, polices de la compagnie, avec aperçu ; « Enregistrer la charte » l'applique à l'outil.

## Réglages (/reglages)

- [Réglages](#/reglages) : la compagnie (en-tête et signature des courriers), la facturation (un ou plusieurs émetteurs avec leurs mentions, TVA, délai de paiement, validité des devis), la sauvegarde, le compte, les tableurs.
- Sauvegarde : « Télécharger une sauvegarde » (fichier JSON). « Restaurer une sauvegarde… » remplace les données pour tout le monde (la liste d'opposition est toujours gardée). Une sauvegarde automatique a lieu chaque soir ; son état s'affiche ici.
- Tableurs : « Importer des institutions (CSV)… », « Exporter les institutions », « Exporter les contacts ».
- [Import Open Data](#/import) : pré-remplir les institutions depuis des sources publiques (lieux culturels Basilic, licences d'entrepreneur de spectacles, festivals, annuaire des entreprises) pour toute la France, une région ou un département. Aperçu à cocher, doublons écartés. « Reclasser les fiches importées » repère les vrais programmateurs ; « Effacer les fiches importées » retire ce qui vient de l'Open Data.

## Aide et support (/support)

[Aide et support](#/support) : ce chat. Il répond à partir de ce guide, ne voit pas les fiches et ne modifie rien. Nombre de questions limité par jour. « Nouvelle conversation » efface l'échange sur l'appareil.

## En cas de problème

- La page ne répond plus : recharger la page (F5, ou tirer vers le bas sur téléphone).
- Les données ne se mettent pas à jour : vérifier la connexion internet et l'état de synchronisation en bas du menu, puis recharger.
- Un écran d'erreur s'affiche : revenir à l'accueil par le menu ; noter l'onglet et le message pour le signaler.
- Avant toute manipulation risquée (restauration, effacement des fiches importées), télécharger une sauvegarde dans Réglages.
