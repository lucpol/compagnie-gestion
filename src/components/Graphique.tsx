/** Affiche un graphique SVG produit par src/lib/graphiques.ts, à la largeur de son conteneur. */
export default function Graphique({ svg, titre }: { svg: string; titre?: string }) {
  return <div className="graphique" aria-label={titre} dangerouslySetInnerHTML={{ __html: svg }} />;
}
