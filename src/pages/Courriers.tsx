import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate, nomContact, type Courrier, type Modele } from '../db';
import { Vide, useContacts, useInstitutions } from '../components/ui';

export default function Courriers() {
  const courriers = useLiveQuery(() => db.courriers.orderBy('date').reverse().toArray(), [], [] as Courrier[]);
  const modeles = useLiveQuery(() => db.modeles.orderBy('categorie').toArray(), [], [] as Modele[]);
  const institutions = useInstitutions();
  const contacts = useContacts();

  return (
    <>
      <div className="entete">
        <h1>Courriers</h1>
        <Link className="bouton principal" to="/courriers/nouveau">✉ Rédiger un courrier</Link>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Courriers rédigés</h2>
        {courriers.length === 0 ? <Vide>Aucun courrier pour l'instant.</Vide> : (
          <ul className="liste">
            {courriers.map((c) => (
              <li key={c.id}>
                <Link className="ligne" to={`/courriers/${c.id}`}>
                  <div className="titre">{c.objet || '(sans objet)'}</div>
                  <div className="discret">
                    {formatDate(c.date)} · {[institutions.find((i) => i.id === c.institutionId)?.nom, nomContact(contacts.find((k) => k.id === c.contactId))].filter(Boolean).join(' · ')}
                  </div>
                </Link>
                <span className={`badge ${c.statut === 'envoyé' ? 's-programme' : 's-a-contacter'}`}>{c.statut}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <div className="entete"><h2 style={{ margin: 0 }}>Modèles</h2>
          <Link className="bouton petit" to="/modeles/nouveau">+ Nouveau modèle</Link></div>
        <ul className="liste">
          {modeles.map((m) => (
            <li key={m.id}>
              <Link className="ligne" to={`/modeles/${m.id}`}>
                <div className="titre">{m.titre}</div>
                <div className="discret">{m.categorie}</div>
              </Link>
              <Link className="bouton petit" to={`/courriers/nouveau?modele=${m.id}`}>Utiliser</Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
