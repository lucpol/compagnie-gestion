import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { nomContact } from '../db';
import { Vide, useContacts, useInstitutions } from '../components/ui';

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Contacts() {
  const [q, setQ] = useState('');
  const contacts = useContacts();
  const institutions = useInstitutions();
  const inst = (id?: number) => institutions.find((i) => i.id === id);

  const liste = useMemo(() => {
    const r = sansAccents(q);
    return contacts.filter((c) => !r || sansAccents([c.prenom, c.nom, c.fonction, c.email, inst(c.institutionId)?.nom ?? ''].join(' ')).includes(r));
  }, [contacts, institutions, q]);

  return (
    <>
      <div className="entete">
        <h1>Contacts</h1>
        <Link className="bouton principal" to="/contacts/nouveau">+ Nouveau contact</Link>
      </div>
      <div className="filtres">
        <input type="search" placeholder="Rechercher (nom, fonction, institution…)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="carte">
        {liste.length === 0 ? <Vide>{contacts.length ? 'Aucun résultat.' : 'Aucun contact pour l\'instant.'}</Vide> : (
          <ul className="liste">
            {liste.map((c) => (
              <li key={c.id}>
                <Link className="ligne" to={`/contacts/${c.id}`}>
                  <div className="titre">{nomContact(c) || '(sans nom)'}</div>
                  <div className="discret">{[c.fonction, inst(c.institutionId)?.nom, c.email].filter(Boolean).join(' · ')}</div>
                </Link>
                {c.telephone && <a className="bouton petit" href={`tel:${c.telephone}`}>☎</a>}
                {c.email && <Link className="bouton petit" to={`/courriers/nouveau?contact=${c.id}${c.institutionId ? `&institution=${c.institutionId}` : ''}`}>✉</Link>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
