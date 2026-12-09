import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, formatDate, nomContact, type Courrier, type Modele } from '../db';
import { Vide, useContacts, useInstitutions } from '../components/ui';
import { famillesPresentes, filtrerModeles, familleDe, precisionDe } from '../lib/categoriesModeles';

export default function Courriers() {
  const courriers = useLiveQuery(() => db.courriers.orderBy('date').reverse().toArray(), [], [] as Courrier[]);
  const modeles = useLiveQuery(() => db.modeles.orderBy('categorie').toArray(), [], [] as Modele[]);
  const institutions = useInstitutions();
  const contacts = useContacts();
  const [famille, setFamille] = useState('');
  const [precision, setPrecision] = useState('');
  const [recherche, setRecherche] = useState('');
  const familles = famillesPresentes(modeles.map((m) => m.categorie));
  const precisions = famille ? [...new Set(modeles.filter((m) => familleDe(m.categorie) === famille).map((m) => precisionDe(m.categorie)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')) : [];
  const visibles = filtrerModeles(modeles, { famille, precision, recherche }).sort((a, b) => a.categorie.localeCompare(b.categorie, 'fr') || a.titre.localeCompare(b.titre, 'fr'));
  const choisirFamille = (f: string) => { setFamille(f === famille ? '' : f); setPrecision(''); };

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
        <div className="filtres-modeles">
          <input type="search" placeholder="Chercher un modèle (facture, lycée, presse…)" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          <div className="actions" role="group" aria-label="Familles de modèles">
            <button type="button" className={`petit${famille === '' ? ' principal' : ''}`} aria-pressed={famille === ''} onClick={() => choisirFamille('')}>Tous ({modeles.length})</button>
            {familles.map((f) => <button key={f.famille} type="button" className={`petit${famille === f.famille ? ' principal' : ''}`} aria-pressed={famille === f.famille} onClick={() => choisirFamille(f.famille)}>{f.famille} ({f.nombre})</button>)}
          </div>
          {precisions.length > 0 && (
            <div className="actions" role="group" aria-label="Précision">
              <button type="button" className={`petit${precision === '' ? ' principal' : ''}`} onClick={() => setPrecision('')}>Tout « {famille} »</button>
              {precisions.map((p) => <button key={p} type="button" className={`petit${precision === p ? ' principal' : ''}`} aria-pressed={precision === p} onClick={() => setPrecision(precision === p ? '' : p)}>{p}</button>)}
            </div>
          )}
        </div>
        {visibles.length === 0 && <Vide>Aucun modèle ne correspond.</Vide>}
        <ul className="liste">
          {visibles.map((m) => (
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
