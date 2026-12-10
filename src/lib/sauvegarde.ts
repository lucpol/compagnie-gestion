/** État de la sauvegarde automatique (tâche planifiée du PC), tel que le serveur le donne. */
export interface EtatSauvegarde { jetonConfigure: boolean; derniereAuto: string | null }

/** Au-delà de ce délai sans sauvegarde automatique, on avertit (la tâche tourne chaque soir). */
export const DELAI_ALERTE_JOURS = 2;

const dateHeure = (iso: string) => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Phrase à afficher et niveau : « ok », « alerte » (à regarder) ou « inconnu » (serveur injoignable). */
export function decrireSauvegardeAuto(etat: EtatSauvegarde | null | undefined, maintenant = new Date()): { texte: string; niveau: 'ok' | 'alerte' | 'inconnu' } {
  if (!etat) return { texte: 'Sauvegarde automatique : état inconnu (serveur injoignable).', niveau: 'inconnu' };
  if (!etat.jetonConfigure) return { texte: "La sauvegarde automatique n'est pas activée sur le serveur.", niveau: 'alerte' };
  if (!etat.derniereAuto) return { texte: "Sauvegarde automatique : aucune n'a encore été faite.", niveau: 'alerte' };
  const jours = (maintenant.getTime() - new Date(etat.derniereAuto).getTime()) / 86_400_000;
  const texte = `Sauvegarde automatique : dernière le ${dateHeure(etat.derniereAuto)}.`;
  if (jours > DELAI_ALERTE_JOURS) return { texte: `${texte} C'était il y a ${Math.floor(jours)} jours : vérifiez que le PC de sauvegarde s'allume et que la tâche planifiée fonctionne.`, niveau: 'alerte' };
  return { texte, niveau: 'ok' };
}

/** Date de la dernière sauvegarde téléchargée à la main sur cet appareil. */
export const decrireSauvegardeManuelle = (iso: string | undefined) =>
  iso ? `Dernière sauvegarde téléchargée depuis cet appareil : le ${dateHeure(iso)}.` : 'Aucune sauvegarde téléchargée depuis cet appareil.';

export async function lireEtatSauvegarde(): Promise<EtatSauvegarde | null> {
  try {
    const rep = await fetch('api/sauvegarde/etat', { credentials: 'same-origin' });
    return rep.ok ? ((await rep.json()) as EtatSauvegarde) : null;
  } catch { return null; }
}
