import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db, nouvelEvenement, TYPES_EVENEMENT, type Evenement } from '../db';
import { Champ, SelectInstitution, SelectPiece, SelectProjet, useFiche } from '../components/ui';

export default function EvenementFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const n = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  const { f, setF, nouveau } = useFiche(db.evenements, id, () => nouvelEvenement({
    debut: params.get('date') ?? undefined, projetId: n('projet'), pieceId: n('piece'), institutionId: n('institution'),
  }));

  if (f === undefined) return null;
  if (!f) return <p>Date introuvable. <Link to="/agenda">Retour</Link></p>;
  const set = <K extends keyof Evenement>(k: K, v: Evenement[K]) => setF({ ...f, [k]: v });

  const enregistrer = async () => {
    if (!f.debut) { alert('Indiquez une date.'); return; }
    await db.evenements.put({ ...f, fin: f.fin && f.fin < f.debut ? '' : f.fin });
    navigate(`/agenda?mois=${f.debut.slice(0, 7)}`);
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouvelle date' : f.titre || f.type}</h1></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Titre"><input value={f.titre} placeholder="Représentation à…, résidence…" onChange={(e) => set('titre', e.target.value)} autoFocus={nouveau} /></Champ>
          <Champ label="Type">
            <select value={f.type} onChange={(e) => set('type', e.target.value as Evenement['type'])}>{TYPES_EVENEMENT.map((t) => <option key={t}>{t}</option>)}</select>
          </Champ>
          <Champ label="Date (ou début)"><input type="date" value={f.debut} onChange={(e) => set('debut', e.target.value)} /></Champ>
          <Champ label="Fin (si plusieurs jours)"><input type="date" value={f.fin} min={f.debut} onChange={(e) => set('fin', e.target.value)} /></Champ>
          <Champ label="Heure"><input type="time" value={f.heure} onChange={(e) => set('heure', e.target.value)} /></Champ>
          <Champ label="Lieu"><input value={f.lieu} onChange={(e) => set('lieu', e.target.value)} /></Champ>
          {f.type === 'Représentation' && <>
            <Champ label="Public de la séance (site)"><input value={f.publicSeance ?? ''} list="publics-seance" onChange={(e) => set('publicSeance', e.target.value)} /></Champ>
            <datalist id="publics-seance"><option>Tout public</option><option>Séance scolaire</option><option>Scolaire et tout public</option><option>Représentation privée</option></datalist>
            <Champ label="Lien de réservation (site)"><input value={f.billetterie ?? ''} placeholder="https://…" onChange={(e) => set('billetterie', e.target.value)} /></Champ>
          </>}
          <Champ label="Institution"><SelectInstitution valeur={f.institutionId} onChange={(v) => set('institutionId', v)} /></Champ>
          <Champ label="Projet"><SelectProjet valeur={f.projetId} onChange={(v) => set('projetId', v)} /></Champ>
          <Champ label="Pièce"><SelectPiece valeur={f.pieceId} onChange={(v) => set('pieceId', v)} /></Champ>
          <Champ label="Notes" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {f.institutionId && f.type === 'Rendez-vous' && <Link className="bouton" to={`/institutions/${f.institutionId}/rendez-vous`}>Préparer le rendez-vous</Link>}
          {!nouveau && <button className="danger" onClick={async () => { if (confirm('Supprimer cette date ?')) { await db.evenements.delete(Number(id)); navigate('/agenda'); } }}>Supprimer</button>}
        </div>
      </div>
    </>
  );
}
