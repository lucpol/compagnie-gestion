// Génère src/data/departements.ts (tracés SVG des départements de métropole) à partir du GeoJSON
// « départements version simplifiée » de france-geojson (données IGN / INSEE, Licence Ouverte).
// Usage : node scripts/carte-departements.mjs chemin/vers/departements.geojson
import { readFileSync, writeFileSync } from 'node:fs';
import { PROJ } from './projection.mjs';

const geo = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const pt = ([lon, lat]) => PROJ(lon, lat).map((v) => Math.round(v * 10) / 10);
const anneau = (r) => {
  const pts = r.map(pt).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
  return 'M' + pts.map((p) => p.join(',')).join('L') + 'Z';
};
// Centre de l'étiquette : centroïde (pondéré par l'aire) du plus grand polygone du département.
function centre(polys) {
  let meilleur = null;
  for (const p of polys) {
    const r = p[0].map(([lon, lat]) => PROJ(lon, lat));
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < r.length - 1; i++) {
      const f = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
      a += f; cx += (r[i][0] + r[i + 1][0]) * f; cy += (r[i][1] + r[i + 1][1]) * f;
    }
    if (!meilleur || Math.abs(a) > Math.abs(meilleur.a)) meilleur = { a, x: cx / (3 * a), y: cy / (3 * a) };
  }
  return [Math.round(meilleur.x * 10) / 10, Math.round(meilleur.y * 10) / 10];
}
const deps = geo.features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const [lx, ly] = centre(polys);
  return { code: f.properties.code, nom: f.properties.nom, d: polys.map((p) => p.map(anneau).join('')).join(''), lx, ly };
}).sort((a, b) => a.code.localeCompare(b.code));

// Coloration : deux départements voisins (qui partagent un point de frontière) n'ont jamais la même couleur.
const cle = ([lon, lat]) => `${lon.toFixed(3)},${lat.toFixed(3)}`;
const pointsDe = new Map(geo.features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return [f.properties.code, new Set(polys.flat(2).map(cle))];
}));
const voisins = new Map(deps.map((d) => [d.code, new Set()]));
for (const a of deps) for (const b of deps) {
  if (a.code >= b.code) continue;
  const pa = pointsDe.get(a.code), pb = pointsDe.get(b.code);
  for (const k of pa) if (pb.has(k)) { voisins.get(a.code).add(b.code); voisins.get(b.code).add(a.code); break; }
}
const couleur = new Map();
for (const d of [...deps].sort((a, b) => voisins.get(b.code).size - voisins.get(a.code).size)) {
  const prises = new Set([...voisins.get(d.code)].map((v) => couleur.get(v)));
  let c = 0;
  while (prises.has(c)) c++;
  couleur.set(d.code, c);
}
for (const d of deps) d.c = couleur.get(d.code);
console.log('paires de voisins :', [...voisins.values()].reduce((s, v) => s + v.size, 0) / 2, 'sans voisin :', deps.filter((d) => !voisins.get(d.code).size).map((d) => d.code).join(' '));
console.log('couleurs utilisées :', Math.max(...couleur.values()) + 1);
writeFileSync('src/data/departements.ts',
  '// Fichier généré par scripts/carte-departements.mjs — ne pas modifier à la main.\n' +
  '// Source : france-geojson (IGN / INSEE, Licence Ouverte).\n' +
  `export const DEPARTEMENTS: { code: string; nom: string; d: string; c: number; lx: number; ly: number }[] = ${JSON.stringify(deps)};\n`);
writeFileSync('src/data/noms-departements.ts',
  '// Fichier généré par scripts/carte-departements.mjs — ne pas modifier à la main.\n' +
  `export const NOMS_DEPARTEMENTS: [string, string][] = ${JSON.stringify(deps.map((d) => [d.code, d.nom]))};\n`);
console.log(deps.length, 'départements');
