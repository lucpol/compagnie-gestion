import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Institution } from '../db';
import { coutTri, trierParInteret } from '../lib/interet';
import { NoteInteret, NotesParPiece } from './ConseilApproche';

/**
 * Bouton « Noter l'intérêt » : repérage a priori, à partir du profil, des institutions les plus susceptibles
 * de s'intéresser à chaque pièce ; affiche ensuite le classement.
 */
export default function TriInteret({ institutions, libelle = 'Noter l\'intérêt', petit = true, sansClassement }: { institutions: Institution[]; libelle?: string; petit?: boolean; sansClassement?: boolean }) {
  const [etat, setEtat] = useState('');
  const [resultats, setResultats] = useState<Institution[] | null>(null);
  const [erreur, setErreur] = useState('');
  const arret = useRef(false);
  const n = institutions.length;

  const lancer = async () => {
    if (!n) return;
    if (n > 1 && !confirm(`Noter l'intérêt a priori de ${n} institution${n > 1 ? 's' : ''} pour chacune de vos pièces ?\n\nSeul le profil (nom, type, ville, statut, étiquettes, notes) part chez Claude, sans e-mail ni téléphone. Coût estimé : environ ${coutTri(n).toFixed(2).replace('.', ',')} €.`)) return;
    arret.current = false; setErreur(''); setResultats(null); setEtat(`0 / ${n}`);
    try {
      setResultats(await trierParInteret(institutions, '', (fait) => setEtat(`${fait} / ${n}`), () => arret.current));
      setEtat('');
    } catch (x) { setErreur((x as Error).message); setEtat(''); }
  };

  return (
    <>
      <button type="button" className={petit ? 'petit' : ''} onClick={lancer} disabled={!!etat || !n}>{etat ? `Notation… ${etat}` : `★ ${libelle}`}</button>
      {etat && <button type="button" className="petit" onClick={() => { arret.current = true; }}>Arrêter</button>}
      {erreur && (sansClassement
        ? <span className="erreur-courte" title={erreur} role="alert">⚠ échec</span>
        : <div className="avertissement" style={{ flexBasis: '100%' }}>{erreur}</div>)}
      {resultats && !sansClassement && (
        <div className="classement-interet" style={{ flexBasis: '100%' }}>
          <div className="entete" style={{ marginBottom: '.3rem' }}>
            <strong>Classement par intérêt ({resultats.length})</strong>
            <button type="button" className="petit" onClick={() => setResultats(null)}>Fermer</button>
          </div>
          <ol className="liste">
            {resultats.map((i) => (
              <li key={i.id}>
                <NoteInteret score={i.interet!.score} />
                <div className="ligne">
                  <div className="titre"><Link to={`/institutions/${i.id}`}>{i.nom}</Link> <span className="discret">· {[i.type, i.ville].filter(Boolean).join(' · ')}</span></div>
                  <NotesParPiece scores={i.interet!.parPiece} />
                  <div className="discret">{i.interet!.raison}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
