import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, lireCompagnie, maintenant, nomContact, type Analyse, type Compagnie, type Contact, type Echange, type Institution, type Piece } from '../db';
import { utilisateurMemorise } from '../lib/compte';
import { versInteret } from '../lib/interet';
import { useCompagnie, usePieces } from './ui';

export type Conseil = Pick<Analyse, 'score' | 'scores' | 'raisonScore' | 'piece' | 'pourquoi' | 'angle' | 'cible' | 'moment' | 'financements' | 'prochaineEtape' | 'objetMail' | 'mail' | 'aVerifier'>;

/** Note d'intérêt : pastille colorée (forte, moyenne, faible). */
export function NoteInteret({ score, grand }: { score?: number; grand?: boolean }) {
  if (score == null) return null;
  const niveau = score >= 70 ? 'forte' : score >= 40 ? 'moyenne' : 'faible';
  return <span className={`note-interet ${niveau}${grand ? ' grand' : ''}`} title={`Probabilité d'intérêt : ${score}/100`}>{score}<small>/100</small></span>;
}

/** Notes de chaque pièce, côte à côte. */
export function NotesParPiece({ scores }: { scores: { piece: string; score: number }[] }) {
  return (
    <div className="notes-pieces">
      {scores.map((x) => <span key={x.piece}><NoteInteret score={x.score} /> {x.piece}</span>)}
    </div>
  );
}

export const dateHeure = (iso: string) => `${formatDate(iso)} à ${new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

/** Affichage d'un conseil (fiche institution, onglet Cibles). */
export function AffichageConseil({ c, institutionId, actions = true, ajouterNote }: { c: Conseil; institutionId?: number; actions?: boolean; ajouterNote?: (t: string) => void }) {
  const naviguer = useNavigate();
  const brouillon = async () => {
    const id = await db.courriers.add({ date: aujourdhui(), institutionId, objet: c.objetMail, corps: c.mail, statut: 'brouillon' });
    naviguer(`/courriers/${id}`);
  };
  return (
    <div>
      <div className="entete" style={{ marginBottom: '.3rem', justifyContent: 'flex-start', gap: '.8rem' }}>
        <NoteInteret score={c.score} grand />
        <h3 style={{ margin: 0 }}>Proposer « {c.piece} »</h3>
      </div>
      {(c.scores?.length ?? 0) > 0 && <NotesParPiece scores={c.scores!} />}
      {c.raisonScore && <p className="discret" style={{ marginTop: 0 }}>Intérêt : {c.raisonScore}</p>}
      <p>{c.pourquoi}</p>
      <dl className="conseil">
        <dt>Angle</dt><dd>{c.angle}</dd>
        <dt>Qui contacter</dt><dd>{c.cible}</dd>
        <dt>Quand</dt><dd>{c.moment}</dd>
        {c.financements.length > 0 && <><dt>Financements à évoquer</dt><dd>{c.financements.join(' · ')}</dd></>}
        <dt>Prochaine étape</dt><dd>{c.prochaineEtape}</dd>
      </dl>
      {c.aVerifier.length > 0 && <div className="avertissement">À vérifier avant d'envoyer : {c.aVerifier.join(' ; ')}</div>}
      <details style={{ marginTop: '.6rem' }} open={actions}>
        <summary>Brouillon de mail : {c.objetMail}</summary>
        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{c.mail}</pre>
      </details>
      {actions && (
        <div className="actions">
          <button className="principal" onClick={brouillon}>Ouvrir le brouillon dans Courriers</button>
          {ajouterNote && <button onClick={() => ajouterNote(`Conseil d'approche (${formatDate(aujourdhui())}) : proposer « ${c.piece} ». Angle : ${c.angle} Cible : ${c.cible} Moment : ${c.moment} Prochaine étape : ${c.prochaineEtape}`)}>Ajouter aux notes de la fiche</button>}
        </div>
      )}
    </div>
  );
}

/** Ce qui part chez Claude : la fiche, ses contacts (sans e-mail ni téléphone), l'historique, les pièces, la compagnie. */
export function donneesConseil(i: Institution, contacts: Contact[], echanges: Echange[], pieces: Piece[], compagnie: Compagnie) {
  return {
    institution: { nom: i.nom, type: i.type, ville: i.ville, departement: i.departement || i.codeDepartement, region: i.region, statut: i.statut, siteWeb: i.siteWeb, etiquettes: i.tags, notes: i.notes },
    contacts: contacts.map((c) => ({ nom: nomContact(c), civilite: c.civilite, fonction: c.fonction })),
    echanges: echanges.slice(0, 30).map((e) => ({ date: e.date, canal: e.canal, sens: e.sens, objet: e.objet, resume: e.resume, prochaineAction: e.prochaineAction })),
    pieces: pieces.filter((p) => p.statut !== 'Archivée').map((p) => ({ titre: p.titre, genre: p.genre, public: p.public, dureeMinutes: p.dureeMinutes, nbInterpretes: p.nbInterpretes, distribution: p.distribution, resume: p.resume, ficheTechnique: p.ficheTechnique, notes: p.notes, lienDossier: p.lienDossier })),
    compagnie: { nom: compagnie.nom, signataire: compagnie.signataire, fonction: compagnie.fonctionSignataire, email: compagnie.email, telephone: compagnie.telephone, siteWeb: compagnie.siteWeb },
  };
}

/** Demande un conseil à Claude pour cette institution et l'enregistre ; retourne l'identifiant de l'analyse. */
export async function analyser(institution: Institution, consigne = '', donnees?: { contacts: Contact[]; echanges: Echange[]; pieces: Piece[]; compagnie: Compagnie }): Promise<number> {
  const id = institution.id!;
  const d = donnees ?? {
    contacts: await db.contacts.where('institutionId').equals(id).toArray(),
    echanges: (await db.echanges.where('institutionId').equals(id).sortBy('date')).reverse(),
    pieces: await db.pieces.toArray(),
    compagnie: await lireCompagnie(),
  };
  const rep = await fetch('api/conseil', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...donneesConseil(institution, d.contacts, d.echanges, d.pieces, d.compagnie), consigne }),
  });
  const r = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(r.erreur ?? `Erreur ${rep.status}`);
  const c = r.conseil as Conseil;
  // Chaque conseil est gardé : historique sur la fiche et dans l'onglet Cibles ; sa note devient la note d'intérêt de la fiche.
  const interet = versInteret(c.scores, c.raisonScore);
  if (interet) await db.institutions.update(id, { interet });
  return db.analyses.add({
    institutionId: id, date: maintenant(), consigne: consigne.trim(), par: utilisateurMemorise()?.identifiant ?? '',
    score: interet?.score, scores: interet?.parPiece, raisonScore: c.raisonScore ?? '',
    piece: c.piece, pourquoi: c.pourquoi, angle: c.angle, cible: c.cible, moment: c.moment, financements: c.financements ?? [],
    prochaineEtape: c.prochaineEtape, objetMail: c.objetMail, mail: c.mail, aVerifier: c.aVerifier ?? [],
  });
}

/** Bas de fiche : circonstance particulière à prendre en compte, puis « Proposer » ou « Refaire l'approche ». */
export function FormulaireApproche({ consigne, setConsigne, onLancer, attente, existe, erreur }: {
  consigne: string; setConsigne: (v: string) => void; onLancer: () => void; attente: boolean; existe: boolean; erreur: string;
}) {
  return (
    <div className="formulaire-approche">
      <label className="champ large">
        <span>Circonstance particulière à prendre en compte (facultatif)</span>
        <textarea rows={2} value={consigne} onChange={(e) => setConsigne(e.target.value)}
          placeholder="Ex. : nouvelle directrice depuis septembre ; ils ont vu la pièce à Avignon ; budget serré cette année ; proposer aussi l'atelier…" />
      </label>
      {erreur && <div className="avertissement">{erreur}</div>}
      <div className="actions">
        <button className="principal" onClick={onLancer} disabled={attente}>{attente ? 'Réflexion…' : existe ? 'Refaire l\'approche' : 'Proposer une approche'}</button>
      </div>
    </div>
  );
}

export default function ConseilApproche({ institution, contacts, echanges, ajouterNote }: {
  institution: Institution; contacts: Contact[]; echanges: Echange[]; ajouterNote: (t: string) => void;
}) {
  const pieces = usePieces();
  const compagnie = useCompagnie();
  const [consigne, setConsigne] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const historique = useLiveQuery(async () => (institution.id == null ? [] : (await db.analyses.where('institutionId').equals(institution.id).sortBy('date')).reverse()), [institution.id], [] as Analyse[]);
  const [choisie, setChoisie] = useState<number>();
  useEffect(() => setChoisie(undefined), [institution.id]);
  const affichee = historique.find((a) => a.id === choisie) ?? historique[0];

  const demander = async () => {
    setAttente(true); setErreur('');
    try {
      const id = await analyser(institution, consigne, { contacts, echanges, pieces, compagnie });
      setChoisie(id);
    } catch (x) { setErreur((x as Error).message); } finally { setAttente(false); }
  };

  return (
    <div className="carte">
      <h2 style={{ marginTop: 0 }}>Conseil d'approche</h2>
      <p className="discret">Claude lit cette fiche, ses contacts (noms et fonctions), l'historique des échanges et vos pièces, et propose une approche sur mesure avec un brouillon de mail. Rien n'est envoyé : vous relisez tout. Chaque approche est gardée (onglet Cibles).</p>
      {historique.length > 1 && (
        <div className="actions" style={{ marginTop: '.6rem' }}>
          <span className="discret" style={{ alignSelf: 'center' }}>{historique.length} conseils :</span>
          <select style={{ width: 'auto' }} value={affichee?.id} onChange={(e) => setChoisie(Number(e.target.value))}>
            {historique.map((a) => <option key={a.id} value={a.id}>{dateHeure(a.date)} · {a.score != null ? `${a.score}/100 · ` : ''}{a.piece}{a.consigne && ` · « ${a.consigne.slice(0, 40)} »`}</option>)}
          </select>
        </div>
      )}
      {affichee && (
        <div style={{ marginTop: '1rem' }}>
          <p className="discret" style={{ margin: '0 0 .4rem' }}>Conseil du {dateHeure(affichee.date)}{affichee.par && ` (${affichee.par})`}{affichee.consigne && ` · précision : « ${affichee.consigne} »`}</p>
          <AffichageConseil c={affichee} institutionId={institution.id} ajouterNote={ajouterNote} />
        </div>
      )}
      <FormulaireApproche consigne={consigne} setConsigne={setConsigne} onLancer={demander} attente={attente} existe={!!affichee} erreur={erreur} />
    </div>
  );
}
