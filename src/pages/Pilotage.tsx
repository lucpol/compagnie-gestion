import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, emetteurDe, FACTURATION_DEFAUT, lireFacturation, type Appel, type Echange, type Evenement, type Facture } from '../db';
import { useInstitutions } from '../components/ui';
import { indicateurs } from '../lib/pilotage';
import { euros, syntheseAnnee } from '../lib/facturation';

/** Barres horizontales d'une seule teinte : la longueur porte la valeur, le nombre est écrit à côté. */
function Barres({ donnees, lien }: { donnees: { libelle: string; valeur: number }[]; lien?: (l: string) => string }) {
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  return (
    <div className="barres" role="table">
      {donnees.map((d) => (
        <div key={d.libelle} className="barre-ligne" role="row" title={`${d.libelle} : ${d.valeur}`}>
          <span role="cell" className="barre-libelle">{lien ? <Link to={lien(d.libelle)}>{d.libelle}</Link> : d.libelle}</span>
          <span role="cell" className="barre-piste"><span className="barre" style={{ width: `${(d.valeur / max) * 100}%` }} /></span>
          <span role="cell" className="barre-valeur">{d.valeur}</span>
        </div>
      ))}
    </div>
  );
}

/** Colonnes mensuelles d'une seule teinte, valeur au survol et sous chaque colonne non nulle. */
function Colonnes({ donnees }: { donnees: { cle: string; libelle: string; valeur: number }[] }) {
  const max = Math.max(1, ...donnees.map((d) => d.valeur));
  return (
    <div className="colonnes">
      {donnees.map((d) => (
        <div key={d.cle} className="colonne" title={`${d.libelle} ${d.cle.slice(0, 4)} : ${d.valeur} envoi(s)`}>
          <span className="colonne-valeur">{d.valeur || ''}</span>
          <span className="colonne-piste"><span className="barre" style={{ height: `${(d.valeur / max) * 100}%` }} /></span>
          <span className="colonne-libelle">{d.libelle}</span>
        </div>
      ))}
    </div>
  );
}

export default function Pilotage() {
  const institutions = useInstitutions();
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const evenements = useLiveQuery(() => db.evenements.toArray(), [], [] as Evenement[]);
  const appels = useLiveQuery(() => db.appels.toArray(), [], [] as Appel[]);
  const factures = useLiveQuery(() => db.factures.toArray(), [], [] as Facture[]);
  const reglage = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const auj = aujourdhui();
  const r = indicateurs({ institutions, echanges, evenements, appels }, auj);
  const argent = syntheseAnnee(factures, auj.slice(0, 4), (x) => emetteurDe(x, reglage).regimeTva === 'assujetti', auj);
  const annee = auj.slice(0, 4);

  return (
    <>
      <div className="entete"><h1>Pilotage</h1><span className="discret">Année {annee}, calculé à partir de vos données</span></div>
      <div className="tuiles">
        <div className="tuile"><span>Institutions suivies</span><strong>{r.total}</strong></div>
        <div className="tuile"><span>Déjà contactées</span><strong>{r.contactees}</strong></div>
        <div className="tuile"><span>Taux de réponse</span><strong>{r.tauxReponse === null ? '—' : `${r.tauxReponse} %`}</strong></div>
        <div className="tuile"><span>Programmations obtenues</span><strong>{r.programmees}</strong></div>
        <div className="tuile"><span>Représentations {annee}</span><strong>{r.representations}</strong><small className="discret">dont {r.representationsAVenir} à venir</small></div>
        <div className={`tuile${r.relancesEnRetard ? ' alerte' : ''}`}><span>Relances en retard</span><strong>{r.relancesEnRetard}</strong></div>
        <div className="tuile"><span>Dossiers de financement {annee}</span><strong>{r.dossiersAcceptes} / {r.dossiersDeposes}</strong><small className="discret">acceptés / déposés</small></div>
        <div className="tuile"><span>Facturé {annee}</span><strong>{euros(argent.facture)}</strong><small className="discret">{euros(argent.encaisse)} encaissés</small></div>
      </div>
      <div className="grille-2">
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Où en est le démarchage</h2>
          <Barres donnees={r.parStatut} lien={(s) => `/institutions?statut=${encodeURIComponent(s)}`} />
        </div>
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>E-mails et courriers envoyés, 12 derniers mois</h2>
          <Colonnes donnees={r.envoisParMois} />
        </div>
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Départements les plus suivis</h2>
          {r.parDepartement.length ? <Barres donnees={r.parDepartement} lien={(c) => `/institutions?vue=carte&dep=${c}`} /> : <p className="discret">Localisez les institutions pour voir leur répartition.</p>}
        </div>
      </div>
    </>
  );
}
