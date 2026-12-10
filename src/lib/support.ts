/** Chat d'aide : appels au serveur, conversation gardée sur l'appareil, mise en forme des réponses. */
export interface MessageSupport { role: 'user' | 'assistant'; content: string }

const CLE = 'support-conversation';
export const lireConversation = (): MessageSupport[] => {
  try { const v = JSON.parse(localStorage.getItem(CLE) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};
export const garderConversation = (m: MessageSupport[]) => {
  try { if (m.length) localStorage.setItem(CLE, JSON.stringify(m.slice(-40))); else localStorage.removeItem(CLE); } catch { /* stockage plein */ }
};

export async function poser(messages: MessageSupport[], page: string): Promise<{ reponse: string; restantJour: number }> {
  const rep = await fetch('api/support', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    // Seuls les 20 derniers messages partent : le serveur ne garde rien de la conversation.
    body: JSON.stringify({ messages: messages.slice(-20), page }),
  });
  const r = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(r.erreur ?? (rep.status === 0 ? 'Pas de connexion internet.' : `Erreur ${rep.status}`));
  return r;
}

export async function etatSupport(): Promise<{ restantJour: number; parJour: number } | null> {
  try {
    const rep = await fetch('api/support/etat', { credentials: 'same-origin' });
    return rep.ok ? await rep.json() : null;
  } catch { return null; }
}

// ---------- Markdown réduit (paragraphes, listes, gras, italique, code, liens) ----------
export type Morceau =
  | { t: 'texte'; v: string } | { t: 'gras'; v: string } | { t: 'italique'; v: string } | { t: 'code'; v: string }
  | { t: 'lien'; v: string; href: string; interne: boolean };
export type Bloc = { t: 'p'; l: Morceau[][] } | { t: 'ul' | 'ol'; items: Morceau[][] };

/** Un lien n'est gardé que vers une page de l'outil (#/…) ou une adresse https ; le reste devient du texte. */
export function lienSur(href: string): { href: string; interne: boolean } | null {
  const h = href.trim();
  const interne = /^#?\/[\w\-/?=&.%]*$/.exec(h);
  if (interne) return { href: h.startsWith('#') ? h.slice(1) : h, interne: true };
  if (/^https:\/\/[^\s"'<>]+$/.test(h)) return { href: h, interne: false };
  return null;
}

export function enLigne(texte: string): Morceau[] {
  const res: Morceau[] = [];
  const motif = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(?<![\w*])\*([^*\n]+)\*(?!\w)/g;
  let i = 0;
  for (const m of texte.matchAll(motif)) {
    if (m.index! > i) res.push({ t: 'texte', v: texte.slice(i, m.index) });
    if (m[1] !== undefined) res.push({ t: 'gras', v: m[1] });
    else if (m[2] !== undefined) res.push({ t: 'code', v: m[2] });
    else if (m[3] !== undefined) {
      const l = lienSur(m[4]);
      res.push(l ? { t: 'lien', v: m[3], ...l } : { t: 'texte', v: m[3] });
    } else res.push({ t: 'italique', v: m[5] });
    i = m.index! + m[0].length;
  }
  if (i < texte.length) res.push({ t: 'texte', v: texte.slice(i) });
  return res;
}

export function enBlocs(md: string): Bloc[] {
  const blocs: Bloc[] = [];
  for (const ligne of md.replace(/\r/g, '').split('\n')) {
    const puce = /^\s*[-*•]\s+(.*)$/.exec(ligne);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(ligne);
    const dernier = blocs[blocs.length - 1];
    if (puce || num) {
      const t = puce ? 'ul' : 'ol';
      const contenu = enLigne((puce ?? num)![1]);
      if (dernier && dernier.t === t) dernier.items.push(contenu);
      else blocs.push({ t, items: [contenu] });
    } else if (!ligne.trim()) {
      if (dernier && !(dernier.t === 'p' && dernier.l.length === 0)) blocs.push({ t: 'p', l: [] });
    } else {
      const texte = ligne.replace(/^#{1,6}\s+/, '');
      const contenu = /^#{1,6}\s/.test(ligne) ? [{ t: 'gras', v: texte } as Morceau] : enLigne(texte);
      if (dernier && dernier.t === 'p') dernier.l.push(contenu);
      else blocs.push({ t: 'p', l: [contenu] });
    }
  }
  return blocs.filter((b) => (b.t === 'p' ? b.l.length > 0 : true));
}

export const QUESTIONS_EXEMPLES = [
  'Comment ajouter une institution et lui associer un contact ?',
  'Comment préparer un envoi groupé à une liste de diffusion ?',
  'Comment transformer un devis en facture ?',
  'Où voir les relances à faire aujourd\'hui ?',
  'Comment faire une sauvegarde de mes données ?',
];
