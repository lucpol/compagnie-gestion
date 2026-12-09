import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  aujourdhui, CATEGORIES_DEPENSE, CATEGORIES_RECETTE, db, emetteurDe, FACTURATION_DEFAUT, formatDate, lireFacturation, maintenant, MODES_PAIEMENT,
  type Facture, type Operation, type Projet,
} from '../db';
import { Vide } from '../components/ui';
import Graphique from '../components/Graphique';
import { svgBarres, svgColonnes, svgJauge, COULEURS } from '../lib/graphiques';
import { annee, budgetProjet, dans, mouvements, parMois, saison, saisonDe, synthese, TOUT, tresorerie, type Periode } from '../lib/comptes';
import { euros, syntheseAnnee } from '../lib/facturation';
import { telecharger } from '../lib/donnees';
import { TYPE_XLSX, versXlsx } from '../lib/xlsx';

type Departs = Record<string, { montant: number; date: string }>;
const operationVide = (emetteurId: string): Operation => ({
  date: aujourdhui(), libelle: '', montant: 0, sens: 'depense', categorie: CATEGORIES_DEPENSE[0], emetteurId, tiers: '', modePaiement: 'Virement',
  pointee: false, notes: '', creeLe: maintenant(),
});

/** Comptes et budgets : recettes, dépenses, trésorerie et budgets des projets, par structure et par saison. */
export default function Comptes() {
  const operations = useLiveQuery(() => db.operations.toArray(), [], [] as Operation[]);
  const factures = useLiveQuery(() => db.factures.toArray(), [], [] as Facture[]);
  const projets = useLiveQuery(() => db.projets.toArray(), [], [] as Projet[]);
  const facturation = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const departs = useLiveQuery(async () => ((await db.reglages.get('comptes'))?.valeur as { departs?: Departs } | undefined)?.departs ?? {}, [], {} as Departs);
  const auj = aujourdhui();
  const s0 = saisonDe(auj);
  const PERIODES: Periode[] = [saison(s0), saison(s0 - 1), annee(Number(auj.slice(0, 4))), annee(Number(auj.slice(0, 4)) - 1), TOUT];
  const [periodeIdx, setPeriodeIdx] = useState(0);
  const [emetteur, setEmetteur] = useState('');
  const [edition, setEdition] = useState<Operation | null>(null);
  const [recherche, setRecherche] = useState('');
  const p = PERIODES[periodeIdx];

  const tous = useMemo(() => mouvements(operations, factures, facturation), [operations, factures, facturation]);
  const m = tous.filter((x) => !emetteur || x.emetteurId === emetteur);
  const s = synthese(m, p);
  const mois = parMois(m, p, auj);
  const tresos = facturation.emetteurs.filter((e) => !emetteur || e.id === emetteur).map((e) => ({ e, depart: departs[e.id], solde: tresorerie(tous.filter((x) => x.emetteurId === e.id), departs[e.id], auj) }));
  const facturesStruct = factures.filter((f) => !emetteur || emetteurDe(f, facturation).id === emetteur);
  const argent = syntheseAnnee(facturesStruct, '', (f) => emetteurDe(f, facturation).regimeTva === 'assujetti', auj);
  const aEncaisser = facturesStruct.filter((f) => f.type === 'facture' && f.statut === 'Émise');
  const budgets = projets.filter((pr) => (pr.budget?.length ?? 0) > 0 || tous.some((x) => x.projetId === pr.id)).map((pr) => budgetProjet(pr, m));
  const journal = m.filter((x) => dans(x.date, p) && (!recherche || `${x.libelle} ${x.categorie}`.toLowerCase().includes(recherche.toLowerCase())));
  const nomEmetteur = (id: string) => facturation.emetteurs.find((e) => e.id === id)?.nom || 'Structure';

  const enregistrer = async () => {
    if (!edition) return;
    if (!edition.libelle.trim() || !(edition.montant > 0)) { alert('Indiquez un libellé et un montant positif.'); return; }
    await db.operations.put({ ...edition, montant: Math.round(edition.montant * 100) / 100 });
    setEdition(null);
  };
  const majDepart = async (id: string, champ: 'montant' | 'date', v: string) => {
    const actuel = departs[id] ?? { montant: 0, date: auj };
    const d = { ...departs, [id]: { ...actuel, [champ]: champ === 'montant' ? Number(v.replace(',', '.')) || 0 : v } };
    await db.reglages.put({ cle: 'comptes', valeur: { departs: d } });
  };
  const exporter = () => telecharger(`comptes-${p.libelle.replace(/\s+/g, '-').toLowerCase()}.xlsx`, versXlsx([{
    nom: 'Journal',
    colonnes: [{ titre: 'Date', largeur: 12 }, { titre: 'Libellé', largeur: 40 }, { titre: 'Catégorie', largeur: 28 }, { titre: 'Recette', largeur: 12 }, { titre: 'Dépense', largeur: 12 }, { titre: 'Structure', largeur: 24 }, { titre: 'Projet', largeur: 24 }, { titre: 'Origine', largeur: 12 }, { titre: 'Pointée', largeur: 9 }],
    lignes: journal.map((x) => [x.date, x.libelle, x.categorie, x.sens === 'recette' ? x.montant : null, x.sens === 'depense' ? -x.montant : null, nomEmetteur(x.emetteurId), projets.find((pr) => pr.id === x.projetId)?.titre, x.source === 'facture' ? 'facture' : 'saisie', x.pointee ? 'oui' : '']),
  }, {
    nom: 'Budgets', colonnes: [{ titre: 'Projet', largeur: 30 }, { titre: 'Recettes prévues', largeur: 15 }, { titre: 'Recettes réelles', largeur: 15 }, { titre: 'Dépenses prévues', largeur: 15 }, { titre: 'Dépenses réelles', largeur: 15 }, { titre: 'Solde prévu', largeur: 13 }, { titre: 'Solde réel', largeur: 13 }],
    lignes: budgets.map((b) => [b.projet.titre, b.recettesPrevues, b.recettesReelles, b.depensesPrevues, b.depensesReelles, b.soldePrevu, b.soldeReel]),
  }]), TYPE_XLSX);

  return (
    <>
      <div className="entete">
        <h1>Comptes et budgets</h1>
        <div className="actions">
          <select style={{ width: 'auto' }} value={emetteur} onChange={(e) => setEmetteur(e.target.value)}>
            <option value="">Toutes les structures</option>
            {facturation.emetteurs.map((e) => <option key={e.id} value={e.id}>{e.nom || e.forme}</option>)}
          </select>
          <select style={{ width: 'auto' }} value={periodeIdx} onChange={(e) => setPeriodeIdx(Number(e.target.value))}>
            {PERIODES.map((x, k) => <option key={x.libelle} value={k}>{x.libelle}</option>)}
          </select>
          <button onClick={exporter}>⬇ Excel</button>
          <button className="principal" onClick={() => setEdition(operationVide(emetteur || facturation.emetteurs[0]?.id || 'principal'))}>+ Recette ou dépense</button>
        </div>
      </div>

      <div className="tuiles">
        <div className="tuile"><span>Recettes · {p.libelle}</span><strong>{euros(s.recettes)}</strong></div>
        <div className="tuile"><span>Dépenses · {p.libelle}</span><strong>{euros(s.depenses)}</strong></div>
        <div className={`tuile${s.solde < 0 ? ' alerte' : ''}`}><span>Résultat</span><strong>{euros(s.solde)}</strong></div>
        {tresos.map(({ e, depart, solde }) => (
          <div key={e.id} className={`tuile${depart && solde < 0 ? ' alerte' : ''}`}><span>Trésorerie · {e.nom || e.forme}</span><strong>{depart ? euros(solde) : '—'}</strong><small className="discret">{depart ? `au ${formatDate(auj)}` : 'saisir le solde de départ ci-dessous'}</small></div>
        ))}
        <div className={`tuile${argent.enRetard.length ? ' alerte' : ''}`}><span>Factures à encaisser</span><strong>{euros(argent.aEncaisser)}</strong><small className="discret">{aEncaisser.length} facture(s){argent.enRetard.length ? `, dont ${argent.enRetard.length} en retard` : ''}</small></div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Recettes et dépenses par mois</h2>
        {mois.length ? <Graphique svg={svgColonnes(mois.map((x) => x.libelle), [{ nom: 'Recettes', valeurs: mois.map((x) => x.recettes), couleur: COULEURS.nuit }, { nom: 'Dépenses', valeurs: mois.map((x) => x.depenses), couleur: COULEURS.laiton }], { unite: '€', largeur: 900, hauteur: 230 })} /> : <p className="discret">Aucun mouvement.</p>}
      </div>

      <div className="grille-2">
        <div className="carte"><h2 style={{ marginTop: 0 }}>D'où vient l'argent</h2>{s.parCategorieRecettes.length ? <Graphique svg={svgBarres(s.parCategorieRecettes, { unite: '€' })} /> : <p className="discret">Aucune recette sur la période.</p>}</div>
        <div className="carte"><h2 style={{ marginTop: 0 }}>Où il part</h2>{s.parCategorieDepenses.length ? <Graphique svg={svgBarres(s.parCategorieDepenses, { unite: '€', couleur: COULEURS.laiton })} /> : <p className="discret">Aucune dépense sur la période.</p>}</div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Budgets des projets : prévu et réalisé</h2>
        {budgets.length === 0 ? <p className="discret">Aucun budget. Saisissez-le dans la fiche d'un projet (onglet Projets), ou rattachez des recettes et dépenses à un projet.</p> : (
          <div className="budgets">
            {budgets.map((b) => (
              <div key={b.projet.id} className="budget-projet">
                <div className="entete" style={{ marginBottom: '.2rem' }}><Link to={`/projets/${b.projet.id}`}><strong>{b.projet.titre}</strong></Link><span className={b.soldeReel < 0 ? 'alerte-texte' : 'discret'}>Solde réel {euros(b.soldeReel)} · prévu {euros(b.soldePrevu)}</span></div>
                <div className="grille-2 serre">
                  <div><span className="discret">Recettes</span><Graphique svg={svgJauge(b.recettesReelles, b.recettesPrevues, { unite: '€', largeur: 340 })} /></div>
                  <div><span className="discret">Dépenses</span><Graphique svg={svgJauge(b.depensesReelles, b.depensesPrevues, { unite: '€', largeur: 340, couleur: b.depensesReelles > b.depensesPrevues ? COULEURS.alerte : COULEURS.laiton })} /></div>
                </div>
                <small className="discret">Réalisé tiré {b.origineReel === 'comptes' ? 'des comptes rattachés au projet' : 'des lignes « réel » du budget'}.</small>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>Journal · {p.libelle} ({journal.length})</h2>
          <input style={{ width: 220 }} value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher…" />
        </div>
        {journal.length === 0 ? <Vide>Aucun mouvement sur la période. Les factures marquées « Payée » s'ajoutent d'elles-mêmes.</Vide> : (
          <table className="tableau">
            <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th>{!emetteur && facturation.emetteurs.length > 1 && <th>Structure</th>}<th className="nombre">Montant</th><th>Pointée</th></tr></thead>
            <tbody>
              {journal.map((x) => (
                <tr key={x.cle}>
                  <td>{formatDate(x.date)}</td>
                  <td>{x.source === 'facture' ? <Link to={`/factures/${x.id}`}>{x.libelle}</Link> : <button className="lien-bouton" style={{ width: 'auto' }} onClick={async () => setEdition((await db.operations.get(x.id)) ?? null)}>{x.libelle}</button>}</td>
                  <td>{x.categorie}</td>
                  {!emetteur && facturation.emetteurs.length > 1 && <td>{nomEmetteur(x.emetteurId)}</td>}
                  <td className={`nombre ${x.montant < 0 ? 'depense' : 'recette'}`}>{x.montant > 0 ? '+' : ''}{euros(x.montant)}</td>
                  <td>{x.source === 'operation' ? <input type="checkbox" checked={x.pointee} onChange={(e) => db.operations.update(x.id, { pointee: e.target.checked })} aria-label="Pointée" /> : '✓'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <details className="carte">
        <summary><strong>Soldes de départ (pour calculer la trésorerie)</strong></summary>
        <p className="discret">Le solde du compte bancaire de chaque structure à une date donnée. La trésorerie = ce solde + les recettes − les dépenses depuis cette date.</p>
        {facturation.emetteurs.map((e) => (
          <div key={e.id} className="formulaire">
            <label className="champ"><span>{e.nom || e.forme} : solde (€)</span><input inputMode="decimal" defaultValue={departs[e.id]?.montant ?? ''} onBlur={(ev) => majDepart(e.id, 'montant', ev.target.value)} /></label>
            <label className="champ"><span>au</span><input type="date" value={departs[e.id]?.date ?? ''} onChange={(ev) => majDepart(e.id, 'date', ev.target.value)} /></label>
          </div>
        ))}
      </details>

      {edition && (
        <div className="fond-modal" onClick={() => setEdition(null)}>
          <div className="carte modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{edition.id ? 'Modifier' : 'Nouvelle'} {edition.sens === 'recette' ? 'recette' : 'dépense'}</h3>
            <div className="actions" style={{ marginBottom: '.6rem' }}>
              <button className={edition.sens === 'depense' ? 'principal' : ''} onClick={() => setEdition({ ...edition, sens: 'depense', categorie: CATEGORIES_DEPENSE[0] })}>Dépense</button>
              <button className={edition.sens === 'recette' ? 'principal' : ''} onClick={() => setEdition({ ...edition, sens: 'recette', categorie: CATEGORIES_RECETTE[0] })}>Recette</button>
            </div>
            <div className="formulaire">
              <label className="champ"><span>Date</span><input type="date" value={edition.date} onChange={(e) => setEdition({ ...edition, date: e.target.value })} /></label>
              <label className="champ"><span>Montant (€)</span><input inputMode="decimal" value={edition.montant || ''} onChange={(e) => setEdition({ ...edition, montant: Number(e.target.value.replace(',', '.')) || 0 })} /></label>
              <label className="champ large"><span>Libellé</span><input value={edition.libelle} onChange={(e) => setEdition({ ...edition, libelle: e.target.value })} placeholder="Ex. : billets de train Avignon, subvention Région…" /></label>
              <label className="champ"><span>Catégorie</span>
                <select value={edition.categorie} onChange={(e) => setEdition({ ...edition, categorie: e.target.value })}>
                  {(edition.sens === 'recette' ? [...CATEGORIES_RECETTE, 'Cotisations des membres'] : CATEGORIES_DEPENSE).map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="champ"><span>Structure</span>
                <select value={edition.emetteurId} onChange={(e) => setEdition({ ...edition, emetteurId: e.target.value })}>
                  {facturation.emetteurs.map((e) => <option key={e.id} value={e.id}>{e.nom || e.forme}</option>)}
                </select>
              </label>
              <label className="champ"><span>Projet</span>
                <select value={edition.projetId ?? ''} onChange={(e) => setEdition({ ...edition, projetId: e.target.value ? Number(e.target.value) : undefined })}>
                  <option value="">—</option>{projets.map((pr) => <option key={pr.id} value={pr.id}>{pr.titre}</option>)}
                </select>
              </label>
              <label className="champ"><span>{edition.sens === 'recette' ? 'Payeur' : 'Fournisseur'}</span><input value={edition.tiers} onChange={(e) => setEdition({ ...edition, tiers: e.target.value })} /></label>
              <label className="champ"><span>Paiement</span>
                <select value={edition.modePaiement} onChange={(e) => setEdition({ ...edition, modePaiement: e.target.value })}>{MODES_PAIEMENT.map((x) => <option key={x}>{x}</option>)}</select>
              </label>
              <label className="champ large"><span>Notes (n° de pièce, justificatif…)</span><input value={edition.notes} onChange={(e) => setEdition({ ...edition, notes: e.target.value })} /></label>
            </div>
            <div className="actions">
              <button className="principal" onClick={enregistrer}>Enregistrer</button>
              {edition.id && <button onClick={async () => { if (confirm('Supprimer ce mouvement ?')) { await db.operations.delete(edition.id!); setEdition(null); } }}>Supprimer</button>}
              <button onClick={() => setEdition(null)}>Annuler</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

