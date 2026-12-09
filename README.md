# Compagnie – gestion

Outil de gestion d'une compagnie de théâtre, conçu pour un auteur qui dirige seul sa compagnie.
Application web installable sur téléphone et ordinateur (PWA), qui fonctionne aussi hors connexion.

## Charte Mauteurs

L'interface suit la charte de la compagnie (design system « Mauteurs ») : bleu nuit #2a546c et laiton #c8a96b,
Alegreya (titres), Alegreya Sans (texte), Bebas Neue (titres de pièces), M aux engrenages dans la navigation et
les en-têtes imprimés. Thème sombre « Nuit » automatique selon le réglage de l'appareil. Chaque pièce du catalogue a
son univers (dominante, accent), repris sur le site public.

## Phase 1 : le relationnel (cette version)

- **Institutions** : théâtres, scènes, festivals, collectivités, financeurs… avec type, ville, région,
  statut du démarchage (à contacter → contacté → en discussion → intéressé → programmé / refusé / en sommeil),
  priorité, étiquettes et notes. Recherche et filtres.
- **Contacts** : les personnes, rattachées à leur institution, avec civilité (pour les formules de politesse).
- **Échanges** : l'historique de chaque relation (e-mail, appel, rendez-vous…), la prochaine action et une
  date de relance. Les relances en retard ou à venir apparaissent sur l'accueil.
- **Courriers** : modèles avec variables (`{{formule_appel}}`, `{{institution.nom}}`, `{{compagnie.signataire}}`…)
  remplies automatiquement. Les passages entre `[crochets]` sont signalés tant qu'ils ne sont pas complétés.
  Copier, ouvrir dans la messagerie, imprimer / PDF, puis « Envoyé » : l'échange est noté et une relance à
  15 jours programmée.
- **Réglages** : identité de la compagnie (en-tête et signature des courriers), sauvegarde / restauration,
  import d'institutions depuis un tableur (CSV), export CSV des institutions et contacts.

## Phase 2 : l'organisation

- **Agenda** : calendrier du mois (et vue mobile) qui rassemble les dates (représentations, répétitions, résidences…),
  les dates limites de financement, les tâches et jalons des projets et les relances. Filtres par type.
- **Projets** : chaque création, reprise, tournée ou résidence, avec ses étapes et tâches (échéance, jalon), sa pièce
  et ses partenaires (institutions de la base).
- **Catalogue** : les pièces avec résumé, durée, distribution, fiche technique, statut de diffusion et dépôt SACD.
- **Financements** : appels à projets, subventions, résidences, aides à l'écriture, avec date limite, statut et
  rappel sur l'accueil quelques semaines avant.
- L'accueil montre les dossiers à déposer bientôt et tout ce qui arrive dans les deux semaines.

## Carte et envois groupés

- **Carte** (onglet Carte) : la France métropolitaine par départements, chacun numéroté et d'une couleur pleine
  différente de ses voisins, l'Île-de-France agrandie dans un encadré, et deux cases « Étranger » et « Outre-mer ».
  Un point par institution (couleur = statut). Un clic sur un département affiche ses
  institutions. Les institutions sont localisées automatiquement d'après leur adresse ou leur ville
  (Base Adresse Nationale, api-adresse.data.gouv.fr). Tracés : france-geojson (IGN / INSEE, Licence Ouverte),
  régénérables avec `node scripts/carte-departements.mjs departements.geojson`.
- **Envoi groupé** : cocher des institutions ou des contacts, puis écrire un message (modèle et variables). Deux modes :
  même message pour tous en copie cachée (par lots de 40), ou un e-mail personnalisé par destinataire. Les sélections
  peuvent être enregistrées comme **listes de diffusion**. « Noter l'envoi » ajoute l'échange à l'historique de chacun,
  programme la relance et passe les institutions « À contacter » en « Contacté ».

## RGPD et prospection

Règles de la CNIL (octobre 2026) sur la reconstitution d'adresses professionnelles, appliquées par l'outil :
- chaque contact documente l'**origine** de son adresse (communiquée, publiée, reconstituée), la **source** et la date de collecte ;
- une adresse **reconstituée** est écartée des envois tant que la vérification au cas par cas n'est pas faite
  (présence professionnelle visible, pas de formulaire seul ni d'adresses masquées, justification), et jamais utilisée
  si la structure n'affiche qu'un formulaire ; sans premier contact sous 90 jours, elle est signalée « à effacer » ;
- la **liste d'opposition** (adresses ou domaines) est permanente : elle écarte toute sollicitation, n'est jamais
  effacée par une restauration de sauvegarde, et les envois groupés portent une mention « répondez STOP ».

## Administration et argent

- **Devis, factures, avoirs** : numérotation continue par année (D-2026-001, F-2026-001, A-2026-001) attribuée à
  l'émission ; une facture émise n'est plus modifiable (correction par avoir) ; mentions obligatoires (régime de TVA,
  pénalités de retard, indemnité de 40 €, SIRET, licence, IBAN) ; impression / PDF ; synthèse de l'année.
- **Budget** de chaque projet (prévu / réel, dépenses et recettes par poste).
- Modèle de **contrat de cession** dans les courriers.
- **Plusieurs émetteurs** (Réglages > Facturation) : par exemple l'association qui facture les cessions et
  l'entreprise individuelle de l'auteur (droits d'auteur, ateliers). Chacun a ses mentions (SIRET, APE, licence,
  TVA, IBAN) et sa série de numéros grâce à un préfixe (F-M-2027-001, F-B-2027-001). Les réglages existants
  deviennent le premier émetteur, sans préfixe, pour que les numéros déjà émis continuent leur série.
- À surveiller : la facturation électronique (émission obligatoire pour les petites structures assujetties à la TVA à
  partir de septembre 2027) passera par une plateforme agréée ; l'outil produit des factures PDF.

## Identité, site et pilotage

- **Charte graphique** : accroche, présentation, ton, logo, couleurs (contraste vérifié), polices ; applicable à l'application.
- **Site internet** : page autonome générée à partir de la charte, du catalogue (pièces cochées « sur le site ») et de
  l'agenda, sans cookie ; à télécharger (index.html) et déposer chez un hébergeur.
- **Pilotage** : institutions contactées, taux de réponse, programmations, envois par mois, représentations,
  dossiers de financement, facturation.

## Pré-remplissage par l'Open Data

Institutions → « Importer (Open Data) » : pour toute la France, une région ou un département, l'application interroge
depuis le navigateur des sources publiques gratuites (Licence Ouverte), montre un aperçu à cocher, écarte les doublons
(identifiant de la source, SIRET, ou même nom dans la même ville) et crée les fiches « À contacter », étiquetées
« open data », avec leur source et la date d'import :
- Basilic (lieux et équipements culturels, domaine spectacle vivant) ;
- licences PLATESV valides de catégorie 1 (exploitants de lieux) ;
- liste des festivals (discipline spectacle vivant) ;
- API Recherche d'entreprises (codes NAF 90.01Z, 90.02Z, 90.04Z), sans les entrepreneurs individuels ni les unités en diffusion partielle.

Sur une fiche institution, « Chercher » (à côté du SIRET) interroge l'annuaire des entreprises pour reprendre SIRET,
adresse et code NAF ; l'enregistrement signale un doublon probable. Ces sources ne donnent pas d'e-mails nominatifs :
les contacts humains se qualifient ensuite à la main (ARTCENA, sites des structures), avec leur source.

## Comptes et données

- Deux comptes administrateurs : `benjaminoppert` et `lucpol`. Mot de passe provisoire `1234`, à remplacer
  obligatoirement à la première connexion (8 caractères minimum). Mots de passe hachés (scrypt), session de 30 jours,
  blocage de 10 minutes après 5 échecs.
- Les données sont **partagées** : elles sont stockées sur le serveur (SQLite, volume Fly chiffré) et recopiées sur
  chaque appareil, ce qui permet de travailler hors connexion. La synchronisation se fait toutes les 20 secondes et
  après chaque modification ; en cas de modification simultanée d'une même fiche, la dernière envoyée l'emporte.
- La sauvegarde (Réglages) reste disponible ; restaurer une sauvegarde remplace les données pour tout le monde.
- **Sauvegarde hebdomadaire hors de Fly** : `GET /api/sauvegarde` renvoie toutes les données partagées au format
  « Restaurer » de l'appli. Accès par session ou par le jeton `SAUVEGARDE_JETON` (secret Fly, 32 caractères au moins).
  Sur le poste d'administration, `scripts/installer-sauvegarde.ps1` (à lancer une fois) crée le jeton, installe la
  tâche planifiée du lundi 9 h (`scripts/sauvegarde-hebdo.ps1`, 12 sauvegardes gardées, journal.txt) et affiche la
  commande `flyctl secrets set` à lancer soi-même. Pour une copie sur Google Drive, installer Google Drive pour
  ordinateur et relancer l'installation avec `-Dossier "G:\Mon Drive\Mauteurs\5. Sauvegardes"`.

## Développement

```bash
npm install
npm run build && npm run serveur   # appli + serveur : http://localhost:8080
npm run dev      # interface en développement : http://localhost:5173 (appels /api vers le serveur local)
npm test         # tests
npm run build    # version de production dans dist/
```

Technique : React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa ; serveur Node sans dépendance
(`server/`, module `node:sqlite` intégré à Node 22).
La charte graphique est provisoire et centralisée dans les variables CSS de `src/styles.css`
(elle sera remplacée en phase 4, identité de la compagnie).

## Mise en ligne (Fly.io)

App `compagnie-gestion`, région Paris, une petite machine qui s'arrête quand personne ne l'utilise.
La base est sur le volume `compagnie_data` monté dans `/data` (à créer une fois :
`fly volumes create compagnie_data --region cdg --size 1`). Mise à jour :

```bash
fly deploy --ha=false
```

## Feuille de route

1. Relationnel (institutions, contacts, échanges, courriers) ✓
2. Organisation : agenda, projets, catalogue, financements ✓
3. Administration et argent (budgets, devis, factures) ✓ (première version)
4. Identité visuelle ✓ (outil prêt, identité à définir)
5. Site internet ✓ (générateur ; hébergement à choisir)
6. Pilotage ✓
