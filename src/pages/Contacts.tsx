import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { nomContact } from '../db';
import { Vide, useContacts, useInstitutions } from '../components/ui';

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Contacts() {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const [choix, setChoix] = useState<Set<number>>(new Set());
  const basculer = (id: number) => setChoix((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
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
      {choix.size > 0 && (
        <div className="barre-selection">
          <strong>{choix.size} sélectionné(s)</strong>
          <button className="principal petit" onClick={() => navigate('/envoi', { state: { contactIds: [...choix] } })}>✉ Envoi groupé</button>
          <button className="petit" onClick={() => setChoix(new Set())}>Tout désélectionner</button>
        </div>
      )}
      <div className="carte">
        {liste.length > 0 && <button className="petit" onClick={() => setChoix(liste.every((c) => choix.has(c.id!)) ? new Set() : new Set(liste.map((c) => c.id!)))}>{liste.every((c) => choix.has(c.id!)) ? 'Tout désélectionner' : 'Tout sélectionner'}</button>}
        {liste.length === 0 ? <Vide>{contacts.length ? 'Aucun résultat.' : 'Aucun contact pour l\'instant.'}</Vide> : (
          <ul className="liste">
            {liste.map((c) => (
              <li key={c.id}>
                <input type="checkbox" checked={choix.has(c.id!)} onChange={() => basculer(c.id!)} aria-label="Sélectionner" />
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
