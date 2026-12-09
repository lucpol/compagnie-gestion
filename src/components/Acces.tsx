import logoM from '../assets/mauteurs-M.png';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { changerMotDePasse, memoriser, moi, seConnecter, utilisateurMemorise, type Utilisateur } from '../lib/compte';
import { demarrerSynchro, NonConnecte, oublierDonneesLocales, suivreSynchro, synchroniser } from '../lib/synchro';
import { initialiser } from '../lib/donnees';
import { Champ } from './ui';

type Etat = { phase: 'chargement' } | { phase: 'connexion' } | { phase: 'changement'; u: Utilisateur } | { phase: 'ok'; u: Utilisateur };

/** N'affiche l'application qu'à un utilisateur connecté qui a choisi son propre mot de passe. */
export default function Acces({ children }: { children: (u: Utilisateur) => ReactNode }) {
  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });

  const entrer = async (u: Utilisateur) => {
    const precedent = utilisateurMemorise();
    if (precedent && precedent.identifiant !== u.identifiant) await oublierDonneesLocales();
    memoriser(u);
    if (u.doitChanger) return setEtat({ phase: 'changement', u });
    setEtat({ phase: 'ok', u });
    demarrerSynchro();
    try {
      await synchroniser();
      await initialiser(); // modèles de courriers par défaut, si le serveur n'en a pas encore
    } catch (e) {
      if (e instanceof NonConnecte) setEtat({ phase: 'connexion' });
    }
  };

  useEffect(() => {
    moi().then(entrer).catch((e: { status?: number }) => {
      const memorise = utilisateurMemorise();
      // Hors connexion : on laisse travailler sur les données de l'appareil, la synchro reprendra plus tard.
      if (!e.status && memorise && !memorise.doitChanger) { setEtat({ phase: 'ok', u: memorise }); demarrerSynchro(); }
      else setEtat({ phase: 'connexion' });
    });
    return suivreSynchro((s) => { if (s.statut === 'deconnecte') setEtat({ phase: 'connexion' }); });
  }, []);

  if (etat.phase === 'chargement') return <div className="ecran-acces"><p className="discret">Chargement…</p></div>;
  if (etat.phase === 'connexion') return <Connexion onOk={entrer} />;
  if (etat.phase === 'changement') return <Changement u={etat.u} onOk={entrer} />;
  return <>{children(etat.u)}</>;
}

function Cadre({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="ecran-acces">
      <div className="carte">
        <img src={logoM} alt="Compagnie Mauteurs" width={72} height={72} />
        <h1>{titre}</h1>
        {children}
      </div>
    </div>
  );
}

function Connexion({ onOk }: { onOk: (u: Utilisateur) => void }) {
  const [identifiant, setIdentifiant] = useState(utilisateurMemorise()?.identifiant ?? '');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [attente, setAttente] = useState(false);

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setAttente(true); setErreur('');
    try { onOk(await seConnecter(identifiant, mdp)); }
    catch (err) { setErreur((err as Error).message === 'Failed to fetch' ? 'Pas de connexion internet.' : (err as Error).message); }
    finally { setAttente(false); }
  };

  return (
    <Cadre titre="Connexion">
      <form onSubmit={envoyer}>
        <Champ label="Identifiant"><input value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus /></Champ>
        <Champ label="Mot de passe"><input type="password" value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="current-password" /></Champ>
        {erreur && <p className="retard">{erreur}</p>}
        <button className="principal" disabled={attente || !identifiant || !mdp}>Se connecter</button>
      </form>
    </Cadre>
  );
}

function Changement({ u, onOk }: { u: Utilisateur; onOk: (u: Utilisateur) => void }) {
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState('');

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (nouveau !== confirmation) return setErreur('Les deux nouveaux mots de passe ne sont pas identiques.');
    setErreur('');
    try { onOk(await changerMotDePasse(actuel, nouveau)); } catch (err) { setErreur((err as Error).message); }
  };

  return (
    <Cadre titre="Choisissez votre mot de passe">
      <p className="discret">Bonjour {u.identifiant}. Pour votre première connexion, remplacez le mot de passe provisoire par le vôtre (8 caractères au moins).</p>
      <form onSubmit={envoyer}>
        <input type="text" value={u.identifiant} autoComplete="username" readOnly hidden />
        <Champ label="Mot de passe actuel (provisoire)"><input type="password" value={actuel} onChange={(e) => setActuel(e.target.value)} autoComplete="current-password" autoFocus /></Champ>
        <Champ label="Nouveau mot de passe"><input type="password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoComplete="new-password" /></Champ>
        <Champ label="Nouveau mot de passe, encore une fois"><input type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" /></Champ>
        {erreur && <p className="retard">{erreur}</p>}
        <button className="principal" disabled={!actuel || nouveau.length < 8 || !confirmation}>Enregistrer et continuer</button>
      </form>
    </Cadre>
  );
}
