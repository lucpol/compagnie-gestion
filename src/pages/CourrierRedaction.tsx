import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, dansNJours, db, formatDate, maintenant, nomContact, nouvelEchange, type Courrier, type Modele } from '../db';
import { aCompleter, genererCourrier, lienMailto } from '../lib/courrier';
import { Champ, useCompagnie, useContacts, useInstitutions, useOppositions } from '../components/ui';
import { peutSolliciter, peutSolliciterInstitution } from '../lib/rgpd';
import { useCharte } from '../lib/useCharte';
import logoM from '../assets/mauteurs-M.png';

export default function CourrierRedaction() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nouveau = id === 'nouveau';
  const num = nouveau ? undefined : Number(id);
  const navigate = useNavigate();
  const compagnie = useCompagnie();
  const institutions = useInstitutions();
  const contacts = useContacts();
  const oppositions = useOppositions();
  const modeles = useLiveQuery(() => db.modeles.toArray(), [], [] as Modele[]);
  const n = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);

  const [f, setF] = useState<Courrier | null | undefined>(undefined);
  const [touche, setTouche] = useState(false);
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (num === undefined) {
      setF({ date: aujourdhui(), statut: 'brouillon', objet: '', corps: '', modeleId: n('modele'), institutionId: n('institution'), contactId: n('contact') });
      setTouche(false);
    } else db.courriers.get(num).then((c) => { setF(c ?? null); setTouche(true); });
  }, [num]);

  const institution = institutions.find((i) => i.id === f?.institutionId);
  const contact = contacts.find((c) => c.id === f?.contactId);
  const modele = modeles.find((m) => m.id === f?.modeleId);

  // Tant que le texte n'a pas été retouché à la main, il suit le modèle et les destinataires choisis.
  useEffect(() => {
    if (!f || touche || !modele) return;
    const g = genererCourrier(modele, { compagnie, contact, institution, date: f.date });
    if (g.objet !== f.objet || g.corps !== f.corps) setF({ ...f, ...g });
  }, [f, touche, modele, compagnie, contact, institution]);

  if (f === undefined) return null;
  if (!f) return <p>Courrier introuvable. <Link to="/courriers">Retour</Link></p>;
  const set = <K extends keyof Courrier>(k: K, v: Courrier[K]) => setF({ ...f, [k]: v });
  const contactsFiltres = f.institutionId ? contacts.filter((c) => c.institutionId === f.institutionId) : contacts;
  const manquants = aCompleter(`${f.objet}\n${f.corps}`);
  const email = contact?.email || institution?.email || '';
  const verdict = contact ? peutSolliciter(contact, institution, oppositions) : institution ? peutSolliciterInstitution(institution, oppositions) : { ok: true };

  const regenerer = () => {
    if (!modele) return;
    if (touche && !confirm('Remplacer le texte actuel par celui du modèle ?')) return;
    setF({ ...f, ...genererCourrier(modele, { compagnie, contact, institution, date: f.date }) });
    setTouche(false);
  };

  const enregistrer = async (c: Courrier = f) => {
    const nid = await db.courriers.put(c);
    if (nouveau) navigate(`/courriers/${nid}`, { replace: true });
    setF({ ...c, id: nid });
    setTouche(true);
    return nid;
  };

  const flash = (t: string) => { setInfo(t); setTimeout(() => setInfo(''), 2500); };

  const copier = async () => {
    await navigator.clipboard.writeText(`${f.objet}\n\n${f.corps}`);
    flash('Copié dans le presse-papiers.');
  };

  /** Archive le courrier comme envoyé, l'ajoute à l'historique et programme une relance à 15 jours. */
  const marquerEnvoye = async (canal: 'E-mail' | 'Courrier postal') => {
    if (manquants.length && !confirm(`Il reste ${manquants.length} passage(s) entre crochets à compléter. Marquer quand même comme envoyé ?`)) return;
    const nid = await enregistrer({ ...f, statut: 'envoyé' });
    const eid = await db.transaction('rw', db.echanges, db.institutions, async () => {
      if (institution?.statut === 'À contacter') await db.institutions.update(institution.id!, { statut: 'Contacté', modifieLe: maintenant() });
      return db.echanges.add(nouvelEchange({
        date: aujourdhui(), canal, sens: 'envoyé', institutionId: f.institutionId, contactId: f.contactId,
        objet: f.objet, resume: modele ? `Courrier « ${modele.titre} »` : 'Courrier', courrierId: nid,
        prochaineAction: 'Relancer si pas de réponse', relanceLe: dansNJours(15),
      }));
    });
    navigate(`/echanges/${eid}`);
  };

  const destinataire = [
    contact ? [contact.civilite, nomContact(contact)].filter(Boolean).join(' ') : '',
    contact?.fonction, institution?.nom, institution?.adresse,
  ].filter(Boolean).join('\n');
  const charte = useCharte();
  const legal = [compagnie.siret && `SIRET ${compagnie.siret}`, compagnie.licence && `Licence ${compagnie.licence}`].filter(Boolean).join(' · ');
  const expediteur = [compagnie.signataire, compagnie.adresse, [compagnie.telephone, compagnie.email].filter(Boolean).join(' – ')].filter(Boolean).join('\n');

  return (
    <>
      <div className="entete">
        <h1>{nouveau ? 'Rédiger un courrier' : 'Courrier'}</h1>
        <span className={`badge ${f.statut === 'envoyé' ? 's-programme' : 's-a-contacter'}`}>{f.statut}</span>
      </div>
      {!verdict.ok && <div className="alerte-rgpd">⛔ Destinataire à ne pas solliciter : {verdict.raison}.</div>}

      <div className="carte">
        <div className="formulaire">
          <Champ label="Modèle">
            <select value={f.modeleId ?? ''} onChange={(e) => set('modeleId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— Page blanche —</option>
              {modeles.map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}
            </select>
          </Champ>
          <Champ label="Institution">
            <select value={f.institutionId ?? ''} onChange={(e) => setF({ ...f, institutionId: e.target.value ? Number(e.target.value) : undefined, contactId: undefined })}>
              <option value="">— Aucune —</option>
              {institutions.map((i) => <option key={i.id} value={i.id}>{i.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Destinataire">
            <select value={f.contactId ?? ''} onChange={(e) => set('contactId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— Aucun (formule neutre) —</option>
              {contactsFiltres.map((c) => <option key={c.id} value={c.id}>{nomContact(c)}{c.fonction ? ` (${c.fonction})` : ''}</option>)}
            </select>
          </Champ>
          <Champ label="Date"><input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Champ>
        </div>
        {touche && modele && <button className="petit" onClick={regenerer}>↻ Repartir du modèle</button>}
      </div>

      <div className="carte">
        {manquants.length > 0 && (
          <div className="avertissement">
            <strong>À compléter avant l'envoi ({manquants.length}) :</strong> {[...new Set(manquants)].join(' · ')}
          </div>
        )}
        <Champ label="Objet"><input value={f.objet} onChange={(e) => { set('objet', e.target.value); setTouche(true); }} /></Champ>
        <Champ label="Texte">
          <textarea className="lettre" value={f.corps} onChange={(e) => { set('corps', e.target.value); setTouche(true); }} />
        </Champ>
        <div className="actions">
          <button className="principal" onClick={() => enregistrer().then(() => flash('Enregistré.'))}>Enregistrer</button>
          <button onClick={copier}>Copier le texte</button>
          {email && <a className="bouton" href={lienMailto(email, f.objet, f.corps)}>Ouvrir dans la messagerie</a>}
          <button onClick={() => window.print()}>Imprimer / PDF</button>
          {f.statut !== 'envoyé' && <button onClick={() => marquerEnvoye('E-mail')}>✓ Envoyé par e-mail</button>}
          {f.statut !== 'envoyé' && <button onClick={() => marquerEnvoye('Courrier postal')}>✓ Envoyé par la poste</button>}
          {!nouveau && <button className="danger" onClick={async () => { if (confirm('Supprimer ce courrier ?')) { await db.courriers.delete(num!); navigate('/courriers'); } }}>Supprimer</button>}
          {info && <span className="discret">{info}</span>}
        </div>
        {!email && <p className="discret">Ajoutez un e-mail au contact ou à l'institution pour pouvoir l'ouvrir directement dans la messagerie.</p>}
      </div>

      <div className="impression">
        <div className="mx-entete"><img src={charte.logo || logoM} alt="" /><span className="mx-nom">{compagnie.nom || 'Compagnie Mauteurs'}</span></div>
        <hr className="mx-filet" />
        <div className="expediteur">{expediteur}</div>
        <div className="destinataire">{destinataire}</div>
        <div className="lieu-date">{compagnie.ville ? `${compagnie.ville}, le ` : 'Le '}{formatDate(f.date)}</div>
        <div className="objet">Objet : {f.objet}</div>
        <div className="corps">{f.corps}</div>
        {legal && <div className="mx-legal">{compagnie.nom} · {legal}</div>}
      </div>
    </>
  );
}
