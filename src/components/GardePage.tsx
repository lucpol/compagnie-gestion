import { Component, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface Props { children: ReactNode; cle: string }
interface Etat { erreur: Error | null; cle: string }

/** Attrape le plantage d'une page pour que le reste de l'outil (menu compris) reste utilisable. */
class Garde extends Component<Props, Etat> {
  state: Etat = { erreur: null, cle: this.props.cle };

  static getDerivedStateFromError(erreur: Error): Partial<Etat> { return { erreur }; }

  /** Changer de page efface l'erreur. */
  static getDerivedStateFromProps(props: Props, etat: Etat): Partial<Etat> | null {
    return props.cle !== etat.cle ? { erreur: null, cle: props.cle } : null;
  }

  componentDidCatch(erreur: Error) { console.error('Page en erreur :', erreur); }

  render() {
    const { erreur } = this.state;
    if (!erreur) return this.props.children;
    return (
      <div className="carte page-en-erreur" role="alert">
        <h1>Cette page a rencontré un problème</h1>
        <p>Vos données ne sont pas perdues. Rechargez la page ; si le problème revient, signalez-le en indiquant la page concernée.</p>
        <div className="actions">
          <button className="principal" onClick={() => window.location.reload()}>Recharger</button>
          <Link className="bouton" to="/">Retour à l'accueil</Link>
        </div>
        <details><summary>Détail technique</summary><pre>{erreur.message}</pre></details>
      </div>
    );
  }
}

export default function GardePage({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  return <Garde cle={pathname + search}>{children}</Garde>;
}
