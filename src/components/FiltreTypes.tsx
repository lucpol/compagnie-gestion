import { useMemo } from 'react';
import { TYPES_INSTITUTION, type Institution } from '../db';
import { majFiltres, useFiltres } from '../lib/filtres';

/** Cases à cocher des types d'institution (plusieurs choix), partagées entre la liste et la carte. */
export default function FiltreTypes({ institutions }: { institutions: Institution[] }) {
  const f = useFiltres();
  const exclus = new Set(f.typesExclus);
  const comptes = useMemo(() => {
    const m = new Map<string, number>();
    institutions.forEach((i) => m.set(i.type, (m.get(i.type) ?? 0) + 1));
    return m;
  }, [institutions]);
  const types = [...TYPES_INSTITUTION, ...[...comptes.keys()].filter((t) => t && !(TYPES_INSTITUTION as readonly string[]).includes(t)).sort()];
  const coches = types.filter((t) => !exclus.has(t)).length;
  const basculer = (t: string) => majFiltres({ typesExclus: exclus.has(t) ? f.typesExclus.filter((x) => x !== t) : [...f.typesExclus, t] });

  return (
    <details className="filtre-types">
      <summary>{coches === types.length ? 'Tous les types' : `Types : ${coches} sur ${types.length}`}</summary>
      <div className="filtre-types-panneau">
        <div className="actions">
          <button type="button" className="petit" onClick={() => majFiltres({ typesExclus: [] })}>Tout cocher</button>
          <button type="button" className="petit" onClick={() => majFiltres({ typesExclus: types })}>Tout décocher</button>
        </div>
        {types.map((t) => (
          <label key={t} className="coche">
            <input type="checkbox" checked={!exclus.has(t)} onChange={() => basculer(t)} />
            <span>{t} <span className="discret">({comptes.get(t) ?? 0})</span></span>
          </label>
        ))}
      </div>
    </details>
  );
}
