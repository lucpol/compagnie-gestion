import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, ETAPES_PISTE, formatDate, MARCHES, type Piste } from '../db';
import { useInstitutions, usePieces, Vide } from '../components/ui';
import { aTraiter, avancementParPiece, chance, entonnoir, estOuverte, moisSuivants, prevision, SIGNEES } from '../lib/ventes';

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const nomMois = (m: string) => { const [a, mm] = m.split('-').map(Number); return new Date(a, mm - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }); };

export default function Ventes() {
  const pistes = useLiveQuery(() => db.pistes.toArray(), [], [] as Piste[]);
  const institutions = useInstitutions();
  const pieces = usePieces();
  const [piece, setPiece] = useState('');
  const [marche, setMarche] = useState('');
  const [etape, setEtape] = useState('ouvertes');
  const auj = aujourdhui();
  const nomInstitution = (id?: number) => institutions.find((i) => i.id === id)?.nom ?? 'Institution à préciser';
  const titrePiece = (id?: number) => pieces.find((p) => p.id === id)?.titre ?? '';

  const filtrees = pistes.filter((p) => (!piece || String(p.pieceId) === piece) && (!marche || p.marche === marche));
  const liste = filtrees
    .filter((p) => etape === 'toutes' || (etape === 'ouvertes' ? estOuverte(p) : p.etape === etape))
    .sort((a, b) => (a.prochaineActionLe || '9').localeCompare(b.prochaineActionLe || '9'));
  const debut = auj.slice(0, 7) < '2027-01' ? '2027-01' : auj.slice(0, 7);
  const prev = prevision(filtrees, moisSuivants(debut, 18));
  const ent = entonnoir(filtrees);
  const t = aTraiter(pistes, auj);
  const signees = filtrees.filter((p) => SIGNEES.includes(p.etape)).reduce((s, p) => s + p.nbDates, 0);
  const ponderees = filtrees.filter((p) => estOuverte(p)).reduce((s, p) => s + p.nbDates * chance(p.etape), 0);
  const montantSigne = filtrees.filter((p) => SIGNEES.includes(p.etape)).reduce((s, p) => s + (Number(p.montant) || 0), 0);
  const avancement = avancementParPiece(pistes, titrePiece);
  const maxEnt = Math.max(1, ...ent.map((e) => e.pistes));

  return (
    <>
      <div className="entete">
        <h1>Ventes</h1>
        <Link className="bouton principal" to="/ventes/nouvelle">+ Piste</Link>
      </div>
      <p className="discret">Chaque piste est une chance de vendre une pièce à une institution. Elle avance par étapes ; l'outil en tire la prévision, pondérée par la chance de signer de chaque étape. Objectif du plan de diffusion : 27 dates d'ici juin 2028.</p>

      <div className="tuiles">
        <div className="tuile"><span>Dates signées</span><strong>{signees} / 27</strong><small className="discret">{eur(montantSigne)} de cessions</small></div>
        <div className="tuile"><span>Dates probables en plus</span><strong>{ponderees.toFixed(1)}</strong><small className="discret">pistes ouvertes, pondérées</small></div>
        <div className="tuile"><span>Pistes ouvertes</span><strong>{filtrees.filter(estOuverte).length}</strong></div>
        <div className={`tuile${t.enRetard.length ? ' alerte' : ''}`}><span>Actions en retard</span><strong>{t.enRetard.length}</strong></div>
        <div className={`tuile${t.optionsProches.length ? ' alerte' : ''}`}><span>Options à échéance (15 j)</span><strong>{t.optionsProches.length}</strong></div>
      </div>

      <div className="filtres">
        <select value={piece} onChange={(e) => setPiece(e.target.value)}>
          <option value="">Toutes les pièces</option>
          {pieces.map((p) => <option key={p.id} value={p.id}>{p.titre}</option>)}
        </select>
        <select value={marche} onChange={(e) => setMarche(e.target.value)}>
          <option value="">Tous les marchés</option>
          {MARCHES.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select value={etape} onChange={(e) => setEtape(e.target.value)}>
          <option value="ouvertes">Pistes ouvertes</option>
          <option value="toutes">Toutes les pistes</option>
          {ETAPES_PISTE.map((e) => <option key={e.etape}>{e.etape}</option>)}
        </select>
      </div>

      {(t.enRetard.length > 0 || t.optionsProches.length > 0 || t.sansAction.length > 0) && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>À traiter</h2>
          <ul className="liste">
            {t.optionsProches.map((p) => <li key={`o${p.id}`}><Link className="ligne" to={`/ventes/${p.id}`}><div className="titre">{nomInstitution(p.institutionId)}</div><div className="discret">Option {titrePiece(p.pieceId)} : échéance <span className="retard">{formatDate(p.echeanceOption)}</span></div></Link></li>)}
            {t.enRetard.map((p) => <li key={`r${p.id}`}><Link className="ligne" to={`/ventes/${p.id}`}><div className="titre">{nomInstitution(p.institutionId)}</div><div className="discret">{p.prochaineAction || 'Action'} prévue le <span className="retard">{formatDate(p.prochaineActionLe)}</span></div></Link></li>)}
            {t.sansAction.map((p) => <li key={`s${p.id}`}><Link className="ligne" to={`/ventes/${p.id}`}><div className="titre">{nomInstitution(p.institutionId)}</div><div className="discret">{p.etape} : aucune prochaine action datée</div></Link></li>)}
          </ul>
        </div>
      )}

      <div className="grille-2">
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Entonnoir</h2>
          <div className="barres" role="table">
            {ent.map((e) => (
              <div key={e.etape} className="barre-ligne" role="row" title={`${e.etape} : ${e.pistes} piste(s), ${e.dates} date(s)`}>
                <span role="cell" className="barre-libelle">{e.etape} <span className="discret">{Math.round(e.chance * 100)} %</span></span>
                <span role="cell" className="barre-piste"><span className="barre" style={{ width: `${(e.pistes / maxEnt) * 100}%` }} /></span>
                <span role="cell" className="barre-valeur">{e.pistes}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Objectifs par pièce et par marché</h2>
          <table className="tableau-ventes">
            <thead><tr><th>Marché</th>{avancement.map((a) => <th key={a.piece}>{a.piece}</th>)}</tr></thead>
            <tbody>
              {MARCHES.map((m, k) => (
                <tr key={m}><td>{m}</td>{avancement.map((a) => { const x = a.marches[k]; return <td key={a.piece}><strong>{x.signees}</strong> / {x.objectif} <span className="discret">(+{x.ponderees} prob.)</span></td>; })}</tr>
              ))}
            </tbody>
          </table>
          <p className="discret">Signées / objectif, et dates probables des pistes ouvertes. Les objectifs sont ceux du plan de diffusion 2027-28.</p>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Prévision mois par mois</h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="tableau-ventes">
            <thead><tr><th>Mois</th><th>Dates prévues (pondérées)</th><th>dont signées</th><th>Objectif joué</th><th>Montant pondéré</th><th>Signées dans le mois</th><th>Objectif signé</th></tr></thead>
            <tbody>
              {prev.map((m) => (
                <tr key={m.mois}>
                  <td>{nomMois(m.mois)}</td><td>{m.datesPonderees || '—'}</td><td>{m.datesAssurees || '—'}</td><td>{m.objectifJouees ?? '—'}</td>
                  <td>{m.montantPondere ? eur(m.montantPondere) : '—'}</td>
                  <td className={m.objectifSignees !== null && m.mois < auj.slice(0, 7) && m.signeesDansLeMois < m.objectifSignees ? 'retard' : ''}>{m.signeesDansLeMois || '—'}</td>
                  <td>{m.objectifSignees ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Pistes</h2>
        {liste.length === 0 ? <Vide>Aucune piste ici. Créez-en une depuis ce bouton ou depuis la fiche d'une institution.</Vide> : (
          <ul className="liste">
            {liste.map((p) => (
              <li key={p.id}>
                <Link className="ligne" to={`/ventes/${p.id}`}>
                  <div className="titre">{nomInstitution(p.institutionId)}</div>
                  <div className="discret">
                    {[titrePiece(p.pieceId), p.marche, `${p.nbDates} date${p.nbDates > 1 ? 's' : ''}`, p.montant !== '' ? eur(Number(p.montant) || 0) : '', p.moisVise && `visé ${nomMois(p.moisVise)}`].filter(Boolean).join(' · ')}
                    {p.prochaineActionLe && <> · <span className={p.prochaineActionLe < auj && estOuverte(p) ? 'retard' : ''}>{p.prochaineAction || 'action'} le {formatDate(p.prochaineActionLe)}</span></>}
                  </div>
                </Link>
                <span className={`badge ${SIGNEES.includes(p.etape) ? 's-programme' : p.etape === 'Perdue ou en veille' ? 's-en-sommeil' : chance(p.etape) >= 0.5 ? 's-interesse' : chance(p.etape) > 0 ? 's-contacte' : 's-a-contacter'}`}>{p.etape}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
