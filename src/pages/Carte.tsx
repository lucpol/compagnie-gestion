import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import FiltresCoches from '../components/FiltresCoches';
import { FILTRES_VIDES, filtrer, filtresActifs, majFiltres, useFiltres } from '../lib/filtres';
import { BadgeStatut, BoutonCible, Vide, ajouterAuxCibles, useInstitutions } from '../components/ui';
import BandeauLocalisation from '../components/Localisation';
import { dansZone } from '../lib/carte';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';

// Les tracés des départements ne sont chargés qu'à l'ouverture de la carte.
const CarteFrance = lazy(() => import('../components/CarteFrance'));

const nomZone = (code: string) =>
  code === 'ETR' ? "À l'étranger" : code === 'DOM' ? 'Outre-mer' : `${NOMS_DEPARTEMENTS.find(([c]) => c === code)?.[1] ?? 'Département'} (${code})`;

/** Onglet « Carte » : les institutions sur la carte de France ; un clic sur un département liste ses institutions. */
export default function Carte() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const filtres = useFiltres();
  const dep = params.get('dep') ?? '';
  const institutions = useInstitutions();
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const maj = (cle: string, val: string) => {
    const p = new URLSearchParams(params);
    if (val) p.set(cle, val); else p.delete(cle);
    setParams(p, { replace: true });
  };
  const filtrees = useMemo(() => filtrer(institutions, filtres), [institutions, filtres]);
  const liste = useMemo(() => (dep ? filtrees.filter((i) => dansZone(i, dep)).sort((a, b) => a.nom.localeCompare(b.nom)) : []), [filtrees, dep]);
  const basculer = (id: number) => setChoix((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <>
      <div className="entete">
        <h1>Carte</h1>
        <div className="actions"><Link className="bouton" to="/institutions">Voir la liste des institutions</Link></div>
      </div>
      <div className="filtres">
        <input type="search" placeholder="Rechercher (nom, ville, étiquette…)" value={filtres.q} onChange={(e) => majFiltres({ q: e.target.value })} />
        <FiltresCoches institutions={institutions} />
      </div>
      <p className="bandeau-filtres">{filtrees.length} institution{filtrees.length > 1 ? 's' : ''} sur {institutions.length} (mêmes filtres que la liste des institutions){filtresActifs(filtres) && <> · <button type="button" className="lien-bouton" style={{ width: 'auto', display: 'inline' }} onClick={() => majFiltres(FILTRES_VIDES)}>retirer les filtres</button></>}</p>
      <BandeauLocalisation institutions={institutions} />
      <div className="carte">
        <Suspense fallback={<p className="discret">Chargement de la carte…</p>}>
          <CarteFrance institutions={filtrees} selection={dep} onSelection={(c) => { maj('dep', c); setChoix(new Set()); }} />
        </Suspense>
      </div>
      {dep && (
        <div className="carte">
          <div className="entete" style={{ marginBottom: 0 }}>
            <h2 style={{ margin: 0 }}>{nomZone(dep)} · {liste.length} institution{liste.length > 1 ? 's' : ''}</h2>
            <div className="actions">
              {liste.length > 0 && <button className="petit" onClick={() => setChoix(liste.every((i) => choix.has(i.id!)) ? new Set() : new Set(liste.map((i) => i.id!)))}>
                {liste.every((i) => choix.has(i.id!)) ? 'Tout désélectionner' : 'Tout sélectionner'}</button>}
              {choix.size > 0 && <button className="principal petit" onClick={() => navigate('/envoi', { state: { institutionIds: [...choix] } })}>✉ Envoi groupé ({choix.size})</button>}
              {choix.size > 0 && <button className="petit" onClick={() => ajouterAuxCibles([...choix])}>◉ Ajouter tous les éléments sélectionnés à Cibles ({choix.size})</button>}
              <button className="petit" onClick={() => maj('dep', '')}>✕</button>
            </div>
          </div>
          {liste.length === 0 ? <Vide>Aucune institution ici pour ces filtres.</Vide> : (
            <ul className="liste">
              {liste.map((i) => (
                <li key={i.id}>
                  <input type="checkbox" checked={choix.has(i.id!)} onChange={() => basculer(i.id!)} aria-label={`Sélectionner ${i.nom}`} />
                  <Link className="ligne" to={`/institutions/${i.id}`}>
                    <div className="titre">{i.priorite === 1 && '★ '}{i.nom}</div>
                    <div className="discret">{[i.type, i.ville, i.codeDepartement === 'ETR' ? i.pays : ''].filter(Boolean).join(' · ')}</div>
                  </Link>
                  <BadgeStatut statut={i.statut} />
                  <BoutonCible institution={i} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
