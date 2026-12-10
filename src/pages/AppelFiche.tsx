import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db, nouvelAppel, STATUTS_APPEL, TYPES_APPEL, type Appel } from '../db';
import { Champ, SelectInstitution, SelectPiece, SelectProjet, useFiche } from '../components/ui';
import { repereDe } from '../data/aides-2027';

/** Suggestions de financeurs courants du spectacle vivant (saisie libre possible). */
const ORGANISMES = [
  'DRAC', 'Région', 'Département', 'Ville', 'SACD', 'Association Beaumarchais-SACD', 'ARTCENA', 'Centre national du livre',
  'ADAMI', 'SPEDIDAM', 'ONDA', 'Fondation',
];

export default function AppelFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { f, setF, nouveau } = useFiche(db.appels, id, () => nouvelAppel({ projetId: params.get('projet') ? Number(params.get('projet')) : undefined }));

  if (f === undefined) return null;
  if (!f) return <p>Financement introuvable. <Link to="/financements">Retour</Link></p>;
  const set = <K extends keyof Appel>(k: K, v: Appel[K]) => setF({ ...f, [k]: v });
  const repere = repereDe(f.repere);

  const enregistrer = async () => {
    if (!f.titre.trim()) { alert('Le titre est obligatoire.'); return; }
    await db.appels.put(f);
    navigate('/financements');
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouvel appel ou subvention' : f.titre}</h1><span className="badge">{f.statut}</span></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Titre *"><input value={f.titre} placeholder="Aide à la création 2027…" onChange={(e) => set('titre', e.target.value)} autoFocus={nouveau} /></Champ>
          <Champ label="Type">
            <select value={f.type} onChange={(e) => set('type', e.target.value as Appel['type'])}>{TYPES_APPEL.map((t) => <option key={t}>{t}</option>)}</select>
          </Champ>
          <Champ label="Organisme"><input value={f.organisme} list="organismes" onChange={(e) => set('organisme', e.target.value)} /></Champ>
          <datalist id="organismes">{ORGANISMES.map((o) => <option key={o}>{o}</option>)}</datalist>
          <Champ label="Institution liée (fiche)"><SelectInstitution valeur={f.institutionId} onChange={(v) => set('institutionId', v)} /></Champ>
          <Champ label="Date limite de dépôt"><input type="date" value={f.dateLimite} onChange={(e) => setF({ ...f, dateLimite: e.target.value, aConfirmer: false })} /></Champ>
          <Champ label="Date à confirmer">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}><input type="checkbox" style={{ width: 'auto' }} checked={!!f.aConfirmer} onChange={(e) => set('aConfirmer', e.target.checked)} /> estimée, pas encore publiée par l'organisme</label>
          </Champ>
          <Champ label="Me le rappeler (jours avant)">
            <select value={f.rappelJours} onChange={(e) => set('rappelJours', Number(e.target.value))}>
              {[...new Set([7, 14, 21, 30, 42, 60, f.rappelJours])].sort((a, b) => a - b).map((j) => <option key={j} value={j}>{j === 42 ? '6 semaines avant (conseillé)' : `${j} jours avant`}</option>)}
            </select>
          </Champ>
          <Champ label="Statut">
            <select value={f.statut} onChange={(e) => set('statut', e.target.value as Appel['statut'])}>{STATUTS_APPEL.map((t) => <option key={t}>{t}</option>)}</select>
          </Champ>
          <Champ label="Montant (demandé ou obtenu)"><input value={f.montant} placeholder="5 000 €" onChange={(e) => set('montant', e.target.value)} /></Champ>
          <Champ label="Projet concerné (dates, budget)"><SelectProjet valeur={f.projetId} onChange={(v) => set('projetId', v)} /></Champ>
          <Champ label="Pièce présentée"><SelectPiece valeur={f.pieceId} onChange={(v) => set('pieceId', v)} /></Champ>
          <Champ label="Lien (règlement, plateforme de dépôt)" large><input value={f.lien} onChange={(e) => set('lien', e.target.value)} /></Champ>
          <Champ label="Notes (pièces à fournir, contacts…)" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          <button onClick={async () => { if (!f.titre.trim()) { alert('Le titre est obligatoire.'); return; } const n = await db.appels.put(f); navigate(`/financements/${n}/dossier`); }}>Préparer le dossier</button>
          {f.lien && <a className="bouton" href={f.lien.startsWith('http') ? f.lien : `https://${f.lien}`} target="_blank" rel="noreferrer">Ouvrir le lien ↗</a>}
          {!nouveau && <button className="danger" onClick={async () => { if (confirm('Supprimer ce financement ?')) { await db.appels.delete(Number(id)); navigate('/financements'); } }}>Supprimer</button>}
        </div>
      </div>
      {repere && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Repère du calendrier des aides</h2>
          <p><strong>Pour Mauteurs : </strong>{repere.pourMauteurs}</p>
          <p><strong>Conditions : </strong>{repere.conditions}</p>
          <p><strong>Montant : </strong>{repere.montant}</p>
          <p className="discret">{repere.confirme ? 'Date publiée par l\'organisme.' : 'Date estimée d\'après l\'édition précédente : à vérifier sur le site de l\'organisme.'} <a href={repere.source} target="_blank" rel="noreferrer">Source ↗</a></p>
        </div>
      )}
    </>
  );
}
