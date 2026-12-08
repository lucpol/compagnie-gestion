export interface Utilisateur { identifiant: string; doitChanger: boolean }

const CLE = 'utilisateur';
export const utilisateurMemorise = (): Utilisateur | null => JSON.parse(localStorage.getItem(CLE) ?? 'null');
export const memoriser = (u: Utilisateur | null) => (u ? localStorage.setItem(CLE, JSON.stringify(u)) : localStorage.removeItem(CLE));

async function appel(chemin: string, corps?: unknown): Promise<Utilisateur> {
  const rep = await fetch(chemin, {
    method: corps === undefined ? 'GET' : 'POST', credentials: 'same-origin',
    headers: corps === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const r = await rep.json().catch(() => ({}));
  if (!rep.ok) throw Object.assign(new Error(r.erreur ?? `Erreur ${rep.status}`), { status: rep.status });
  return r;
}

export const moi = () => appel('api/moi');
export const seConnecter = (identifiant: string, motDePasse: string) => appel('api/connexion', { identifiant, motDePasse });
export const changerMotDePasse = (actuel: string, nouveau: string) => appel('api/mot-de-passe', { actuel, nouveau });
export const seDeconnecter = () => appel('api/deconnexion', {}).catch(() => undefined);
