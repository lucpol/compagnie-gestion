import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, dansNJours, db, formatDate, maintenant, nomContact, nouvelEchange, type Analyse, type Demande } from '../db';
import { Champ, Vide } from '../components/ui';
import { citation, construireFiche, definitionFicheRdv, PAR_MARCHE } from '../lib/rendezVous';

/** Fiche « préparer le rendez-vous » : le lieu, ses interlocuteurs, l'histoire avec la compagnie et l'argument qui lui parle. */
export default function RendezVous() {
  const { id } = useParams();
  const num = Number(id);
  const fiche = useLiveQuery(async () => {
    const institution = await db.institutions.get(num);
    if (!institution) return null;
    const contacts = await db.contacts.where('institutionId').equals(num).toArray();
    const ids = contacts.map((c) => c.id!);
    const parContact = <T extends { institutionId?: number; contactId?: number }>(x: T) => x.institutionId === num || (x.contactId != null && ids.includes(x.contactId));
    const emails = [institution.email, ...contacts.map((c) => c.email)].filter(Boolean).map((e) => e.toLowerCase());
    return construireFiche({
      institution, contacts,
      pieces: await db.pieces.toArray(),
      pistes: await db.pistes.where('institutionId').equals(num).toArray(),
      analyses: await db.analyses.where('institutionId').equals(num).toArray() as Analyse[],
      echanges: (await db.echanges.toArray()).filter(parContact),
      courriers: (await db.courriers.toArray()).filter(parContact),
      evenements: await db.evenements.where('institutionId').equals(num).toArray(),
      factures: await db.factures.where('institutionId').equals(num).toArray(),
      demandes: (await db.demandes.toArray()).filter((d: Demande) => d.institutionId === num || (d.email && emails.includes(d.email.toLowerCase()))),
    });
  }, [num]);
  const [pdf, setPdf] = useState(false);

  if (fiche === undefined) return null;
  if (!fiche) return <p>Institution introuvable. <Link to="/institutions">Retour</Link></p>;
  const i = fiche.institution;
  const m = PAR_MARCHE[fiche.marche];
  const p = fiche.choix.piece;

  const telecharger = async () => {
    setPdf(true);
    try {
      const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
      pdfMake.addVirtualFileSystem(vfs);
      const nom = i.nom.toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûùüÿœ]+/gi, '-').replace(/^-|-$/g, '');
      await pdfMake.createPdf(definitionFicheRdv(fiche, `édité le ${formatDate(aujourdhui())}`)).download(`rendez-vous-${nom}.pdf`);
    } finally { setPdf(false); }
  };

  return (
    <>
      <div className="entete">
        <div>
          <p className="discret" style={{ margin: 0 }}>Préparer le rendez-vous</p>
          <h1 style={{ marginTop: 0 }}>{i.nom}</h1>
        </div>
        <div className="actions">
          <button onClick={telecharger} disabled={pdf}>{pdf ? 'PDF en cours…' : 'Télécharger en PDF'}</button>
          <Link className="bouton" to={`/institutions/${i.id}`}>Fiche de l'institution</Link>
        </div>
      </div>
      <p className="discret">{[i.type, [i.ville, i.codeDepartement || i.departement].filter(Boolean).join(' '), `marché « ${fiche.marche} »`, i.statut].filter(Boolean).join(' · ')}</p>

      <div className="grille-2">
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Le lieu</h2>
          <ul className="liste-simple">
            {i.adresse && <li>{i.adresse}</li>}
            {i.telephone && <li>Téléphone : <a href={`tel:${i.telephone}`}>{i.telephone}</a></li>}
            {i.email && <li>E-mail : <a href={`mailto:${i.email}`}>{i.email}</a></li>}
            {i.siteWeb && <li>Site : <a href={i.siteWeb.startsWith('http') ? i.siteWeb : `https://${i.siteWeb}`} target="_blank" rel="noreferrer">{i.siteWeb}</a></li>}
            {i.notes && <li className="discret" style={{ whiteSpace: 'pre-line' }}>{i.notes}</li>}
          </ul>
          <h3>Interlocuteurs</h3>
          {fiche.contacts.length === 0 ? <p className="discret">Aucun contact enregistré. <Link to={`/contacts/nouveau?institution=${i.id}`}>Ajouter la personne qui décide</Link>.</p> : (
            <ul className="liste-simple">
              {fiche.contacts.map((c) => (
                <li key={c.id}><Link to={`/contacts/${c.id}`}><strong>{nomContact(c) || 'Sans nom'}</strong></Link>{c.fonction && `, ${c.fonction}`}
                  {c.telephone && <> · <a href={`tel:${c.telephone}`}>{c.telephone}</a></>}{c.email && <> · {c.email}</>}
                  {fiche.piste?.contactId === c.id && <span className="tag" style={{ marginLeft: '.4rem' }}>décide</span>}</li>
              ))}
            </ul>
          )}
          <h3>Ce que l'on sait de leur programmation</h3>
          <ul className="liste-simple">
            {fiche.dejaAccueilli.map((t) => <li key={t}>La ville figure parmi les lieux qui ont déjà accueilli « {t} ».</li>)}
            {fiche.analyse && <li>{fiche.analyse.pourquoi} <span className="discret">(analyse du {formatDate(fiche.analyse.date)})</span></li>}
            {fiche.analyse?.moment && <li>Bon moment pour les solliciter : {fiche.analyse.moment}</li>}
            {fiche.analyse?.aVerifier?.map((v) => <li key={v} className="discret">À vérifier : {v}</li>)}
            <li className="discret">
              {i.siteWeb ? 'Regardez leur saison en cours sur leur site avant l\'appel.' : 'Leur saison n\'est pas dans l\'outil : cherchez-la avant l\'appel.'}
              {!fiche.analyse && <> Le <Link to={`/institutions/${i.id}`}>conseil d'approche</Link> de la fiche peut en dire plus.</>}
            </li>
          </ul>
        </div>

        <div className="carte">
          <h2 style={{ marginTop: 0 }}>{p ? <>La pièce à proposer : <Link to={`/catalogue/${p.id}`}>{p.titre}</Link></> : 'La pièce à proposer'}</h2>
          {!p ? <Vide>Ajoutez les pièces au <Link to="/catalogue">catalogue</Link>.</Vide> : (
            <>
              <p className="discret" style={{ marginTop: 0 }}>Choisie car {fiche.choix.raison}.{fiche.autres.length > 0 && ` Autre pièce possible : ${fiche.autres.map((x) => x.titre).join(', ')}.`}</p>
              {p.accroche && <p><em>{p.accroche}</em></p>}
              {fiche.arguments.length > 0 && (
                <ul className="liste-simple">{fiche.arguments.map((a) => <li key={a.titre + a.texte}>{a.titre && <strong>{a.titre}. </strong>}{a.texte}</li>)}</ul>
              )}
              {fiche.prolongement && <p><strong>Prolongement : </strong>{fiche.prolongement}</p>}
              {fiche.citations.map((c) => <p key={c} className="discret" style={{ margin: '.2rem 0' }}><em>{citation(c)}</em></p>)}
              <p><strong>Formule : </strong>{fiche.formule}{fiche.prix ? ` · prix catalogue proposé : ${fiche.prix.toLocaleString('fr-FR')} € (à valider)` : ''}</p>
              {fiche.analyse?.angle && <p><strong>Angle conseillé : </strong>{fiche.analyse.angle}</p>}
            </>
          )}
          <h3>Questions à poser</h3>
          <ul className="liste-simple">{m.questions.map((q) => <li key={q}>{q}</li>)}</ul>
          <h3>Financements à évoquer</h3>
          <ul className="liste-simple">{[...(fiche.analyse?.financements ?? []), ...m.financements].map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      </div>

      <div className="carte">
        <div className="entete"><h2 style={{ margin: 0 }}>Historique avec la compagnie</h2>
          {fiche.piste && <Link className="bouton petit" to={`/ventes/${fiche.piste.id}`}>Piste : {fiche.piste.etape}</Link>}</div>
        {fiche.historique.length === 0 ? <Vide>Premier contact : aucun échange enregistré.</Vide> : (
          <ul className="liste">
            {fiche.historique.map((h, k) => (
              <li key={k}><Link className="ligne" to={h.lien}><div className="titre">{formatDate(h.date)} · {h.genre}</div>{h.texte && <div className="discret">{h.texte}</div>}</Link></li>
            ))}
          </ul>
        )}
      </div>

      <CompteRendu institutionId={i.id!} contacts={fiche.contacts.map((c) => ({ id: c.id!, nom: nomContact(c) }))} pisteId={fiche.piste?.id} />
    </>
  );
}

/** Après l'appel : noter ce qui s'est dit, en un échange (il arrête les relances) et la prochaine étape sur la piste. */
function CompteRendu({ institutionId, contacts, pisteId }: { institutionId: number; contacts: { id: number; nom: string }[]; pisteId?: number }) {
  const [resume, setResume] = useState('');
  const [suite, setSuite] = useState('');
  const [le, setLe] = useState(dansNJours(7));
  const [contactId, setContactId] = useState<number | undefined>(contacts[0]?.id);
  const [canal, setCanal] = useState<'Téléphone' | 'Rendez-vous'>('Téléphone');
  const [fait, setFait] = useState(false);

  const enregistrer = async () => {
    await db.transaction('rw', [db.echanges, db.pistes, db.institutions], async () => {
      const ouverts = await db.echanges.where('institutionId').equals(institutionId).filter((e) => !!e.relanceLe && !e.relanceFaite).toArray();
      for (const e of ouverts) await db.echanges.update(e.id!, { relanceFaite: true });
      await db.echanges.add(nouvelEchange({
        canal, sens: 'reçu', institutionId, contactId, objet: canal === 'Téléphone' ? 'Appel' : 'Rendez-vous', resume, prochaineAction: suite, relanceLe: suite ? le : '',
      }));
      if (pisteId) await db.pistes.update(pisteId, { prochaineAction: suite, prochaineActionLe: suite ? le : '', modifieLe: maintenant() });
      const i = await db.institutions.get(institutionId);
      if (i && ['À contacter', 'Contacté'].includes(i.statut)) await db.institutions.update(institutionId, { statut: 'En discussion', modifieLe: maintenant() });
    });
    setResume(''); setSuite(''); setFait(true);
  };

  return (
    <div className="carte">
      <h2 style={{ marginTop: 0 }}>Après l'appel : le compte rendu</h2>
      <div className="formulaire">
        <Champ label="Comment">
          <select value={canal} onChange={(e) => setCanal(e.target.value as typeof canal)}><option>Téléphone</option><option>Rendez-vous</option></select>
        </Champ>
        <Champ label="Avec">
          <select value={contactId ?? ''} onChange={(e) => setContactId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">—</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
          </select>
        </Champ>
        <Champ label="Ce qui s'est dit (budget, période, public, qui décide…)" large><textarea value={resume} onChange={(e) => { setResume(e.target.value); setFait(false); }} /></Champ>
        <Champ label="Prochaine étape"><input value={suite} placeholder="Envoyer le devis, rappeler en janvier…" onChange={(e) => setSuite(e.target.value)} /></Champ>
        <Champ label="Le"><input type="date" value={le} onChange={(e) => setLe(e.target.value)} /></Champ>
      </div>
      <div className="actions">
        <button className="principal" disabled={!resume.trim()} onClick={enregistrer}>Enregistrer le compte rendu</button>
        {fait && <span className="discret">Enregistré dans l'historique{pisteId ? ' et sur la piste' : ''}.</span>}
      </div>
    </div>
  );
}
