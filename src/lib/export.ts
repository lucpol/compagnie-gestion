import type { Contact, Courrier, Echange } from '../db';
import type { Cible } from './cibles';
import { versXlsx, type Feuille } from './xlsx';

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

/** Feuille « Cibles » : une ligne par cible. */
export function feuilleCibles(liste: CibleComplete[]): Feuille {
  return {
    nom: 'Cibles',
    colonnes: [
      { titre: 'Nom', largeur: 32 }, { titre: 'Type', largeur: 22 }, { titre: 'Adresse', largeur: 26 }, { titre: 'Ville' }, { titre: 'Département', largeur: 12 },
      { titre: 'Région' }, { titre: 'E-mail', largeur: 28 }, { titre: 'Téléphone', largeur: 15 }, { titre: 'Site web', largeur: 26 }, { titre: 'Statut', largeur: 14 },
      { titre: 'Priorité', largeur: 9 }, { titre: 'Étiquettes' }, { titre: 'Note d\'intérêt', largeur: 12 }, { titre: 'Pièce conseillée', largeur: 24 },
      { titre: 'Notes par pièce', largeur: 30 }, { titre: 'Raison de la note', largeur: 50 }, { titre: 'Pourquoi ciblée', largeur: 22 }, { titre: 'Listes', largeur: 30 },
      { titre: 'Dernier échange', largeur: 14 }, { titre: 'Relance prévue', largeur: 14 }, { titre: 'Contacts', largeur: 40 }, { titre: 'Prochaine étape', largeur: 40 },
      { titre: 'Angle d\'approche', largeur: 50 }, { titre: 'Notes', largeur: 40 },
    ],
    lignes: liste.map(({ cible: c, contacts }) => {
      const i = c.institution;
      const a = c.analyses[0];
      return [
        i.nom, i.type, i.adresse, i.ville, i.codeDepartement ?? i.departement, i.region, i.email, i.telephone, i.siteWeb, i.statut, i.priorite, i.tags.join(', '),
        i.interet?.score, i.interet?.piece ?? a?.piece, noteParPiece(c), i.interet?.raison, raisons(c).join(', '), c.listes.map((l) => l.nom).join(', '),
        c.dernierEchange?.date, c.relance, contacts.map((k) => [nomContact(k), k.fonction, k.email].filter(Boolean).join(' – ')).join('\n'),
        a?.prochaineEtape, a?.angle, i.notes,
      ];
    }),
  };
}

/** Feuille « Contacts » : une ligne par personne (pour un publipostage). */
export function feuilleContacts(liste: CibleComplete[]): Feuille {
  return {
    nom: 'Contacts',
    colonnes: [
      { titre: 'Civilité', largeur: 9 }, { titre: 'Prénom' }, { titre: 'Nom' }, { titre: 'Fonction', largeur: 26 }, { titre: 'E-mail', largeur: 30 },
      { titre: 'Téléphone', largeur: 15 }, { titre: 'Institution', largeur: 32 }, { titre: 'Ville' }, { titre: 'Note d\'intérêt', largeur: 12 }, { titre: 'Pièce conseillée', largeur: 24 },
    ],
    lignes: liste.flatMap(({ cible: c, contacts }) => contacts.map((k) => [
      k.civilite, k.prenom, k.nom, k.fonction, k.email, k.telephone, c.institution.nom, c.institution.ville, c.institution.interet?.score, c.institution.interet?.piece,
    ])),
  };
}

function feuilleEchanges(liste: CibleComplete[]): Feuille {
  return {
    nom: 'Échanges',
    colonnes: [{ titre: 'Institution', largeur: 32 }, { titre: 'Date', largeur: 12 }, { titre: 'Sens', largeur: 9 }, { titre: 'Canal', largeur: 12 }, { titre: 'Objet', largeur: 30 },
      { titre: 'Résumé', largeur: 50 }, { titre: 'Prochaine action', largeur: 30 }, { titre: 'Relance', largeur: 12 }],
    lignes: liste.flatMap(({ cible: c, echanges }) => echanges.map((e) => [c.institution.nom, e.date, e.sens, e.canal, e.objet, e.resume, e.prochaineAction, e.relanceFaite ? '' : e.relanceLe])),
  };
}

function feuilleApproches(liste: CibleComplete[]): Feuille {
  return {
    nom: 'Approches',
    colonnes: [{ titre: 'Institution', largeur: 32 }, { titre: 'Date', largeur: 12 }, { titre: 'Note', largeur: 8 }, { titre: 'Pièce', largeur: 24 }, { titre: 'Pourquoi', largeur: 50 },
      { titre: 'Angle', largeur: 50 }, { titre: 'Qui contacter', largeur: 30 }, { titre: 'Quand', largeur: 24 }, { titre: 'Financements', largeur: 30 },
      { titre: 'Prochaine étape', largeur: 40 }, { titre: 'Objet du mail', largeur: 30 }, { titre: 'Mail', largeur: 60 }, { titre: 'À vérifier', largeur: 40 }, { titre: 'Circonstance', largeur: 30 }],
    lignes: liste.flatMap(({ cible: c }) => c.analyses.map((a) => [
      c.institution.nom, a.date.slice(0, 10), a.score, a.piece, a.pourquoi, a.angle, a.cible, a.moment, a.financements.join(', '), a.prochaineEtape, a.objetMail, a.mail, a.aVerifier.join('\n'), a.consigne,
    ])),
  };
}

/** Classeur Excel complet : feuilles Cibles, Contacts, Échanges, Approches. */
export const classeurCibles = (liste: CibleComplete[]) => versXlsx([feuilleCibles(liste), feuilleContacts(liste), feuilleEchanges(liste), feuilleApproches(liste)]);
/** Classeur Excel des seuls contacts. */
export const classeurContacts = (liste: CibleComplete[]) => versXlsx([feuilleContacts(liste)]);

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
