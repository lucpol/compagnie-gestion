import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate, nouvellePiece, STATUTS_PIECE, type Piece } from '../db';
import { Champ, Vide, useFiche } from '../components/ui';
import { stylesUnivers, UNIVERS_PREDEFINIS, universDe } from '../lib/univers';

export default function PieceFiche() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { f, setF, nouveau } = useFiche(db.pieces, id, () => nouvellePiece());
  const num = nouveau ? undefined : Number(id);
  const projets = useLiveQuery(() => (num ? db.projets.where('pieceId').equals(num).toArray() : []), [num], []);
  const dates = useLiveQuery(async () => (num ? (await db.evenements.where('pieceId').equals(num).sortBy('debut')).reverse() : []), [num], []);

  if (f === undefined) return null;
  if (!f) return <p>Pièce introuvable. <Link to="/catalogue">Retour</Link></p>;
  const set = <K extends keyof Piece>(k: K, v: Piece[K]) => setF({ ...f, [k]: v });
  const nombre = (v: string) => (v === '' ? '' : Math.max(0, Number(v)));
  const u = universDe(f);

  const enregistrer = async () => {
    if (!f.titre.trim()) { alert('Le titre est obligatoire.'); return; }
    const nid = await db.pieces.put(f);
    if (nouveau) navigate(`/catalogue/${nid}`, { replace: true }); else setF({ ...f, id: nid });
  };

  const supprimer = async () => {
    if (!num || !confirm(`Supprimer « ${f.titre} » du catalogue ?`)) return;
    await db.transaction('rw', db.pieces, db.projets, db.evenements, async () => {
      await db.projets.where('pieceId').equals(num).modify({ pieceId: undefined });
      await db.evenements.where('pieceId').equals(num).modify({ pieceId: undefined });
      await db.pieces.delete(num);
    });
    navigate('/catalogue');
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouvelle pièce' : f.titre}</h1></div>
      <div className="carte piece-univers" style={stylesUnivers(u)}>
        <div className="bandeau-piece"><div className="titre-affiche">{f.titre || 'Titre de la pièce'}</div></div>
        <div className="formulaire">
          <Champ label="Titre *"><input value={f.titre} onChange={(e) => set('titre', e.target.value)} autoFocus={nouveau} /></Champ>
          <Champ label="Auteur"><input value={f.auteur} onChange={(e) => set('auteur', e.target.value)} /></Champ>
          <Champ label="Statut">
            <select value={f.statut} onChange={(e) => set('statut', e.target.value as Piece['statut'])}>
              {STATUTS_PIECE.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Champ>
          <Champ label="Année d'écriture"><input value={f.anneeEcriture} inputMode="numeric" onChange={(e) => set('anneeEcriture', e.target.value)} /></Champ>
          <Champ label="Genre"><input value={f.genre} placeholder="Comédie, drame, seul en scène…" onChange={(e) => set('genre', e.target.value)} /></Champ>
          <Champ label="Public"><input value={f.public} list="publics" onChange={(e) => set('public', e.target.value)} /></Champ>
          <datalist id="publics"><option>Tout public</option><option>Jeune public</option><option>Adolescents</option><option>Adultes</option></datalist>
          <Champ label="Durée (minutes)"><input type="number" min={0} value={f.dureeMinutes} onChange={(e) => set('dureeMinutes', nombre(e.target.value))} /></Champ>
          <Champ label="Nombre d'interprètes"><input type="number" min={0} value={f.nbInterpretes} onChange={(e) => set('nbInterpretes', nombre(e.target.value))} /></Champ>
          <Champ label="Résumé" large><textarea value={f.resume} onChange={(e) => set('resume', e.target.value)} /></Champ>
          <Champ label="Distribution (rôles, interprètes, équipe)" large><textarea value={f.distribution} onChange={(e) => set('distribution', e.target.value)} /></Champ>
          <Champ label="Fiche technique (plateau, lumière, son, montage…)" large><textarea value={f.ficheTechnique} onChange={(e) => set('ficheTechnique', e.target.value)} /></Champ>
          <Champ label="Déposée à la SACD">
            <select value={f.deposeeSacd ? 'oui' : 'non'} onChange={(e) => set('deposeeSacd', e.target.value === 'oui')}>
              <option value="non">Non</option><option value="oui">Oui</option>
            </select>
          </Champ>
          <Champ label="N° de dépôt SACD"><input value={f.numeroSacd} disabled={!f.deposeeSacd} onChange={(e) => set('numeroSacd', e.target.value)} /></Champ>
          <Champ label="Sur le site de la compagnie">
            <select value={f.surLeSite ? 'oui' : 'non'} onChange={(e) => set('surLeSite', e.target.value === 'oui')}>
              <option value="non">Non</option><option value="oui">Oui, l'afficher</option>
            </select>
          </Champ>
          <Champ label="Univers : couleur dominante"><div className="choix-couleur"><input type="color" value={u.dominante} onChange={(e) => set('univers', { ...u, dominante: e.target.value })} /><input value={u.dominante} onChange={(e) => set('univers', { ...u, dominante: e.target.value })} /></div></Champ>
          <Champ label="Univers : couleur d'accent (un seul par support)"><div className="choix-couleur"><input type="color" value={u.accent} onChange={(e) => set('univers', { ...u, accent: e.target.value })} /><input value={u.accent} onChange={(e) => set('univers', { ...u, accent: e.target.value })} /></div></Champ>
          <div className="large univers-presets discret">Univers de la charte :{UNIVERS_PREDEFINIS.map((x) => <button key={x.nom} type="button" className="petit" onClick={() => set('univers', x.univers)}>{x.nom}</button>)}</div>
          <Champ label="Lien vers le dossier (Drive, site…)" large><input value={f.lienDossier} onChange={(e) => set('lienDossier', e.target.value)} /></Champ>
          <Champ label="Notes" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {f.lienDossier && <a className="bouton" href={f.lienDossier.startsWith('http') ? f.lienDossier : `https://${f.lienDossier}`} target="_blank" rel="noreferrer">Dossier ↗</a>}
          {!nouveau && <Link className="bouton" to={`/projets/nouveau?piece=${num}`}>+ Projet</Link>}
          {!nouveau && <Link className="bouton" to={`/agenda/nouveau?piece=${num}`}>+ Date</Link>}
          {!nouveau && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
      </div>
      {!nouveau && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Projets et dates</h2>
          {projets.length + dates.length === 0 ? <Vide>Aucun projet ni date pour cette pièce.</Vide> : (
            <ul className="liste">
              {projets.map((p) => <li key={`p${p.id}`}><Link className="ligne" to={`/projets/${p.id}`}><div className="titre">{p.titre}</div><div className="discret">{p.type} · {p.statut}</div></Link></li>)}
              {dates.map((d) => <li key={`d${d.id}`}><Link className="ligne" to={`/agenda/${d.id}`}><div className="titre">{formatDate(d.debut)} · {d.titre || d.type}</div><div className="discret">{[d.type, d.lieu].filter(Boolean).join(' · ')}</div></Link></li>)}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
