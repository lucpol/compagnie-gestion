import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { STATUTS, TYPES_INSTITUTION, TYPES_PROGRAMMATEURS, type Institution } from '../db';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';
import { REGIONS } from '../data/regions';
import { majFiltres, useFiltres, zoneDe, type FiltresInstitutions } from '../lib/filtres';

type Option = { valeur: string; libelle: string };

/** Menu déroulant à cases à cocher (plusieurs choix), avec le nombre de fiches par valeur. */
function FiltreCoches({ tout, unite, options, exclus, comptes, onChange, extra, droite, enTete }: {
  enTete?: ReactNode;
  droite?: boolean; tout: string; unite: string; options: Option[]; exclus: string[]; comptes: Map<string, number>;
  onChange: (exclus: string[]) => void; extra?: ReactNode;
}) {
  const e = new Set(exclus);
  const ref = useRef<HTMLDetailsElement>(null);
  // Se referme au clic à l'extérieur, avec Échap, et quand un autre menu s'ouvre.
  useEffect(() => {
    const fermer = (ev: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (ev instanceof KeyboardEvent) { if (ev.key === 'Escape') { d.open = false; d.querySelector('summary')?.focus(); } return; }
      if (!d.contains(ev.target as Node)) d.open = false;
    };
    document.addEventListener('pointerdown', fermer);
    document.addEventListener('keydown', fermer);
    return () => { document.removeEventListener('pointerdown', fermer); document.removeEventListener('keydown', fermer); };
  }, []);
  const coches = options.filter((o) => !e.has(o.valeur)).length;
  const basculer = (v: string) => onChange(e.has(v) ? exclus.filter((x) => x !== v) : [...exclus, v]);
  return (
    <details ref={ref} className={`filtre-types${droite ? ' a-droite' : ''}`}>
      <summary>{coches === options.length ? tout : `${unite} : ${coches} sur ${options.length}`}</summary>
      <div className="filtre-types-panneau">
        <div className="actions">
          <button type="button" className="petit" onClick={() => onChange([])}>Tout cocher</button>
          <button type="button" className="petit" onClick={() => onChange(options.map((o) => o.valeur))}>Tout décocher</button>
        </div>
        {enTete}
        {extra}
        {options.map((o) => (
          <label key={o.valeur} className="coche">
            <input type="checkbox" checked={!e.has(o.valeur)} onChange={() => basculer(o.valeur)} />
            <span>{o.libelle} <span className="discret">({comptes.get(o.valeur) ?? 0})</span></span>
          </label>
        ))}
      </div>
    </details>
  );
}

const compter = (liste: Institution[], cle: (i: Institution) => string) => {
  const m = new Map<string, number>();
  liste.forEach((i) => m.set(cle(i), (m.get(cle(i)) ?? 0) + 1));
  return m;
};

const DOM: Option[] = [['971', 'Guadeloupe'], ['972', 'Martinique'], ['973', 'Guyane'], ['974', 'La Réunion'], ['975', 'Saint-Pierre-et-Miquelon'], ['976', 'Mayotte']].map(([c, n]) => ({ valeur: c, libelle: `${c} – ${n}` }));

/** Les trois filtres à cases (statuts, types, départements), partagés entre la liste des institutions et la carte. */
export default function FiltresCoches({ institutions }: { institutions: Institution[] }) {
  const f = useFiltres();
  const maj = (k: keyof FiltresInstitutions) => (v: string[]) => majFiltres({ [k]: v });
  const cStatuts = useMemo(() => compter(institutions, (i) => i.statut), [institutions]);
  const cTypes = useMemo(() => compter(institutions, (i) => i.type), [institutions]);
  const cDeps = useMemo(() => compter(institutions, zoneDe), [institutions]);

  const types: Option[] = [...TYPES_INSTITUTION, ...[...cTypes.keys()].filter((t) => t && !(TYPES_INSTITUTION as readonly string[]).includes(t)).sort()].map((t) => ({ valeur: t, libelle: t }));
  const connus = new Set([...NOMS_DEPARTEMENTS.map(([c]) => c), ...DOM.map((o) => o.valeur), 'ETR', '']);
  const deps: Option[] = [
    ...NOMS_DEPARTEMENTS.map(([c, n]) => ({ valeur: c, libelle: `${c} – ${n}` })),
    ...DOM,
    ...[...cDeps.keys()].filter((c) => !connus.has(c)).sort().map((c) => ({ valeur: c, libelle: c })),
    { valeur: 'ETR', libelle: 'Étranger' },
    { valeur: '', libelle: 'Sans département' },
  ];
  const programmateurs = types.map((o) => o.valeur).filter((t) => !TYPES_PROGRAMMATEURS.includes(t));
  const seulsProgrammateurs = f.typesExclus.length === programmateurs.length && programmateurs.every((t) => f.typesExclus.includes(t));
  const seulement = (codes: string[]) => majFiltres({ depsExclus: deps.map((o) => o.valeur).filter((c) => !codes.includes(c)) });

  return (
    <>
      <FiltreCoches tout="Tous les statuts" unite="Statuts" options={STATUTS.map((s) => ({ valeur: s, libelle: s }))} exclus={f.statutsExclus} comptes={cStatuts} onChange={maj('statutsExclus')} />
      <FiltreCoches tout="Tous les types" unite="Types" options={types} exclus={f.typesExclus} comptes={cTypes} onChange={maj('typesExclus')}
        enTete={<button type="button" className="petit principal" style={{ marginBottom: '.6rem' }} onClick={() => majFiltres({ typesExclus: programmateurs })}>Programmateurs seulement</button>} />
      <button type="button" className={`petit bascule-programmateurs${seulsProgrammateurs ? ' actif' : ''}`} aria-pressed={seulsProgrammateurs}
        title="Théâtres, scènes, salles, festivals, centres culturels, médiathèques, établissements scolaires, collectivités. Sans les compagnies ni « Autre »."
        onClick={() => majFiltres({ typesExclus: seulsProgrammateurs ? [] : programmateurs })}>
        {seulsProgrammateurs ? '✓ ' : ''}Programmateurs seulement
      </button>
      <FiltreCoches tout="Tous les départements" unite="Départements" options={deps} exclus={f.depsExclus} comptes={cDeps} onChange={maj('depsExclus')} droite
        extra={(
          <label className="champ"><span>Ne garder qu'une région</span>
            <select value="" onChange={(e) => { const v = e.target.value; if (v === 'DOM') seulement(DOM.map((o) => o.valeur)); else if (v) seulement(REGIONS.find((r) => r.code === v)!.deps); }}>
              <option value="">Choisir une région…</option>
              {REGIONS.map((r) => <option key={r.code} value={r.code}>{r.nom}</option>)}
              <option value="DOM">Outre-mer</option>
            </select>
          </label>
        )} />
    </>
  );
}
