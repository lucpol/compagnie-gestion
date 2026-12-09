import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate, nouveauProjet, STATUTS_PROJET, tacheVide, TYPES_PROJET, aujourdhui, type Projet, type Tache } from '../db';
import { Champ, SelectInstitution, SelectPiece, Vide, useFiche, useInstitutions } from '../components/ui';

export default function ProjetFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const institutions = useInstitutions();
  const { f, setF, nouveau } = useFiche(db.projets, id, () =>
    nouveauProjet({ pieceId: params.get('piece') ? Number(params.get('piece')) : undefined }));
  const num = nouveau ? undefined : Number(id);
  const dates = useLiveQuery(async () => (num ? await db.evenements.where('projetId').equals(num).sortBy('debut') : []), [num], []);
  const appels = useLiveQuery(async () => (num ? await db.appels.where('projetId').equals(num).sortBy('dateLimite') : []), [num], []);

  if (f === undefined) return null;
  if (!f) return <p>Projet introuvable. <Link to="/projets">Retour</Link></p>;
  const set = <K extends keyof Projet>(k: K, v: Projet[K]) => setF({ ...f, [k]: v });
  const majTache = (tid: string, m: Partial<Tache>) => set('taches', f.taches.map((t) => (t.id === tid ? { ...t, ...m } : t)));

  const enregistrer = async () => {
    if (!f.titre.trim()) { alert('Le titre est obligatoire.'); return; }
    const propre = { ...f, taches: f.taches.filter((t) => t.libelle.trim()) };
    const nid = await db.projets.put(propre);
    if (nouveau) navigate(`/projets/${nid}`, { replace: true }); else setF({ ...propre, id: nid });
  };

  const supprimer = async () => {
    if (!num || !confirm(`Supprimer le projet « ${f.titre} » ? Ses dates et financements sont conservés.`)) return;
    await db.transaction('rw', db.projets, db.evenements, db.appels, async () => {
      await db.evenements.where('projetId').equals(num).modify({ projetId: undefined });
      await db.appels.where('projetId').equals(num).modify({ projetId: undefined });
      await db.projets.delete(num);
    });
    navigate('/projets');
  };

  const taches = [...f.taches].sort((a, b) => Number(a.faite) - Number(b.faite) || (a.echeance || '9').localeCompare(b.echeance || '9'));

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouveau projet' : f.titre}</h1><span className="badge">{f.statut}</span></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Titre *"><input value={f.titre} onChange={(e) => set('titre', e.target.value)} autoFocus={nouveau} /></Champ>
          <Champ label="Type">
            <select value={f.type} onChange={(e) => set('type', e.target.value as Projet['type'])}>{TYPES_PROJET.map((t) => <option key={t}>{t}</option>)}</select>
          </Champ>
          <Champ label="Statut">
            <select value={f.statut} onChange={(e) => set('statut', e.target.value as Projet['statut'])}>{STATUTS_PROJET.map((t) => <option key={t}>{t}</option>)}</select>
          </Champ>
          <Champ label="Pièce"><SelectPiece valeur={f.pieceId} onChange={(v) => set('pieceId', v)} /></Champ>
          <Champ label="Début"><input type="date" value={f.dateDebut} onChange={(e) => set('dateDebut', e.target.value)} /></Champ>
          <Champ label="Fin"><input type="date" value={f.dateFin} onChange={(e) => set('dateFin', e.target.value)} /></Champ>
          <Champ label="Description" large><textarea value={f.description} onChange={(e) => set('description', e.target.value)} /></Champ>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Étapes et tâches</h2>
        <p className="discret">Cochez « jalon » pour les étapes marquantes (première, dépôt de dossier…). Les échéances apparaissent dans l'agenda.</p>
        {taches.length === 0 && <Vide>Aucune tâche.</Vide>}
        {taches.map((t) => (
          <div key={t.id} className="ligne-tache">
            <input type="checkbox" checked={t.faite} onChange={(e) => majTache(t.id, { faite: e.target.checked })} aria-label="Faite" />
            <input value={t.libelle} placeholder="Tâche" className={t.faite ? 'barre' : ''} onChange={(e) => majTache(t.id, { libelle: e.target.value })} />
            <input type="date" value={t.echeance} className={!t.faite && t.echeance && t.echeance < aujourdhui() ? 'retard' : ''} onChange={(e) => majTache(t.id, { echeance: e.target.value })} />
            <label className="discret"><input type="checkbox" checked={t.jalon} onChange={(e) => majTache(t.id, { jalon: e.target.checked })} /> jalon</label>
            <button className="petit danger" onClick={() => set('taches', f.taches.filter((x) => x.id !== t.id))} aria-label="Retirer">✕</button>
          </div>
        ))}
        <button className="petit" onClick={() => set('taches', [...f.taches, tacheVide()])}>+ Ajouter une tâche</button>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Partenaires</h2>
        {f.partenaires.length === 0 && <Vide>Aucun partenaire lié.</Vide>}
        <ul className="liste">
          {f.partenaires.map((pid) => {
            const i = institutions.find((x) => x.id === pid);
            return (
              <li key={pid}>
                <Link className="ligne" to={`/institutions/${pid}`}><div className="titre">{i?.nom ?? '(institution supprimée)'}</div><div className="discret">{i?.type}</div></Link>
                <button className="petit danger" onClick={() => set('partenaires', f.partenaires.filter((x) => x !== pid))}>Retirer</button>
              </li>
            );
          })}
        </ul>
        <div style={{ maxWidth: 360, marginTop: '.6rem' }}>
          <SelectInstitution vide="+ Ajouter un partenaire…" onChange={(v) => v && !f.partenaires.includes(v) && set('partenaires', [...f.partenaires, v])} />
        </div>
      </div>

      <div className="carte">
        <Champ label="Notes"><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {!nouveau && <Link className="bouton" to={`/agenda/nouveau?projet=${num}${f.pieceId ? `&piece=${f.pieceId}` : ''}`}>+ Date</Link>}
          {!nouveau && <Link className="bouton" to={`/financements/nouveau?projet=${num}`}>+ Financement</Link>}
          {!nouveau && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
      </div>

      {!nouveau && (dates.length > 0 || appels.length > 0) && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Dates et financements du projet</h2>
          <ul className="liste">
            {dates.map((d) => <li key={`d${d.id}`}><Link className="ligne" to={`/agenda/${d.id}`}><div className="titre">{formatDate(d.debut)} · {d.titre || d.type}</div><div className="discret">{[d.type, d.lieu].filter(Boolean).join(' · ')}</div></Link></li>)}
            {appels.map((a) => <li key={`a${a.id}`}><Link className="ligne" to={`/financements/${a.id}`}><div className="titre">{a.titre}</div><div className="discret">{a.organisme} · {a.statut}{a.dateLimite && ` · limite ${formatDate(a.dateLimite)}`}</div></Link></li>)}
          </ul>
        </div>
      )}
    </>
  );
}
