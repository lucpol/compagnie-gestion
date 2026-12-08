import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CIVILITES, db, formatDate, maintenant, nomContact, nouveauContact, type Civilite, type Contact } from '../db';
import { Champ, Vide, useInstitutions } from '../components/ui';

export default function ContactFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nouveau = id === 'nouveau';
  const num = nouveau ? undefined : Number(id);
  const navigate = useNavigate();
  const institutions = useInstitutions();
  const initial = () => nouveauContact({ institutionId: params.get('institution') ? Number(params.get('institution')) : undefined });
  const [f, setF] = useState<Contact | null | undefined>(nouveau ? initial() : undefined);
  const [modifie, setModifie] = useState(false);

  useEffect(() => {
    if (num === undefined) { setF(initial()); return; }
    db.contacts.get(num).then((c) => { setF(c ?? null); setModifie(false); });
  }, [num]);

  const echanges = useLiveQuery(async () => (num ? (await db.echanges.where('contactId').equals(num).sortBy('date')).reverse() : []), [num], []);

  if (f === undefined) return null;
  if (!f) return <p>Contact introuvable. <Link to="/contacts">Retour</Link></p>;
  const set = <K extends keyof Contact>(k: K, v: Contact[K]) => { setF({ ...f, [k]: v }); setModifie(true); };

  const enregistrer = async () => {
    if (!f.nom.trim() && !f.prenom.trim()) { alert('Indiquez au moins un nom ou un prénom.'); return; }
    const nid = await db.contacts.put({ ...f, modifieLe: maintenant() });
    setModifie(false);
    if (nouveau) navigate(`/contacts/${nid}`, { replace: true });
    else setF({ ...f, id: nid });
  };

  const supprimer = async () => {
    if (!num || !confirm(`Supprimer ${nomContact(f)} ? Ses échanges sont conservés.`)) return;
    await db.transaction('rw', db.contacts, db.echanges, db.courriers, async () => {
      await db.echanges.where('contactId').equals(num).modify({ contactId: undefined });
      await db.courriers.where('contactId').equals(num).modify({ contactId: undefined });
      await db.contacts.delete(num);
    });
    navigate('/contacts');
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouveau contact' : nomContact(f)}</h1></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Civilité (pour les formules des courriers)">
            <select value={f.civilite} onChange={(e) => set('civilite', e.target.value as Civilite)}>
              {CIVILITES.map((c) => <option key={c} value={c}>{c || '—'}</option>)}
            </select>
          </Champ>
          <Champ label="Prénom"><input value={f.prenom} onChange={(e) => set('prenom', e.target.value)} /></Champ>
          <Champ label="Nom"><input value={f.nom} onChange={(e) => set('nom', e.target.value)} /></Champ>
          <Champ label="Fonction"><input value={f.fonction} placeholder="Directrice, programmateur…" onChange={(e) => set('fonction', e.target.value)} /></Champ>
          <Champ label="Institution">
            <select value={f.institutionId ?? ''} onChange={(e) => set('institutionId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— Aucune —</option>
              {institutions.map((i) => <option key={i.id} value={i.id}>{i.nom}</option>)}
            </select>
          </Champ>
          <Champ label="E-mail"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Champ>
          <Champ label="Téléphone"><input type="tel" value={f.telephone} onChange={(e) => set('telephone', e.target.value)} /></Champ>
          <Champ label="Notes" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer} disabled={!modifie && !nouveau}>Enregistrer</button>
          {f.institutionId && <Link className="bouton" to={`/institutions/${f.institutionId}`}>Voir l'institution</Link>}
          {!nouveau && <Link className="bouton" to={`/courriers/nouveau?contact=${num}${f.institutionId ? `&institution=${f.institutionId}` : ''}`}>✉ Rédiger</Link>}
          {!nouveau && <Link className="bouton" to={`/echanges/nouveau?contact=${num}${f.institutionId ? `&institution=${f.institutionId}` : ''}`}>+ Échange</Link>}
          {f.telephone && <a className="bouton" href={`tel:${f.telephone}`}>Appeler</a>}
          {!nouveau && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
      </div>
      {!nouveau && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Échanges avec ce contact</h2>
          {echanges.length === 0 ? <Vide>Aucun échange.</Vide> : (
            <ul className="liste">
              {echanges.map((e) => (
                <li key={e.id}><Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{formatDate(e.date)} · {e.objet || e.canal}</div>
                  <div className="discret">{e.canal} {e.sens}</div>
                </Link></li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
