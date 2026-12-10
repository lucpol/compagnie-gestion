import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate } from '../db';
import { Vide } from '../components/ui';
import { ACTIONS_INITIALES } from '../data/actions-initiales';
import {
  actionsDepuisVeille, changerEtat, enRetard, estOuverte, ETATS, resumeParRole, roleDe, ROLES, SOURCES, trier,
  type Action, type EtatAction,
} from '../lib/actions';
import { sansAccents } from '../lib/navigation';

const CLE_VEILLE = 'actions-veille-importees';

/** Reprend dans le suivi les actions conseillées des numéros de la veille pas encore lus. */
export async function importerVeille(): Promise<number> {
  const numeros = await db.newsletters.toArray();
  if (!numeros.length) return 0;
  const deja = ((await db.reglages.get(CLE_VEILLE))?.valeur as number[] | undefined) ?? [];
  const { actions, numeros: faits } = actionsDepuisVeille(numeros, deja);
  if (!faits.length) return 0;
  await db.transaction('rw', db.actions, db.reglages, async () => {
    const presentes = new Set((await db.actions.bulkGet(actions.map((a) => a.id!))).filter(Boolean).map((a) => a!.id));
    await db.actions.bulkPut(actions.filter((a) => !presentes.has(a.id)));
    await db.reglages.put({ cle: CLE_VEILLE, valeur: [...deja, ...faits] });
  });
  return actions.length;
}

export const classeEtat = (e: EtatAction) => ({
  'À faire': 's-a-contacter', 'En cours': 's-en-discussion', 'En suspens': 's-en-sommeil', 'Complétée': 's-programme', 'Abandonnée': 's-refuse',
}[e]);

type Filtre = 'ouvertes' | 'toutes' | 'claude' | EtatAction;
const FILTRES: { v: Filtre; l: string }[] = [
  { v: 'ouvertes', l: 'Ouvertes' }, { v: 'En cours', l: 'En cours' }, { v: 'En suspens', l: 'En suspens' }, { v: 'À faire', l: 'À faire' },
  { v: 'Complétée', l: 'Complétées' }, { v: 'claude', l: 'À confier à Claude' }, { v: 'toutes', l: 'Toutes' },
];

function LigneAction({ a, auj, avecRole }: { a: Action; auj: string; avecRole?: boolean }) {
  const dernier = a.journal.at(-1);
  return (
    <li>
      <Link className="ligne" to={`/actions/${a.id}`}>
        <div className="titre">{a.priorite === 'Haute' && estOuverte(a) ? '● ' : ''}{a.titre}{a.aConfierAClaude && estOuverte(a) && <span className="tag tag-claude">À confier à Claude</span>}</div>
        <div className="discret">
          {[avecRole && roleDe(a.role).court, a.source, a.origine].filter(Boolean).join(' · ')}
          {a.echeance && <> · <span className={enRetard(a, auj) ? 'retard' : ''}>{enRetard(a, auj) ? 'en retard, ' : ''}pour le {formatDate(a.echeance)}</span></>}
          {a.commentaires.length > 0 && <> · {a.commentaires.length} commentaire{a.commentaires.length > 1 ? 's' : ''}</>}
          {dernier && dernier.type !== 'creation' && <> · modifiée le {formatDate(dernier.date)}</>}
        </div>
      </Link>
      <select className={`etat-rapide badge ${classeEtat(a.etat)}`} value={a.etat} aria-label="Changer l'état"
        onChange={(e) => void db.actions.put(changerEtat(a, e.target.value as EtatAction))}>
        {ETATS.map((x) => <option key={x}>{x}</option>)}
      </select>
    </li>
  );
}

export default function Actions() {
  const actions = useLiveQuery(() => db.actions.toArray(), [], [] as Action[]);
  const [filtre, setFiltre] = useState<Filtre>('ouvertes');
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') ?? '');
  const [source, setSource] = useState('');
  const [q, setQ] = useState('');
  const [vue, setVue] = useState<'roles' | 'liste'>('roles');
  const [nouvellesVeille, setNouvellesVeille] = useState(0);
  const auj = aujourdhui();

  useEffect(() => { importerVeille().then(setNouvellesVeille).catch(() => undefined); }, []);

  const references = new Set(actions.map((a) => a.reference));
  const manquantes = ACTIONS_INITIALES.filter((a) => !references.has(a.reference));
  const ajouterInitiales = async () => {
    const presentes = new Set((await db.actions.bulkGet(manquantes.map((a) => a.id!))).filter(Boolean).map((a) => a!.id));
    await db.actions.bulkPut(manquantes.filter((a) => !presentes.has(a.id)).map((a) => structuredClone(a)));
  };

  const n = sansAccents(q.trim());
  const filtrees = trier(actions.filter((a) =>
    (filtre === 'toutes' || (filtre === 'ouvertes' ? estOuverte(a) : filtre === 'claude' ? a.aConfierAClaude && estOuverte(a) : a.etat === filtre))
    && (!role || a.role === role) && (!source || a.source === source)
    && (!n || sansAccents(`${a.titre} ${a.details} ${a.origine} ${a.commentaires.map((c) => c.texte).join(' ')}`).includes(n))));
  const resume = resumeParRole(actions, auj);
  const compte = (e: EtatAction) => actions.filter((a) => a.etat === e).length;
  const retards = actions.filter((a) => enRetard(a, auj)).length;
  const groupes = ROLES.map((r) => ({ r, liste: filtrees.filter((a) => a.role === r.cle), resume: resume.find((x) => x.role.cle === r.cle)! }))
    .filter((g) => g.liste.length > 0);
  const sansAction = resume.filter((x) => !actions.some((a) => a.role === x.role.cle && estOuverte(a)));

  return (
    <>
      <div className="entete">
        <h1>Suivi des actions</h1>
        <Link className="bouton principal" to="/actions/nouvelle">+ Action</Link>
      </div>
      <p className="discret">Toutes les actions de l'équipe, par rôle : décidées en réunion, tranchées par Benjamin, conseillées par l'analyse de marché ou la veille du vendredi. Chaque changement d'état est daté dans le journal de l'action.</p>

      {manquantes.length > 0 && (
        <div className="avertissement">
          {manquantes.length === ACTIONS_INITIALES.length ? 'Le suivi est vide.' : `${manquantes.length} action(s) déjà décidée(s) ne sont pas encore dans le suivi.`}{' '}
          <button className="petit" onClick={ajouterInitiales}>Ajouter les actions déjà décidées ({manquantes.length})</button>
        </div>
      )}
      {nouvellesVeille > 0 && <div className="avertissement">{nouvellesVeille} action(s) conseillée(s) par la veille du vendredi viennent d'être ajoutées (source « Veille hebdo »).</div>}

      <div className="tuiles compactes">
        <button type="button" className={`tuile${filtre === 'En cours' ? ' choisie' : ''}`} onClick={() => setFiltre('En cours')}><span>En cours</span><strong>{compte('En cours')}</strong></button>
        <button type="button" className={`tuile${filtre === 'En suspens' ? ' choisie' : ''}`} onClick={() => setFiltre('En suspens')}><span>En suspens</span><strong>{compte('En suspens')}</strong></button>
        <button type="button" className={`tuile${filtre === 'À faire' ? ' choisie' : ''}`} onClick={() => setFiltre('À faire')}><span>À faire</span><strong>{compte('À faire')}</strong></button>
        <div className={`tuile${retards ? ' alerte' : ''}`}><span>En retard</span><strong>{retards}</strong></div>
        <button type="button" className={`tuile${filtre === 'Complétée' ? ' choisie' : ''}`} onClick={() => setFiltre('Complétée')}><span>Complétées</span><strong>{compte('Complétée')}</strong></button>
        <button type="button" className={`tuile${filtre === 'claude' ? ' choisie' : ''}`} onClick={() => setFiltre('claude')}><span>À confier à Claude</span><strong>{actions.filter((a) => a.aConfierAClaude && estOuverte(a)).length}</strong></button>
      </div>

      <div className="filtres-rapport">
        <div className="onglets filtre-etats" role="group" aria-label="État">
          {FILTRES.map((f) => <button key={f.v} type="button" className={filtre === f.v ? 'actif' : ''} onClick={() => setFiltre(f.v)}>{f.l}</button>)}
        </div>
        <span className="espace" />
        <div className="onglets" role="group" aria-label="Présentation">
          <button type="button" className={vue === 'roles' ? 'actif' : ''} onClick={() => setVue('roles')}>Par rôle</button>
          <button type="button" className={vue === 'liste' ? 'actif' : ''} onClick={() => setVue('liste')}>Liste</button>
        </div>
      </div>
      <div className="filtres">
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Tous les rôles</option>
          {ROLES.map((r) => <option key={r.cle} value={r.cle}>{r.label}</option>)}
        </select>
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">Toutes les sources</option>
          {SOURCES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input type="search" placeholder="Chercher dans les actions et les commentaires…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {filtrees.length === 0 ? <div className="carte"><Vide>Aucune action ici.</Vide></div> : vue === 'roles' ? (
        <div className="grille-actions">
          {groupes.map((g) => (
            <section key={g.r.cle} className="carte role-actions">
              <div className="entete-role"><h2>{g.r.label}</h2><Link className="bouton petit" to={`/actions/nouvelle?role=${g.r.cle}`} title={`Nouvelle action pour : ${g.r.label}`}>+</Link></div>
              <p className="discret compteurs">
                {g.resume.enCours} en cours · {g.resume.enSuspens} en suspens · {g.resume.aFaire} à faire · {g.resume.completees} complétée{g.resume.completees > 1 ? 's' : ''}
                {g.resume.retard > 0 && <> · <span className="retard">{g.resume.retard} en retard</span></>}
              </p>
              <ul className="liste">{g.liste.map((a) => <LigneAction key={a.id} a={a} auj={auj} />)}</ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="carte"><ul className="liste">{filtrees.map((a) => <LigneAction key={a.id} a={a} auj={auj} avecRole />)}</ul></div>
      )}

      {vue === 'roles' && !role && actions.length > 0 && sansAction.length > 0 && (
        <p className="discret">Sans action ouverte : {sansAction.map((x) => x.role.court).join(', ')}.</p>
      )}
    </>
  );
}
