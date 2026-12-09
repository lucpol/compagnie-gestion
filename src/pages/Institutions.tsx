import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { STATUTS } from '../db';
import FiltresCoches from '../components/FiltresCoches';
import { FILTRES_VIDES, filtrer, filtresActifs, majFiltres, useFiltres } from '../lib/filtres';
import { BadgeStatut, BoutonCible, Tags, Vide, ajouterAuxCibles, useContacts, useInstitutions } from '../components/ui';
import BandeauLocalisation from '../components/Localisation';
import TriInteret from '../components/TriInteret';
import { NoteInteret } from '../components/ConseilApproche';
import { dansZone } from '../lib/carte';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';

// Les tracés des départements sont chargés à part, après la liste.
const CarteFrance = lazy(() => import('../components/CarteFrance'));
const nomZone = (code: string) =>
  code === 'ETR' ? "à l'étranger" : code === 'DOM' ? 'en outre-mer' : `en ${NOMS_DEPARTEMENTS.find(([c]) => c === code)?.[1] ?? 'département'} (${code})`;

export default function Institutions() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filtres = useFiltres();
  const dep = params.get('dep') ?? '';
  const tri = params.get('tri') ?? 'nom';
  const vue = params.get('vue') ?? (dep ? 'carte' : localStorage.getItem('institutions-vue') ?? 'liste');
  const choisirVue = (v: string) => {
    try { localStorage.setItem('institutions-vue', v); } catch { /* stockage indisponible */ }
    const p = new URLSearchParams(params); p.set('vue', v); if (v === 'liste') p.delete('dep');
    setParams(p, { replace: true });
  };
  const institutions = useInstitutions();
  const contacts = useContacts();
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const [visibles, setVisibles] = useState(300);
  // Liens d'autres pages (?statut=…, ?q=…) : ils deviennent les filtres partagés avec la carte.
  useEffect(() => {
    const statut = params.get('statut'); const q = params.get('q');
    if (statut == null && q == null) return;
    majFiltres({ ...(statut != null && { statutsExclus: STATUTS.filter((x) => x !== statut) }), ...(q != null && { q }) });
    const p = new URLSearchParams(params); p.delete('statut'); p.delete('q'); setParams(p, { replace: true });
  }, [params, setParams]);

  const maj = (cle: string, val: string) => {
    const p = new URLSearchParams(params);
    if (val) p.set(cle, val); else p.delete(cle);
    setParams(p, { replace: true });
  };

  const filtrees = useMemo(() => filtrer(institutions, filtres), [institutions, filtres]);
  const liste = useMemo(() => {
    const res = filtrees.filter((i) => dansZone(i, dep));
    if (tri === 'priorite') res.sort((a, b) => a.priorite - b.priorite || a.nom.localeCompare(b.nom));
    if (tri === 'ville') res.sort((a, b) => a.ville.localeCompare(b.ville) || a.nom.localeCompare(b.nom));
    if (tri === 'recent') res.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));
    if (tri === 'interet') res.sort((a, b) => (b.interet?.score ?? -1) - (a.interet?.score ?? -1) || a.nom.localeCompare(b.nom));
    if (tri.startsWith('interet:')) {
      const piece = tri.slice(8);
      const note = (i: (typeof res)[number]) => i.interet?.parPiece.find((p) => p.piece === piece)?.score ?? -1;
      res.sort((a, b) => note(b) - note(a) || a.nom.localeCompare(b.nom));
    }
    return res;
  }, [filtrees, dep, tri]);

  const piecesNotees = useMemo(() => [...new Set(institutions.flatMap((i) => i.interet?.parPiece.map((p) => p.piece) ?? []))].sort(), [institutions]);
  const nbNotees = useMemo(() => liste.filter((i) => i.interet).length, [liste]);
  const nbContacts = useMemo(() => { const m = new Map<number, number>(); contacts.forEach((c) => c.institutionId && m.set(c.institutionId, (m.get(c.institutionId) ?? 0) + 1)); return m; }, [contacts]);
  const basculer = (id: number) => setChoix((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toutChoisir = () => setChoix(liste.every((i) => choix.has(i.id!)) ? new Set() : new Set(liste.map((i) => i.id!)));

  return (
    <>
      <div className="entete">
        <h1>Institutions</h1>
        <div className="actions">
          <div className="bascule-vue" role="group" aria-label="Vue">
            <button type="button" className={vue === 'liste' ? 'actif' : ''} aria-pressed={vue === 'liste'} onClick={() => choisirVue('liste')}>☰ Liste</button>
            <button type="button" className={vue === 'carte' ? 'actif' : ''} aria-pressed={vue === 'carte'} onClick={() => choisirVue('carte')}>◍ Carte</button>
          </div>
          <Link className="bouton" to="/import">Importer (Open Data)</Link>
          <Link className="bouton principal" to="/institutions/nouvelle">+ Nouvelle institution</Link>
        </div>
      </div>
      <div className="filtres">
        <input type="search" placeholder="Rechercher (nom, ville, étiquette…)" value={filtres.q} onChange={(e) => majFiltres({ q: e.target.value })} />
        <FiltresCoches institutions={institutions} />
        <select value={tri} onChange={(e) => maj('tri', e.target.value)}>
          <option value="nom">Trier par nom</option>
          <option value="priorite">Trier par priorité</option>
          <option value="ville">Trier par ville</option>
          <option value="recent">Modifiées récemment</option>
          <option value="interet">Trier par intérêt (meilleure pièce)</option>
          {piecesNotees.map((p) => <option key={p} value={`interet:${p}`}>Trier par intérêt pour « {p} »</option>)}
        </select>
        {tri.startsWith('interet') && <span className="discret" style={{ alignSelf: 'center' }}>{nbNotees} notée{nbNotees > 1 ? 's' : ''} sur {liste.length} ; les autres sont à la fin</span>}
      </div>
      <p className="bandeau-filtres">{liste.length} institution{liste.length > 1 ? 's' : ''} sur {institutions.length}{filtresActifs(filtres) && <> · <button type="button" className="lien-bouton" style={{ width: 'auto', display: 'inline' }} onClick={() => majFiltres(FILTRES_VIDES)}>retirer les filtres</button></>} · {vue === 'carte' ? 'la carte montre la même sélection' : <button type="button" className="lien-bouton" style={{ width: 'auto', display: 'inline' }} onClick={() => choisirVue('carte')}>voir sur la carte</button>}.</p>

      <BandeauLocalisation institutions={institutions} />

      {choix.size > 0 && (
        <div className="barre-selection">
          <strong>{choix.size} sélectionnée(s)</strong>
          <button className="principal petit" onClick={() => navigate('/envoi', { state: { institutionIds: [...choix] } })}>✉ Envoi groupé</button>
          <button className="petit" onClick={() => setChoix(new Set())}>Tout désélectionner</button>
        </div>
      )}

      {vue === 'carte' && <div className="carte">
        <Suspense fallback={<p className="discret">Chargement de la carte…</p>}>
          <CarteFrance institutions={filtrees} selection={dep} onSelection={(c) => { maj('dep', c); setChoix(new Set()); }} />
        </Suspense>
      </div>}

      <div className="carte">
        <div className="entete" style={{ marginBottom: 0 }}>
          <div className="discret">
            {liste.length} institution{liste.length > 1 ? 's' : ''}
            {dep && <> {nomZone(dep)} <button className="petit" onClick={() => maj('dep', '')}>✕</button></>}
          </div>
          <div className="actions">
            {liste.length > 0 && <button className="petit" onClick={toutChoisir}>{liste.every((i) => choix.has(i.id!)) ? 'Tout désélectionner' : 'Tout sélectionner'}</button>}
            <button className="petit principal" disabled={!choix.size} onClick={() => ajouterAuxCibles([...choix])}>◉ Ajouter tous les éléments sélectionnés à Cibles{choix.size ? ` (${choix.size})` : ''}</button>
            <TriInteret institutions={choix.size ? liste.filter((i) => choix.has(i.id!)) : []} libelle={choix.size ? `Noter l'intérêt par pièce (${choix.size})` : "Noter l'intérêt par pièce (cochez des lignes)"} />
          </div>
        </div>
        {liste.length === 0 ? (
          <Vide>
            {institutions.length === 0
              ? 'Aucune institution. Ajoutez-en une, ou importez un tableau depuis les Réglages.'
              : 'Aucun résultat pour ces filtres.'}
          </Vide>
        ) : (
          <ul className="liste">
            {liste.slice(0, visibles).map((i) => (
              <li key={i.id}>
                <input type="checkbox" checked={choix.has(i.id!)} onChange={() => basculer(i.id!)} aria-label={`Sélectionner ${i.nom}`} />
                <Link className="ligne" to={`/institutions/${i.id}`}>
                  <div className="titre">{i.priorite === 1 && '★ '}{i.nom}</div>
                  <div className="discret">
                    {[i.type, i.ville, i.codeDepartement === 'ETR' ? i.pays : i.codeDepartement && `(${i.codeDepartement})`].filter(Boolean).join(' · ')}
                    {' · '}{nbContacts.get(i.id!) ?? 0} contact(s) <Tags tags={i.tags} />
                  </div>
                </Link>
                {i.interet && <span title={`${i.interet.piece} · ${i.interet.raison}`}><NoteInteret score={i.interet.score} /></span>}
                <TriInteret institutions={[i]} sansClassement libelle={i.interet ? 'Renoter' : 'Noter'} />
                <BadgeStatut statut={i.statut} />
                <BoutonCible institution={i} />
              </li>
            ))}
          </ul>
        )}
        {liste.length > visibles && <button className="petit" onClick={() => setVisibles(visibles + 300)}>Afficher 300 de plus ({liste.length - visibles} restantes)</button>}
      </div>
    </>
  );
}
