import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, STATUTS, aujourdhui, dansNJours, formatDate, nomContact, type Echange } from '../db';
import { DateRelance, Vide, useCompagnie, useContacts, useInstitutions } from '../components/ui';

export default function Accueil() {
  const compagnie = useCompagnie();
  const institutions = useInstitutions();
  const contacts = useContacts();
  const relances = useLiveQuery(
    () => db.echanges.where('relanceLe').between('0000', dansNJours(30), true, true)
      .filter((e) => !e.relanceFaite).sortBy('relanceLe'),
    [], [] as Echange[],
  );
  const derniers = useLiveQuery(() => db.echanges.orderBy('date').reverse().limit(6).toArray(), [], [] as Echange[]);

  const inst = (id?: number) => institutions.find((i) => i.id === id);
  const cont = (id?: number) => contacts.find((c) => c.id === id);
  const enRetard = relances.filter((r) => r.relanceLe < aujourdhui()).length;

  const marquerFaite = (e: Echange) => db.echanges.update(e.id!, { relanceFaite: true });

  return (
    <>
      <div className="entete">
        <h1>Bonjour{compagnie.signataire ? ` ${compagnie.signataire.split(' ')[0]}` : ''}</h1>
        <div className="actions">
          <Link className="bouton" to="/echanges/nouveau">+ Noter un échange</Link>
          <Link className="bouton principal" to="/courriers/nouveau">✉ Rédiger un courrier</Link>
        </div>
      </div>

      {!compagnie.nom && (
        <div className="avertissement">
          Commencez par renseigner la compagnie dans les <Link to="/reglages">Réglages</Link> : son nom et la signature
          apparaîtront dans les courriers.
        </div>
      )}

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>
          Relances des 30 prochains jours {enRetard > 0 && <span className="retard">({enRetard} en retard)</span>}
        </h2>
        {relances.length === 0 ? <Vide>Aucune relance prévue. Tout est à jour.</Vide> : (
          <ul className="liste">
            {relances.map((e) => (
              <li key={e.id}>
                <Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{e.prochaineAction || e.objet || 'Relance'}</div>
                  <div className="discret">
                    {[inst(e.institutionId)?.nom, nomContact(cont(e.contactId))].filter(Boolean).join(' · ')} — <DateRelance date={e.relanceLe} />
                  </div>
                </Link>
                <button className="petit" onClick={() => marquerFaite(e)}>✓ Fait</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Où en est le démarchage</h2>
        <div className="pipeline">
          {STATUTS.map((s) => (
            <Link key={s} to={`/institutions?statut=${encodeURIComponent(s)}`}>
              <div className="chiffre">{institutions.filter((i) => i.statut === s).length}</div>
              <div className="discret">{s}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Derniers échanges</h2>
        {derniers.length === 0 ? <Vide>Aucun échange noté pour l'instant.</Vide> : (
          <ul className="liste">
            {derniers.map((e) => (
              <li key={e.id}>
                <Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{e.objet || e.canal}</div>
                  <div className="discret">
                    {formatDate(e.date)} · {e.canal} {e.sens} · {[inst(e.institutionId)?.nom, nomContact(cont(e.contactId))].filter(Boolean).join(' · ')}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
