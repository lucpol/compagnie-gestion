// Dépose un numéro de la veille dans l'outil : il apparaît dans Accueil > Newsletter, avec une notification.
// Usage : VEILLE_JETON=… node scripts/veille/deposer.mjs numero.json numero.pdf [https://compagnie-gestion.fly.dev]
import { readFileSync } from 'node:fs';

const [json, pdf, base = process.env.VEILLE_URL ?? 'https://compagnie-gestion.fly.dev'] = process.argv.slice(2);
const jeton = process.env.VEILLE_JETON;
if (!json || !pdf) { console.error('Usage : node scripts/veille/deposer.mjs numero.json numero.pdf [url]'); process.exit(1); }
if (!jeton) { console.error('Variable VEILLE_JETON absente : le numéro n\'est pas déposé dans l\'outil.'); process.exit(2); }

const numero = JSON.parse(readFileSync(json, 'utf8'));
const rep = await fetch(`${base.replace(/\/$/, '')}/api/veille`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
  body: JSON.stringify({ ...numero, pdf: readFileSync(pdf).toString('base64') }),
});
const corps = await rep.text();
if (!rep.ok) { console.error(`Dépôt refusé (${rep.status}) : ${corps}`); process.exit(3); }
console.log(`Déposé dans l'outil : ${corps}`);
