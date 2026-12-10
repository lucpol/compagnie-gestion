import alegreya400 from '@fontsource/alegreya/files/alegreya-latin-400-normal.woff?url';
import alegreya400i from '@fontsource/alegreya/files/alegreya-latin-400-italic.woff?url';
import alegreya700 from '@fontsource/alegreya/files/alegreya-latin-700-normal.woff?url';
import alegreya700i from '@fontsource/alegreya/files/alegreya-latin-700-italic.woff?url';
import sans400 from '@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff?url';
import sans400i from '@fontsource/alegreya-sans/files/alegreya-sans-latin-400-italic.woff?url';
import sans700 from '@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff?url';
import sans700i from '@fontsource/alegreya-sans/files/alegreya-sans-latin-700-italic.woff?url';
import logoM from '../assets/mauteurs-M.png';

/**
 * Polices de la charte (Alegreya pour les titres, Alegreya Sans pour le texte) et logo M, pour pdfmake.
 * Les fichiers viennent des paquets @fontsource déjà utilisés par l'outil : rien à télécharger ailleurs.
 */
const FICHIERS: Record<string, string> = {
  'Alegreya-400.woff': alegreya400, 'Alegreya-400i.woff': alegreya400i, 'Alegreya-700.woff': alegreya700, 'Alegreya-700i.woff': alegreya700i,
  'AlegreyaSans-400.woff': sans400, 'AlegreyaSans-400i.woff': sans400i, 'AlegreyaSans-700.woff': sans700, 'AlegreyaSans-700i.woff': sans700i,
};

const enBase64 = async (url: string) => {
  const octets = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s);
};

interface PdfMake {
  addVirtualFileSystem: (vfs: Record<string, string>) => void;
  addFonts: (fonts: Record<string, { normal: string; bold: string; italics: string; bolditalics: string }>) => void;
}

/** Ajoute les polices de la charte à pdfmake et renvoie le logo en data URL. */
export async function preparerCharte(pdfMake: PdfMake): Promise<{ logo: string }> {
  const entrees = await Promise.all(Object.entries(FICHIERS).map(async ([nom, url]) => [nom, await enBase64(url)] as const));
  pdfMake.addVirtualFileSystem(Object.fromEntries(entrees));
  pdfMake.addFonts({
    Alegreya: { normal: 'Alegreya-400.woff', italics: 'Alegreya-400i.woff', bold: 'Alegreya-700.woff', bolditalics: 'Alegreya-700i.woff' },
    AlegreyaSans: { normal: 'AlegreyaSans-400.woff', italics: 'AlegreyaSans-400i.woff', bold: 'AlegreyaSans-700.woff', bolditalics: 'AlegreyaSans-700i.woff' },
  });
  return { logo: `data:image/png;base64,${await enBase64(logoM)}` };
}
