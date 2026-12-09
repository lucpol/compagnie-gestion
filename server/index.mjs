import { resolve } from 'node:path';
import { creerServeur, ouvrirBase } from './app.mjs';

const port = Number(process.env.PORT ?? 8080);
const db = ouvrirBase(process.env.DB_PATH ?? resolve('data/compagnie.db'));
const serveur = creerServeur({ db, dossierStatique: resolve(process.env.STATIC_DIR ?? 'dist'), securise: process.env.NODE_ENV === 'production' });
serveur.listen(port, () => console.log(`Serveur prêt sur http://localhost:${port}`));
