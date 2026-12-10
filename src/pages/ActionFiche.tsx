import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate } from '../db';
import { Champ } from '../components/ui';
import {
  ajouterCommentaire, changerEtat, confierAClaude, ETATS, modifier, nouvelleAction, PRIORITES, roleDe, ROLES, SOURCES,
  type Action, type EtatAction,
} from '../lib/actions';
import { classeEtat } from './Actions';

const dateHeure = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function ActionFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const nouvelle = id === 'nouvelle';
  // L'action telle qu'elle est enregistrée (journal et commentaires à jour, y compris depuis un autre appareil).
  const enregistree = useLiveQuery<Action | null | undefined>(() => (nouvelle ? undefined : db.actions.get(Number(id)).then((a) => a ?? null)), [id]);
  const [f, setF] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [commentaire, setCommentaire] = useState('');

  useEffect(() => {
    if (nouvelle) setF(nouvelleAction({ role: (params.get('role') as Action['role']) || 'projet' }));
  }, [nouvelle]);
  useEffect(() => { if (enregistree && (!f || f.id !== enregistree.id)) setF(enregistree); }, [enregistree]);

  if (!nouvelle && enregistree === null) return <p>Action introuvable. <Link to="/actions">Retour</Link></p>;
  if (!f) return null;
  const set = <K extends keyof Action>(k: K, v: Action[K]) => setF({ ...f, [k]: v });
  const modifiee = !!enregistree && (['titre', 'details', 'role', 'source', 'origine', 'echeance', 'priorite'] as const).some((k) => enregistree[k] !== f[k]);

  const enregistrer = async () => {
    if (!f.titre.trim()) { alert("Écrivez l'action."); return; }
    if (nouvelle) {
      const quand = new Date().toISOString();
      const a = { ...f, titre: f.titre.trim(), creeLe: quand, modifieLe: quand, journal: [{ date: quand, type: 'creation' as const, a: f.etat, texte: `Action créée (${f.etat})${f.aConfierAClaude ? ', à confier à Claude' : ''}` }] };
      const nid = await db.actions.add(a);
      navigate(`/actions/${nid}`, { replace: true });
      return;
    }
    const a = modifier(enregistree!, { ...f, titre: f.titre.trim(), etat: enregistree!.etat });
    await db.actions.put(a);
    setF(a);
  };

  const passerA = async (etat: EtatAction) => {
    if (nouvelle) { set('etat', etat); return; }
    // Garde les champs en cours de saisie : ils restent à enregistrer avec le bouton.
    const a = changerEtat(enregistree!, etat, note);
    await db.actions.put(a);
    setF({ ...f, etat: a.etat, journal: a.journal, modifieLe: a.modifieLe });
    setNote('');
  };

  const confier = async (oui: boolean) => {
    if (nouvelle) { setF(confierAClaude(f, oui)); return; }
    const a = confierAClaude(enregistree!, oui);
    await db.actions.put(a);
    setF({ ...f, aConfierAClaude: a.aConfierAClaude, confieeLe: a.confieeLe, journal: a.journal });
  };

  const commenter = async () => {
    if (!enregistree || !commentaire.trim()) return;
    const a = ajouterCommentaire(enregistree, commentaire);
    await db.actions.put(a);
    setF({ ...f, commentaires: a.commentaires, journal: a.journal });
    setCommentaire('');
  };

  const journal = [...(enregistree?.journal ?? f.journal)].reverse();
  const commentaires = [...(enregistree?.commentaires ?? [])].reverse();

  return (
    <>
      <div className="entete">
        <h1>{nouvelle ? 'Nouvelle action' : 'Action'}</h1>
        <span className={`badge ${classeEtat(f.etat)}`}>{f.etat}</span>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>État</h2>
        <div className="onglets etats-action" role="group" aria-label="État de l'action">
          {ETATS.map((e) => <button key={e} type="button" className={f.etat === e ? 'actif' : ''} onClick={() => void passerA(e)}>{e}</button>)}
        </div>
        <label className="case-claude">
          <input type="checkbox" checked={!!f.aConfierAClaude} onChange={(e) => void confier(e.target.checked)} />
          <span><strong>À confier à Claude</strong> : Claude prépare le travail de cette action (courrier, dossier, recherche…) quand on lui dit « lance les actions cochées ». Il la passe alors « En cours » et note dans les commentaires ce qu'il a fait.</span>
        </label>
        {!nouvelle && (
          <Champ label="Note pour le prochain changement d'état (facultatif, gardée au journal)" large>
            <input value={note} placeholder="Ex. : en attente de la réponse du département" onChange={(e) => setNote(e.target.value)} />
          </Champ>
        )}
      </div>

      <div className="carte">
        <div className="formulaire">
          <Champ label="Action *" large><input value={f.titre} onChange={(e) => set('titre', e.target.value)} placeholder="Ce qu'il faut faire, en une phrase" /></Champ>
          <Champ label="Rôle qui porte l'action">
            <select value={f.role} onChange={(e) => set('role', e.target.value as Action['role'])}>{ROLES.map((r) => <option key={r.cle} value={r.cle}>{r.label}</option>)}</select>
          </Champ>
          <Champ label="Source">
            <select value={f.source} onChange={(e) => set('source', e.target.value as Action['source'])}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          </Champ>
          <Champ label="Origine (réunion, numéro de veille, note…)"><input value={f.origine} onChange={(e) => set('origine', e.target.value)} /></Champ>
          <Champ label="Échéance"><input type="date" value={f.echeance} onChange={(e) => set('echeance', e.target.value)} /></Champ>
          <Champ label="Priorité">
            <select value={f.priorite} onChange={(e) => set('priorite', e.target.value as Action['priorite'])}>{PRIORITES.map((p) => <option key={p}>{p}</option>)}</select>
          </Champ>
          <Champ label="Détails" large><textarea value={f.details} onChange={(e) => set('details', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer} disabled={!nouvelle && !modifiee}>{nouvelle ? 'Créer l\'action' : 'Enregistrer les modifications'}</button>
          <Link className="bouton" to="/actions">Retour au suivi</Link>
          {!nouvelle && <button className="danger" onClick={async () => { if (confirm('Supprimer cette action et son journal ? Pour garder la trace, préférez « Abandonnée ».')) { await db.actions.delete(Number(id)); navigate('/actions'); } }}>Supprimer</button>}
        </div>
      </div>

      {!nouvelle && (
        <div className="grille-2">
          <div className="carte">
            <h2 style={{ marginTop: 0 }}>Commentaires</h2>
            <Champ label="Nouveau commentaire" large>
              <textarea value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Où on en est, ce qui bloque, qui a été appelé…" />
            </Champ>
            <div className="actions"><button onClick={commenter} disabled={!commentaire.trim()}>Ajouter le commentaire</button></div>
            {commentaires.length === 0 ? <p className="discret">Aucun commentaire.</p> : (
              <ul className="liste fil-commentaires">
                {commentaires.map((c) => <li key={c.id}><div><div className="discret">{dateHeure(c.date)}</div><div className="texte-commentaire">{c.texte}</div></div></li>)}
              </ul>
            )}
          </div>
          <div className="carte">
            <h2 style={{ marginTop: 0 }}>Journal</h2>
            <p className="discret">Créée le {formatDate(f.creeLe)} · portée par {roleDe(f.role).label}</p>
            <ul className="liste journal-action">
              {journal.map((j, k) => (
                <li key={k}>
                  <div><div className="discret">{dateHeure(j.date)}</div><div>{j.type === 'etat' && j.a ? <span className={`badge ${classeEtat(j.a)}`}>{j.a}</span> : null} {j.texte}</div></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
