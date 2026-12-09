import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEPARTEMENTS } from '../data/departements';
import { HAUTEUR, LARGEUR, projeter } from '../lib/carte';
import type { Institution } from '../db';

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

/**
 * Carte de France métropolitaine par départements : teinte selon le nombre d'institutions,
 * un point par institution localisée (couleur = statut). Un clic sur un département le sélectionne.
 */
export default function CarteFrance({ institutions, selection, onSelection }: {
  institutions: Institution[];
  selection: string;
  onSelection: (code: string) => void;
}) {
  const navigate = useNavigate();
  const [survol, setSurvol] = useState<{ texte: string } | null>(null);
  const parDep = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of institutions) if (i.codeDepartement) m.set(i.codeDepartement, (m.get(i.codeDepartement) ?? 0) + 1);
    return m;
  }, [institutions]);
  const max = Math.max(1, ...parDep.values());
  const points = institutions.filter((i) => i.lat != null && i.lon != null && i.lat > 41 && i.lat < 51.5 && i.lon > -5.5 && i.lon < 10);
  const nomSel = DEPARTEMENTS.find((d) => d.code === selection)?.nom;

  return (
    <div className="carte-france">
      <div className="info-carte discret">
        {survol?.texte ?? (selection ? `${nomSel} (${selection}) : ${parDep.get(selection) ?? 0} institution(s)` : 'Cliquez sur un département pour voir ses institutions.')}
      </div>
      <svg viewBox={`-10 -10 ${LARGEUR + 20} ${HAUTEUR + 20}`} role="img" aria-label="Carte des institutions par département">
        {DEPARTEMENTS.map((d) => {
          const n = parDep.get(d.code) ?? 0;
          return (
            <path key={d.code} d={d.d} data-code={d.code}
              className={`dep${d.code === selection ? ' choisi' : ''}`}
              style={{ fillOpacity: n ? 0.15 + (0.6 * n) / max : 0 }}
              onClick={() => onSelection(d.code === selection ? '' : d.code)}
              onMouseEnter={() => setSurvol({ texte: `${d.nom} (${d.code}) : ${n} institution(s)` })}
              onMouseLeave={() => setSurvol(null)}>
              <title>{`${d.nom} (${d.code}) : ${n}`}</title>
            </path>
          );
        })}
        {points.map((i) => {
          const [x, y] = projeter(i.lon!, i.lat!);
          return (
            <circle key={i.id} cx={x} cy={y} r={i.priorite === 1 ? 8 : 6} className={`point-inst s-${slug(i.statut)}`}
              onClick={() => navigate(`/institutions/${i.id}`)}
              onMouseEnter={() => setSurvol({ texte: `${i.nom} — ${i.ville} · ${i.statut}` })}
              onMouseLeave={() => setSurvol(null)} />
          );
        })}
      </svg>
    </div>
  );
}
