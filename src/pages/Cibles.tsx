import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, maintenant, type Analyse, type Courrier, type Echange, type Institution, type Liste } from '../db';
import { BadgeStatut, DateRelance, Vide, useInstitutions } from '../components/ui';
import { AffichageConseil, FormulaireApproche, NoteInteret, NotesParPiece, analyser, dateHeure } from '../components/ConseilApproche';
import TriInteret from '../components/TriInteret';
import { sansAccents } from '../lib/filtres';
import { cibles, type Cible, type Critere } from '../lib/cibles';
import { telecharger } from '../lib/donnees';

/** Export JSON des cibles affichées, avec leur fiche complète : contacts, échanges, courriers, listes, note d'intérêt et conseils d'approche. */
async function exporterCibles(liste: Cible[]) {
  const ids = liste.map((c) => c.institution.id!);
  const [contacts, echanges, courriers] = await Promise.all([
    db.contacts.where('institutionId').anyOf(ids).toArray(),
    db.echanges.where('institutionId').anyOf(ids).toArray(),
    db.courriers.filter((c) => c.institutionId != null && ids.includes(c.institutionId)).toArray(),
  ]);
  const de = <T extends { institutionId?: number }>(t: T[], id: number) => t.filter((x) => x.institutionId === id);
  const donnees = {
    exporteLe: new Date().toISOString(),
    nombre: liste.length,
    cibles: liste.map((c) => {
      const id = c.institution.id!;
      return {
        fiche: c.institution,
        raisonsCiblage: c.criteres,
        listes: c.listes.map((l) => l.nom),
        interet: c.institution.interet ?? null,
        contacts: de(contacts, id),
        echanges: de(echanges, id),
        courriers: de(courriers, id),
        approches: c.analyses,
      };
    }),
  };
  telecharger(`cibles-${aujourdhui()}.json`, JSON.stringify(donnees, null, 2));
}

const CRITERES: { cle: Critere; libelle: string }[] = [
  { cle: 'ajoutee', libelle: 'Ajoutées à la main' },
  { cle: 'liste', libelle: 'Dans une liste' },
  { cle: 'contactee', libelle: 'Contactées' },
  { cle: 'analysee', libelle: 'Analysées' },
];

function CarteCible({ c }: { c: Cible }) {
  const i = c.institution;
  const a = c.analyses[0];
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const [voir, setVoir] = useState(false);
  const [consigne, setConsigne] = useState('');
  const lancer = async () => {
    setAttente(true); setErreur('');
    try { await analyser(i, consigne); setVoir(true); setConsigne(''); } catch (x) { setErreur((x as Error).message); } finally { setAttente(false); }
  };
  return (
    <div className="carte carte-cible">
      <div className="entete" style={{ marginBottom: '.3rem' }}>
        <h3 style={{ margin: 0 }}><Link to={`/institutions/${i.id}`}>{i.nom}</Link></h3>
        <span style={{ display: 'inline-flex', gap: '.4rem', alignItems: 'center' }}>{i.interet && <NoteInteret score={i.interet.score} />}<BadgeStatut statut={i.statut} /></span>
      </div>
      <div className="discret">{[i.type, i.ville, i.codeDepartement && `(${i.codeDepartement})`].filter(Boolean).join(' · ')}</div>
      <div className="pastilles">
        {c.listes.slice(0, 3).map((l) => <span key={l.id} className="tag">{l.nom.replace('Plan 2027 – ', '')}</span>)}
        {c.listes.length > 3 && <span className="tag">+{c.listes.length - 3}</span>}
        {c.contactee && <span className="tag">contactée</span>}
        {c.analyses.length > 0 && <span className="tag">{c.analyses.length} conseil{c.analyses.length > 1 ? 's' : ''}</span>}
        {!i.email && <span className="tag">sans e-mail</span>}
      </div>
      {i.interet && <><NotesParPiece scores={i.interet.parPiece} /><p className="discret" style={{ margin: '0 0 .4rem' }}>{i.interet.raison}</p></>}
      <dl className="conseil">
        {c.dernierEchange && <><dt>Dernier échange</dt><dd>{formatDate(c.dernierEchange.date)} · {c.dernierEchange.objet || c.dernierEchange.canal}</dd></>}
        {c.relance && <><dt>Relance</dt><dd><DateRelance date={c.relance} /></dd></>}
        {a && <><dt>Pièce conseillée</dt><dd>{a.piece}</dd><dt>Prochaine étape</dt><dd>{a.prochaineEtape}</dd></>}
      </dl>
      {voir && a && (
        <div className="encadre-conseil">
          <p className="discret" style={{ margin: '0 0 .4rem' }}>Conseil du {dateHeure(a.date)}</p>
          <AffichageConseil c={a} institutionId={i.id} />
        </div>
      )}
      <FormulaireApproche consigne={consigne} setConsigne={setConsigne} onLancer={lancer} attente={attente} existe={!!a} erreur={erreur} />
      <div className="actions">
        {a && <button className="petit" onClick={() => setVoir(!voir)}>{voir ? 'Masquer le conseil' : 'Voir le conseil'}</button>}
        <TriInteret institutions={[i]} sansClassement libelle={i.interet ? 'Recalculer la note' : 'Noter l\'intérêt'} />
        <Link className="bouton petit" to={`/institutions/${i.id}`}>Ouvrir la fiche</Link>
        <button className="petit" onClick={() => db.institutions.update(i.id!, { cible: false, modifieLe: maintenant() })}>✕ Éliminer de Cibles</button>
        {i.email && <a className="bouton petit" href={`mailto:${i.email}`}>✉ {i.email}</a>}
      </div>
    </div>
  );
}

export default function Cibles() {
  const institutions = useInstitutions();
  const listes = useLiveQuery(() => db.listes.toArray(), [], [] as Liste[]);
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const courriers = useLiveQuery(() => db.courriers.toArray(), [], [] as Courrier[]);
  const analyses = useLiveQuery(async () => (await db.analyses.orderBy('date').toArray()).reverse(), [], [] as Analyse[]);
  const [vue, setVue] = useState<'cibles' | 'analyses'>('cibles');
  const [criteres, setCriteres] = useState<Set<Critere>>(new Set(['ajoutee', 'liste', 'contactee', 'analysee']));
  const [q, setQ] = useState('');
  const [tri, setTri] = useState<'activite' | 'interet'>('activite');
  const [ouverte, setOuverte] = useState<number>();

  const toutes = useMemo(() => cibles(institutions, listes, echanges, courriers, analyses), [institutions, listes, echanges, courriers, analyses]);
  const r = sansAccents(q);
  const visibles = toutes.filter((c) => c.criteres.some((k) => criteres.has(k)) && (!r || sansAccents(`${c.institution.nom} ${c.institution.ville}`).includes(r)));
  if (tri === 'interet') visibles.sort((a, b) => (b.institution.interet?.score ?? -1) - (a.institution.interet?.score ?? -1));
  const parId = useMemo(() => new Map(institutions.map((i) => [i.id!, i] as [number, Institution])), [institutions]);
  const compte = (k: Critere) => toutes.filter((c) => c.criteres.includes(k)).length;

  return (
    <>
      <div className="entete">
        <h1>Cibles</h1>
        <div className="actions">
          <button className={vue === 'cibles' ? 'principal' : ''} onClick={() => setVue('cibles')}>Institutions ciblées ({toutes.length})</button>
          <button className={vue === 'analyses' ? 'principal' : ''} onClick={() => setVue('analyses')}>Toutes les analyses ({analyses.length})</button>
        </div>
      </div>

      {vue === 'cibles' ? (
        <>
          <div className="actions" style={{ marginBottom: '1rem' }}>
            {CRITERES.map((k) => (
              <label key={k.cle} className="coche">
                <input type="checkbox" checked={criteres.has(k.cle)} onChange={() => setCriteres((s) => { const n = new Set(s); if (n.has(k.cle)) n.delete(k.cle); else n.add(k.cle); return n; })} />
                <span>{k.libelle} <span className="discret">({compte(k.cle)})</span></span>
              </label>
            ))}
            <input style={{ width: 240 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un nom, une ville…" />
            <select style={{ width: 'auto' }} value={tri} onChange={(e) => setTri(e.target.value as 'activite' | 'interet')}>
              <option value="activite">Activité récente d'abord</option>
              <option value="interet">Intérêt le plus fort d'abord</option>
            </select>
            <TriInteret institutions={visibles.map((c) => c.institution)} libelle={`Noter l'intérêt des ${visibles.length} cibles affichées`} />
            <button className="petit" disabled={!visibles.length} onClick={() => exporterCibles(visibles)}>⬇ Exporter les {visibles.length} cibles en JSON</button>
          </div>
          {visibles.length === 0 ? (
            <Vide>Aucune institution ciblée pour l'instant. Une institution apparaît ici quand vous l'ajoutez (bouton « + Cibles » dans Institutions ou Carte), dès qu'elle est dans une liste, qu'elle a été contactée ou qu'elle a reçu un conseil d'approche.</Vide>
          ) : (
            <div className="grille-cibles">{visibles.slice(0, 300).map((c) => <CarteCible key={c.institution.id} c={c} />)}</div>
          )}
          {visibles.length > 300 && <p className="discret">300 premières affichées sur {visibles.length} : affinez avec la recherche.</p>}
        </>
      ) : analyses.length === 0 ? (
        <Vide>Aucune analyse pour l'instant. Ouvrez une fiche institution et cliquez sur « Proposer une approche ».</Vide>
      ) : (
        <div className="carte">
          <ul className="liste">
            {analyses.map((a) => {
              const i = parId.get(a.institutionId);
              return (
                <li key={a.id} style={{ display: 'block' }}>
                  <button className="ligne lien-bouton" onClick={() => setOuverte(ouverte === a.id ? undefined : a.id)}>
                    <div className="titre">{i?.nom ?? 'Institution supprimée'} · {a.piece}</div>
                    <div className="discret">{dateHeure(a.date)}{a.par && ` · ${a.par}`} · {a.prochaineEtape}</div>
                  </button>
                  {ouverte === a.id && (
                    <div style={{ padding: '.6rem 0 1rem' }}>
                      {i && <p><Link to={`/institutions/${i.id}`}>Ouvrir la fiche de {i.nom}</Link></p>}
                      <AffichageConseil c={a} institutionId={a.institutionId} actions={!!i} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
