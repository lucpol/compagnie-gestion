import type { Contact, Institution } from '../db';
import { nomContact } from '../db';

export interface Destinataire {
  cle: string;
  email: string;
  nom: string;
  contact?: Contact;
  institution?: Institution;
}

const valide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/**
 * Transforme une sélection (institutions et/ou contacts) en destinataires :
 * pour une institution, ses contacts qui ont un e-mail, ou à défaut son e-mail général.
 * Les doublons d'adresse sont supprimés.
 */
export function resoudreDestinataires(
  sel: { institutionIds: number[]; contactIds: number[] },
  institutions: Institution[], contacts: Contact[],
): { destinataires: Destinataire[]; sansEmail: string[] } {
  const res: Destinataire[] = [];
  const sansEmail: string[] = [];
  const vus = new Set<string>();
  const ajouter = (d: Destinataire) => {
    const k = d.email.trim().toLowerCase();
    if (vus.has(k)) return;
    vus.add(k);
    res.push({ ...d, email: d.email.trim() });
  };
  const inst = (id?: number) => institutions.find((i) => i.id === id);

  for (const id of sel.institutionIds) {
    const i = inst(id);
    if (!i) continue;
    const cs = contacts.filter((c) => c.institutionId === id && valide(c.email));
    if (cs.length) cs.forEach((c) => ajouter({ cle: `c${c.id}`, email: c.email, nom: nomContact(c), contact: c, institution: i }));
    else if (valide(i.email)) ajouter({ cle: `i${i.id}`, email: i.email, nom: i.nom, institution: i });
    else sansEmail.push(i.nom);
  }
  for (const id of sel.contactIds) {
    const c = contacts.find((x) => x.id === id);
    if (!c) continue;
    if (valide(c.email)) ajouter({ cle: `c${c.id}`, email: c.email, nom: nomContact(c), contact: c, institution: inst(c.institutionId) });
    else sansEmail.push(nomContact(c));
  }
  return { destinataires: res, sansEmail };
}

/** Découpe en lots (les messageries limitent la longueur d'un lien mailto et le nombre de destinataires). */
export function lots<T>(t: T[], taille: number): T[][] {
  const r: T[][] = [];
  for (let i = 0; i < t.length; i += taille) r.push(t.slice(i, i + taille));
  return r;
}

export function mailtoCci(emails: string[], objet: string, corps: string): string {
  return `mailto:?bcc=${emails.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(corps)}`;
}
