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

## Où sont les données ?

Dans le navigateur de l'appareil (IndexedDB), **sur cet appareil uniquement**. Rien n'est envoyé sur internet.
La sauvegarde (Réglages → Télécharger une sauvegarde) sert de copie de sécurité et permet de passer les
données d'un appareil à l'autre. La synchronisation automatique entre téléphone et ordinateur viendra plus tard
(elle demande un serveur).

## Développement

```bash
npm install
npm run dev      # serveur local : http://localhost:5173
npm test         # tests
npm run build    # version de production dans dist/
```

Technique : React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa.
La charte graphique est provisoire et centralisée dans les variables CSS de `src/styles.css`
(elle sera remplacée en phase 4, identité de la compagnie).

## Mise en ligne (Fly.io)

L'appli est servie par nginx dans une petite machine Fly.io (région Paris), qui s'arrête quand personne ne l'utilise.
Première fois : `fly launch --copy-config --no-deploy` (garde le nom de `fly.toml`, ou en choisit un libre), puis à chaque mise à jour :

```bash
fly deploy
```

## Feuille de route

1. Relationnel (institutions, contacts, échanges, courriers) ← ici
2. Organisation, catalogue des spectacles
3. Administration et argent (budgets, devis, factures)
4. Identité visuelle
5. Site internet
6. Pilotage
