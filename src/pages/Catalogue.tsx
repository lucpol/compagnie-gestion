import { Link } from 'react-router-dom';
import { Vide, usePieces } from '../components/ui';
import { db } from '../db';
import { complementsSite, piecesManquantes } from '../data/pieces-mauteurs';
import { stylesUnivers, universDe } from '../lib/univers';

export default function Catalogue() {
  const pieces = usePieces();
  const manquantes = piecesManquantes(pieces);
  const ajouter = async () => { await db.pieces.bulkAdd(manquantes.map((p) => ({ ...p }))); };
  const complements = complementsSite(pieces);
  const completer = async () => { for (const c of complements) await db.pieces.update(c.id, c.changements); };
  return (
    <>
      <div className="entete">
        <h1>Catalogue des pièces</h1>
        <div className="actions">
          {complements.length > 0 && <button onClick={completer} title="Remplit les champs vides du site (accroche, citations, photos…) d'après les dossiers, sans toucher à ce qui est déjà saisi">Compléter les fiches pour le site</button>}
          {manquantes.length > 0 && <button onClick={ajouter}>Ajouter {manquantes.length > 1 ? 'les pièces' : 'la pièce'} de Mauteurs ({manquantes.map((p) => p.titre).join(', ')})</button>}
          <Link className="bouton principal" to="/catalogue/nouvelle">+ Nouvelle pièce</Link>
        </div>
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
