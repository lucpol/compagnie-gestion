#!/usr/bin/env node
/**
 * Lire et lancer les actions cochées « À confier à Claude » dans l'outil en ligne.
 *
 *   node scripts/actions-claude.mjs liste            actions ouvertes cochées (JSON)
 *   node scripts/actions-claude.mjs toutes           toutes les actions (JSON, sans journal)
 *   node scripts/actions-claude.mjs lancer <id> "<ce qui a été fait>"     passe « En cours », décoche, commente
 *   node scripts/actions-claude.mjs commenter <id> "<commentaire>"        ajoute un commentaire seulement
 *
 * Jeton : variable ACTIONS_JETON (même valeur que le secret Fly ACTIONS_JETON).
 * Sans variable, l'en-tête Authorization peut être ajouté par l'environnement (secret réseau).
 * Adresse : variable OUTIL_URL, sinon https://compagnie-gestion.fly.dev
 */
const [commande, id, texte = ''] = process.argv.slice(2);
const racine = (process.env.OUTIL_URL ?? 'https://compagnie-gestion.fly.dev').replace(/\/$/, '');
const entetes = { 'Content-Type': 'application/json' };
if (process.env.ACTIONS_JETON) entetes.Authorization = `Bearer ${process.env.ACTIONS_JETON}`;

const routes = {
  liste: () => ['GET', '/api/claude/actions'],
  toutes: () => ['GET', '/api/claude/actions?toutes=1'],
  lancer: () => ['POST', `/api/claude/actions/${Number(id)}/lancer`],
  commenter: () => ['POST', `/api/claude/actions/${Number(id)}/commenter`],
};
if (!routes[commande] || (['lancer', 'commenter'].includes(commande) && !Number(id))) {
  console.error('Usage : liste | toutes | lancer <id> "<texte>" | commenter <id> "<texte>"');
  process.exit(2);
}
const [methode, chemin] = routes[commande]();
const rep = await fetch(`${racine}${chemin}`, { method: methode, headers: entetes, body: methode === 'POST' ? JSON.stringify({ commentaire: texte }) : undefined });
const corps = await rep.text();
if (!rep.ok) { console.error(`Erreur ${rep.status} : ${corps}`); process.exit(1); }
console.log(corps);
