/**
 * Graphiques en SVG, aux couleurs de la charte Mauteurs. Le même SVG sert à l'écran et dans les rapports PDF.
 * Marques fines, une teinte par série, valeurs écrites à côté des barres (pas de couleur seule pour porter l'information).
 */
export const COULEURS = { nuit: '#2a546c', laiton: '#c8a96b', sarcelle: '#489890', ardoise: '#56697e', encre: '#16222c', grille: '#e3e0d6', alerte: '#b4532a' };
/** Ordre fixe des séries. */
export const SERIES = [COULEURS.nuit, COULEURS.laiton, COULEURS.sarcelle, COULEURS.ardoise];

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nombre = (v: number, unite = '') => (unite === '€' ? `${Math.round(v).toLocaleString('fr-FR')} €` : `${v.toLocaleString('fr-FR')}${unite}`);
const POLICE = `font-family="Alegreya Sans, Segoe UI, Helvetica, Arial, sans-serif"`;

export interface Donnee { libelle: string; valeur: number }

/** Barres horizontales : libellé à gauche, valeur à droite. */
export function svgBarres(donnees: Donnee[], o: { largeur?: number; couleur?: string; unite?: string } = {}): string {
  const largeur = o.largeur ?? 520, hLigne = 24, gauche = Math.min(200, Math.max(70, ...donnees.map((d) => d.libelle.length * 6.4))), droite = 70;
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  const piste = largeur - gauche - droite;
  const h = Math.max(hLigne, donnees.length * hLigne);
  const lignes = donnees.map((d, k) => {
    const y = k * hLigne;
    const w = Math.max(d.valeur > 0 ? 3 : 0, (d.valeur / max) * piste);
    const lib = d.libelle.length > 32 ? `${d.libelle.slice(0, 31)}…` : d.libelle;
    return `<g><title>${x(d.libelle)} : ${x(nombre(d.valeur, o.unite))}</title>
<text x="${gauche - 8}" y="${y + 16}" text-anchor="end" font-size="12" fill="${COULEURS.encre}">${x(lib)}</text>
<rect x="${gauche}" y="${y + 6}" width="${w.toFixed(1)}" height="13" rx="3" fill="${o.couleur ?? COULEURS.nuit}"/>
<text x="${gauche + w + 6}" y="${y + 16}" font-size="12" fill="${COULEURS.ardoise}">${x(nombre(d.valeur, o.unite))}</text></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${h}" width="${largeur}" height="${h}" ${POLICE} role="img">${lignes}</svg>`;
}

export interface Serie { nom: string; valeurs: number[]; couleur?: string }

/** Colonnes groupées (une à quatre séries) par période ; légende au-dessus dès deux séries. */
export function svgColonnes(periodes: string[], series: Serie[], o: { largeur?: number; hauteur?: number; unite?: string } = {}): string {
  const largeur = o.largeur ?? 560, hauteur = o.hauteur ?? 200;
  const haut = series.length > 1 ? 26 : 10, bas = 22, gauche = o.unite === '€' ? 56 : 30;
  const max = Math.max(1, ...series.flatMap((s) => s.valeurs));
  const pas = echelle(max);
  const plafond = Math.ceil(max / pas) * pas;
  const hPlot = hauteur - haut - bas;
  const groupe = (largeur - gauche) / Math.max(1, periodes.length);
  const lc = Math.min(18, (groupe - 6) / series.length - 2);
  const y = (v: number) => haut + hPlot - (v / plafond) * hPlot;
  const grille = [];
  for (let v = 0; v <= plafond; v += pas) {
    grille.push(`<line x1="${gauche}" x2="${largeur}" y1="${y(v)}" y2="${y(v)}" stroke="${COULEURS.grille}" stroke-width="1"/>
<text x="${gauche - 5}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="${COULEURS.ardoise}">${x(o.unite === '€' ? compact(v) : String(v))}</text>`);
  }
  const barres = periodes.map((p, i) => {
    const x0 = gauche + i * groupe + (groupe - series.length * (lc + 2)) / 2;
    const cols = series.map((s, k) => {
      const v = s.valeurs[i] ?? 0;
      const hb = Math.max(v > 0 ? 2 : 0, (v / plafond) * hPlot);
      return `<rect x="${(x0 + k * (lc + 2)).toFixed(1)}" y="${(haut + hPlot - hb).toFixed(1)}" width="${lc.toFixed(1)}" height="${hb.toFixed(1)}" rx="2" fill="${s.couleur ?? SERIES[k % SERIES.length]}"><title>${x(s.nom)}, ${x(p)} : ${x(nombre(v, o.unite))}</title></rect>`;
    }).join('');
    return `${cols}<text x="${(gauche + i * groupe + groupe / 2).toFixed(1)}" y="${hauteur - 6}" text-anchor="middle" font-size="10" fill="${COULEURS.ardoise}">${x(p)}</text>`;
  }).join('');
  const legende = series.length > 1 ? series.map((s, k) => {
    const lx = gauche + k * 130;
    return `<rect x="${lx}" y="4" width="10" height="10" rx="2" fill="${s.couleur ?? SERIES[k % SERIES.length]}"/><text x="${lx + 15}" y="13" font-size="11" fill="${COULEURS.encre}">${x(s.nom)}</text>`;
  }).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}" ${POLICE} role="img">${legende}${grille.join('')}${barres}</svg>`;
}

/** Barre de progression (prévu / réalisé, objectif) : piste grise, réalisé plein, valeur écrite. */
export function svgJauge(valeur: number, objectif: number, o: { largeur?: number; unite?: string; couleur?: string } = {}): string {
  const largeur = o.largeur ?? 300;
  const part = objectif > 0 ? Math.min(1, valeur / objectif) : 0;
  const texte = `${nombre(valeur, o.unite)} sur ${nombre(objectif, o.unite)}${objectif > 0 ? ` (${Math.round((valeur / objectif) * 100)} %)` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} 34" width="${largeur}" height="34" ${POLICE} role="img">
<rect x="0" y="4" width="${largeur}" height="10" rx="5" fill="${COULEURS.grille}"/>
<rect x="0" y="4" width="${(part * largeur).toFixed(1)}" height="10" rx="5" fill="${o.couleur ?? COULEURS.nuit}"/>
<text x="0" y="30" font-size="11" fill="${COULEURS.ardoise}">${x(texte)}</text></svg>`;
}

function echelle(max: number): number {
  const brut = max / 4;
  const p = 10 ** Math.floor(Math.log10(brut));
  return ([1, 2, 5, 10].map((m) => m * p).find((v) => v >= brut) ?? p * 10) || 1;
}
const compact = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k€` : `${v} €`);
