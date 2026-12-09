import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, STATUTS_DEMANDE, type Demande } from '../db';
import { Vide } from '../components/ui';
import { ecarterDemande, traiterDemande } from '../lib/demandes';

/** Demandes envoyées par le formulaire du site public (devis, séances scolaires, ateliers, captation…). */
export default function Demandes() {
  const [statut, setStatut] = useState<string>('Nouvelle');
  const demandes = useLiveQuery(async () => (await db.demandes.orderBy('date').reverse().toArray()).filter((d) => !statut || d.statut === statut), [statut], [] as Demande[]);
  const [erreur, setErreur] = useState('');

  const traiter = async (d: Demande) => {
    setErreur('');
    try { await traiterDemande(d); } catch (e) { setErreur((e as Error).message); }
  };

  return (
    <>
      <div className="entete">
        <h1>Demandes du site</h1>
        <div className="actions">
          <select value={statut} onChange={(e) => setStatut(e.target.value)} aria-label="Filtrer par statut">
            <option value="">Toutes</option>
            {STATUTS_DEMANDE.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <p className="discret">Chaque demande envoyée par le formulaire du <Link to="/site">site</Link> arrive ici. « Créer la fiche » retrouve ou crée la structure et le contact, ajoute l'échange avec une relance dans deux jours : il ne reste qu'à répondre et faire le devis.</p>
      {erreur && <div className="avertissement">{erreur}</div>}
      <div className="carte">
        {demandes.length === 0 ? <Vide>{statut === 'Nouvelle' ? 'Aucune nouvelle demande.' : 'Aucune demande.'}</Vide> : (
          <ul className="liste">
            {demandes.map((d) => (
              <li key={d.id} style={{ display: 'block', padding: '.8rem 0' }}>
                <div className="titre"><strong>{d.structure}</strong>{d.ville && ` (${d.ville})`} · {d.objet}{d.pieces && ` · ${d.pieces}`}</div>
                <div className="discret">
                  {new Date(d.date).toLocaleString('fr-FR')} · {d.nom}{d.fonction && `, ${d.fonction}`} · <a href={`mailto:${d.email}`}>{d.email}</a>{d.telephone && ` · ${d.telephone}`}
                  {d.periode && <> · Période : {d.periode}</>}
                </div>
                {d.message && <p style={{ whiteSpace: 'pre-wrap', margin: '.4rem 0' }}>{d.message}</p>}
                <div className="actions">
                  {d.statut === 'Nouvelle' && <button className="principal petit" onClick={() => traiter(d)}>Créer la fiche et l'échange</button>}
                  {d.statut === 'Nouvelle' && <button className="petit" onClick={() => ecarterDemande(d)}>Écarter (indésirable)</button>}
                  {d.institutionId && <Link className="bouton petit" to={`/institutions/${d.institutionId}`}>Fiche de la structure</Link>}
                  {d.echangeId && <Link className="bouton petit" to={`/echanges/${d.echangeId}`}>Échange</Link>}
                  <span className="badge">{d.statut}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
