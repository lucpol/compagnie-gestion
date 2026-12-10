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
          <h2 className="large" style={{ marginBottom: 0 }}>Pour le site internet</h2>
          <p className="large discret" style={{ marginTop: 0 }}>Ces champs alimentent la page de la pièce et l'espace programmateurs du <Link to="/site">site</Link>.</p>
          <Champ label="Accroche (une ou deux phrases)" large><textarea rows={2} value={f.accroche ?? ''} onChange={(e) => set('accroche', e.target.value)} /></Champ>
          <Champ label="Thème (pour Google)"><input value={f.theme ?? ''} placeholder="le harcèlement scolaire…" onChange={(e) => set('theme', e.target.value)} /></Champ>
          <Champ label="Âge minimum conseillé"><input type="number" min={0} value={f.ageMin ?? ''} onChange={(e) => set('ageMin', nombre(e.target.value))} /></Champ>
          <Champ label="Bande-annonce (lien YouTube, ou vidéo fournie avec l'outil : moustiques-bande-annonce.mp4)" large><input value={f.teaser ?? ''} placeholder="https://youtu.be/… ou moustiques-bande-annonce.mp4" onChange={(e) => set('teaser', e.target.value)} /></Champ>
          <Champ label="Extraits vidéo (un par ligne : lien | titre)" large><textarea rows={3} value={f.extraits ?? ''} placeholder="https://youtu.be/… | La scène du préau" onChange={(e) => set('extraits', e.target.value)} /></Champ>
          <Champ label="Captation intégrale (lien privé, jamais publié)" large><input value={f.captation ?? ''} placeholder="https://vimeo.com/…" onChange={(e) => set('captation', e.target.value)} /></Champ>
          <Champ label="Photos (une par ligne : fichier ou lien | crédit | cadrage : haut, centre, bas ou 40%)" large><textarea rows={4} value={f.photos ?? ''} placeholder="https://… | Photo : Prénom Nom" onChange={(e) => set('photos', e.target.value)} /></Champ>
          <Champ label="Citations de presse (une par ligne : texte (Média))" large><textarea rows={4} value={f.citations ?? ''} onChange={(e) => set('citations', e.target.value)} /></Champ>
          <Champ label="Prix de cession indicatif (espace pro)" large><input value={f.prixIndicatif ?? ''} placeholder="À partir de … € HT, une représentation ; tarif dégressif à partir de deux" onChange={(e) => set('prixIndicatif', e.target.value)} /></Champ>
          <Champ label="Autour du spectacle (ateliers, rencontres)" large><textarea rows={3} value={f.ateliers ?? ''} onChange={(e) => set('ateliers', e.target.value)} /></Champ>
          <Champ label="Soutiens et partenaires" large><textarea rows={2} value={f.soutiens ?? ''} onChange={(e) => set('soutiens', e.target.value)} /></Champ>
          <Champ label="Pour qui (à qui s'adresse la pièce)" large><textarea rows={2} value={f.pourQui ?? ''} onChange={(e) => set('pourQui', e.target.value)} /></Champ>
          <Champ label="Pourquoi la programmer (espace pro, un argument par ligne : titre | texte)" large><textarea rows={3} value={f.argumentsPro ?? ''} placeholder="Une pièce éprouvée | 20 représentations au Off d'Avignon 2025" onChange={(e) => set('argumentsPro', e.target.value)} /></Champ>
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
