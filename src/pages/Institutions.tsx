import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { STATUTS, TYPES_INSTITUTION } from '../db';
import { BadgeStatut, Tags, Vide, useContacts, useInstitutions } from '../components/ui';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';
import BandeauLocalisation from '../components/Localisation';
import { dansZone } from '../lib/carte';

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Institutions() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get('q') ?? '';
  const statut = params.get('statut') ?? '';
  const type = params.get('type') ?? '';
  const dep = params.get('dep') ?? '';
  const tri = params.get('tri') ?? 'nom';
  const institutions = useInstitutions();
  const contacts = useContacts();
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const [visibles, setVisibles] = useState(300);
  // Ancien lien « Institutions › Carte » : la carte a maintenant son propre onglet.
  useEffect(() => { if (params.get('vue') === 'carte') navigate(`/carte${params.get('dep') ? `?dep=${params.get('dep')}` : ''}`, { replace: true }); }, [params, navigate]);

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

  const nbContacts = useMemo(() => { const m = new Map<number, number>(); contacts.forEach((c) => c.institutionId && m.set(c.institutionId, (m.get(c.institutionId) ?? 0) + 1)); return m; }, [contacts]);
  const basculer = (id: number) => setChoix((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toutChoisir = () => setChoix(liste.every((i) => choix.has(i.id!)) ? new Set() : new Set(liste.map((i) => i.id!)));

  return (
    <>
      <div className="entete">
        <h1>Institutions</h1>
        <div className="actions">
          <Link className="bouton" to="/carte">Voir sur la carte</Link>
          <Link className="bouton" to="/import">Importer (Open Data)</Link>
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

      <BandeauLocalisation institutions={institutions} />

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
                <BadgeStatut statut={i.statut} />
              </li>
            ))}
          </ul>
        )}
        {liste.length > visibles && <button className="petit" onClick={() => setVisibles(visibles + 300)}>Afficher 300 de plus ({liste.length - visibles} restantes)</button>}
      </div>
    </>
  );
}
