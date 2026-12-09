import type { Compagnie, Evenement, Institution, Piece } from '../db';
import { texteSur, universDe } from './univers';
import { formatDate } from '../db';
import { POLICES, pile, type Charte } from './charte';

const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const paragraphes = (t: string) => t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');

/** Pièces montrées sur le site : cochées « sur le site », jamais les archivées. */
export const piecesDuSite = (pieces: Piece[]) => pieces.filter((p) => p.surLeSite && p.statut !== 'Archivée');

/** Représentations à venir, dans l'ordre. */
export const datesDuSite = (evenements: Evenement[], aujourdhui: string) =>
  evenements.filter((x) => x.type === 'Représentation' && (x.fin || x.debut) >= aujourdhui).sort((a, b) => a.debut.localeCompare(b.debut));

/**
 * Génère le site de la compagnie : une page HTML autonome (sans traceur ni cookie),
 * prête à être déposée chez n'importe quel hébergeur.
 */
export function genererSite(d: { charte: Charte; compagnie: Compagnie; pieces: Piece[]; evenements: Evenement[]; institutions: Institution[]; aujourdhui: string }): string {
  const { charte: c, compagnie: k } = d;
  const pieces = piecesDuSite(d.pieces);
  const dates = datesDuSite(d.evenements, d.aujourdhui);
  const google = [...new Set([c.policeTitre, c.policeTexte, 'Bebas Neue'])].map((n) => POLICES.find((p) => p.nom === n)?.google).filter(Boolean);
  const nom = k.nom || 'La compagnie';
  const lieu = (x: Evenement) => {
    const i = d.institutions.find((y) => y.id === x.institutionId);
    return [x.lieu || i?.nom, i?.ville].filter(Boolean).join(', ');
  };
  const piece = (id?: number) => d.pieces.find((p) => p.id === id);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(nom)}${c.baseline ? ` – ${e(c.baseline)}` : ''}</title>
<meta name="description" content="${e(c.baseline || `${nom}, compagnie de théâtre`)}">
${google.length ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${google.map((g) => `family=${g}`).join('&')}&display=swap">` : ''}
<style>
:root { --p: ${c.couleurPrincipale}; --s: ${c.couleurSecondaire}; --fond: ${c.couleurFond}; --texte: ${c.couleurTexte}; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--fond); color: var(--texte); font: 17px/1.6 ${pile(c.policeTexte)}; }
h1, h2, h3 { font-family: ${pile(c.policeTitre)}; line-height: 1.2; }
a { color: var(--p); }
header { background: var(--p); color: #fff; padding: 3rem 1.5rem 2.5rem; text-align: center; }
header .pastille { display: inline-block; background: var(--fond); padding: 10px; margin-bottom: 1rem; }
header img { max-height: 110px; max-width: 70vw; display: block; }
header h1 { margin: 0; font-size: clamp(2rem, 6vw, 3.4rem); }
header p { margin: .5rem 0 0; opacity: .9; font-size: 1.15rem; }
nav { display: flex; justify-content: center; gap: 1.5rem; padding: .8rem; background: #fff; position: sticky; top: 0; border-bottom: 1px solid #0001; flex-wrap: wrap; }
nav a { text-decoration: none; font-weight: 600; }
main { max-width: 900px; margin: 0 auto; padding: 1rem 1.5rem 3rem; }
section { padding: 2rem 0; border-bottom: 1px solid #0001; }
section > h2 { color: var(--p); font-size: 1.9rem; margin-top: 0; }
.spectacle { background: #fff; margin-bottom: 1.6rem; border: 1px solid #0001; }
.spectacle h3 { margin: 0; padding: 1.1rem 1.5rem .9rem; background: var(--d); color: var(--t); border-bottom: 5px solid var(--a); font: 400 clamp(2rem, 6vw, 3rem)/1 'Bebas Neue', Oswald, Impact, sans-serif; letter-spacing: .02em; }
.spectacle .corps { padding: 1rem 1.5rem 1.2rem; }
.infos { color: #0009; font-size: .95rem; margin-bottom: .6rem; }
.dates { list-style: none; padding: 0; margin: 0; }
.dates li { display: grid; grid-template-columns: 11rem 1fr; gap: 1rem; padding: .7rem 0; border-bottom: 1px dashed #0002; }
.dates time { font-weight: 700; color: var(--p); }
footer { text-align: center; font-size: .85rem; padding: 2rem 1rem; color: #0009; }
@media (max-width: 600px) { .dates li { grid-template-columns: 1fr; gap: 0; } }
</style>
</head>
<body>
<header>
${c.logo ? `<span class="pastille"><img src="${c.logo}" alt="Logo de ${e(nom)}"></span>` : ''}
<h1>${e(nom)}</h1>
${c.baseline ? `<p>${e(c.baseline)}</p>` : ''}
</header>
<nav><a href="#compagnie">La compagnie</a>${pieces.length ? '<a href="#spectacles">Spectacles</a>' : ''}<a href="#agenda">Agenda</a><a href="#contact">Contact</a></nav>
<main>
<section id="compagnie"><h2>La compagnie</h2>${paragraphes(c.presentation) || `<p>${e(nom)}</p>`}</section>
${pieces.length ? `<section id="spectacles"><h2>Spectacles</h2>${pieces.map((p) => { const u = universDe(p); return `<article class="spectacle" style="--d: ${u.dominante}; --a: ${u.accent}; --t: ${texteSur(u.dominante)}">
<h3>${e(p.titre)}</h3>
<div class="corps"><div class="infos">${[p.auteur && `de ${e(p.auteur)}`, e(p.genre), e(p.public), p.dureeMinutes && `${p.dureeMinutes} min`, p.nbInterpretes && `${p.nbInterpretes} interprète${Number(p.nbInterpretes) > 1 ? 's' : ''}`, p.statut === 'En création' ? 'en création' : ''].filter(Boolean).join(' · ')}</div>
${paragraphes(p.resume)}
${p.distribution ? `<p><strong>Distribution :</strong> ${e(p.distribution).replace(/\n/g, ', ')}</p>` : ''}
</div></article>`; }).join('\n')}</section>` : ''}
<section id="agenda"><h2>Agenda</h2>${dates.length ? `<ul class="dates">${dates.map((x) => `<li><time datetime="${e(x.debut)}">${e(formatDate(x.debut))}${x.heure ? `, ${e(x.heure)}` : ''}</time><span><strong>${e(piece(x.pieceId)?.titre || x.titre)}</strong>${lieu(x) ? ` – ${e(lieu(x))}` : ''}</span></li>`).join('')}</ul>` : '<p>Les prochaines dates seront bientôt annoncées.</p>'}</section>
<section id="contact"><h2>Contact</h2>
${k.signataire ? `<p>${e(k.signataire)}${k.fonctionSignataire ? `, ${e(k.fonctionSignataire)}` : ''}</p>` : ''}
${k.email ? `<p><a href="mailto:${e(k.email)}">${e(k.email)}</a></p>` : ''}
${k.telephone ? `<p>${e(k.telephone)}</p>` : ''}
${k.adresse ? `<p>${e(k.adresse).replace(/\n/g, '<br>')}</p>` : ''}
</section>
</main>
<footer>
<p>© ${d.aujourdhui.slice(0, 4)} ${e(nom)}${k.siret ? ` · SIRET ${e(k.siret)}` : ''}${k.licence ? ` · Licence ${e(k.licence)}` : ''}</p>
<p>Ce site ne dépose aucun cookie et ne collecte aucune donnée personnelle.</p>
</footer>
</body>
</html>
`;
}
