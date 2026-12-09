import { ORIGINE_RECONSTITUEE, type Contact, type Echange, type Institution, type Opposition } from '../db';

/**
 * Règles de prospection (RGPD) appliquées par l'application.
 * Source : CNIL, « Reconstitution d'adresses électroniques professionnelles : dans quel cadre est-ce autorisé ? » (octobre 2026),
 * https://www.cnil.fr/fr/reconstitution-adresses-professionnelles-quel-cadre
 */
export const LIEN_CNIL = 'https://www.cnil.fr/fr/reconstitution-adresses-professionnelles-quel-cadre';

/** Délai au-delà duquel une adresse reconstituée jamais utilisée doit être effacée (« délai raisonnable » : choix de la compagnie). */
export const DELAI_PREMIER_CONTACT_JOURS = 90;

export const MENTION_OPPOSITION_DEFAUT =
  "—\nVous recevez ce message à votre adresse professionnelle, en lien avec vos fonctions. Si vous ne souhaitez plus être sollicité(e) par {{compagnie.nom}}, répondez simplement « STOP » : votre adresse sera inscrite sur notre liste d'opposition et vous ne recevrez plus de message de notre part.";

export const normaliser = (email: string) => email.trim().toLowerCase();
const domaine = (email: string) => normaliser(email).split('@')[1] ?? '';

/** Valeur à inscrire sur la liste : une adresse, ou « @domaine » pour une structure entière. */
export function valeurOpposition(saisie: string): string {
  const v = normaliser(saisie);
  if (/^@?[^\s@]+\.[^\s@]+$/.test(v) && !v.slice(1).includes('@')) return v.startsWith('@') ? v : `@${v}`;
  return v;
}

/** L'adresse (ou son domaine) figure-t-elle sur la liste d'opposition ? */
export function opposition(email: string, oppositions: Opposition[]): Opposition | undefined {
  const e = normaliser(email);
  if (!e) return undefined;
  const d = `@${domaine(e)}`;
  return oppositions.find((o) => o.valeur === e || o.valeur === d);
}

/** La vérification « au cas par cas » d'une adresse reconstituée est-elle complète ? */
export function reconstitutionValidee(c: Contact): boolean {
  const v = c.verifReconstitution;
  return !!v && v.presenceEnLigne && v.pasDeRestriction && v.justification.trim().length > 0 && !!v.valideLe;
}

export interface Verdict { ok: boolean; raison?: string }

/** Peut-on envoyer une sollicitation à ce contact ? */
export function peutSolliciter(c: Contact, institution: Institution | undefined, oppositions: Opposition[]): Verdict {
  if (opposition(c.email, oppositions)) return { ok: false, raison: "inscrit(e) sur la liste d'opposition" };
  if (c.origineEmail === ORIGINE_RECONSTITUEE) {
    if (institution?.formulaireSeul) return { ok: false, raison: "adresse reconstituée alors que la structure n'affiche qu'un formulaire de contact" };
    if (!reconstitutionValidee(c)) return { ok: false, raison: 'adresse reconstituée sans vérification au cas par cas' };
  }
  return { ok: true };
}

/** Pour l'e-mail général d'une institution, seule la liste d'opposition compte. */
export function peutSolliciterInstitution(i: Institution, oppositions: Opposition[]): Verdict {
  return opposition(i.email, oppositions) ? { ok: false, raison: "inscrite sur la liste d'opposition" } : { ok: true };
}

export interface PointRgpd { contact: Contact; probleme: string; gravite: 'bloquant' | 'a-faire' }

/** Contacts dont les données sont à régulariser. */
export function aRegulariser(contacts: Contact[], institutions: Institution[], echanges: Echange[], oppositions: Opposition[], aujourdhui: string): PointRgpd[] {
  const res: PointRgpd[] = [];
  const inst = (id?: number) => institutions.find((i) => i.id === id);
  for (const c of contacts) {
    if (!c.email.trim()) continue;
    if (opposition(c.email, oppositions)) {
      res.push({ contact: c, probleme: "Inscrit(e) sur la liste d'opposition : effacer la fiche si elle n'est plus utile.", gravite: 'a-faire' });
      continue;
    }
    if (!c.origineEmail) res.push({ contact: c, probleme: "Origine de l'adresse non renseignée.", gravite: 'a-faire' });
    else if (!c.sourceDonnees?.trim()) res.push({ contact: c, probleme: 'Source des données non documentée.', gravite: 'a-faire' });
    if (c.origineEmail === ORIGINE_RECONSTITUEE) {
      const v = peutSolliciter(c, inst(c.institutionId), oppositions);
      if (!v.ok) res.push({ contact: c, probleme: `Bloqué pour les envois : ${v.raison}.`, gravite: 'bloquant' });
      const contacte = echanges.some((e) => e.contactId === c.id && e.sens === 'envoyé');
      const depuis = c.collecteLe || c.creeLe.slice(0, 10);
      if (!contacte && joursEntre(depuis, aujourdhui) > DELAI_PREMIER_CONTACT_JOURS) {
        res.push({ contact: c, probleme: `Adresse reconstituée jamais utilisée depuis plus de ${DELAI_PREMIER_CONTACT_JOURS} jours : à effacer.`, gravite: 'bloquant' });
      }
    }
  }
  return res;
}

export function joursEntre(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000);
}
