// Met en page un numéro de la veille du vendredi en PDF A4, charte Mauteurs « document interne »
// (fond blanc, sans photo, Alegreya / Alegreya Sans / Bebas Neue, nuit et laiton, logo M).
//
// Usage : node scripts/veille/construire.mjs numero.json numero.md sortie.pdf
//   numero.json : { date: 'AAAA-MM-JJ', titre, ... } (voir README.md)
//   numero.md   : le corps du numéro, en Markdown simple (## titres, ### sous-titres, listes, tableaux, **gras**, [liens](https://…))
// Playwright doit être installé (il l'est dans les sessions cloud).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = resolve(ici, '../..');
const require = createRequire(import.meta.url);

const echapper = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function enLigne(t) {
  return echapper(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\[((?:à|date|état)[^\]]*(?:vérifier|confirmer|suivre)[^\]]*)\]/g, '<span class="tbc">$1</span>');
}

/** Markdown simple → HTML (même rendu que les autres documents internes de Mauteurs). */
export function markdown(texte) {
  const lignes = texte.trim().split('\n');
  const out = [];
  const puce = /^(- |\d+\. )/;
  let i = 0;
  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('## ')) { out.push(`<h2>${enLigne(l.slice(3))}</h2>`); i++; continue; }
    if (l.startsWith('### ')) { out.push(`<h3>${enLigne(l.slice(4))}</h3>`); i++; continue; }
    if (l.startsWith('|')) {
      const rangs = [];
      while (i < lignes.length && lignes[i].startsWith('|')) { rangs.push(lignes[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())); i++; }
      const [tete, , ...corps] = rangs;
      out.push(`<table><thead><tr>${tete.map((c) => `<th>${enLigne(c)}</th>`).join('')}</tr></thead><tbody>${
        corps.map((r) => `<tr>${r.map((c) => `<td>${enLigne(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (puce.test(l)) {
      const balise = /^\d/.test(l) ? 'ol' : 'ul';
      const items = [];
      while (i < lignes.length && puce.test(lignes[i])) { items.push(lignes[i].replace(puce, '')); i++; }
      out.push(`<${balise}>${items.map((x) => `<li>${enLigne(x)}</li>`).join('')}</${balise}>`);
      continue;
    }
    const para = [];
    while (i < lignes.length && lignes[i].trim() && !/^(#|\||- |\d+\. )/.test(lignes[i])) { para.push(lignes[i]); i++; }
    out.push(`<p>${enLigne(para.join(' '))}</p>`);
  }
  return out.join('\n');
}


const sansMarques = (s) => s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();

/**
 * Tire du Markdown ce que l'outil affiche : les points « À retenir », les articles (chaque paragraphe ou puce
 * qui porte un lien, rangé sous le titre de sa section) et les actions du tableau « Actions conseillées ».
 */
export function extraire(texte) {
  const aRetenir = [], articles = [], actions = [];
  let section = '', sousSection = '';
  const blocs = texte.split('\n');
  for (let i = 0; i < blocs.length; i++) {
    const l = blocs[i];
    if (l.startsWith('## ')) { section = l.slice(3).replace(/^\d+\.\s*/, '').trim(); sousSection = ''; continue; }
    if (l.startsWith('### ')) { sousSection = sansMarques(l.slice(4)); continue; }
    if (/^à retenir/i.test(section) && /^\d+\. /.test(l)) { aRetenir.push(sansMarques(l.replace(/^\d+\. /, ''))); continue; }
    if (/^actions conseill/i.test(section) && l.startsWith('|')) {
      const c = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => sansMarques(x));
      if (c[0] && !/^action$/i.test(c[0]) && !/^-+$/.test(c[0])) actions.push({ action: c[0], responsable: c[1] ?? '', echeance: c[2] ?? '', section: c[3] ?? '' });
      continue;
    }
    if (/^(chiffres|calendrier|sources|à retenir|actions)/i.test(section) || l.startsWith('|')) continue;
    const lien = l.match(/\]\((https?:\/\/[^)\s]+)\)/);
    if (!lien) continue;
    const gras = l.match(/\*\*(.+?)\*\*/);
    const brut = sansMarques(l.replace(/^(- |\d+\. )/, ''));
    const titre = sousSection && (!gras || /^les faits/i.test(gras[1])) ? sousSection : (gras ? gras[1].replace(/[.:]$/, '') : brut.slice(0, 120));
    articles.push({ theme: section, titre, resume: brut.slice(0, 600), lien: lien[1] });
  }
  return { aRetenir, articles, actions };
}

function polices() {
  const f = (pkg, fichier) => pathToFileURL(join(racine, 'node_modules/@fontsource', pkg, 'files', fichier)).href;
  const face = (famille, pkg, poids, style = 'normal') =>
    `@font-face{font-family:'${famille}';font-style:${style};font-weight:${poids};src:url(${f(pkg, `${pkg}-latin-${poids}-${style}.woff2`)}) format('woff2');}`;
  return [
    face('Alegreya', 'alegreya', 700), face('Alegreya', 'alegreya', 800),
    face('Alegreya Sans', 'alegreya-sans', 400), face('Alegreya Sans', 'alegreya-sans', 400, 'italic'),
    face('Alegreya Sans', 'alegreya-sans', 500), face('Alegreya Sans', 'alegreya-sans', 700),
    face('Bebas Neue', 'bebas-neue', 400),
  ].join('\n');
}

const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; }
body { font-family: 'Alegreya Sans', sans-serif; color: #16222c; font-size: 10.6pt; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
main { padding: 14mm 18mm; }
header { display: flex; gap: 6mm; align-items: center; border-bottom: 3px solid #c8a96b; padding-bottom: 5mm; margin-bottom: 7mm; }
header img { width: 18mm; }
.kicker { font-family: 'Bebas Neue'; letter-spacing: .16em; color: #56697e; font-size: 12pt; }
h1 { font-family: 'Alegreya'; font-weight: 800; font-size: 24pt; line-height: 1.1; color: #2a546c; margin: 1mm 0 2mm; }
.meta { color: #56697e; font-size: 10pt; }
h2 { font-family: 'Alegreya'; font-weight: 700; color: #2a546c; font-size: 18pt; margin: 7mm 0 3mm; border-bottom: 1px solid #c8a96b; padding-bottom: 1.5mm; break-after: avoid; }
h3 { font-family: 'Bebas Neue'; letter-spacing: .08em; color: #2a546c; font-size: 13.5pt; margin: 6mm 0 2mm; break-after: avoid; }
p { margin: 0 0 3mm; }
a { color: #2a546c; text-decoration: none; border-bottom: 1px dotted #2a546c; }
ul, ol { margin: 0 0 3.5mm; padding-left: 6mm; } li { margin: 0 0 1.4mm; } li::marker { color: #c8a96b; font-weight: 700; }
table { width: 100%; border-collapse: collapse; margin: 2mm 0 5mm; font-size: 9.3pt; line-height: 1.35; }
tr { break-inside: avoid; }
th { font-family: 'Bebas Neue'; letter-spacing: .06em; font-weight: 400; font-size: 11pt; text-align: left; color: #fbfaf6; background: #2a546c; padding: 1.8mm 2.5mm; }
td { padding: 1.6mm 2.5mm; vertical-align: top; border-bottom: 1px solid #d9d4c7; }
tr:nth-child(even) td { background: #fbfaf6; }
.tbc { color: #b5651d; font-weight: 700; }
.foot { margin-top: 4mm; padding-top: 3mm; border-top: 1px solid #c8a96b; color: #56697e; font-size: 8.5pt; }
`;

/** Semaine ISO de l'année (1 à 53). */
export function semaineIso(date) {
  const d = new Date(`${date}T12:00:00Z`);
  const jour = (d.getUTCDay() + 6) % 7; // lundi = 0
  d.setUTCDate(d.getUTCDate() - jour + 3); // jeudi de la même semaine
  const premierJeudi = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - premierJeudi) / 86400000 - 3 + ((premierJeudi.getUTCDay() + 6) % 7)) / 7);
}

/** Numéro de la veille : n° 1 le vendredi 11 décembre 2026, puis un de plus chaque semaine (0 pour le numéro d'essai). */
export function numeroVeille(date) {
  return Math.max(0, Math.floor((Date.parse(`${date}T12:00:00Z`) - Date.parse('2026-12-04T00:00:00Z')) / (7 * 86400000)) + 1);
}

export function pageHtml(numero, corps) {
  const logo = pathToFileURL(join(racine, 'src/assets/mauteurs-M.png')).href;
  const date = new Date(`${numero.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const n = numero.numero ?? numeroVeille(numero.date);
  const entete = `Veille du vendredi · N° ${n}${n === 0 ? ' (essai)' : ''} · Semaine ${semaineIso(numero.date)} · ${date}`;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${polices()}${CSS}</style></head><body><main>
<header><img src="${logo}" alt=""><div><div class="kicker">${echapper(entete)}</div>
<h1>${echapper(numero.titre)}</h1><div class="meta">Compagnie Mauteurs, pour Benjamin Oppert</div></div></header>
${markdown(corps)}
<div class="foot">Compagnie Mauteurs · association loi 1901 · licence PLATESV-D-2023-003812 · theatre.mauteurs@gmail.com · document interne</div>
</main></body></html>`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [json, md, sortie] = process.argv.slice(2);
  if (!json || !md || !sortie) { console.error('Usage : node scripts/veille/construire.mjs numero.json numero.md sortie.pdf'); process.exit(1); }
  const numero = JSON.parse(readFileSync(json, 'utf8'));
  const corps = readFileSync(md, 'utf8');
  // Complète le JSON (points à retenir, articles, actions) à partir du Markdown, pour l'onglet Newsletter de l'outil.
  const tire = extraire(corps);
  for (const cle of ['aRetenir', 'articles', 'actions']) if (!numero[cle]?.length) numero[cle] = tire[cle];
  numero.numero ??= numeroVeille(numero.date);
  numero.semaine = semaineIso(numero.date);
  writeFileSync(json, JSON.stringify(numero, null, 2));
  const html = pageHtml(numero, corps);
  const cheminHtml = sortie.replace(/\.pdf$/, '.html');
  writeFileSync(cheminHtml, html);
  const { chromium } = require('playwright');
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  await page.goto(pathToFileURL(resolve(cheminHtml)).href);
  await page.waitForTimeout(500);
  await page.pdf({ path: sortie, format: 'A4', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
  await navigateur.close();
  console.log(`PDF écrit : ${sortie}`);
}
