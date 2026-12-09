import { zipSync, strToU8 } from 'fflate';
import type { SiteGenere } from './site';

/** Images fournies avec l'outil (public/site-images), lues au moment de publier. */
async function lireImages(noms: string[]): Promise<{ nom: string; octets: Uint8Array }[]> {
  const res: { nom: string; octets: Uint8Array }[] = [];
  for (const nom of noms) {
    const rep = await fetch(`site-images/${encodeURIComponent(nom)}`);
    if (!rep.ok || !(rep.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`Image introuvable dans l'outil : ${nom}`);
    res.push({ nom, octets: new Uint8Array(await rep.arrayBuffer()) });
  }
  return res;
}

const enBase64 = (o: Uint8Array) => {
  let s = '';
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(s);
};

/** Envoie le site au serveur de l'outil, qui le met en ligne (compagnie-gestion.fly.dev/site/ et le domaine du site). */
export async function publierSite(site: SiteGenere): Promise<{ fichiers: number; publieLe: string }> {
  const images = await lireImages(site.images);
  const fichiers = [
    ...Object.entries(site.pages).map(([chemin, contenu]) => ({ chemin, contenu })),
    ...images.map((i) => ({ chemin: `images/${i.nom}`, contenu: enBase64(i.octets), base64: true })),
  ];
  const rep = await fetch('api/site/publier', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fichiers }),
  });
  const j = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(j.erreur ?? `Erreur ${rep.status}`);
  return j;
}

/** Le site complet en archive .zip (pour un autre hébergeur ou une copie de sauvegarde). */
export async function zipSite(site: SiteGenere): Promise<Uint8Array> {
  const images = await lireImages(site.images);
  const arbre: Record<string, Uint8Array> = {};
  for (const [chemin, contenu] of Object.entries(site.pages)) arbre[chemin] = strToU8(contenu);
  for (const i of images) arbre[`images/${i.nom}`] = i.octets;
  return zipSync(arbre, { level: 6 });
}

/** Pages vues du site public sur 90 jours, regroupées par page. */
export async function lireVisites(): Promise<{ page: string; n: number }[]> {
  const rep = await fetch('api/site/visites', { credentials: 'same-origin' });
  if (!rep.ok) return [];
  const { visites = [] } = (await rep.json()) as { visites: { jour: string; page: string; n: number }[] };
  const total = new Map<string, number>();
  for (const v of visites) total.set(v.page, (total.get(v.page) ?? 0) + v.n);
  return [...total].map(([page, n]) => ({ page, n })).sort((a, b) => b.n - a.n);
}
