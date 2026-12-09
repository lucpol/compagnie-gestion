import { useState } from 'react';
import { db, type Institution } from '../db';
import { aLocaliser, localiser } from '../lib/carte';

/** Bandeau « N institutions pas encore placées sur la carte » avec le bouton qui les géocode. */
export default function BandeauLocalisation({ institutions }: { institutions: Institution[] }) {
  const [etat, setEtat] = useState('');
  const restantes = institutions.filter(aLocaliser);
  if (!restantes.length) return null;
  const tout = async () => {
    let n = 0;
    for (const i of restantes) {
      setEtat(`Localisation ${++n}/${restantes.length}…`);
      const l = await localiser(i);
      await db.institutions.update(i.id!, { lat: l.lat, lon: l.lon, codeDepartement: l.codeDepartement, geocodeDe: l.geocodeDe, departement: l.departement, region: l.region });
    }
    setEtat('');
  };
  return (
    <div className="avertissement">
      {restantes.length} institution(s) pas encore placée(s) sur la carte.{' '}
      <button className="petit" disabled={!!etat} onClick={tout}>{etat || 'Les localiser'}</button>
    </div>
  );
}
