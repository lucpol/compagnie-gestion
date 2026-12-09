import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate, nomContact, type Echange } from '../db';
import { DateRelance, Vide, useContacts, useInstitutions } from '../components/ui';

export default function Echanges() {
  const [vue, setVue] = useState<'tous' | 'relances'>('tous');
  const institutions = useInstitutions();
  const contacts = useContacts();
  const echanges = useLiveQuery(async () => {
    if (vue === 'relances') return db.echanges.where('relanceLe').above('').filter((e) => !e.relanceFaite).sortBy('relanceLe');
    return db.echanges.orderBy('date').reverse().toArray();
  }, [vue], [] as Echange[]);
  const inst = (id?: number) => institutions.find((i) => i.id === id);
  const cont = (id?: number) => contacts.find((c) => c.id === id);

  return (
    <>
      <div className="entete">
        <h1>Échanges</h1>
        <Link className="bouton principal" to="/echanges/nouveau">+ Noter un échange</Link>
      </div>
      <div className="filtres">
        <select value={vue} onChange={(e) => setVue(e.target.value as typeof vue)}>
          <option value="tous">Tous les échanges (du plus récent)</option>
          <option value="relances">Relances à faire (par échéance)</option>
        </select>
      </div>
      <div className="carte">
        {echanges.length === 0 ? <Vide>Rien à afficher.</Vide> : (
          <ul className="liste">
            {echanges.map((e) => (
              <li key={e.id}>
                <Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{vue === 'relances' ? (e.prochaineAction || e.objet || 'Relance') : `${formatDate(e.date)} · ${e.objet || e.canal}`}</div>
                  <div className="discret">
                    {e.canal} {e.sens} · {[inst(e.institutionId)?.nom, nomContact(cont(e.contactId))].filter(Boolean).join(' · ')}
                    {e.relanceLe && !e.relanceFaite && <> · Relance : <DateRelance date={e.relanceLe} /></>}
                  </div>
                </Link>
                {vue === 'relances' && <button className="petit" onClick={() => db.echanges.update(e.id!, { relanceFaite: true })}>✓ Fait</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
