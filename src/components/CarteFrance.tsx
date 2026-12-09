import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEPARTEMENTS } from '../data/departements';
import { CODE_ETRANGER, CODE_OUTRE_MER, HAUTEUR, LARGEUR, dansZone, projeter } from '../lib/carte';
import type { Institution } from '../db';

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

/**
 * Carte de France métropolitaine par départements : une couleur par département (jamais la même que ses voisins),
 * plus soutenue là où il y a des institutions,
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
  const points = institutions.filter((i) => i.lat != null && i.lon != null && i.lat > 41 && i.lat < 51.5 && i.lon > -5.5 && i.lon < 10);
  const nomSel = selection === CODE_ETRANGER ? 'Étranger' : selection === CODE_OUTRE_MER ? 'Outre-mer' : DEPARTEMENTS.find((d) => d.code === selection)?.nom;
  const zones = [
    { code: CODE_ETRANGER, nom: 'Étranger', y: 0 },
    { code: CODE_OUTRE_MER, nom: 'Outre-mer', y: 120 },
  ].map((z) => ({ ...z, liste: institutions.filter((i) => dansZone(i, z.code)) }));
  const parZone = (code: string) => (code.length === 3 && /^[A-Z]+$/.test(code) ? zones.find((z) => z.code === code)?.liste.length ?? 0 : parDep.get(code) ?? 0);

  return (
    <div className="carte-france">
      <div className="info-carte discret">
        {survol?.texte ?? (selection ? `${nomSel}${/^[A-Z]{3}$/.test(selection) ? '' : ` (${selection})`} : ${parZone(selection)} institution(s)` : 'Cliquez sur un département, ou sur « Étranger », pour voir ses institutions.')}
      </div>
      <svg viewBox={`-10 -10 ${LARGEUR + 20} ${HAUTEUR + 20}`} role="img" aria-label="Carte des institutions par département">
        {DEPARTEMENTS.map((d) => {
          const n = parDep.get(d.code) ?? 0;
          return (
            <path key={d.code} d={d.d} data-code={d.code}
              className={`dep c${d.c}${n ? ' occupe' : ''}${d.code === selection ? ' choisi' : ''}`}
              onClick={() => onSelection(d.code === selection ? '' : d.code)}
              onMouseEnter={() => setSurvol({ texte: `${d.nom} (${d.code}) : ${n} institution(s)` })}
              onMouseLeave={() => setSurvol(null)}>
              <title>{`${d.nom} (${d.code}) : ${n}`}</title>
            </path>
          );
        })}
        {/* Cases hors métropole, en haut à gauche (au-dessus de la mer) : toutes les institutions concernées ensemble. */}
        {zones.map((z) => (
          <g key={z.code} className={`zone${z.liste.length ? ' occupe' : ''}${selection === z.code ? ' choisi' : ''}`} transform={`translate(0 ${z.y})`}
            onClick={() => onSelection(selection === z.code ? '' : z.code)}
            onMouseEnter={() => setSurvol({ texte: `${z.nom} : ${z.liste.length} institution(s)` })}
            onMouseLeave={() => setSurvol(null)}>
            <rect width={230} height={100} rx={14} />
            <text x={16} y={38} className="zone-nom">{z.nom}</text>
            <text x={16} y={78} className="zone-nombre">{z.liste.length}</text>
            {z.liste.slice(0, 12).map((i, n) => (
              <circle key={i.id} cx={92 + (n % 6) * 22} cy={62 + Math.floor(n / 6) * 22} r={7} className={`point-inst s-${slug(i.statut)}`}
                onClick={(e) => { e.stopPropagation(); navigate(`/institutions/${i.id}`); }}
                onMouseEnter={(e) => { e.stopPropagation(); setSurvol({ texte: `${i.nom} — ${[i.ville, i.pays].filter(Boolean).join(', ')} · ${i.statut}` }); }} />
            ))}
          </g>
        ))}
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
