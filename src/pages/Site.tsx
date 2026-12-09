import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, type Evenement } from '../db';
import { useCompagnie, useInstitutions, usePieces } from '../components/ui';
import { useCharte } from '../lib/useCharte';
import { datesDuSite, genererSite, piecesDuSite } from '../lib/site';
import { telecharger } from '../lib/donnees';

/** Phase 5 : le site de la compagnie, construit à partir de la charte, du catalogue et de l'agenda. */
export default function Site() {
  const charte = useCharte();
  const compagnie = useCompagnie();
  const pieces = usePieces();
  const institutions = useInstitutions();
  const evenements = useLiveQuery(() => db.evenements.toArray(), [], [] as Evenement[]);
  const html = useMemo(() => genererSite({ charte, compagnie, pieces, evenements, institutions, aujourdhui: aujourdhui() }), [charte, compagnie, pieces, evenements, institutions]);
  const nbPieces = piecesDuSite(pieces).length;
  const nbDates = datesDuSite(evenements, aujourdhui()).length;
  const manques = [
    !compagnie.nom && <>le nom de la compagnie (<Link to="/reglages">Réglages</Link>)</>,
    !charte.presentation && <>la présentation (<Link to="/charte">Charte</Link>)</>,
    nbPieces === 0 && <>au moins un spectacle coché « sur le site » (<Link to="/catalogue">Catalogue</Link>)</>,
    !compagnie.email && <>l'e-mail de contact (<Link to="/reglages">Réglages</Link>)</>,
  ].filter(Boolean);

  return (
    <>
      <div className="entete">
        <h1>Site internet</h1>
        <div className="actions">
          <button className="principal" onClick={() => telecharger('index.html', html, 'text/html')}>Télécharger le site (index.html)</button>
        </div>
      </div>
      <p className="discret">
        Le site se construit tout seul à partir de la <Link to="/charte">charte</Link>, du <Link to="/catalogue">catalogue</Link> ({nbPieces} spectacle{nbPieces > 1 ? 's' : ''} affiché{nbPieces > 1 ? 's' : ''})
        et de l'<Link to="/agenda">agenda</Link> ({nbDates} représentation{nbDates > 1 ? 's' : ''} à venir). Il se met à jour à chaque modification : retéléchargez-le et redéposez-le chez votre hébergeur.
      </p>
      {manques.length > 0 && <div className="avertissement">À compléter : {manques.map((m, i) => <span key={i}>{i > 0 && ' · '}{m}</span>)}</div>}
      <div className="carte" style={{ padding: 0, overflow: 'hidden' }}>
        <iframe title="Aperçu du site" className="apercu-site" srcDoc={html} sandbox="" />
      </div>
    </>
  );
}
