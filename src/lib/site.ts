import type { Compagnie, Evenement, Institution, Piece } from '../db';
import { texteSur, universDe, UNIVERS_MAUTEURS } from './univers';
import { formatDate } from '../db';
import { POLICES, pile, CHARTE_DEFAUT, type Charte } from './charte';
import { avecDefauts, type SiteReglages } from './siteReglages';

/**
 * Site public de la compagnie, fabriqué à partir de la charte, du catalogue, de l'agenda et des réglages du site.
 * Pages HTML autonomes (style intégré), sans cookie ni traceur : les vidéos YouTube ne se chargent qu'au clic.
 * Liens relatifs : le site marche aussi bien à la racine d'un domaine (mauteurs.fr) que dans un sous-dossier (/site/).
 */

const e = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const paragraphes = (t: string) => (t ?? '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');
const lignes = (t?: string) => (t ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
const paire = (l: string) => { const i = l.indexOf('|'); return i < 0 ? [l.trim(), ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; };

/** Adresse lisible d'une pièce : « #Moustiques » → « moustiques ». */
export const slugPiece = (titre: string) =>
  titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'piece';

/** Identifiant YouTube d'un lien (youtu.be, watch?v=, shorts, embed), sinon null. */
export function idYoutube(lien: string): string | null {
  const m = lien.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/**
 * Vidéo fournie avec l'outil (dossier public/videos) : « moustiques-bande-annonce.mp4 ».
 * À côté : la même base en .jpg (image d'aperçu) et en .vtt (sous-titres). Sinon null.
 */
export function videoLocale(lien: string): { base: string } | null {
  const m = (lien ?? '').trim().match(/^(?:videos\/)?([a-z0-9-]+)\.mp4$/i);
  return m ? { base: m[1] } : null;
}

/** Pièces montrées sur le site : cochées « sur le site », jamais les archivées. */
export const piecesDuSite = (pieces: Piece[]) => pieces.filter((p) => p.surLeSite && p.statut !== 'Archivée');

/** Représentations à venir, dans l'ordre. */
export const datesDuSite = (evenements: Evenement[], aujourdhui: string) =>
  evenements.filter((x) => x.type === 'Représentation' && (x.fin || x.debut) >= aujourdhui).sort((a, b) => a.debut.localeCompare(b.debut));

/** Représentations passées, de la plus récente à la plus ancienne (preuve de tournée). */
export const archivesDuSite = (evenements: Evenement[], aujourdhui: string) =>
  evenements.filter((x) => x.type === 'Représentation' && (x.fin || x.debut) < aujourdhui).sort((a, b) => b.debut.localeCompare(a.debut));

export interface DonneesSite {
  charte: Charte;
  compagnie: Compagnie;
  pieces: Piece[];
  evenements: Evenement[];
  institutions: Institution[];
  aujourdhui: string;
  reglages?: SiteReglages;
}

export interface SiteGenere {
  /** Chemin → contenu texte (HTML, XML, texte). */
  pages: Record<string, string>;
  /** Images fournies avec l'outil (dossier site-images/) à copier dans images/. */
  images: string[];
  /** Ce qui manque pour une version définitive. */
  manques: string[];
}

/** Une photo de fiche : image locale (copiée dans images/) ou lien externe. */
interface Photo { src: string; credit: string; locale: boolean; cadrage: string }

/** Photo du bandeau et des cartes : la première photo de scène. L'affiche ne s'affiche qu'en tête de la galerie. */
function photoUne(phs: Photo[]): Photo | undefined {
  return phs.find((ph) => !/affiche/i.test(ph.src)) ?? phs[0];
}

/** Cadrage par défaut des photos fournies avec l'outil (position verticale des personnages). */
const CADRAGES: Record<string, string> = {
  'moustiques-3.jpg': '50% 55%', 'je-revais-1.jpg': '50% 18%', 'je-revais-scene.jpg': '50% 60%', 'je-revais-trio-rire.jpg': '50% 5%', 'je-revais-porte-voix.jpg': '50% 25%', 'je-revais-arche-duo.jpg': '50% 30%',
  // Photos de scène de #Moustiques (Mona Le Thanh), au format paysage : cadrage horizontal sur les personnages.
  'moustiques-lutte.jpg': '52% 40%', 'moustiques-oreille.jpg': '40% 30%', 'moustiques-cochons.jpg': '45% 30%',
  'moustiques-bureau.jpg': '30% 30%', 'moustiques-masque.jpg': '62% 30%', 'moustiques-refuge.jpg': '50% 45%',
  // Images de la bande-annonce (16/9).
  'moustiques-video-trio-ados.jpg': '70% 40%', 'moustiques-video-duo.jpg': '45% 30%', 'moustiques-video-ombre.jpg': '45% 50%',
  'moustiques-video-professeur.jpg': '55% 50%', 'moustiques-video-plateau.jpg': '50% 50%',
};
const MOTS_CADRAGE: Record<string, string> = { haut: '50% 10%', centre: '50% 50%', milieu: '50% 50%', bas: '50% 90%' };

/** « fichier | crédit | cadrage » : cadrage = haut, centre, bas ou un pourcentage vertical (ex. 40%). */
const photo = (l: string): Photo | null => {
  const [src, reste] = paire(l);
  if (!src) return null;
  const [credit, cad] = paire(reste);
  const locale = !/^https?:\/\//.test(src);
  const nomFichier = locale ? src.replace(/^.*\//, '') : src;
  const m = cad.toLowerCase();
  const cadrage = MOTS_CADRAGE[m] ?? (/^\d{1,3}\s*%$/.test(m) ? `50% ${m.replace(/\s/g, '')}` : CADRAGES[nomFichier] ?? '50% 25%');
  return { src: nomFichier, credit, locale, cadrage };
};

/** Fabrique toutes les pages du site. */
export function genererPages(d: DonneesSite): SiteGenere {
  const c = { ...CHARTE_DEFAUT, ...d.charte };
  const r = avecDefauts(d.reglages ?? {});
  const k = d.compagnie;
  const nom = k.nom || 'La compagnie';
  const pieces = piecesDuSite(d.pieces);
  const dates = datesDuSite(d.evenements, d.aujourdhui);
  const archives = archivesDuSite(d.evenements, d.aujourdhui);
  const images = new Set<string>();
  const manques: string[] = [];
  const pages: Record<string, string> = {};
  const google = [...new Set([c.policeTitre, c.policeTexte, 'Bebas Neue'])].map((n) => POLICES.find((p) => p.nom === n)?.google).filter(Boolean);
  const urlSite = r.domaine ? `https://${r.domaine.replace(/^https?:\/\//, '').replace(/\/$/, '')}` : '';

  const manque = (quoi: string) => { if (!manques.includes(quoi)) manques.push(quoi); return r.brouillon ? `<span class="manque">À compléter : ${e(quoi)}</span>` : ''; };
  const pieceDe = (id?: number) => d.pieces.find((p) => p.id === id);
  const lieuDe = (x: Evenement) => {
    const i = d.institutions.find((y) => y.id === x.institutionId);
    return [x.lieu || i?.nom, i?.ville].filter(Boolean).join(', ');
  };
  const img = (p: Photo, prefixe: string) => {
    if (p.locale) images.add(p.src);
    return p.locale ? `${prefixe}images/${e(p.src)}` : e(p.src);
  };
  /** « Photo : Nom » (sans doubler le « Photo : » déjà saisi), ou rien si le crédit est à confirmer. */
  const texteCredit = (p: Photo) => (p.credit && !/^\[.*\]$/.test(p.credit) ? (/^(photo|affiche|couverture)\b|:/i.test(p.credit) ? p.credit : `Photo : ${p.credit}`) : '');
  const credit = (p: Photo) => (texteCredit(p) ? `<figcaption>${e(texteCredit(p))}</figcaption>` : r.brouillon ? `<figcaption>${manque('crédits photo')}</figcaption>` : '');

  // ---------- gabarit commun ----------
  const NAV: [string, string][] = [['spectacles', 'Spectacles'], ['agenda', 'Agenda'], ['actions-culturelles', 'Actions culturelles'], ['compagnie', 'La compagnie'], ['contact', 'Contact']];
  function page(o: { chemin: string; titre: string; description: string; contenu: string; noindex?: boolean; actif?: string; jsonld?: unknown; univers?: { dominante: string; accent: string } }) {
    const pre = '../'.repeat(o.chemin.split('/').length - 1);
    const lien = (cible: string) => `${pre}${cible}.html`;
    const u = o.univers ?? UNIVERS_MAUTEURS;
    const titreComplet = o.chemin === 'index.html' ? `${nom}${c.baseline ? ` – ${c.baseline}` : ''}` : `${o.titre} · ${nom}`;
    const url = urlSite ? `${urlSite}/${o.chemin.replace(/(index)?\.html$/, '')}` : '';
    pages[o.chemin] = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(titreComplet)}</title>
<meta name="description" content="${e(o.description)}">
${o.noindex ? '<meta name="robots" content="noindex">' : ''}
${url && !o.noindex ? `<link rel="canonical" href="${e(url)}">` : ''}
<meta property="og:title" content="${e(o.titre)}">
<meta property="og:description" content="${e(o.description)}">
<meta property="og:type" content="website">
${google.length ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${google.map((g) => `family=${g}`).join('&')}&display=swap">` : ''}
<style>${css(c)}</style>
${o.jsonld ? `<script type="application/ld+json">${JSON.stringify(o.jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body style="--d: ${u.dominante}; --a: ${u.accent}; --t: ${texteSur(u.dominante)}">
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="haut"><div class="cadre">
<a class="marque" href="${lien('index')}">${c.logo ? `<img src="${c.logo}" alt="">` : ''}<span>${e(nom)}</span></a>
<nav aria-label="Menu principal">${NAV.map(([cible, libelle]) => `<a href="${lien(cible)}"${o.actif === cible ? ' aria-current="page"' : ''}>${e(libelle)}</a>`).join('')}<a class="pro" href="${pre}pro.html">Vous programmez ?</a></nav>
</div></header>
${r.brouillon ? '<div class="bandeau-test">Version de test : les cadres jaunes signalent ce qui reste à compléter.</div>' : ''}
<main id="contenu">
${o.contenu}
</main>
<footer class="bas"><div class="cadre">
<div><strong>${e(nom)}</strong>${k.email ? `<br><a href="mailto:${e(k.email)}">${e(k.email)}</a>` : ''}${k.telephone ? `<br>${e(k.telephone)}` : ''}${k.ville ? `<br>${e(k.ville)}` : ''}</div>
<div><a href="${lien('spectacles')}">Spectacles</a><br><a href="${lien('agenda')}">Agenda</a><br><a href="${pre}pro.html">Espace programmateurs</a><br><a href="${lien('presse')}">Espace presse</a></div>
<div>${r.partenaires ? `Avec le soutien de : ${e(r.partenaires)}` : ''}</div>
</div>
<p class="legal">${e(nom)}, association loi 1901${k.siret ? ` · SIRET ${e(k.siret)}` : ''}${k.licence ? ` · Licence d'entrepreneur de spectacles ${e(k.licence)}` : ''} · <a href="${lien('mentions-legales')}">Mentions légales et données personnelles</a> · Ce site ne dépose aucun cookie.</p>
</footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
    return pre;
  }

  // ---------- éléments réutilisés ----------
  const infosPiece = (p: Piece) => [
    p.dureeMinutes ? `${Math.floor(Number(p.dureeMinutes) / 60) ? `${Math.floor(Number(p.dureeMinutes) / 60)} h ` : ''}${String(Number(p.dureeMinutes) % 60).padStart(Math.floor(Number(p.dureeMinutes) / 60) ? 2 : 1, '0')}${Math.floor(Number(p.dureeMinutes) / 60) ? '' : ' min'}` : '',
    p.ageMin ? `Dès ${p.ageMin} ans` : '',
    p.nbInterpretes ? `${p.nbInterpretes} interprète${Number(p.nbInterpretes) > 1 ? 's' : ''}` : '',
    p.public,
  ].filter(Boolean);
  const citationsDe = (p: Piece) => lignes(p.citations).map((l) => {
    const m = l.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
    return m ? { texte: m[1], source: m[2] } : { texte: l, source: '' };
  });
  const photosDe = (p: Piece) => lignes(p.photos).map(photo).filter((x): x is Photo => !!x);
  const video = (lien: string, titre: string, u: { dominante: string; accent: string }, pre = '../') => {
    const v = videoLocale(lien);
    if (v) return `<figure class="video locale"><video controls preload="none" playsinline poster="${pre}videos/${e(v.base)}.jpg" aria-label="${e(titre)}"><source src="${pre}videos/${e(v.base)}.mp4" type="video/mp4"><track kind="subtitles" srclang="fr" label="Français" src="${pre}videos/${e(v.base)}.vtt" default></video><figcaption>${e(titre)} · sous-titres en français</figcaption></figure>`;
    const id = idYoutube(lien);
    if (!id) return lien ? `<p><a href="${e(lien)}" target="_blank" rel="noopener">${e(titre)} ↗</a></p>` : '';
    return `<div class="video" style="--d: ${u.dominante}; --a: ${u.accent}"><button type="button" data-yt="${id}" aria-label="Lire la vidéo : ${e(titre)}"><span class="lecture" aria-hidden="true">▶</span><span>${e(titre)}</span><small>La vidéo se charge depuis YouTube quand vous cliquez.</small></button></div>`;
  };
  const listeDates = (liste: Evenement[], pre: string, avecPiece = true) => `<ul class="dates">${liste.map((x) => {
    const p = pieceDe(x.pieceId);
    return `<li><time datetime="${e(x.debut)}">${e(formatDate(x.debut))}${x.heure ? `<small>${e(x.heure)}</small>` : ''}</time><div>${avecPiece ? `<strong>${p && piecesDuSite([p]).length ? `<a href="${pre}spectacles/${slugPiece(p.titre)}.html">${e(p.titre)}</a>` : e(p?.titre || x.titre)}</strong><br>` : ''}${e(lieuDe(x))}${x.publicSeance ? `<br><span class="discret">${e(x.publicSeance)}</span>` : ''}</div>${x.billetterie ? `<a class="bouton petit" href="${e(x.billetterie)}" target="_blank" rel="noopener">Réserver</a>` : ''}</li>`;
  }).join('')}</ul>`;
  const evenementsLd = (liste: Evenement[]) => liste.map((x) => {
    const p = pieceDe(x.pieceId);
    return {
      '@context': 'https://schema.org', '@type': 'TheaterEvent', name: p?.titre || x.titre, startDate: x.heure ? `${x.debut}T${x.heure}` : x.debut,
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: lieuDe(x) || 'À préciser', address: lieuDe(x) || 'France' },
      organizer: { '@type': 'Organization', name: nom, url: urlSite || undefined },
      ...(p?.resume ? { description: p.resume.split('\n')[0].slice(0, 300) } : {}),
      ...(x.billetterie ? { offers: { '@type': 'Offer', url: x.billetterie } } : {}),
    };
  });
  const formulaire = (pre: string, objetDefaut: string, pieceDefaut = '') => `<form class="demande" data-adresse="${e(r.adresseFormulaire)}" data-mail="${e(k.email)}">
<div class="grille">
<label>Structure *<input name="structure" required autocomplete="organization"></label>
<label>Ville<input name="ville" autocomplete="address-level2"></label>
<label>Nom *<input name="nom" required autocomplete="name"></label>
<label>Fonction<input name="fonction" autocomplete="organization-title"></label>
<label>E-mail *<input name="email" type="email" required autocomplete="email"></label>
<label>Téléphone<input name="telephone" type="tel" autocomplete="tel"></label>
<label>Spectacle<select name="pieces">${[...pieces.map((p) => p.titre), 'Les deux', 'Je ne sais pas encore'].map((t) => `<option${t === pieceDefaut ? ' selected' : ''}>${e(t)}</option>`).join('')}</select></label>
<label>Votre demande<select name="objet">${['Devis pour une représentation', 'Séance scolaire', 'Atelier ou action culturelle', 'Recevoir la captation intégrale', 'Recevoir le dossier de diffusion', 'Presse', 'Autre'].map((t) => `<option${t === objetDefaut ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
<label class="large">Période ou date souhaitée<input name="periode" placeholder="Ex. : mars 2027, semaine du 2 avril…"></label>
<label class="large">Message<textarea name="message" rows="4" placeholder="Lieu, jauge, public, contraintes techniques…"></textarea></label>
<label class="piege" aria-hidden="true">Ne pas remplir<input name="site_web" tabindex="-1" autocomplete="off"></label>
<label class="large case"><input type="checkbox" name="consentement" required> J'accepte que ${e(nom)} conserve ces informations pour répondre à ma demande (voir les <a href="${pre}mentions-legales.html">données personnelles</a>).</label>
</div>
<button class="bouton principal" type="submit">Envoyer la demande</button>
<p class="reponse" role="status" aria-live="polite"></p>
</form>`;

  // ---------- accueil ----------
  {
    const ph = photo(r.photoAccueil);
    const pre = '';
    const prochaines = dates.slice(0, 3);
    const publics = lignes(r.publics ?? '').map((l) => l.split('|').map((x) => x.trim()));
    if (!ph) manque('photo de la page d\'accueil');
    page({
      chemin: 'index.html', titre: nom, actif: '',
      description: r.introduction.slice(0, 160) || `${nom}, compagnie de théâtre`,
      jsonld: { '@context': 'https://schema.org', '@type': 'PerformingGroup', name: nom, url: urlSite || undefined, email: k.email || undefined, telephone: k.telephone || undefined, description: r.introduction },
      contenu: `<section class="une"${ph ? ` style="--photo: url('${img(ph, pre)}')"` : ''}><div class="cadre">
<p class="sur-titre">${e(r.surtitre || nom)}</p>
<h1>${e(r.accroche || c.baseline || nom)}</h1>
${c.baseline && r.accroche ? `<p class="baseline">${e(c.baseline)}</p>` : ''}
<p class="intro">${e(r.introduction)}</p>
<p><a class="bouton principal" href="spectacles.html">Voir les deux spectacles</a> <a class="bouton clair" href="pro.html">Espace programmateurs : captation, devis</a></p>
</div>${ph ? `<span class="credit-une">${e(texteCredit(ph))}</span>` : ''}</section>
${publics.length ? `<section class="cadre"><h2>Ce que nous proposons, selon votre structure</h2><div class="cartes actions publics">${publics.map(([t, txt, lienP, libelle]) => `<div class="action"><h3>${e(t)}</h3><p>${e(txt)}</p>${lienP ? `<p><a href="${e(lienP)}">${e(libelle || 'En savoir plus')} →</a></p>` : ''}</div>`).join('')}</div></section>` : ''}
<section class="cadre"><h2>${pieces.length > 1 ? `${pieces.length} spectacles en tournée` : 'En tournée'}</h2><div class="cartes">${pieces.map((p) => carte(p, pre)).join('')}</div></section>
${pieces.some((p) => p.teaser) ? `<section class="cadre" id="bandes-annonces"><h2>Les bandes-annonces</h2><div class="extraits">${pieces.filter((p) => p.teaser).map((p) => video(p.teaser!, `Bande-annonce de ${p.titre}`, universDe(p), pre)).join('')}</div></section>` : ''}
${citations(pieces.flatMap((p) => citationsDe(p).slice(0, 2).map((x) => ({ ...x, piece: p.titre }))).slice(0, 4))}
<section class="cadre"><h2>Prochaines dates</h2>${prochaines.length ? listeDates(prochaines, pre) : `<p>Les prochaines dates seront bientôt annoncées.</p>${manque('dates de la tournée 2027 dans l\'agenda')}`}<p><a href="agenda.html">Tout l'agenda →</a></p></section>
<section class="cadre bloc-pro"><div><h2>Programmer un spectacle</h2><p>Dossier de diffusion, fiche technique, conditions et captation intégrale sont dans l'espace programmateurs. Votre demande de devis arrive directement à ${e(k.signataire || 'la compagnie')}, qui vous répond sous 48 heures.</p></div><p><a class="bouton principal" href="pro.html">Ouvrir l'espace programmateurs</a></p></section>`,
    });
  }

  function carte(p: Piece, pre: string) {
    const u = universDe(p);
    const ph = photoUne(photosDe(p));
    return `<a class="carte-piece" href="${pre}spectacles/${slugPiece(p.titre)}.html" style="--d: ${u.dominante}; --a: ${u.accent}; --t: ${texteSur(u.dominante)}">
${ph ? `<img src="${img(ph, pre)}" style="object-position: ${ph.cadrage}" alt="${e(p.titre)}, photo du spectacle" loading="lazy">` : ''}
<span class="titre-affiche">${e(p.titre)}</span>
<span class="corps"><span class="accroche">${e(p.accroche || p.resume.split('\n')[0])}</span><span class="infos">${infosPiece(p).map(e).join(' · ')}</span></span></a>`;
  }

  function citations(liste: { texte: string; source: string; piece?: string }[]) {
    if (!liste.length) return '';
    return `<section class="presse"><div class="cadre"><h2>Ce qu'en dit la presse</h2><div class="citations">${liste.map((x) => `<blockquote><p>${e(x.texte)}</p><footer>${e(x.source)}${x.piece ? ` · ${e(x.piece)}` : ''}</footer></blockquote>`).join('')}</div></div></section>`;
  }

  // ---------- spectacles ----------
  page({
    chemin: 'spectacles.html', titre: 'Spectacles', actif: 'spectacles',
    description: `Les spectacles de ${nom} en tournée : ${pieces.map((p) => p.titre).join(', ')}.`,
    contenu: `<section class="cadre"><h1>Spectacles</h1><p class="intro">Chaque pièce a son univers. Fiches techniques, conditions et captations sont dans l'<a href="pro.html">espace programmateurs</a>.</p><div class="cartes">${pieces.map((p) => carte(p, '')).join('')}</div></section>`,
  });

  for (const p of pieces) {
    const s = slugPiece(p.titre);
    const u = universDe(p);
    const pre = '../';
    const phs = photosDe(p);
    const extraits = lignes(p.extraits).map(paire);
    const sesDates = dates.filter((x) => x.pieceId === p.id);
    const passees = archives.filter((x) => x.pieceId === p.id);
    if (!p.teaser) manque(`bande-annonce de ${p.titre}`);
    if (!p.dureeMinutes) manque(`durée de ${p.titre}`);
    if (!phs.length) manque(`photos de ${p.titre}`);
    const une = photoUne(phs);
    page({
      chemin: `spectacles/${s}.html`, titre: p.titre, actif: 'spectacles', univers: u,
      description: (p.accroche || p.resume).replace(/\s+/g, ' ').slice(0, 155),
      jsonld: [{ '@context': 'https://schema.org', '@type': 'CreativeWork', name: p.titre, author: p.auteur ? { '@type': 'Person', name: p.auteur } : undefined, genre: p.genre || undefined, about: p.theme || undefined, description: p.resume.split('\n')[0] }, ...evenementsLd(sesDates)],
      contenu: `<section class="tete-piece${une ? ' avec-photo' : ''}"${une ? ` style="--photo: url('${img(une, pre)}'); --cadrage: ${une.cadrage}"` : ''}><div class="cadre">
<p class="sur-titre">${e(p.genre)}${p.auteur ? ` · de ${e(p.auteur)}` : ''}</p>
<h1 class="titre-affiche">${e(p.titre)}</h1>
${p.accroche ? `<p class="accroche">${e(p.accroche)}</p>` : ''}
<p class="infos">${infosPiece(p).map(e).join(' · ') || manque('durée, âge et public')}${!p.dureeMinutes ? ` ${manque(`durée de ${p.titre}`)}` : ''}</p>
</div>${une && texteCredit(une) ? `<span class="credit-une">${e(texteCredit(une))}</span>` : ''}</section>
<div class="cadre colonnes">
<div class="principal">
${p.teaser ? `<div id="bande-annonce">${video(p.teaser, `Bande-annonce de ${p.titre}`, u)}</div>` : manque(`bande-annonce de ${p.titre}`)}
<h2>Le spectacle</h2>${paragraphes(p.resume)}
${p.theme ? `<p class="discret">Thème : ${e(p.theme)}</p>` : ''}
${extraits.length ? `<h2>Extraits</h2><div class="extraits">${extraits.map(([l, t], i) => video(l, t || `Extrait ${i + 1}`, u)).join('')}</div>` : ''}
${phs.length ? `<h2>En images</h2><div class="galerie">${phs.map((ph) => `<figure><img src="${img(ph, pre)}" style="object-position: ${ph.cadrage}" alt="${e(p.titre)}, photo du spectacle" loading="lazy">${credit(ph)}</figure>`).join('')}</div>` : ''}
${p.pourQui ? `<h2>Pour qui</h2>${paragraphes(p.pourQui)}` : ''}
${p.ateliers ? `<h2>Autour du spectacle</h2>${paragraphes(p.ateliers)}` : ''}
</div>
<aside>
<div class="encadre"><h2>Distribution</h2><p>${e(p.distribution).replace(/\n/g, '<br>')}</p></div>
<div class="encadre"><h2>Prochaines dates</h2>${sesDates.length ? listeDates(sesDates, pre, false) : '<p>Dates à venir.</p>'}${passees.length ? `<p class="discret">Déjà joué ${passees.length} fois${passees[0] ? `, dernière fois le ${e(formatDate(passees[0].debut))}` : ''}.</p>` : ''}</div>
${p.soutiens ? `<div class="encadre"><h2>Soutiens</h2><p>${e(p.soutiens)}</p></div>` : ''}
<div class="encadre accent"><h2>Programmer ce spectacle</h2><p>Captation intégrale, fiche technique et devis dans l'espace programmateurs.</p><p><a class="bouton principal" href="${pre}pro/${s}.html?objet=captation#demande">Recevoir la captation et un devis</a></p></div>
</aside>
</div>
${citations(citationsDe(p))}`,
    });

    // Page pro de la pièce (non indexée)
    if (!p.prixIndicatif) manque(`prix de cession indicatif de ${p.titre}`);
    if (/À compléter/i.test(p.ficheTechnique) || !p.ficheTechnique) manque(`fiche technique de ${p.titre}`);
    page({
      chemin: `pro/${s}.html`, titre: `${p.titre} · espace programmateurs`, noindex: true, univers: u,
      description: `Fiche technique, conditions et demande de devis pour ${p.titre}.`,
      contenu: `<section class="tete-piece"><div class="cadre"><p class="sur-titre">Espace programmateurs</p><h1 class="titre-affiche">${e(p.titre)}</h1><p class="infos">${infosPiece(p).map(e).join(' · ')}</p></div></section>
<div class="cadre colonnes"><div class="principal">
${lignes(p.argumentsPro ?? '').length ? `<h2>Pourquoi la programmer</h2><ul class="arguments">${lignes(p.argumentsPro ?? '').map(paire).map(([t, txt]) => `<li><strong>${e(t)}.</strong> ${e(txt)}</li>`).join('')}</ul>` : ''}
<h2>Conditions</h2><p>${p.prixIndicatif ? e(p.prixIndicatif) : 'Prix de cession sur demande.'} Défraiements (transport, repas, hébergement) en sus selon la distance. Droits d'auteur à prévoir (SACD).</p>${!p.prixIndicatif ? manque(`prix de cession indicatif de ${p.titre}`) : ''}
<h2>Fiche technique</h2>${paragraphes(p.ficheTechnique.replace(/^À compléter.*$/m, ''))}${/À compléter/i.test(p.ficheTechnique) ? manque(`fiche technique de ${p.titre} (plateau, montage, lumière, son)`) : ''}
<h2>Captation intégrale</h2><p>La captation intégrale est envoyée sur demande aux programmateurs : choisissez « Recevoir la captation intégrale » dans le formulaire ci-dessous.</p>
${p.lienDossier && /^https?:/.test(p.lienDossier) ? `<p><a class="bouton" href="${e(p.lienDossier)}" target="_blank" rel="noopener">Télécharger le dossier de diffusion ↗</a></p>` : manque(`lien du dossier de diffusion de ${p.titre}`)}
<h2 id="demande">Recevoir la captation et un devis</h2><p>La demande ne vous engage à rien.</p>${formulaire(pre, 'Devis pour une représentation', p.titre)}
</div><aside>
${p.teaser ? video(p.teaser, `Bande-annonce de ${p.titre}`, u) : ''}
<div class="encadre"><h2>En bref</h2><p>${paragraphes(p.accroche || p.resume.split('\n')[0])}</p><p><a href="${pre}spectacles/${s}.html">Page publique du spectacle →</a></p></div>
${k.email ? `<div class="encadre"><h2>Contact direct</h2><p><a href="mailto:${e(k.email)}">${e(k.email)}</a>${k.telephone ? `<br>${e(k.telephone)}` : ''}</p></div>` : ''}
</aside></div>`,
    });
  }

  // ---------- agenda ----------
  page({
    chemin: 'agenda.html', titre: 'Agenda', actif: 'agenda',
    description: `Les prochaines représentations de ${nom} : dates, lieux et réservations.`,
    jsonld: evenementsLd(dates),
    contenu: `<section class="cadre"><h1>Agenda</h1>
${dates.length ? listeDates(dates, '') : `<p>Les prochaines dates seront bientôt annoncées.</p>${manque('dates de la tournée dans l\'agenda de l\'outil')}`}
${archives.length ? `<h2>Déjà joué</h2><details><summary>${archives.length} représentation${archives.length > 1 ? 's' : ''}</summary>${listeDates(archives.slice(0, 80), '')}</details>` : ''}
<p class="discret">Vous souhaitez accueillir un spectacle ? <a href="pro.html">Espace programmateurs</a>.</p></section>`,
  });

  // ---------- actions culturelles et scolaires ----------
  const actions = lignes(r.actionsCulturelles).map(paire);
  page({
    chemin: 'actions-culturelles.html', titre: 'Actions culturelles', actif: 'actions-culturelles',
    description: `Ateliers d'écriture, théâtre-forum pour les collectivités, rencontres et résidences proposés par ${nom} autour de ses spectacles.`,
    contenu: `<section class="cadre"><h1>Actions culturelles</h1><p class="intro">Autour des spectacles, la compagnie rend les publics acteurs : élèves, adultes, familles, personnes éloignées de la culture.</p>
<div class="cartes actions">${actions.map(([t, desc]) => `<div class="action"><h2>${e(t)}</h2><p>${e(desc)}</p></div>`).join('')}</div>
${manque('durée, jauge et tarif indicatif des ateliers')}
<p><a class="bouton" href="etablissements-scolaires.html">Vous êtes un établissement scolaire</a> <a class="bouton principal" href="contact.html?objet=atelier">Demander un atelier</a></p></section>`,
  });
  page({
    chemin: 'etablissements-scolaires.html', titre: 'Établissements scolaires', actif: 'actions-culturelles',
    description: `Spectacles et ateliers pour collèges et lycées : harcèlement, autisme et différence. Référencement ADAGE et pass Culture en cours.`,
    contenu: `<section class="cadre"><h1>Pour les établissements scolaires</h1>${paragraphes(r.scolaires)}
<div class="cartes">${pieces.map((p) => carte(p, '')).join('')}</div>
${manque('dossier pédagogique et référencement ADAGE / pass Culture')}
<h2>Demander une séance scolaire</h2>${formulaire('', 'Séance scolaire')}</section>`,
  });

  // ---------- compagnie ----------
  page({
    chemin: 'compagnie.html', titre: 'La compagnie', actif: 'compagnie',
    description: `${nom} : démarche, équipe et partenaires.`,
    contenu: `<section class="cadre"><h1>La compagnie</h1>${paragraphes(r.presentation || c.presentation)}
<h2>L'auteur</h2>${paragraphes(r.auteur)}
${pieces.some((p) => p.distribution) ? `<h2>Les équipes</h2><div class="cartes">${pieces.map((p) => `<div class="action"><h3>${e(p.titre)}</h3><p>${e(p.distribution).replace(/\n/g, '<br>')}</p></div>`).join('')}</div>` : ''}
${r.partenaires ? `<h2>Partenaires et soutiens</h2><p>${e(r.partenaires)}</p>` : ''}
${manque('photos de l\'équipe')}</section>`,
  });

  // ---------- contact ----------
  if (!k.adresse) manque('adresse du siège');
  page({
    chemin: 'contact.html', titre: 'Contact', actif: 'contact',
    description: `Contacter ${nom} : demande de devis, séance scolaire, atelier, presse.`,
    contenu: `<section class="cadre colonnes"><div class="principal"><h1>Contact</h1><p>Une question, une demande de devis, une séance scolaire ? Écrivez-nous, nous répondons sous 48 heures.</p>${formulaire('', 'Devis pour une représentation')}</div>
<aside><div class="encadre"><h2>Directement</h2><p>${k.email ? `<a href="mailto:${e(k.email)}">${e(k.email)}</a>` : ''}${k.telephone ? `<br>${e(k.telephone)}` : ''}</p>${k.adresse ? `<p>${e(k.adresse).replace(/\n/g, '<br>')}${k.ville ? `<br>${e(k.ville)}` : ''}</p>` : manque('adresse du siège')}</div>
${r.contactPresse ? `<div class="encadre"><h2>Presse</h2><p>${e(r.contactPresse)}</p><p><a href="presse.html">Espace presse →</a></p></div>` : ''}</aside></section>`,
  });

  // ---------- espace pro ----------
  page({
    chemin: 'pro.html', titre: 'Espace programmateurs', noindex: true,
    description: `Dossiers de diffusion, fiches techniques, conditions et demandes de devis pour les spectacles de ${nom}.`,
    contenu: `<section class="cadre"><p class="sur-titre">Espace programmateurs</p><h1>Programmer ${pieces.map((p) => `« ${e(p.titre)} »`).join(' ou ')}</h1><p class="intro">Le dossier, la fiche technique, les conditions et la captation intégrale de chaque spectacle, et un formulaire de devis auquel ${e(k.signataire || 'la compagnie')} répond sous 48 heures.</p>
<div class="cartes">${pieces.map((p) => { const u = universDe(p); return `<a class="carte-piece" href="pro/${slugPiece(p.titre)}.html" style="--d: ${u.dominante}; --a: ${u.accent}; --t: ${texteSur(u.dominante)}"><span class="titre-affiche">${e(p.titre)}</span><span class="corps"><span class="infos">${infosPiece(p).map(e).join(' · ')}</span><span>Fiche technique, conditions, devis →</span></span></a>`; }).join('')}</div>
<h2>Comment ça se passe</h2><ol class="etapes">
<li>Vous demandez un devis ou la captation intégrale, par le formulaire ou par mail.</li>
<li>Nous vous envoyons un devis chiffré, le lien privé de la captation et la fiche technique.</li>
<li>Nous fixons la date, réglons la technique avec votre régisseur et, si vous le souhaitez, l'atelier ou la rencontre.</li>
<li>${e(nom)}${k.licence ? `, association titulaire de la licence d'entrepreneur de spectacles ${e(k.licence)} et non assujettie à la TVA,` : ''} établit le contrat de cession. Les ateliers sont facturés séparément.</li></ol>
<h2>Vos questions</h2><dl class="faq">
<dt>Combien coûte une représentation ?</dt><dd>${pieces.some((p) => p.prixIndicatif) ? pieces.filter((p) => p.prixIndicatif).map((p) => `« ${e(p.titre)} » : ${e(p.prixIndicatif!)}`).join('<br>') + '<br>' : 'Le prix de cession figure sur le devis. '}S'y ajoutent les défraiements (transport, repas, hébergement) selon la distance, et les droits d'auteur.${pieces.some((p) => !p.prixIndicatif) ? ` ${manque('fourchette de prix par pièce (tout public, scolaire, deux séances le même jour)')}` : ''}</dd>
<dt>Peut-on jouer hors d'un théâtre ?</dt><dd>${pieces.map((p) => `« ${e(p.titre)} » : ${e(p.ficheTechnique.split('\n')[0].replace(/^À compléter.*$/, ''))}`).join('<br>')} ${manque('lieux possibles hors théâtre et dimensions minimales')}</dd>
<dt>Combien de temps sur place ?</dt><dd>Montage et démontage sont détaillés dans la fiche technique de chaque pièce. ${manque('temps de montage et de démontage')}</dd>
<dt>Peut-on voir le spectacle avant de décider ?</dt><dd>Oui : la captation intégrale vous est envoyée en lien privé, et les dates publiques sont dans l'<a href="agenda.html">agenda</a>.</dd>
</dl>
<h2 id="demande">Recevoir la captation et un devis</h2><p>La demande ne vous engage à rien.</p>${formulaire('', 'Recevoir la captation intégrale', 'Les deux')}</section>`,
  });

  // ---------- presse ----------
  page({
    chemin: 'presse.html', titre: 'Espace presse', actif: '',
    description: `Revue de presse, photos et contact presse de ${nom}.`,
    contenu: `<section class="cadre"><h1>Espace presse</h1>${r.contactPresse ? `<p>Contact presse : ${e(r.contactPresse)}${k.email ? ` · <a href="mailto:${e(k.email)}">${e(k.email)}</a>` : ''}</p>` : ''}
${pieces.map((p) => `<h2>${e(p.titre)}</h2>${citationsDe(p).length ? `<ul>${citationsDe(p).map((x) => `<li>« ${e(x.texte.replace(/^«\s*|\s*»$/g, ''))} » <em>${e(x.source)}</em></li>`).join('')}</ul>` : '<p>Revue de presse à venir.</p>'}`).join('')}
${manque('communiqué de presse et photos haute définition à télécharger')}</section>`,
  });

  // ---------- mentions légales ----------
  page({
    chemin: 'mentions-legales.html', titre: 'Mentions légales et données personnelles', noindex: false,
    description: `Mentions légales et politique de données personnelles du site de ${nom}.`,
    contenu: `<section class="cadre texte"><h1>Mentions légales</h1>
<h2>Éditeur</h2><p>${e(nom)}, association loi 1901${k.adresse ? `, ${e(k.adresse.replace(/\n/g, ', '))}${k.ville ? ` ${e(k.ville)}` : ''}` : ` ${manque('adresse du siège')}`}.${k.siret ? ` SIRET ${e(k.siret)}.` : ''}${k.licence ? ` Licence d'entrepreneur de spectacles ${e(k.licence)}.` : ''} Directeur de la publication : ${e(k.signataire || 'le président de l\'association')}. Contact : ${e(k.email)}.</p>
<h2>Hébergement</h2><p>${e(r.hebergeur)}.</p>
<h2>Crédits</h2><p>Textes : ${e(nom)}. Photos : leurs auteurs, crédités sous chaque image.</p>
<h1>Données personnelles</h1>
<p>Ce site ne dépose aucun cookie et n'utilise aucun outil de mesure d'audience tiers. Un compteur anonyme des pages vues (sans adresse IP ni identifiant) est tenu par le serveur.</p>
<p>Les vidéos sont hébergées par YouTube et ne se chargent que si vous cliquez dessus ; YouTube peut alors déposer ses propres cookies.</p>
<p>Les informations envoyées par le formulaire de contact (structure, nom, fonction, e-mail, téléphone, message) servent uniquement à répondre à votre demande et à suivre la relation professionnelle avec votre structure. Elles ne sont ni vendues ni cédées. Elles sont conservées trois ans après le dernier échange, puis supprimées.</p>
<p>Vous pouvez demander l'accès, la rectification ou l'effacement de vos données, ou vous opposer à tout envoi, en écrivant à ${k.email ? `<a href="mailto:${e(k.email)}">${e(k.email)}</a>` : 'la compagnie'}. Vous pouvez aussi saisir la CNIL (cnil.fr).</p></section>`,
  });

  // ---------- 404, plan du site, robots ----------
  page({ chemin: '404.html', titre: 'Page introuvable', noindex: true, description: 'Page introuvable.', contenu: `<section class="cadre"><h1>Page introuvable</h1><p>Cette page n'existe pas ou plus. <a href="${urlSite || '.'}/">Retour à l'accueil</a>.</p></section>` });
  if (urlSite) {
    const publiques = Object.keys(pages).filter((ch) => !ch.startsWith('pro') && ch !== '404.html');
    pages['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publiques.map((ch) => `<url><loc>${urlSite}/${ch.replace(/(index)?\.html$/, '')}</loc><lastmod>${d.aujourdhui}</lastmod></url>`).join('\n')}\n</urlset>\n`;
  }
  pages['robots.txt'] = `User-agent: *\nDisallow: /pro\n${urlSite ? `Sitemap: ${urlSite}/sitemap.xml\n` : ''}`;

  return { pages, images: [...images], manques };
}

/** Page d'accueil seule (aperçu et compatibilité). */
export const genererSite = (d: DonneesSite) => genererPages(d).pages['index.html'];

// ---------- feuille de style commune ----------
function css(c: Charte) {
  return `
:root { --p: ${c.couleurPrincipale}; --s: ${c.couleurSecondaire}; --fond: ${c.couleurFond}; --texte: ${c.couleurTexte}; --doux: color-mix(in srgb, var(--texte) 68%, var(--fond)); --ligne: color-mix(in srgb, var(--texte) 14%, var(--fond)); }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--fond); color: var(--texte); font: 18px/1.6 ${pile(c.policeTexte)}; }
h1, h2, h3 { font-family: ${pile(c.policeTitre)}; line-height: 1.15; color: var(--p); text-wrap: balance; }
h1 { font-size: clamp(2rem, 5vw, 3.2rem); margin: .2em 0 .4em; }
h2 { font-size: clamp(1.4rem, 3vw, 1.9rem); margin: 1.6em 0 .5em; }
a { color: var(--p); }
img { max-width: 100%; display: block; }
.cadre { max-width: 1120px; margin: 0 auto; padding: 0 1.25rem; }
section.cadre { padding-top: 2rem; padding-bottom: 2rem; }
.evitement { position: absolute; left: -999px; } .evitement:focus { left: 1rem; top: 1rem; background: #fff; padding: .5rem; z-index: 9; }
.haut { background: var(--p); color: #fff; position: sticky; top: 0; z-index: 5; }
.haut .cadre { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding-top: .6rem; padding-bottom: .6rem; }
.marque { display: flex; align-items: center; gap: .6rem; color: #fff; text-decoration: none; font-family: ${pile(c.policeTitre)}; font-weight: 700; font-size: 1.25rem; }
.marque img { height: 40px; width: 40px; background: var(--fond); padding: 3px; }
.haut nav { display: flex; gap: .2rem 1.1rem; flex-wrap: wrap; align-items: center; }
.haut nav a { color: #fff; text-decoration: none; font-weight: 500; padding: .2rem 0; border-bottom: 2px solid transparent; }
.haut nav a[aria-current] { border-bottom-color: var(--s); }
.haut nav a.pro { background: var(--s); color: var(--texte); padding: .3rem .8rem; font-weight: 700; }
.bandeau-test { background: #fff3c4; color: #5a4300; text-align: center; font-size: .9rem; padding: .35rem 1rem; }
.manque { display: inline-block; background: #fff3c4; color: #5a4300; border: 1px dashed #c9a100; font-size: .85rem; padding: .1rem .5rem; margin: .3rem 0; font-family: system-ui, sans-serif; }
.bouton { display: inline-block; padding: .65rem 1.2rem; border: 2px solid var(--p); color: var(--p); text-decoration: none; font-weight: 700; background: transparent; font: inherit; font-weight: 700; cursor: pointer; margin: .2rem .3rem .2rem 0; }
.bouton.principal { background: var(--p); color: #fff; }
.bouton.clair { border-color: #fff; color: #fff; }
.bouton.petit { padding: .3rem .8rem; font-size: .9rem; }
.discret { color: var(--doux); font-size: .92rem; }
.intro { font-size: 1.15rem; max-width: 46rem; }
.sur-titre { text-transform: uppercase; letter-spacing: .08em; font-size: .85rem; font-weight: 700; margin: 0; opacity: .85; }
.une { position: relative; background: var(--p) var(--photo, none) center / cover no-repeat; color: #fff; min-height: 72vh; display: flex; align-items: flex-end; }
.une::before { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,20,28,.15) 0%, rgba(10,20,28,.82) 75%); }
.une .cadre { position: relative; padding-top: 5rem; padding-bottom: 3rem; width: 100%; }
.une h1 { color: #fff; max-width: 18ch; font-size: clamp(2.3rem, 6vw, 4rem); }
.une .intro { color: #f3f1ea; }
.une .baseline { color: var(--s); font-weight: 700; }
.credit-une { position: absolute; right: .8rem; bottom: .5rem; font-size: .75rem; color: #ffffffb0; }
.cartes { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.4rem; }
.cartes.publics { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
.carte-piece { display: flex; flex-direction: column; background: #fff; border: 1px solid var(--ligne); text-decoration: none; color: var(--texte); overflow: hidden; }
.carte-piece img { aspect-ratio: 4 / 3; object-fit: cover; object-position: 50% 18%; width: 100%; }
.carte-piece .titre-affiche { background: var(--d); color: var(--t); border-bottom: 5px solid var(--a); padding: .7rem 1.2rem .5rem; }
.carte-piece .corps { padding: 1rem 1.2rem 1.2rem; display: grid; gap: .5rem; }
.carte-piece .infos { color: var(--doux); font-size: .92rem; }
.titre-affiche { font: 400 clamp(2rem, 5vw, 3.2rem)/1 'Bebas Neue', Oswald, Impact, sans-serif; letter-spacing: .02em; display: block; }
.action { background: #fff; border: 1px solid var(--ligne); border-top: 4px solid var(--s); padding: 1rem 1.2rem; }
.action h2, .action h3 { margin-top: 0; font-size: 1.25rem; }
.faq dt { font-weight: 700; margin-top: 1rem; }
.faq dd { margin: .3rem 0 0; }
.etapes li, .arguments li { margin-bottom: .5rem; }
.tete-piece { background: var(--d); color: var(--t); border-bottom: 8px solid var(--a); padding: 2.5rem 0 2rem; }
.tete-piece h1 { color: var(--t); font-size: clamp(3rem, 10vw, 6rem); margin: .1em 0; }
.tete-piece .accroche { font-size: 1.25rem; max-width: 44rem; }
.tete-piece .infos { font-weight: 700; }
/* Bandeau de la pièce sur photo : voile de la couleur de la pièce assombri, pour garder le texte blanc lisible. */
.tete-piece.avec-photo { position: relative; color: #fff; padding: 5rem 0 3rem; min-height: 46vh; display: flex; align-items: flex-end;
  background: linear-gradient(90deg, rgb(12 20 26 / .82) 0%, rgb(12 20 26 / .55) 55%, rgb(12 20 26 / .25) 100%), linear-gradient(color-mix(in srgb, var(--d) 45%, transparent), color-mix(in srgb, var(--d) 45%, transparent)), var(--photo) var(--cadrage, 50% 30%) / cover no-repeat, var(--d); }
.tete-piece.avec-photo .cadre { width: 100%; }
.tete-piece.avec-photo h1, .tete-piece.avec-photo .sur-titre, .tete-piece.avec-photo .accroche, .tete-piece.avec-photo .infos { color: #fff; text-shadow: 0 1px 12px rgb(0 0 0 / .45); }
.colonnes { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 2.5rem; padding-top: 1.5rem; padding-bottom: 2rem; }
.encadre { border: 1px solid var(--ligne); background: #fff; padding: .2rem 1.2rem 1rem; margin-bottom: 1.2rem; }
.encadre h2 { font-size: 1.2rem; margin-top: 1rem; }
.encadre.accent { border-top: 4px solid var(--a, var(--s)); }
.video { margin: 1.2rem 0; }
.video.locale video { width: 100%; aspect-ratio: 16 / 9; display: block; background: #000; }
.video.locale figcaption { font-size: .85rem; opacity: .75; margin-top: .35rem; }
.video button, .video iframe { width: 100%; aspect-ratio: 16 / 9; border: 0; display: block; }
.video button { background: var(--d, var(--p)); color: #fff; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .4rem; font: inherit; font-weight: 700; font-size: 1.15rem; }
.video .lecture { width: 72px; height: 72px; border-radius: 50%; background: var(--a, var(--s)); color: #16222c; display: grid; place-items: center; font-size: 1.8rem; padding-left: 6px; }
.video small { font-weight: 400; opacity: .8; font-size: .8rem; }
.extraits { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; }
/* Galerie en colonnes : chaque photo garde son format d'origine (horizontale ou verticale), sans recadrage. */
.galerie { columns: 2 260px; column-gap: .8rem; }
.galerie figure { margin: 0 0 .8rem; break-inside: avoid; }
.galerie img { width: 100%; height: auto; display: block; }
figcaption { font-size: .78rem; color: var(--doux); padding-top: .2rem; }
.presse { background: var(--p); color: #fff; padding: 2rem 0; }
.presse h2 { color: #fff; margin-top: 0; }
.citations { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1.5rem; }
blockquote { margin: 0; border-left: 4px solid var(--s); padding-left: 1rem; }
blockquote p { font-family: ${pile(c.policeTitre)}; font-style: italic; font-size: 1.2rem; margin: 0 0 .4rem; }
blockquote footer { font-size: .9rem; opacity: .85; }
.dates { list-style: none; padding: 0; margin: 0; }
.dates li { display: grid; grid-template-columns: 11rem 1fr auto; gap: 1rem; align-items: center; padding: .8rem 0; border-bottom: 1px solid var(--ligne); }
.dates time { font-weight: 700; color: var(--p); } .dates time small { display: block; font-weight: 400; color: var(--doux); }
.bloc-pro { display: flex; justify-content: space-between; align-items: center; gap: 2rem; flex-wrap: wrap; border-top: 4px solid var(--s); margin-top: 1rem; }
.demande .grille { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem 1rem; }
.demande label { display: grid; gap: .2rem; font-weight: 500; font-size: .95rem; }
.demande .large { grid-column: 1 / -1; }
.demande .case { display: flex; gap: .5rem; align-items: flex-start; font-weight: 400; }
.demande input, .demande select, .demande textarea { font: inherit; padding: .55rem .7rem; border: 1px solid color-mix(in srgb, var(--texte) 30%, var(--fond)); background: #fff; color: var(--texte); width: 100%; }
.demande .case input { width: auto; margin-top: .35rem; }
.demande .piege { position: absolute; left: -9999px; }
.demande button { margin-top: 1rem; }
.reponse.ok { color: #1d6b3a; font-weight: 700; } .reponse.erreur { color: #a32020; }
.texte { max-width: 50rem; }
.bas { background: #16222c; color: #dfe5ea; margin-top: 3rem; padding: 2.5rem 0 1rem; font-size: .95rem; }
.bas a { color: #fff; }
.bas .cadre { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1.5rem; }
.bas .legal { max-width: 1120px; margin: 1.5rem auto 0; padding: 1rem 1.25rem 0; border-top: 1px solid #ffffff22; font-size: .8rem; color: #b9c3cb; }
:focus-visible { outline: 3px solid var(--s); outline-offset: 2px; }
@media (max-width: 820px) { .colonnes { grid-template-columns: 1fr; } .dates li { grid-template-columns: 1fr; gap: .2rem; } .demande .grille { grid-template-columns: 1fr; } body { font-size: 17px; } .haut nav { font-size: .95rem; } }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
`;
}

// ---------- script commun : vidéos au clic, formulaire de demande ----------
const SCRIPT = `
document.querySelectorAll('[data-yt]').forEach(function (b) {
  b.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0';
    f.title = b.getAttribute('aria-label') || 'Vidéo';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    b.replaceWith(f);
  });
});
var q = new URLSearchParams(location.search);
document.querySelectorAll('form.demande').forEach(function (f) {
  if (q.get('objet') === 'atelier') f.objet.value = 'Atelier ou action culturelle';
  if (q.get('objet') === 'captation') f.objet.value = 'Recevoir la captation intégrale';
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var r = f.querySelector('.reponse'), b = f.querySelector('button[type=submit]');
    var d = {}; new FormData(f).forEach(function (v, k) { d[k] = v; });
    d.page = location.pathname;
    b.disabled = true; r.className = 'reponse'; r.textContent = 'Envoi en cours…';
    fetch(f.dataset.adresse, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (x) { return x.json().then(function (j) { if (!x.ok) throw new Error(j.erreur || 'Erreur'); }); })
      .then(function () { f.reset(); r.className = 'reponse ok'; r.textContent = 'Merci, votre demande est bien arrivée. Nous vous répondons sous 48 heures.'; })
      .catch(function (err) {
        r.className = 'reponse erreur';
        var corps = Object.keys(d).filter(function (k) { return k !== 'site_web' && k !== 'consentement' && d[k]; }).map(function (k) { return k + ' : ' + d[k]; }).join('\\n');
        r.innerHTML = '';
        r.append((err && err.message && err.message !== 'Failed to fetch' ? err.message + ' ' : "L'envoi n'a pas abouti. ") + 'Vous pouvez nous écrire directement : ');
        if (f.dataset.mail) { var a = document.createElement('a'); a.href = 'mailto:' + f.dataset.mail + '?subject=' + encodeURIComponent('Demande : ' + (d.objet || '')) + '&body=' + encodeURIComponent(corps); a.textContent = f.dataset.mail; r.append(a); }
      })
      .finally(function () { b.disabled = false; });
  });
});
`;
