import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db } from '../db';
import { calculerNotifications, marquerVues, nonVues, suivreVues, vues, type Notification } from '../lib/notifications';
import { chargerRelances } from '../lib/relances';
import { lireEtatSauvegarde, type EtatSauvegarde } from '../lib/sauvegarde';
import { lues, suivreLues } from '../lib/veille';
import { REPERES_AIDES } from '../data/aides-2027';

const ICONES: Record<Notification['genre'], string> = {
  veille: '✉', demande: '✎', action: '✓', relance: '↻', financement: '€', facture: '€', obligation: '⚑', sauvegarde: '⛁',
};

/** Toutes les notifications du moment, et celles pas encore vues sur cet appareil. */
export function useNotifications() {
  const sources = useLiveQuery(async () => ({
    newsletters: await db.newsletters.toArray(), demandes: await db.demandes.toArray(), actions: await db.actions.toArray(),
    echanges: await db.echanges.where('relanceLe').above('').toArray(), appels: await db.appels.toArray(),
    factures: await db.factures.toArray(), obligations: await db.obligations.toArray(),
    relancesAuto: await chargerRelances(db, aujourdhui()),
  }), []);
  const [sauvegarde, setSauvegarde] = useState<EtatSauvegarde | null | undefined>(undefined);
  useEffect(() => { lireEtatSauvegarde().then(setSauvegarde); }, []);
  const [version, setVersion] = useState(0);
  useEffect(() => { const a = suivreVues(() => setVersion((x) => x + 1)); const b = suivreLues(() => setVersion((x) => x + 1)); return () => { a(); b(); }; }, []);
  const auj = aujourdhui();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const toutes = useMemo(() => (sources ? calculerNotifications({ ...sources, veilleLues: lues(), sauvegarde, reperes: REPERES_AIDES }, auj) : []), [sources, sauvegarde, auj, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const nouvelles = useMemo(() => nonVues(toutes, vues()), [toutes, version]);
  return { toutes, nouvelles };
}

/** La cloche, en haut à droite de chaque page : pastille du nombre de nouveautés, panneau de la liste. */
export default function Cloche() {
  const { toutes, nouvelles } = useNotifications();
  const [ouverte, setOuverte] = useState(false);
  // Les nouveautés au moment de l'ouverture gardent leur point jusqu'à la fermeture du panneau.
  const [neuves, setNeuves] = useState<string[]>([]);
  const zone = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();

  useEffect(() => { setOuverte(false); }, [pathname, search]);
  useEffect(() => {
    if (!ouverte) return;
    const dehors = (e: MouseEvent) => { if (!zone.current?.contains(e.target as Node)) setOuverte(false); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuverte(false); };
    document.addEventListener('mousedown', dehors); document.addEventListener('keydown', echap);
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap); };
  }, [ouverte]);

  const basculer = () => {
    if (!ouverte) {
      setNeuves(nouvelles.map((n) => n.cle));
      // Ouvrir le panneau vaut lecture : la pastille s'efface (la veille, elle, reste jusqu'à ce que le numéro soit ouvert).
      marquerVues(nouvelles.filter((n) => n.genre !== 'veille').map((n) => n.cle), toutes.map((n) => n.cle));
    }
    setOuverte(!ouverte);
  };
  const nb = nouvelles.length;

  return (
    <div className="cloche" ref={zone}>
      <button type="button" className="cloche-bouton" onClick={basculer} aria-expanded={ouverte} aria-haspopup="dialog"
        aria-label={nb ? `Notifications : ${nb} nouvelle${nb > 1 ? 's' : ''}` : 'Notifications'} title="Notifications">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path d="M12 3a5 5 0 0 0-5 5v3.2c0 .8-.3 1.6-.9 2.2L5 14.6V16h14v-1.4l-1.1-1.2a3.2 3.2 0 0 1-.9-2.2V8a5 5 0 0 0-5-5Zm-2 14.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
        {nb > 0 && <span className="compteur">{nb > 9 ? '9+' : nb}</span>}
      </button>
      {ouverte && (
        <div className="cloche-panneau" role="dialog" aria-label="Notifications">
          <div className="cloche-entete"><strong>Notifications</strong>{toutes.length > 0 && <span className="discret">{toutes.length}</span>}</div>
          {toutes.length === 0 ? <p className="discret cloche-vide">Rien à signaler. Tout est à jour.</p> : (
            <ul>
              {toutes.map((n) => (
                <li key={n.cle} className={`${n.urgente ? 'urgente' : ''} ${neuves.includes(n.cle) ? 'neuve' : ''}`}>
                  <Link to={n.lien}>
                    <span className="cloche-ico" aria-hidden>{ICONES[n.genre]}</span>
                    <span className="cloche-texte"><span className="titre">{n.titre}</span>{n.detail && <span className="discret">{n.detail}</span>}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
