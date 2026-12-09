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
const deps = geo.features.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return { code: f.properties.code, nom: f.properties.nom, d: polys.map((p) => p.map(anneau).join('')).join('') };
}).sort((a, b) => a.code.localeCompare(b.code));
writeFileSync('src/data/departements.ts',
  '// Fichier généré par scripts/carte-departements.mjs — ne pas modifier à la main.\n' +
  '// Source : france-geojson (IGN / INSEE, Licence Ouverte).\n' +
  `export const DEPARTEMENTS: { code: string; nom: string; d: string }[] = ${JSON.stringify(deps)};\n`);
writeFileSync('src/data/noms-departements.ts',
  '// Fichier généré par scripts/carte-departements.mjs — ne pas modifier à la main.\n' +
  `export const NOMS_DEPARTEMENTS: [string, string][] = ${JSON.stringify(deps.map((d) => [d.code, d.nom]))};\n`);
console.log(deps.length, 'départements');
