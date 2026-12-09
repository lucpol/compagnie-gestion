import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, CIVILITES, db, formatDate, maintenant, nomContact, nouveauContact, ORIGINE_RECONSTITUEE, ORIGINES_EMAIL, type Civilite, type Contact, type OrigineEmail, type VerifReconstitution } from '../db';
import { Champ, Vide, useInstitutions, useOppositions } from '../components/ui';
import { LIEN_CNIL, opposition, peutSolliciter } from '../lib/rgpd';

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

  const oppositions = useOppositions();
  const echanges = useLiveQuery(async () => (num ? (await db.echanges.where('contactId').equals(num).sortBy('date')).reverse() : []), [num], []);

  if (f === undefined) return null;
  if (!f) return <p>Contact introuvable. <Link to="/contacts">Retour</Link></p>;
  const set = <K extends keyof Contact>(k: K, v: Contact[K]) => { setF({ ...f, [k]: v }); setModifie(true); };

  const verif: VerifReconstitution = f.verifReconstitution ?? { presenceEnLigne: false, pasDeRestriction: false, justification: '', valideLe: '' };
  const setVerif = (v: Partial<VerifReconstitution>) => set('verifReconstitution', { ...verif, ...v });
  const institution = institutions.find((i) => i.id === f.institutionId);
  const opp = opposition(f.email, oppositions);
  const verdict = peutSolliciter(f, institution, oppositions);

  const inscrireOpposition = async () => {
    if (!f.email.trim()) { alert("Ce contact n'a pas d'adresse e-mail."); return; }
    const motif = prompt(`Inscrire ${f.email} sur la liste d'opposition permanente.\nMotif ou mot de la personne (facultatif) :`, 'A demandé à ne plus être sollicité(e)');
    if (motif === null) return;
    await db.oppositions.add({ valeur: f.email.trim().toLowerCase(), nom: nomContact(f), date: aujourdhui(), canal: 'E-mail', motif });
    if (num && confirm("C'est noté : plus aucun envoi vers cette adresse.\nEffacer aussi la fiche de ce contact (recommandé si elle ne sert plus) ?")) {
      await db.transaction('rw', db.contacts, db.echanges, db.courriers, async () => {
        await db.echanges.where('contactId').equals(num).modify({ contactId: undefined });
        await db.courriers.where('contactId').equals(num).modify({ contactId: undefined });
        await db.contacts.delete(num);
      });
      navigate('/contacts');
    }
  };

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
      {opp && <div className="alerte-rgpd">⛔ Sur la liste d'opposition depuis le {formatDate(opp.date)}{opp.motif ? ` (${opp.motif})` : ''} : ne plus solliciter cette personne.</div>}
      {!opp && !verdict.ok && <div className="avertissement">Exclu des envois : {verdict.raison}.</div>}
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
        <h3>Données personnelles (RGPD)</h3>
        <div className="formulaire">
          <Champ label="Origine de l'adresse e-mail">
            <select value={f.origineEmail ?? ''} onChange={(e) => set('origineEmail', e.target.value as OrigineEmail)}>
              <option value="">— Non renseignée —</option>
              {ORIGINES_EMAIL.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Champ>
          <Champ label="Date de collecte"><input type="date" value={f.collecteLe ?? ''} onChange={(e) => set('collecteLe', e.target.value)} /></Champ>
          <Champ label="Source (où l'avez-vous trouvée ?)" large><input value={f.sourceDonnees ?? ''} placeholder="https://… page équipe du théâtre, carte de visite au festival d'Avignon…" onChange={(e) => set('sourceDonnees', e.target.value)} /></Champ>
        </div>
        {f.origineEmail === ORIGINE_RECONSTITUEE && (
          <div className="encadre-rgpd">
            <p><strong>Adresse reconstituée : vérification au cas par cas</strong> (<a href={LIEN_CNIL} target="_blank" rel="noreferrer">règles de la CNIL</a>). Tant qu'elle n'est pas faite, ce contact est exclu des envois.</p>
            {institution?.formulaireSeul && <p className="retard">La structure n'affiche qu'un formulaire de contact : la personne ne peut pas raisonnablement s'attendre à être écrite sur une adresse reconstituée. Passez par le formulaire.</p>}
            <label className="coche"><input type="checkbox" checked={verif.presenceEnLigne} onChange={(e) => setVerif({ presenceEnLigne: e.target.checked })} /> La personne a une présence professionnelle visible (fonction affichée sur le site, annuaire, réseau pro).</label>
            <label className="coche"><input type="checkbox" checked={verif.pasDeRestriction} onChange={(e) => setVerif({ pasDeRestriction: e.target.checked })} /> La structure n'a pris aucune mesure pour limiter les contacts (pas de formulaire seul, adresses non masquées).</label>
            <Champ label="Pourquoi cette personne ? (lien entre sa fonction et votre démarche)" large>
              <input value={verif.justification} placeholder="Programmatrice théâtre de la scène nationale, en charge du jeune public…" onChange={(e) => setVerif({ justification: e.target.value })} />
            </Champ>
            <button className="petit" disabled={!verif.presenceEnLigne || !verif.pasDeRestriction || !verif.justification.trim()} onClick={() => setVerif({ valideLe: aujourdhui() })}>
              {verif.valideLe ? `✓ Vérifiée le ${formatDate(verif.valideLe)}, revalider` : 'Valider la vérification'}
            </button>
            <p className="discret">Sans premier contact sous 90 jours, l'adresse devra être effacée (page RGPD).</p>
          </div>
        )}
        <div className="actions">
          <button className="principal" onClick={enregistrer} disabled={!modifie && !nouveau}>Enregistrer</button>
          {f.institutionId && <Link className="bouton" to={`/institutions/${f.institutionId}`}>Voir l'institution</Link>}
          {!nouveau && <Link className="bouton" to={`/courriers/nouveau?contact=${num}${f.institutionId ? `&institution=${f.institutionId}` : ''}`}>✉ Rédiger</Link>}
          {!nouveau && <Link className="bouton" to={`/echanges/nouveau?contact=${num}${f.institutionId ? `&institution=${f.institutionId}` : ''}`}>+ Échange</Link>}
          {f.telephone && <a className="bouton" href={`tel:${f.telephone}`}>Appeler</a>}
          {!nouveau && !opp && f.email && <button onClick={inscrireOpposition}>⛔ Ne plus solliciter</button>}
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
