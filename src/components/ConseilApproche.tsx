import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { aujourdhui, db, formatDate, nomContact, type Contact, type Echange, type Institution } from '../db';
import { useCompagnie, usePieces } from './ui';

export interface Conseil {
  piece: string; pourquoi: string; angle: string; cible: string; moment: string; financements: string[];
  prochaineEtape: string; objetMail: string; mail: string; aVerifier: string[];
}

/** Ce qui part chez Claude : la fiche, ses contacts (sans e-mail ni téléphone), l'historique, les pièces, la compagnie. */
export function donneesConseil(i: Institution, contacts: Contact[], echanges: Echange[], pieces: ReturnType<typeof usePieces>, compagnie: ReturnType<typeof useCompagnie>) {
  return {
    institution: { nom: i.nom, type: i.type, ville: i.ville, departement: i.departement || i.codeDepartement, region: i.region, statut: i.statut, siteWeb: i.siteWeb, etiquettes: i.tags, notes: i.notes },
    contacts: contacts.map((c) => ({ nom: nomContact(c), civilite: c.civilite, fonction: c.fonction })),
    echanges: echanges.slice(0, 30).map((e) => ({ date: e.date, canal: e.canal, sens: e.sens, objet: e.objet, resume: e.resume, prochaineAction: e.prochaineAction })),
    pieces: pieces.filter((p) => p.statut !== 'Archivée').map((p) => ({ titre: p.titre, genre: p.genre, public: p.public, dureeMinutes: p.dureeMinutes, nbInterpretes: p.nbInterpretes, distribution: p.distribution, resume: p.resume, ficheTechnique: p.ficheTechnique, notes: p.notes, lienDossier: p.lienDossier })),
    compagnie: { nom: compagnie.nom, signataire: compagnie.signataire, fonction: compagnie.fonctionSignataire, email: compagnie.email, telephone: compagnie.telephone, siteWeb: compagnie.siteWeb },
  };
}

export default function ConseilApproche({ institution, contacts, echanges, ajouterNote }: {
  institution: Institution; contacts: Contact[]; echanges: Echange[]; ajouterNote: (t: string) => void;
}) {
  const pieces = usePieces();
  const compagnie = useCompagnie();
  const naviguer = useNavigate();
  const [consigne, setConsigne] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const [c, setC] = useState<Conseil | null>(null);

  const demander = async () => {
    setAttente(true); setErreur('');
    try {
      const rep = await fetch('api/conseil', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...donneesConseil(institution, contacts, echanges, pieces, compagnie), consigne }),
      });
      const r = await rep.json().catch(() => ({}));
      if (!rep.ok) throw new Error(r.erreur ?? `Erreur ${rep.status}`);
      setC(r.conseil);
    } catch (x) { setErreur((x as Error).message); } finally { setAttente(false); }
  };

  const brouillon = async () => {
    if (!c) return;
    const id = await db.courriers.add({ date: aujourdhui(), institutionId: institution.id, objet: c.objetMail, corps: c.mail, statut: 'brouillon' });
    naviguer(`/courriers/${id}`);
  };

  const noter = () => c && ajouterNote(`Conseil d'approche (${formatDate(aujourdhui())}) : proposer « ${c.piece} ». Angle : ${c.angle} Cible : ${c.cible} Moment : ${c.moment} Prochaine étape : ${c.prochaineEtape}`);

  return (
    <div className="carte">
      <h2 style={{ marginTop: 0 }}>Conseil d'approche</h2>
      <p className="discret">Claude lit cette fiche, ses contacts (noms et fonctions), l'historique des échanges et vos pièces, et propose une approche sur mesure avec un brouillon de mail. Rien n'est envoyé : vous relisez tout.</p>
      <div className="actions" style={{ alignItems: 'stretch' }}>
        <input style={{ flex: 1, minWidth: 220 }} value={consigne} onChange={(e) => setConsigne(e.target.value)} placeholder="Précision facultative (ex. : viser la saison 2027-2028, proposer aussi l'atelier)" />
        <button className="principal" onClick={demander} disabled={attente}>{attente ? 'Réflexion…' : c ? 'Proposer une autre approche' : 'Proposer une approche'}</button>
      </div>
      {erreur && <div className="avertissement">{erreur}</div>}
      {c && (
        <div style={{ marginTop: '1rem' }}>
          <h3 style={{ margin: '0 0 .3rem' }}>Proposer « {c.piece} »</h3>
          <p>{c.pourquoi}</p>
          <dl className="conseil">
            <dt>Angle</dt><dd>{c.angle}</dd>
            <dt>Qui contacter</dt><dd>{c.cible}</dd>
            <dt>Quand</dt><dd>{c.moment}</dd>
            {c.financements.length > 0 && <><dt>Financements à évoquer</dt><dd>{c.financements.join(' · ')}</dd></>}
            <dt>Prochaine étape</dt><dd>{c.prochaineEtape}</dd>
          </dl>
          {c.aVerifier.length > 0 && <div className="avertissement">À vérifier avant d'envoyer : {c.aVerifier.join(' ; ')}</div>}
          <details style={{ marginTop: '.6rem' }} open>
            <summary>Brouillon de mail : {c.objetMail}</summary>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{c.mail}</pre>
          </details>
          <div className="actions">
            <button className="principal" onClick={brouillon}>Ouvrir le brouillon dans Courriers</button>
            <button onClick={noter}>Ajouter aux notes de la fiche</button>
          </div>
        </div>
      )}
    </div>
  );
}
