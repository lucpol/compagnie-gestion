import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUTS_PROJET, aujourdhui, formatDate } from '../db';
import { Vide, usePieces, useProjets } from '../components/ui';

export default function Projets() {
  const projets = useProjets();
  const pieces = usePieces();
  const [statut, setStatut] = useState('actifs');
  const liste = projets
    .filter((p) => statut === 'tous' || (statut === 'actifs' ? !['Terminé', 'Abandonné'].includes(p.statut) : p.statut === statut))
    .sort((a, b) => (a.dateDebut || '9').localeCompare(b.dateDebut || '9'));

  return (
    <>
      <div className="entete">
        <h1>Projets</h1>
        <Link className="bouton principal" to="/projets/nouveau">+ Nouveau projet</Link>
      </div>
      <div className="filtres">
        <select value={statut} onChange={(e) => setStatut(e.target.value)}>
          <option value="actifs">Projets en cours et à venir</option>
          <option value="tous">Tous les projets</option>
          {STATUTS_PROJET.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="carte">
        {liste.length === 0 ? <Vide>Aucun projet.</Vide> : (
          <ul className="liste">
            {liste.map((p) => {
              const faites = p.taches.filter((t) => t.faite).length;
              const prochaine = p.taches.filter((t) => !t.faite && t.echeance).sort((a, b) => a.echeance.localeCompare(b.echeance))[0];
              return (
                <li key={p.id}>
                  <Link className="ligne" to={`/projets/${p.id}`}>
                    <div className="titre">{p.titre}</div>
                    <div className="discret">
                      {[p.type, pieces.find((x) => x.id === p.pieceId)?.titre, p.dateDebut && `dès le ${formatDate(p.dateDebut)}`].filter(Boolean).join(' · ')}
                      {p.taches.length > 0 && ` · ${faites}/${p.taches.length} tâches`}
                      {prochaine && <> · prochaine : <span className={prochaine.echeance < aujourdhui() ? 'retard' : ''}>{prochaine.libelle} ({formatDate(prochaine.echeance)})</span></>}
                    </div>
                  </Link>
                  <span className="badge">{p.statut}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
