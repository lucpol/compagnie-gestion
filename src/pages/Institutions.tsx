import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { db, STATUTS, TYPES_INSTITUTION } from '../db';
import { BadgeStatut, Tags, Vide, useContacts, useInstitutions } from '../components/ui';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';

// La carte (tracés des départements) n'est chargée que lorsqu'on l'ouvre.
const CarteFrance = lazy(() => import('../components/CarteFrance'));
import { aLocaliser, dansZone, localiser } from '../lib/carte';

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Institutions() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get('q') ?? '';
  const statut = params.get('statut') ?? '';
  const type = params.get('type') ?? '';
  const dep = params.get('dep') ?? '';
  const tri = params.get('tri') ?? 'nom';
  const vue = params.get('vue') ?? 'liste';
  const institutions = useInstitutions();
  const contacts = useContacts();
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const [localisation, setLocalisation] = useState('');

  const maj = (cle: string, val: string) => {
    const p = new URLSearchParams(params);
    if (val) p.set(cle, val); else p.delete(cle);
    setParams(p, { replace: true });
  };

  const liste = useMemo(() => {
    const r = sansAccents(q);
    const res = institutions.filter((i) =>
      (!statut || i.statut === statut) && (!type || i.type === type) && dansZone(i, dep) &&
      (!r || sansAccents([i.nom, i.ville, i.departement, i.region, i.tags.join(' '), i.notes].join(' ')).includes(r)));
    if (tri === 'priorite') res.sort((a, b) => a.priorite - b.priorite || a.nom.localeCompare(b.nom));
    if (tri === 'ville') res.sort((a, b) => a.ville.localeCompare(b.ville) || a.nom.localeCompare(b.nom));
    if (tri === 'recent') res.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));
    return res;
  }, [institutions, q, statut, type, dep, tri]);

  // La carte suit les filtres, sauf celui du département (pour garder la vue d'ensemble).
  const pourCarte = useMemo(() => institutions.filter((i) => (!statut || i.statut === statut) && (!type || i.type === type)), [institutions, statut, type]);
  const nonLocalisees = institutions.filter(aLocaliser);

  const localiserTout = async () => {
    let n = 0;
    for (const i of nonLocalisees) {
      setLocalisation(`Localisation ${++n}/${nonLocalisees.length}…`);
      const l = await localiser(i);
      await db.institutions.update(i.id!, { lat: l.lat, lon: l.lon, codeDepartement: l.codeDepartement, geocodeDe: l.geocodeDe, departement: l.departement, region: l.region });
    }
    setLocalisation('');
  };

  const basculer = (id: number) => setChoix((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toutChoisir = () => setChoix(liste.every((i) => choix.has(i.id!)) ? new Set() : new Set(liste.map((i) => i.id!)));

  return (
    <>
      <div className="entete">
        <h1>Institutions</h1>
        <div className="actions">
          <div className="onglets">
            <button className={vue === 'liste' ? 'actif' : ''} onClick={() => maj('vue', '')}>Liste</button>
            <button className={vue === 'carte' ? 'actif' : ''} onClick={() => maj('vue', 'carte')}>Carte</button>
          </div>
          <Link className="bouton principal" to="/institutions/nouvelle">+ Nouvelle institution</Link>
        </div>
      </div>
      <div className="filtres">
        <input type="search" placeholder="Rechercher (nom, ville, étiquette…)" value={q} onChange={(e) => maj('q', e.target.value)} />
        <select value={statut} onChange={(e) => maj('statut', e.target.value)}>
          <option value="">Tous les statuts</option>
          {STATUTS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={type} onChange={(e) => maj('type', e.target.value)}>
          <option value="">Tous les types</option>
          {TYPES_INSTITUTION.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={dep} onChange={(e) => maj('dep', e.target.value)}>
          <option value="">Tous les départements</option>
          {NOMS_DEPARTEMENTS.map(([code, nom]) => <option key={code} value={code}>{code} – {nom}</option>)}
          <option value="DOM">Outre-mer (tous)</option>
          {['971', '972', '973', '974', '976'].map((c) => <option key={c} value={c}>{c} – Outre-mer</option>)}
          <option value="ETR">Étranger</option>
        </select>
        <select value={tri} onChange={(e) => maj('tri', e.target.value)}>
          <option value="nom">Trier par nom</option>
          <option value="priorite">Trier par priorité</option>
          <option value="ville">Trier par ville</option>
          <option value="recent">Modifiées récemment</option>
        </select>
      </div>

      {nonLocalisees.length > 0 && (
        <div className="avertissement">
          {nonLocalisees.length} institution(s) pas encore placée(s) sur la carte.{' '}
          <button className="petit" disabled={!!localisation} onClick={localiserTout}>{localisation || 'Les localiser'}</button>
        </div>
      )}

      {vue === 'carte' && (
        <div className="carte">
          <Suspense fallback={<p className="discret">Chargement de la carte…</p>}>
            <CarteFrance institutions={pourCarte} selection={dep} onSelection={(c) => maj('dep', c)} />
          </Suspense>
        </div>
      )}

      {choix.size > 0 && (
        <div className="barre-selection">
          <strong>{choix.size} sélectionnée(s)</strong>
          <button className="principal petit" onClick={() => navigate('/envoi', { state: { institutionIds: [...choix] } })}>✉ Envoi groupé</button>
          <button className="petit" onClick={() => setChoix(new Set())}>Tout désélectionner</button>
        </div>
      )}

      <div className="carte">
        <div className="entete" style={{ marginBottom: 0 }}>
          <div className="discret">
            {liste.length} institution{liste.length > 1 ? 's' : ''}
            {dep && <> {dep === 'ETR' ? "à l'étranger" : dep === 'DOM' ? 'en outre-mer' : `dans le département ${dep}`} <button className="petit" onClick={() => maj('dep', '')}>✕</button></>}
          </div>
          {liste.length > 0 && <button className="petit" onClick={toutChoisir}>{liste.every((i) => choix.has(i.id!)) ? 'Tout désélectionner' : 'Tout sélectionner'}</button>}
        </div>
        {liste.length === 0 ? (
          <Vide>
            {institutions.length === 0
              ? 'Aucune institution. Ajoutez-en une, ou importez un tableau depuis les Réglages.'
              : 'Aucun résultat pour ces filtres.'}
          </Vide>
        ) : (
          <ul className="liste">
            {liste.map((i) => (
              <li key={i.id}>
                <input type="checkbox" checked={choix.has(i.id!)} onChange={() => basculer(i.id!)} aria-label={`Sélectionner ${i.nom}`} />
                <Link className="ligne" to={`/institutions/${i.id}`}>
                  <div className="titre">{i.priorite === 1 && '★ '}{i.nom}</div>
                  <div className="discret">
                    {[i.type, i.ville, i.codeDepartement === 'ETR' ? i.pays : i.codeDepartement && `(${i.codeDepartement})`].filter(Boolean).join(' · ')}
                    {' · '}{contacts.filter((c) => c.institutionId === i.id).length} contact(s) <Tags tags={i.tags} />
                  </div>
                </Link>
                <BadgeStatut statut={i.statut} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
