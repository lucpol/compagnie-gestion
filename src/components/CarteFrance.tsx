import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEPARTEMENTS } from '../data/departements';
import { CODE_ETRANGER, CODE_OUTRE_MER, HAUTEUR, LARGEUR, dansZone, projeter } from '../lib/carte';
import type { Institution } from '../db';

/** Île-de-France : redessinée agrandie dans un encadré à droite de la carte. */
const IDF = ['75', '77', '78', '91', '92', '93', '94', '95'];
const IDF_BOITE = { x: 446, y: 188, l: 141, h: 109 }; // emprise projetée de la région
const ENCART = { x: LARGEUR + 30, y: 0, echelle: 3.2, marge: 16, titre: 44 };
const ENCART_L = IDF_BOITE.l * ENCART.echelle + 2 * ENCART.marge;
const ENCART_H = IDF_BOITE.h * ENCART.echelle + 2 * ENCART.marge + ENCART.titre;
const ZONE_H = 110;
/** Départements trop petits pour porter leur numéro sur la carte entière. */
const PETITS = new Set(['75', '92', '93', '94']);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]+/g, '-');

/**
 * Carte de France métropolitaine par départements : une couleur par département (jamais la même que ses voisins),
 * son numéro, l'Île-de-France agrandie dans un encadré à droite,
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
    { code: CODE_ETRANGER, nom: 'Étranger', y: ENCART_H + 24 },
    { code: CODE_OUTRE_MER, nom: 'Outre-mer', y: ENCART_H + 24 + ZONE_H + 20 },
  ].map((z) => ({ ...z, liste: institutions.filter((i) => dansZone(i, z.code)) }));
  const parZone = (code: string) => (code.length === 3 && /^[A-Z]+$/.test(code) ? zones.find((z) => z.code === code)?.liste.length ?? 0 : parDep.get(code) ?? 0);

  const dessinerDep = (d: (typeof DEPARTEMENTS)[number], etiquette: string, echelle: number) => {
    const n = parDep.get(d.code) ?? 0;
    return (
      <g key={d.code}>
        <path d={d.d} data-code={d.code}
          className={`dep c${d.c}${n ? ' occupe' : ''}${d.code === selection ? ' choisi' : ''}`}
          style={{ strokeWidth: (d.code === selection ? 4 : 1.2) / echelle }}
          onClick={() => onSelection(d.code === selection ? '' : d.code)}
          onMouseEnter={() => setSurvol({ texte: `${d.nom} (${d.code}) : ${n} institution(s)` })}
          onMouseLeave={() => setSurvol(null)}>
          <title>{`${d.nom} (${d.code}) : ${n}`}</title>
        </path>
        {etiquette && <text x={d.lx} y={d.ly} className="num-dep" style={{ fontSize: 14 / echelle, strokeWidth: 3 / echelle }}>{etiquette}</text>}
      </g>
    );
  };
  const dessinerPoint = (i: Institution, x: number, y: number, echelle: number) => (
    <circle key={i.id} cx={x} cy={y} r={(i.priorite === 1 ? 8 : 6) / echelle} className={`point-inst s-${slug(i.statut)}`}
      style={{ strokeWidth: 2.5 / echelle }}
      onClick={() => navigate(`/institutions/${i.id}`)}
      onMouseEnter={() => setSurvol({ texte: `${i.nom} — ${i.ville} · ${i.statut}` })}
      onMouseLeave={() => setSurvol(null)} />
  );

  return (
    <div className="carte-france">
      <div className="info-carte discret">
        {survol?.texte ?? (selection ? `${nomSel}${/^[A-Z]{3}$/.test(selection) ? '' : ` (${selection})`} : ${parZone(selection)} institution(s)` : 'Cliquez sur un département, ou sur « Étranger » / « Outre-mer », pour voir ses institutions.')}
      </div>
      <svg viewBox={`-10 -10 ${ENCART.x + ENCART_L + 20} ${Math.max(HAUTEUR, ENCART_H + 2 * ZONE_H + 70) + 20}`} role="img" aria-label="Carte des institutions par département">
        {DEPARTEMENTS.map((d) => dessinerDep(d, PETITS.has(d.code) ? '' : d.code, 1))}
        {/* Repère de la zone agrandie */}
        <rect className="repere-idf" x={IDF_BOITE.x} y={IDF_BOITE.y} width={IDF_BOITE.l} height={IDF_BOITE.h} rx={6} />
        {/* Cases hors métropole, sous l'encart Île-de-France : toutes les institutions concernées ensemble. */}
        {zones.map((z) => (
          <g key={z.code} className={`zone zone-${z.code}${selection === z.code ? ' choisi' : ''}`} transform={`translate(${ENCART.x} ${z.y})`}
            onClick={() => onSelection(selection === z.code ? '' : z.code)}
            onMouseEnter={() => setSurvol({ texte: `${z.nom} : ${z.liste.length} institution(s)` })}
            onMouseLeave={() => setSurvol(null)}>
            <rect width={ENCART_L} height={ZONE_H} rx={14} />
            <text x={18} y={42} className="zone-nom">{z.nom}</text>
            <text x={18} y={88} className="zone-nombre">{z.liste.length} institution{z.liste.length > 1 ? 's' : ''}</text>
            {z.liste.slice(0, 20).map((i, n) => (
              <circle key={i.id} cx={ENCART_L - 30 - (n % 10) * 24} cy={36 + Math.floor(n / 10) * 26} r={8} className={`point-inst s-${slug(i.statut)}`}
                onClick={(e) => { e.stopPropagation(); navigate(`/institutions/${i.id}`); }}
                onMouseEnter={(e) => { e.stopPropagation(); setSurvol({ texte: `${i.nom} — ${[i.ville, i.pays].filter(Boolean).join(', ')} · ${i.statut}` }); }} />
            ))}
          </g>
        ))}
        {points.map((i) => { const [x, y] = projeter(i.lon!, i.lat!); return dessinerPoint(i, x, y, 1); })}
        {/* Encart : l'Île-de-France agrandie, hors de la carte */}
        <g className="encart-idf" transform={`translate(${ENCART.x} ${ENCART.y})`}>
          <rect className="encart-cadre" width={ENCART_L} height={ENCART_H} rx={14} />
          <text x={ENCART.marge} y={32} className="zone-nom">Île-de-France</text>
          <g transform={`translate(${ENCART.marge} ${ENCART.titre + ENCART.marge}) scale(${ENCART.echelle}) translate(${-IDF_BOITE.x} ${-IDF_BOITE.y})`}>
            {DEPARTEMENTS.filter((d) => IDF.includes(d.code)).map((d) => dessinerDep(d, d.code, ENCART.echelle))}
            {points.filter((i) => IDF.includes(i.codeDepartement ?? '')).map((i) => { const [x, y] = projeter(i.lon!, i.lat!); return dessinerPoint(i, x, y, ENCART.echelle); })}
          </g>
        </g>
      </svg>
    </div>
  );
}
