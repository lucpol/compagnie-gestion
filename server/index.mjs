import { dirname, join, resolve } from 'node:path';
import { creerServeur, ouvrirBase } from './app.mjs';

const port = Number(process.env.PORT ?? 8080);
const cheminBase = process.env.DB_PATH ?? resolve('data/compagnie.db');
const db = ouvrirBase(cheminBase);
const serveur = creerServeur({
  db,
  dossierStatique: resolve(process.env.STATIC_DIR ?? 'dist'),
  // Site public de la compagnie, publié depuis l'outil, à côté de la base (volume sauvegardé).
  dossierSite: resolve(process.env.SITE_DIR ?? join(dirname(cheminBase), 'site')),
  // Noms de domaine qui affichent le site public (ex. « mauteurs.fr,www.mauteurs.fr »).
  hotesSite: (process.env.SITE_HOTES ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean),
  securise: process.env.NODE_ENV === 'production',
  // Jeton de la sauvegarde quotidienne (secret Fly SAUVEGARDE_JETON, 32 caractères au moins).
  jetonSauvegarde: process.env.SAUVEGARDE_JETON ?? '',
  // Veille du vendredi : PDF gardés à côté de la base ; jeton de dépôt (secret Fly VEILLE_JETON, 32 caractères au moins).
  dossierVeille: resolve(process.env.VEILLE_DIR ?? join(dirname(cheminBase), 'veille')),
  jetonVeille: process.env.VEILLE_JETON ?? '',
  // Actions cochées « À confier à Claude » : lecture et lancement par jeton (secret Fly ACTIONS_JETON, 32 caractères au moins).
  jetonActions: process.env.ACTIONS_JETON ?? '',
});
serveur.listen(port, () => console.log(`Serveur prêt sur http://localhost:${port}`));
