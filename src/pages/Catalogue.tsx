import { Link } from 'react-router-dom';
import { Vide, usePieces } from '../components/ui';
import { stylesUnivers, universDe } from '../lib/univers';

export default function Catalogue() {
  const pieces = usePieces();
  return (
    <>
      <div className="entete">
        <h1>Catalogue des pièces</h1>
        <Link className="bouton principal" to="/catalogue/nouvelle">+ Nouvelle pièce</Link>
      </div>
      <div className="carte">
        {pieces.length === 0 ? <Vide>Aucune pièce. Ajoutez les textes et spectacles de la compagnie.</Vide> : (
          <ul className="liste">
            {pieces.map((p) => (
              <li key={p.id} className="piece-univers" style={stylesUnivers(universDe(p))}>
                <span className="piece-pastilles" aria-hidden><i /><i /></span>
                <Link className="ligne" to={`/catalogue/${p.id}`}>
                  <div className="titre-affiche">{p.titre}</div>
                  <div className="discret">
                    {[p.genre, p.public, p.dureeMinutes && `${p.dureeMinutes} min`, p.nbInterpretes && `${p.nbInterpretes} interprète(s)`].filter(Boolean).join(' · ')}
                    {p.deposeeSacd && ' · déposée SACD'}
                  </div>
                </Link>
                <span className={`badge ${p.statut === 'Disponible en diffusion' ? 's-programme' : 's-a-contacter'}`}>{p.statut}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
