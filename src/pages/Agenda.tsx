import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate } from '../db';
import { duJour, entreesAgenda, grilleMois, type Entree } from '../lib/agenda';
import { Vide } from '../components/ui';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const LEGENDE: Record<Entree['genre'], string> = {
  evenement: 'Dates', 'date-limite': 'Dates limites', jalon: 'Jalons', tache: 'Tâches', relance: 'Relances',
};

export function useEntrees() {
  return useLiveQuery(async () => entreesAgenda({
    evenements: await db.evenements.toArray(), appels: await db.appels.toArray(),
    projets: await db.projets.toArray(), echanges: await db.echanges.toArray(),
  }), [], [] as Entree[]);
}

export default function Agenda() {
  const [params, setParams] = useSearchParams();
  const auj = aujourdhui();
  const mois = params.get('mois') ?? auj.slice(0, 7);
  const [a, m] = mois.split('-').map(Number);
  const [jour, setJour] = useState(auj);
  const [masques, setMasques] = useState<Entree['genre'][]>([]);
  const toutes = useEntrees();
  const entrees = useMemo(() => toutes.filter((e) => !masques.includes(e.genre)), [toutes, masques]);
  const grille = grilleMois(a, m - 1);

  const aller = (delta: number) => {
    const d = new Date(a, m - 1 + delta, 1);
    setParams({ mois: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }, { replace: true });
  };
  const titreMois = new Date(a, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const aVenir = entrees.filter((e) => (e.fin ?? e.date) >= auj).slice(0, 15);

  return (
    <>
      <div className="entete">
        <h1>Agenda</h1>
        <Link className="bouton principal" to={`/agenda/nouveau?date=${jour}`}>+ Nouvelle date</Link>
      </div>

      <div className="filtres legende">
        {(Object.keys(LEGENDE) as Entree['genre'][]).map((g) => (
          <label key={g} className={`puce g-${g}`}>
            <input type="checkbox" checked={!masques.includes(g)} onChange={(e) => setMasques(e.target.checked ? masques.filter((x) => x !== g) : [...masques, g])} />
            {LEGENDE[g]}
          </label>
        ))}
      </div>

      <div className="carte">
        <div className="entete">
          <button onClick={() => aller(-1)} aria-label="Mois précédent">‹</button>
          <h2 style={{ margin: 0, textTransform: 'capitalize' }}>{titreMois}</h2>
          <div className="actions">
            <button className="petit" onClick={() => { setParams({}, { replace: true }); setJour(auj); }}>Aujourd'hui</button>
            <button onClick={() => aller(1)} aria-label="Mois suivant">›</button>
          </div>
        </div>
        <div className="calendrier">
          {JOURS.map((j) => <div key={j} className="jour-entete">{j}</div>)}
          {grille.map((d) => {
            const du = duJour(entrees, d);
            return (
              <button key={d} onClick={() => setJour(d)}
                className={`case${d.slice(0, 7) !== mois ? ' hors-mois' : ''}${d === auj ? ' aujourdhui' : ''}${d === jour ? ' choisi' : ''}`}>
                <span className="num">{Number(d.slice(8))}</span>
                {du.slice(0, 3).map((e) => <span key={e.cle} className={`pastille g-${e.genre}`}>{e.titre}</span>)}
                {du.length > 3 && <span className="discret">+{du.length - 3}</span>}
                {du.length > 0 && <span className="points">{du.slice(0, 4).map((e) => <i key={e.cle} className={`g-${e.genre}`} />)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>{formatDate(jour)}</h2>
          <Link className="bouton petit" to={`/agenda/nouveau?date=${jour}`}>+ Date ce jour-là</Link>
        </div>
        <ListeEntrees entrees={duJour(entrees, jour)} vide="Rien ce jour-là." sansDate />
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>À venir</h2>
        <ListeEntrees entrees={aVenir} vide="Rien de prévu." />
      </div>
    </>
  );
}

export function ListeEntrees({ entrees, vide, sansDate }: { entrees: Entree[]; vide: string; sansDate?: boolean }) {
  if (entrees.length === 0) return <Vide>{vide}</Vide>;
  return (
    <ul className="liste">
      {entrees.map((e) => (
        <li key={e.cle}>
          <Link className="ligne" to={e.lien}>
            <div className="titre"><i className={`point g-${e.genre}`} />{!sansDate && `${formatDate(e.date)}${e.fin ? ` → ${formatDate(e.fin)}` : ''} · `}{e.heure && `${e.heure} · `}{e.titre}</div>
            <div className="discret">{e.detail}</div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
