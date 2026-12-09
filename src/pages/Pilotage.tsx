import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  aujourdhui, db, FACTURATION_DEFAUT, lireFacturation, type Analyse, type Appel, type Contact, type Echange, type Evenement, type Facture,
  type Liste, type Membre, type Obligation, type Operation, type Piece, type Piste, type Projet, type Reunion,
} from '../db';
import { useInstitutions } from '../components/ui';
import Graphique from '../components/Graphique';
import { svgBarres, svgColonnes } from '../lib/graphiques';
import { calculer, indicateur, INDICATEURS, PERIODES, RAPPORTS_MODELES, resultat, type Bloc, type Contexte, type Indicateur, type Rapport, type Resultat } from '../lib/rapports';
import { definitionRapport } from '../lib/rapportPdf';

const FAMILLES: Indicateur['famille'][] = ['Démarchage', 'Institutions', 'Ventes', 'Finances', 'Agenda', 'Financements', 'Association'];
const TYPES: Record<Resultat['type'], string> = { tuile: 'chiffre clé', barres: 'barres', mois: 'évolution par mois', tableau: 'tableau' };

function useContexte(): Contexte {
  const institutions = useInstitutions();
  const contacts = useLiveQuery(() => db.contacts.toArray(), [], [] as Contact[]);
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const evenements = useLiveQuery(() => db.evenements.toArray(), [], [] as Evenement[]);
  const appels = useLiveQuery(() => db.appels.toArray(), [], [] as Appel[]);
  const factures = useLiveQuery(() => db.factures.toArray(), [], [] as Facture[]);
  const operations = useLiveQuery(() => db.operations.toArray(), [], [] as Operation[]);
  const projets = useLiveQuery(() => db.projets.toArray(), [], [] as Projet[]);
  const listes = useLiveQuery(() => db.listes.toArray(), [], [] as Liste[]);
  const analyses = useLiveQuery(() => db.analyses.toArray(), [], [] as Analyse[]);
  const pieces = useLiveQuery(() => db.pieces.toArray(), [], [] as Piece[]);
  const facturation = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const pistes = useLiveQuery(() => db.pistes.toArray(), [], [] as Piste[]);
  const membres = useLiveQuery(() => db.membres.toArray(), [], [] as Membre[]);
  const reunions = useLiveQuery(() => db.reunions.toArray(), [], [] as Reunion[]);
  const obligations = useLiveQuery(() => db.obligations.toArray(), [], [] as Obligation[]);
  return { pistes, membres, reunions, obligations, institutions, contacts, echanges, evenements, appels, factures, operations, projets, listes, analyses, pieces, facturation, aujourdhui: aujourdhui() };
}

function VueBloc({ bloc, res }: { bloc: Bloc; res: Resultat | null }) {
  const ind = indicateur(bloc.indicateur);
  if (!ind || !res) return null;
  const titre = bloc.titre || ind.titre;
  if (res.type === 'tuile') return <div className={`tuile${res.alerte ? ' alerte' : ''}`} title={ind.aide}><span>{titre}</span><strong>{res.valeur}</strong>{res.sous && <small className="discret">{res.sous}</small>}</div>;
  return (
    <div className={`carte bloc-rapport${bloc.large ? ' large' : ''}`}>
      <h2 title={ind.aide}>{titre}</h2>
      {res.type === 'barres' && (res.donnees.some((d) => d.valeur) ? <Graphique svg={svgBarres(res.donnees, { unite: res.unite, couleur: res.couleur })} titre={titre} /> : <p className="discret">Pas encore de données.</p>)}
      {res.type === 'mois' && <Graphique svg={svgColonnes(res.periodes, res.series, { unite: res.unite, largeur: bloc.large ? 900 : 560 })} titre={titre} />}
      {res.type === 'tableau' && (res.lignes.length ? (
        <table className="tableau">
          <thead><tr>{res.colonnes.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{res.lignes.map((l, k) => <tr key={k}>{l.map((c, j) => <td key={j}>{j === 0 && res.liens?.[k] ? <Link to={res.liens[k]!}>{c}</Link> : c}</td>)}</tr>)}</tbody>
        </table>
      ) : <p className="discret">Rien à signaler.</p>)}
    </div>
  );
}

/** Tableaux de bord : modèles proposés et tableaux composés par l'utilisateur, exportables en PDF. */
export default function Pilotage() {
  const ctx = useContexte();
  const perso = useLiveQuery(async () => ((await db.reglages.get('rapports'))?.valeur as Rapport[] | undefined) ?? [], [], [] as Rapport[]);
  const [params, setParams] = useSearchParams();
  const tous = [...RAPPORTS_MODELES, ...perso];
  const actif = tous.find((r) => r.id === params.get('r')) ?? tous[0];
  const [filtres, setFiltres] = useState(actif.filtres);
  const [edition, setEdition] = useState<Rapport | null>(null);
  const [pdf, setPdf] = useState(false);
  const choisir = (r: Rapport) => { setParams({ r: r.id }); setFiltres(r.filtres); };

  const calcul = useMemo(() => calculer(ctx, filtres), [ctx, filtres]);
  const resultats = actif.blocs.map((b) => resultat(b, calcul));
  const tuiles = actif.blocs.map((b, k) => ({ b, r: resultats[k] })).filter((x) => x.r?.type === 'tuile');
  const autres = actif.blocs.map((b, k) => ({ b, r: resultats[k] })).filter((x) => x.r && x.r.type !== 'tuile');
  const nomStructure = ctx.facturation.emetteurs.find((e) => e.id === filtres.emetteur)?.nom ?? '';

  const sauver = async (liste: Rapport[]) => db.reglages.put({ cle: 'rapports', valeur: liste });
  const enregistrer = async () => {
    if (!edition) return;
    const r = { ...edition, titre: edition.titre.trim() || 'Mon tableau de bord', modele: false };
    await sauver(perso.some((x) => x.id === r.id) ? perso.map((x) => (x.id === r.id ? r : x)) : [...perso, r]);
    setEdition(null); choisir(r);
  };
  const exporterPdf = async () => {
    setPdf(true);
    try {
      const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
      pdfMake.addVirtualFileSystem(vfs);
      const p = PERIODES.find((x) => x.cle === filtres.periode)?.libelle ?? '';
      await pdfMake.createPdf(definitionRapport(actif, resultats, `${calcul.p.libelle === 'Depuis le début' ? p : calcul.p.libelle} · édité le ${new Date().toLocaleDateString('fr-FR')}`, nomStructure)).download(`${actif.titre.toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûùüÿœ]+/gi, '-')}-${ctx.aujourdhui}.pdf`);
    } catch (e) { alert(`Export impossible : ${(e as Error).message}`); } finally { setPdf(false); }
  };

  return (
    <>
      <div className="entete">
        <h1>Tableaux de bord</h1>
        <div className="actions">
          <button onClick={() => setEdition({ id: `r${Date.now()}`, titre: '', description: '', blocs: [], filtres })}>+ Composer un tableau</button>
          <button className="principal" onClick={exporterPdf} disabled={pdf}>{pdf ? 'Préparation…' : '⬇ PDF'}</button>
        </div>
      </div>

      <div className="onglets-rapports" role="tablist">
        {tous.map((r) => <button key={r.id} role="tab" aria-selected={r.id === actif.id} className={r.id === actif.id ? 'actif' : ''} onClick={() => choisir(r)}>{r.titre}</button>)}
      </div>

      <div className="filtres-rapport">
        {actif.description && <span className="discret">{actif.description}</span>}
        <span className="espace" />
        <select style={{ width: 'auto' }} value={filtres.periode} onChange={(e) => setFiltres({ ...filtres, periode: e.target.value as typeof filtres.periode })}>
          {PERIODES.map((p) => <option key={p.cle} value={p.cle}>{p.libelle}</option>)}
        </select>
        {ctx.facturation.emetteurs.length > 1 && (
          <select style={{ width: 'auto' }} value={filtres.emetteur} onChange={(e) => setFiltres({ ...filtres, emetteur: e.target.value })}>
            <option value="">Toutes les structures</option>{ctx.facturation.emetteurs.map((e) => <option key={e.id} value={e.id}>{e.nom || e.forme}</option>)}
          </select>
        )}
        {actif.blocs.some((b) => b.indicateur.startsWith('vague')) && ctx.listes.length > 0 && (
          <select style={{ width: 'auto' }} value={filtres.listeId ?? ''} onChange={(e) => setFiltres({ ...filtres, listeId: Number(e.target.value) || undefined })}>
            {ctx.listes.map((l) => <option key={l.id} value={l.id}>Vague : {l.nom}</option>)}
          </select>
        )}
        {actif.modele
          ? <button className="petit" onClick={() => setEdition({ ...actif, id: `r${Date.now()}`, titre: `${actif.titre} (ma version)`, modele: false, filtres })}>Dupliquer pour modifier</button>
          : <><button className="petit" onClick={() => setEdition({ ...actif, filtres })}>Modifier</button>
            <button className="petit" onClick={async () => { if (confirm(`Supprimer le tableau « ${actif.titre} » ?`)) { await sauver(perso.filter((x) => x.id !== actif.id)); setParams({}); } }}>Supprimer</button></>}
      </div>

      {tuiles.length > 0 && <div className="tuiles">{tuiles.map(({ b, r }, k) => <VueBloc key={k} bloc={b} res={r} />)}</div>}
      <div className="grille-rapport">{autres.map(({ b, r }, k) => <VueBloc key={k} bloc={b} res={r} />)}</div>

      {edition && (
        <div className="fond-modal" onClick={() => setEdition(null)}>
          <div className="carte modal large" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Composer un tableau de bord</h3>
            <div className="formulaire">
              <label className="champ"><span>Titre</span><input value={edition.titre} onChange={(e) => setEdition({ ...edition, titre: e.target.value })} placeholder="Ex. : Bilan pour le CA" /></label>
              <label className="champ large"><span>Description (en tête du PDF)</span><input value={edition.description} onChange={(e) => setEdition({ ...edition, description: e.target.value })} /></label>
              <label className="champ"><span>Période par défaut</span>
                <select value={edition.filtres.periode} onChange={(e) => setEdition({ ...edition, filtres: { ...edition.filtres, periode: e.target.value as typeof filtres.periode } })}>
                  {PERIODES.map((p) => <option key={p.cle} value={p.cle}>{p.libelle}</option>)}
                </select>
              </label>
            </div>
            <h4>Contenu ({edition.blocs.length})</h4>
            {edition.blocs.length === 0 && <p className="discret">Ajoutez des indicateurs avec la liste ci-dessous.</p>}
            <ol className="blocs-edition">
              {edition.blocs.map((b, k) => {
                const ind = indicateur(b.indicateur);
                const maj = (n: Partial<Bloc>) => setEdition({ ...edition, blocs: edition.blocs.map((x, j) => (j === k ? { ...x, ...n } : x)) });
                const deplacer = (d: number) => { const t = [...edition.blocs]; const [x] = t.splice(k, 1); t.splice(k + d, 0, x); setEdition({ ...edition, blocs: t }); };
                return (
                  <li key={k}>
                    <input value={b.titre ?? ''} placeholder={ind?.titre} onChange={(e) => maj({ titre: e.target.value })} aria-label="Titre du bloc" />
                    <span className="discret">{ind ? TYPES[ind.type] : '?'}</span>
                    {ind && ind.type !== 'tuile' && <label className="coche"><input type="checkbox" checked={!!b.large} onChange={(e) => maj({ large: e.target.checked })} /><span>pleine largeur</span></label>}
                    <button className="petit" disabled={k === 0} onClick={() => deplacer(-1)} aria-label="Monter">↑</button>
                    <button className="petit" disabled={k === edition.blocs.length - 1} onClick={() => deplacer(1)} aria-label="Descendre">↓</button>
                    <button className="petit" onClick={() => setEdition({ ...edition, blocs: edition.blocs.filter((_, j) => j !== k) })} aria-label="Retirer">✕</button>
                  </li>
                );
              })}
            </ol>
            <label className="champ large"><span>Ajouter un indicateur</span>
              <select value="" onChange={(e) => e.target.value && setEdition({ ...edition, blocs: [...edition.blocs, { indicateur: e.target.value, large: indicateur(e.target.value)?.type === 'tableau' }] })}>
                <option value="">Choisir…</option>
                {FAMILLES.map((fam) => (
                  <optgroup key={fam} label={fam}>
                    {INDICATEURS.filter((i) => i.famille === fam).map((i) => <option key={i.cle} value={i.cle}>{i.titre} ({TYPES[i.type]}) · {i.aide}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="actions">
              <button className="principal" onClick={enregistrer}>Enregistrer</button>
              <button onClick={() => setEdition(null)}>Annuler</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
