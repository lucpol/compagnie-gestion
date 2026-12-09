import type { Contact, Courrier, Echange } from '../db';
import type { Cible } from './cibles';
import { versCsv } from './donnees';

/** Une cible et tout ce qui la concerne, prête à exporter. */
export interface CibleComplete {
  cible: Cible;
  contacts: Contact[];
  echanges: Echange[];
  courriers: Courrier[];
}

export function assembler(liste: Cible[], contacts: Contact[], echanges: Echange[], courriers: Courrier[]): CibleComplete[] {
  const de = <T extends { institutionId?: number }>(t: T[], id: number) => t.filter((x) => x.institutionId === id);
  return liste.map((c) => {
    const id = c.institution.id!;
    return { cible: c, contacts: de(contacts, id), echanges: de(echanges, id).sort((a, b) => b.date.localeCompare(a.date)), courriers: de(courriers, id) };
  });
}

const RAISONS: Record<string, string> = { ajoutee: 'ajoutée à la main', liste: 'dans une liste', contactee: 'contactée', analysee: 'conseil d\'approche' };
const raisons = (c: Cible) => c.criteres.map((k) => RAISONS[k] ?? k);
const nomContact = (k: Contact) => [k.civilite, k.prenom, k.nom].filter(Boolean).join(' ');
const noteParPiece = (c: Cible) => (c.institution.interet?.parPiece ?? []).map((p) => `${p.piece} ${p.score}`).join(' · ');

/** JSON complet : fiche, raisons du ciblage, listes, note d'intérêt, contacts, échanges, courriers, approches. */
export function versJson(liste: CibleComplete[]): string {
  return JSON.stringify({
    exporteLe: new Date().toISOString(),
    nombre: liste.length,
    cibles: liste.map(({ cible: c, contacts, echanges, courriers }) => ({
      fiche: c.institution,
      raisonsCiblage: raisons(c),
      listes: c.listes.map((l) => l.nom),
      interet: c.institution.interet ?? null,
      contacts, echanges, courriers,
      approches: c.analyses,
    })),
  }, null, 2);
}

/** Tableur (Excel, LibreOffice) : une ligne par cible. */
export function versCsvCibles(liste: CibleComplete[]): string {
  const lignes = liste.map(({ cible: c, contacts }) => {
    const i = c.institution;
    const a = c.analyses[0];
    return {
      nom: i.nom, type: i.type, adresse: i.adresse, ville: i.ville, departement: i.codeDepartement ?? i.departement, region: i.region,
      email: i.email, telephone: i.telephone, site: i.siteWeb, statut: i.statut, priorite: i.priorite, etiquettes: i.tags,
      note: i.interet?.score ?? '', pieceConseillee: i.interet?.piece ?? a?.piece ?? '', notesParPiece: noteParPiece(c), raisonNote: i.interet?.raison ?? '',
      raisons: raisons(c), listes: c.listes.map((l) => l.nom), dernierEchange: c.dernierEchange?.date ?? '', relance: c.relance ?? '',
      contacts: contacts.map((k) => [nomContact(k), k.fonction, k.email].filter(Boolean).join(' – ')).join(' | '),
      prochaineEtape: a?.prochaineEtape ?? '', angle: a?.angle ?? '', notes: i.notes,
    };
  });
  return versCsv(lignes, [
    { cle: 'nom', titre: 'Nom' }, { cle: 'type', titre: 'Type' }, { cle: 'adresse', titre: 'Adresse' }, { cle: 'ville', titre: 'Ville' },
    { cle: 'departement', titre: 'Département' }, { cle: 'region', titre: 'Région' }, { cle: 'email', titre: 'E-mail' },
    { cle: 'telephone', titre: 'Téléphone' }, { cle: 'site', titre: 'Site web' }, { cle: 'statut', titre: 'Statut' },
    { cle: 'priorite', titre: 'Priorité' }, { cle: 'etiquettes', titre: 'Étiquettes' }, { cle: 'note', titre: 'Note d\'intérêt' },
    { cle: 'pieceConseillee', titre: 'Pièce conseillée' }, { cle: 'notesParPiece', titre: 'Notes par pièce' }, { cle: 'raisonNote', titre: 'Raison de la note' },
    { cle: 'raisons', titre: 'Pourquoi ciblée' }, { cle: 'listes', titre: 'Listes' }, { cle: 'dernierEchange', titre: 'Dernier échange' },
    { cle: 'relance', titre: 'Relance prévue' }, { cle: 'contacts', titre: 'Contacts' }, { cle: 'prochaineEtape', titre: 'Prochaine étape' },
    { cle: 'angle', titre: 'Angle d\'approche' }, { cle: 'notes', titre: 'Notes' },
  ]);
}

/** Tableur : une ligne par contact des cibles (pour un publipostage). */
export function versCsvContacts(liste: CibleComplete[]): string {
  const lignes = liste.flatMap(({ cible: c, contacts }) => contacts.map((k) => ({
    civilite: k.civilite, prenom: k.prenom, nom: k.nom, fonction: k.fonction, email: k.email, telephone: k.telephone,
    institution: c.institution.nom, ville: c.institution.ville, note: c.institution.interet?.score ?? '', piece: c.institution.interet?.piece ?? '',
  })));
  return versCsv(lignes, [
    { cle: 'civilite', titre: 'Civilité' }, { cle: 'prenom', titre: 'Prénom' }, { cle: 'nom', titre: 'Nom' }, { cle: 'fonction', titre: 'Fonction' },
    { cle: 'email', titre: 'E-mail' }, { cle: 'telephone', titre: 'Téléphone' }, { cle: 'institution', titre: 'Institution' },
    { cle: 'ville', titre: 'Ville' }, { cle: 'note', titre: 'Note d\'intérêt' }, { cle: 'piece', titre: 'Pièce conseillée' },
  ]);
}

const vc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Carnet d'adresses (.vcf) : les contacts des cibles, à importer dans Gmail, Outlook ou un téléphone. */
export function versVcard(liste: CibleComplete[]): string {
  return liste.flatMap(({ cible: c, contacts }) => contacts.map((k) => [
    'BEGIN:VCARD', 'VERSION:3.0',
    `N:${vc(k.nom)};${vc(k.prenom)};;${vc(k.civilite)};`,
    `FN:${vc(nomContact(k) || c.institution.nom)}`,
    `ORG:${vc(c.institution.nom)}`,
    k.fonction && `TITLE:${vc(k.fonction)}`,
    k.email && `EMAIL;TYPE=INTERNET:${k.email}`,
    k.telephone && `TEL;TYPE=WORK:${k.telephone}`,
    c.institution.ville && `ADR;TYPE=WORK:;;${vc(c.institution.adresse)};${vc(c.institution.ville)};;;France`,
    'CATEGORIES:Mauteurs - cibles',
    'END:VCARD',
  ].filter(Boolean).join('\r\n'))).join('\r\n');
}

/** Texte lisible (Markdown) : une fiche par cible, à relire, partager ou donner à un assistant. */
export function versMarkdown(liste: CibleComplete[]): string {
  const blocs = liste.map(({ cible: c, contacts, echanges }) => {
    const i = c.institution;
    const a = c.analyses[0];
    const l: string[] = [`## ${i.nom}`, ''];
    l.push(`- ${[i.type, i.ville, i.codeDepartement && `(${i.codeDepartement})`].filter(Boolean).join(' · ')}`);
    if (i.email || i.telephone) l.push(`- ${[i.email, i.telephone].filter(Boolean).join(' · ')}`);
    l.push(`- Statut : ${i.statut} · ciblée : ${raisons(c).join(', ')}`);
    if (c.listes.length) l.push(`- Listes : ${c.listes.map((x) => x.nom).join(', ')}`);
    if (i.interet) l.push(`- **Intérêt ${i.interet.score}/100** (${noteParPiece(c)}) : ${i.interet.raison}`);
    if (contacts.length) { l.push('', '**Contacts**'); for (const k of contacts) l.push(`- ${[nomContact(k), k.fonction, k.email, k.telephone].filter(Boolean).join(' · ')}`); }
    if (echanges.length) { l.push('', '**Échanges**'); for (const e of echanges.slice(0, 10)) l.push(`- ${e.date} · ${e.sens} · ${e.canal} · ${e.objet || e.resume}`); }
    if (a) {
      l.push('', `**Approche conseillée (${a.date.slice(0, 10)}) : « ${a.piece} »**`, '', a.pourquoi, '');
      l.push(`- Angle : ${a.angle}`, `- Qui contacter : ${a.cible}`, `- Quand : ${a.moment}`, `- Prochaine étape : ${a.prochaineEtape}`);
      if (a.financements.length) l.push(`- Financements : ${a.financements.join(' · ')}`);
    }
    if (i.notes) l.push('', `_Notes : ${i.notes}_`);
    return l.join('\n');
  });
  return [`# Cibles (${liste.length}), exportées le ${new Date().toLocaleDateString('fr-FR')}`, '', ...blocs].join('\n\n');
}

const h = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Page imprimable (Imprimer → Enregistrer en PDF) : une fiche par cible. */
export function versHtmlImprimable(liste: CibleComplete[], titre = 'Cibles'): string {
  const md = versMarkdown(liste).split('\n');
  const corps = md.map((ligne) => {
    let t = h(ligne).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+)_/g, '<em>$1</em>');
    if (t.startsWith('# ')) return `<h1>${t.slice(2)}</h1>`;
    if (t.startsWith('## ')) return `</section><section><h2>${t.slice(3)}</h2>`;
    if (t.startsWith('- ')) return `<div class="puce">• ${t.slice(2)}</div>`;
    return t ? `<p>${t}</p>` : '';
  }).join('\n');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${h(titre)}</title><style>
@page { size: A4; margin: 16mm; }
body { font-family: 'Alegreya Sans', 'Segoe UI', sans-serif; color: #16222c; font-size: 10.5pt; line-height: 1.4; }
h1 { font-family: Alegreya, Georgia, serif; color: #2a546c; font-size: 18pt; }
h2 { font-family: Alegreya, Georgia, serif; color: #2a546c; font-size: 13pt; margin: 0 0 4px; border-bottom: 1px solid #c8a96b; }
section { break-inside: avoid; margin-bottom: 14px; }
p { margin: 4px 0; } .puce { margin: 1px 0 1px 8px; }
</style></head><body><section>${corps}</section><script>window.onload = () => window.print();</script></body></html>`;
}
