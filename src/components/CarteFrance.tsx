import { useMemo, useState } from 'react';
import { DEPARTEMENTS } from '../data/departements';
import { CODE_ETRANGER, CODE_OUTRE_MER, HAUTEUR, LARGEUR, dansZone } from '../lib/carte';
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


/**
 * Carte de France métropolitaine par départements : une couleur par département (jamais la même que ses voisins),
 * son numéro, l'Île-de-France agrandie dans un encadré à droite,
 * sans point par institution (illisible avec des milliers de fiches) : le nombre s'affiche au survol et au clic.
 */
export default function CarteFrance({ institutions, selection, onSelection }: {
  institutions: Institution[];
  selection: string;
  onSelection: (code: string) => void;
}) {
  const [survol, setSurvol] = useState<{ texte: string } | null>(null);
  const parDep = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of institutions) if (i.codeDepartement) m.set(i.codeDepartement, (m.get(i.codeDepartement) ?? 0) + 1);
    return m;
  }, [institutions]);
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
          </g>
        ))}
        {/* Encart : l'Île-de-France agrandie, hors de la carte */}
        <g className="encart-idf" transform={`translate(${ENCART.x} ${ENCART.y})`}>
          <rect className="encart-cadre" width={ENCART_L} height={ENCART_H} rx={14} />
          <text x={ENCART.marge} y={32} className="zone-nom">Île-de-France</text>
          <g transform={`translate(${ENCART.marge} ${ENCART.titre + ENCART.marge}) scale(${ENCART.echelle}) translate(${-IDF_BOITE.x} ${-IDF_BOITE.y})`}>
            {DEPARTEMENTS.filter((d) => IDF.includes(d.code)).map((d) => dessinerDep(d, d.code, ENCART.echelle))}
          </g>
        </g>
      </svg>
    </div>
  );
}
