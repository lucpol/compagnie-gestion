# Compagnie – gestion

Outil de gestion d'une compagnie de théâtre, conçu pour un auteur qui dirige seul sa compagnie.
Application web installable sur téléphone et ordinateur (PWA), qui fonctionne aussi hors connexion.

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

## Comptes et données

- Deux comptes administrateurs : `benjaminoppert` et `lucpol`. Mot de passe provisoire `1234`, à remplacer
  obligatoirement à la première connexion (8 caractères minimum). Mots de passe hachés (scrypt), session de 30 jours,
  blocage de 10 minutes après 5 échecs.
- Les données sont **partagées** : elles sont stockées sur le serveur (SQLite, volume Fly chiffré) et recopiées sur
  chaque appareil, ce qui permet de travailler hors connexion. La synchronisation se fait toutes les 20 secondes et
  après chaque modification ; en cas de modification simultanée d'une même fiche, la dernière envoyée l'emporte.
- La sauvegarde (Réglages) reste disponible ; restaurer une sauvegarde remplace les données pour tout le monde.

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

1. Relationnel (institutions, contacts, échanges, courriers) ← ici
2. Organisation, catalogue des spectacles
3. Administration et argent (budgets, devis, factures)
4. Identité visuelle
5. Site internet
6. Pilotage
