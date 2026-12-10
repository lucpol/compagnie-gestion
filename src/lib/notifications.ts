import type { Appel, Demande, Echange, Facture, Newsletter, Obligation } from '../db';
import { enRetard as actionEnRetard, type Action } from './actions';
import { appelsARappeler } from './agenda';
import { reperesARappeler } from './aides';
import type { RepereAide } from '../data/aides-2027';
import { enRetard as factureEnRetard } from './facturation';
import type { RelanceAuto } from './relances';
import { decrireSauvegardeAuto, type EtatSauvegarde } from './sauvegarde';
import { dateNumero, nonLues } from './veille';

/**
 * Notifications de la cloche : calculées à partir des données de l'outil (rien n'est stocké en base).
 * Une notification a une clé qui change quand son contenu change (par exemple le nombre de relances en retard) :
 * « vue » sur cet appareil, elle ne compte plus dans la pastille, mais reste dans la liste tant que la situation dure.
 */
export interface Notification {
  cle: string;
  genre: 'veille' | 'demande' | 'action' | 'relance' | 'financement' | 'facture' | 'obligation' | 'sauvegarde';
  titre: string;
  detail: string;
  lien: string;
  /** Date de référence (AAAA-MM-JJ) pour le tri : la plus récente ou la plus urgente d'abord. */
  date: string;
  urgente: boolean;
}

export interface SourcesNotifications {
  newsletters: Newsletter[];
  veilleLues: number[];
  demandes: Demande[];
  actions: Action[];
  echanges: Echange[];
  appels: Appel[];
  factures: Facture[];
  obligations: Obligation[];
  /** undefined : pas encore lu ; null : serveur injoignable (on ne notifie rien). */
  sauvegarde?: EtatSauvegarde | null;
  /** Relances automatiques (pistes et envois sans réponse), voir relances.ts. */
  relancesAuto?: RelanceAuto[];
  /** Calendrier des aides (src/data/aides-2027.ts) : les repères pas encore suivis sont signalés 6 semaines avant. */
  reperes?: RepereAide[];
}

const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const court = (t: string, n = 120) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export function calculerNotifications(s: SourcesNotifications, auj: string, maintenant = new Date()): Notification[] {
  const res: Notification[] = [];

  // 1. La veille du vendredi : un élément par numéro pas encore ouvert sur cet appareil.
  for (const n of nonLues(s.newsletters, s.veilleLues)) {
    res.push({
      cle: `veille:${n.id}`, genre: 'veille', titre: 'Nouvelle veille du vendredi',
      detail: court(n.titre || `Numéro du ${dateNumero(n.date)}`) + (n.aRetenir[0] ? ` · ${court(n.aRetenir[0], 100)}` : ''),
      lien: `/newsletter?n=${n.id}`, date: n.recueLe?.slice(0, 10) || n.date, urgente: false,
    });
  }

  // 2. Demandes reçues par le formulaire du site.
  const demandes = s.demandes.filter((d) => d.statut === 'Nouvelle').sort((a, b) => b.date.localeCompare(a.date));
  if (demandes.length) {
    res.push({
      cle: `demandes:${demandes.map((d) => d.id).join(',')}`, genre: 'demande',
      titre: demandes.length > 1 ? `${demandes.length} nouvelles demandes du site` : 'Nouvelle demande du site',
      detail: demandes.slice(0, 3).map((d) => d.structure || d.nom).filter(Boolean).join(', '),
      lien: '/demandes', date: demandes[0].date.slice(0, 10), urgente: true,
    });
  }

  // 3. Suivi des actions : en retard, ou à faire aujourd'hui.
  const retard = s.actions.filter((a) => actionEnRetard(a, auj));
  if (retard.length) {
    res.push({
      cle: `actions-retard:${retard.map((a) => a.id).sort().join(',')}`, genre: 'action',
      titre: `${pluriel(retard.length, 'action')} en retard`, detail: retard.slice(0, 3).map((a) => court(a.titre, 60)).join(' · '),
      lien: '/actions', date: auj, urgente: true,
    });
  }
  const dujour = s.actions.filter((a) => a.echeance === auj && !actionEnRetard(a, auj) && ['À faire', 'En cours', 'En suspens'].includes(a.etat));
  if (dujour.length) {
    res.push({
      cle: `actions-jour:${auj}:${dujour.map((a) => a.id).sort().join(',')}`, genre: 'action',
      titre: `${pluriel(dujour.length, 'action')} pour aujourd'hui`, detail: dujour.slice(0, 3).map((a) => court(a.titre, 60)).join(' · '),
      lien: '/actions', date: auj, urgente: false,
    });
  }

  // 4. Relances préparées par l'outil (envois sans réponse) : brouillons prêts sur la page Relances.
  const auto = (s.relancesAuto ?? []).filter((r) => !r.aClore && !r.bloque);
  if (auto.length) {
    res.push({
      cle: `relances-auto:${auto.map((r) => `${r.institution.id}.${r.rang}`).sort().join(',')}`, genre: 'relance',
      titre: `${pluriel(auto.length, 'relance prête', 'relances prêtes')} à envoyer`,
      detail: auto.slice(0, 3).map((r) => r.institution.nom).join(', ') + (auto.length > 3 ? '…' : ''),
      lien: '/relances', date: auj, urgente: auto.some((r) => r.due < auj),
    });
  }
  // Relances prévues à la main, hors des institutions déjà couvertes ci-dessus.
  const couvertes = new Set((s.relancesAuto ?? []).map((r) => r.institution.id));
  const relances = s.echanges.filter((e) => e.relanceLe && !e.relanceFaite && e.relanceLe <= auj && !(e.institutionId != null && couvertes.has(e.institutionId)));
  if (relances.length) {
    const enRetard = relances.filter((e) => e.relanceLe < auj).length;
    res.push({
      cle: `relances:${relances.map((e) => e.id).sort().join(',')}`, genre: 'relance',
      titre: `${pluriel(relances.length, 'relance')} à faire`, detail: enRetard ? `dont ${enRetard} en retard` : "prévue(s) aujourd'hui",
      lien: '/', date: auj, urgente: enRetard > 0,
    });
  }

  // 5. Financements : date limite qui approche (selon le rappel choisi sur chaque appel).
  for (const a of appelsARappeler(s.appels, auj)) {
    const jours = Math.round((new Date(`${a.dateLimite}T12:00`).getTime() - new Date(`${auj}T12:00`).getTime()) / 86_400_000);
    res.push({
      cle: `appel:${a.id}:${a.dateLimite}`, genre: 'financement', titre: `Date limite ${jours === 0 ? "aujourd'hui" : jours === 1 ? 'demain' : `dans ${jours} jours`}`,
      detail: court([a.titre, a.organisme].filter(Boolean).join(' · ')) + (a.aConfirmer ? ' · date à confirmer' : ''), lien: `/financements/${a.id}`, date: a.dateLimite, urgente: jours <= 7,
    });
  }
  // 5 bis. Calendrier des aides : un appel repéré pour Mauteurs, pas encore suivi, ferme dans moins de 6 semaines.
  for (const { repere: r, jours } of reperesARappeler(s.reperes ?? [], s.appels, auj)) {
    res.push({
      cle: `repere:${r.cle}:${r.dateLimite}`, genre: 'financement',
      titre: `Appel à projets : clôture ${jours === 0 ? "aujourd'hui" : jours === 1 ? 'demain' : `dans ${jours} jours`}`,
      detail: court(`${r.titre} · ${r.organisme}`) + (r.confirme ? '' : ' · date à confirmer'),
      lien: `/financements?vue=calendrier#${r.cle}`, date: r.dateLimite, urgente: jours <= 7,
    });
  }

  // 6. Factures émises non payées après l'échéance.
  const factures = s.factures.filter((f) => factureEnRetard(f, auj));
  if (factures.length) {
    res.push({
      cle: `factures:${factures.map((f) => f.id).sort().join(',')}`, genre: 'facture',
      titre: `${pluriel(factures.length, 'facture')} en retard de paiement`, detail: factures.slice(0, 4).map((f) => f.numero).join(', '),
      lien: '/factures', date: auj, urgente: true,
    });
  }

  // 7. Association : obligations échues ou dans les 7 jours.
  const limite = new Date(`${auj}T12:00`); limite.setDate(limite.getDate() + 7);
  const l7 = limite.toISOString().slice(0, 10);
  for (const o of s.obligations.filter((o) => o.echeance && o.echeance <= l7 && !(o.periodiciteMois === 0 && o.faiteLe))) {
    const passee = o.echeance < auj;
    res.push({
      cle: `obligation:${o.id}:${o.echeance}`, genre: 'obligation', titre: passee ? 'Échéance de l\'association dépassée' : 'Échéance de l\'association cette semaine',
      detail: court(o.titre), lien: '/association', date: o.echeance, urgente: passee,
    });
  }

  // 8. Sauvegarde automatique absente ou trop ancienne.
  if (s.sauvegarde) {
    const d = decrireSauvegardeAuto(s.sauvegarde, maintenant);
    if (d.niveau === 'alerte') {
      res.push({
        cle: `sauvegarde:${s.sauvegarde.jetonConfigure}:${s.sauvegarde.derniereAuto ?? 'jamais'}:${auj}`, genre: 'sauvegarde',
        titre: 'Sauvegarde automatique à vérifier', detail: d.texte, lien: '/reglages', date: auj, urgente: true,
      });
    }
  }

  // Les urgentes d'abord, puis les plus récentes.
  return res.sort((a, b) => Number(b.urgente) - Number(a.urgente) || b.date.localeCompare(a.date));
}

// ---------- notifications vues (par appareil) ----------
const CLE_VUES = 'notifications-vues';

export function vues(): string[] {
  try { return (JSON.parse(localStorage.getItem(CLE_VUES) ?? '[]') as unknown[]).filter((x): x is string => typeof x === 'string'); } catch { return []; }
}

const abonnes = new Set<() => void>();
export function suivreVues(f: () => void) { abonnes.add(f); return () => { abonnes.delete(f); }; }

/** Marque des notifications comme vues ; on ne garde que les clés encore utiles. */
export function marquerVues(cles: string[], actuelles: string[] = cles) {
  const garder = new Set(actuelles);
  const l = [...new Set([...vues().filter((c) => garder.has(c)), ...cles])];
  try { localStorage.setItem(CLE_VUES, JSON.stringify(l.slice(-300))); } catch { /* stockage plein ou interdit */ }
  abonnes.forEach((f) => f());
}

export const nonVues = (n: Notification[], dejaVues: string[] = vues()) => n.filter((x) => !dejaVues.includes(x.cle));
