/** Charte graphique de la compagnie : identité visuelle réutilisée par le site, les documents et (au choix) l'application. */
export interface Charte {
  baseline: string;
  presentation: string;
  couleurPrincipale: string;
  couleurSecondaire: string;
  couleurFond: string;
  couleurTexte: string;
  policeTitre: string;
  policeTexte: string;
  /** Image en data: URL (PNG ou JPEG redimensionné), vide si aucun logo. */
  logo: string;
  tonEditorial: string;
  appliquerALApplication: boolean;
}

export const CHARTE_DEFAUT: Charte = {
  baseline: '', presentation: '', couleurPrincipale: '#2a546c', couleurSecondaire: '#c8a96b', couleurFond: '#fbfaf6',
  couleurTexte: '#16222c', policeTitre: 'Alegreya', policeTexte: 'Alegreya Sans', logo: '', tonEditorial: '', appliquerALApplication: false,
};

/** Polices proposées : celles « google » sont chargées depuis Google Fonts sur le site public. */
export const POLICES: { nom: string; pile: string; google?: string }[] = [
  { nom: 'Système', pile: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { nom: 'Georgia', pile: "Georgia, 'Times New Roman', serif" },
  { nom: 'Alegreya', pile: "Alegreya, Georgia, 'Times New Roman', serif", google: 'Alegreya:ital,wght@0,400;0,700;1,400' },
  { nom: 'Alegreya Sans', pile: "'Alegreya Sans', 'Segoe UI', Verdana, sans-serif", google: 'Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400' },
  { nom: 'Bebas Neue', pile: "'Bebas Neue', Oswald, Impact, 'Arial Narrow', sans-serif", google: 'Bebas+Neue' },
  { nom: 'Playfair Display', pile: "'Playfair Display', Georgia, serif", google: 'Playfair+Display:wght@400;700' },
  { nom: 'Cormorant Garamond', pile: "'Cormorant Garamond', Georgia, serif", google: 'Cormorant+Garamond:wght@400;600' },
  { nom: 'Libre Baskerville', pile: "'Libre Baskerville', Georgia, serif", google: 'Libre+Baskerville:wght@400;700' },
  { nom: 'Inter', pile: "Inter, system-ui, sans-serif", google: 'Inter:wght@400;600' },
  { nom: 'Work Sans', pile: "'Work Sans', system-ui, sans-serif", google: 'Work+Sans:wght@400;600' },
  { nom: 'Space Grotesk', pile: "'Space Grotesk', system-ui, sans-serif", google: 'Space+Grotesk:wght@400;600' },
];
export const pile = (nom: string) => (POLICES.find((p) => p.nom === nom) ?? POLICES[0]).pile;

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const v = (h.length === 3 ? h.split('').map((c) => c + c).join('') : h).match(/../g)!.map((x) => parseInt(x, 16) / 255);
  const [r, g, b] = v.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG entre deux couleurs (4,5 minimum pour du texte courant). */
export function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}

/** Couleur mélangée à du blanc (pour les fonds doux dérivés de la couleur principale). */
export function adoucir(hex: string, part = 0.88): string {
  const h = hex.replace('#', '');
  const v = h.match(/../g)!.map((x) => parseInt(x, 16));
  return `#${v.map((c) => Math.round(c + (255 - c) * part).toString(16).padStart(2, '0')).join('')}`;
}

/** Applique (ou retire) la charte sur l'application elle-même, via les variables CSS. */
export function appliquerCharte(c: Charte | null, racine: HTMLElement = document.documentElement) {
  const vars = ['--accent', '--accent-doux', '--fond', '--encre', '--police', '--police-titre'];
  if (!c || !c.appliquerALApplication) { vars.forEach((v) => racine.style.removeProperty(v)); return; }
  racine.style.setProperty('--accent', c.couleurPrincipale);
  racine.style.setProperty('--accent-doux', adoucir(c.couleurPrincipale));
  racine.style.setProperty('--fond', c.couleurFond);
  racine.style.setProperty('--encre', c.couleurTexte);
  racine.style.setProperty('--police', pile(c.policeTexte));
  racine.style.setProperty('--police-titre', pile(c.policeTitre));
}
