import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, dansNJours, db, formatDate, nomContact, type Modele } from '../db';
import { useCompagnie, Vide } from '../components/ui';
import { lienMailto } from '../lib/courrier';
import {
  chargerRelances, clore, CLE_REGLAGES, noterRelanceEnvoyee, preparerRelance, RELANCES_DEFAUT, reporter, type ReglagesRelances, type RelanceAuto,
} from '../lib/relances';

/** Relances automatiques : chaque envoi resté sans réponse reçoit un brouillon de relance prêt à partir. */
export default function Relances() {
  const auj = aujourdhui();
  const relances = useLiveQuery(() => chargerRelances(db, auj), [auj]);
  const reglages = useLiveQuery(async () => ({ ...RELANCES_DEFAUT, ...(((await db.reglages.get(CLE_REGLAGES))?.valeur as Partial<ReglagesRelances>) ?? {}) }), [], RELANCES_DEFAUT);
  const modeles = useLiveQuery(() => db.modeles.toArray(), [], [] as Modele[]);
  const compagnie = useCompagnie();

  const changerDelai = (delaiJours: number) => db.reglages.put({ cle: CLE_REGLAGES, valeur: { ...reglages, delaiJours } });

  if (!relances) return null;
  const pretes = relances.filter((r) => !r.aClore);
  const aClore = relances.filter((r) => r.aClore);

  return (
    <>
      <div className="entete"><h1>Relances</h1></div>
      <p className="discret">
        Quand une institution n'a pas répondu {reglages.delaiJours} jours après un envoi (ou à la date de relance prévue), l'outil prépare la relance
        avec le modèle qui convient : vague 1 ou 2, devis en attente, intérêt déjà exprimé, ou simple envoi du dossier.
        Après {reglages.maxRelances} relances sans réponse, il propose de mettre la piste en veille. Relisez toujours le texte avant de l'envoyer.
      </p>
      <div className="filtres">
        <label className="discret">Relancer après&nbsp;
          <select value={reglages.delaiJours} onChange={(e) => changerDelai(Number(e.target.value))}>
            {[7, 10, 14, 21].map((n) => <option key={n} value={n}>{n} jours sans réponse</option>)}
          </select>
        </label>
      </div>

      {pretes.length === 0 ? <Vide>Aucune relance à faire. Toutes les institutions contactées ont répondu ou ont encore le temps de le faire.</Vide>
        : pretes.map((r) => <CarteRelance key={`${r.institution.id}.${r.rang}`} rel={r} modeles={modeles} compagnie={compagnie} reglages={reglages} />)}

      {aClore.length > 0 && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Sans réponse après le dernier message</h2>
          <p className="discret">Le dernier message est parti il y a plus de {reglages.delaiJours} jours. Mettre en veille ne supprime rien : la piste passe « Perdue ou en veille » et l'institution « En sommeil », prête pour un autre projet.</p>
          <ul className="liste">
            {aClore.map((r) => (
              <li key={r.institution.id}>
                <div className="ligne" style={{ display: 'flex', justifyContent: 'space-between', gap: '.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <div>
                    <Link className="titre" to={`/institutions/${r.institution.id}`}>{r.institution.nom}</Link>
                    <div className="discret">{r.serie.length} envois depuis le {formatDate(r.premierEnvoi)} · dernier il y a {r.joursSansReponse} jours</div>
                  </div>
                  <div className="actions">
                    <button className="petit" onClick={() => clore(db, r)}>Mettre en veille</button>
                    <button className="petit" onClick={() => reporter(db, r.institution.id!, dansNJours(30))}>Revoir dans 30 jours</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function CarteRelance({ rel, modeles, compagnie, reglages }: { rel: RelanceAuto; modeles: Modele[]; compagnie: Parameters<typeof preparerRelance>[2]; reglages: ReglagesRelances }) {
  const navigate = useNavigate();
  const brouillon = preparerRelance(rel, modeles, compagnie);
  const [texte, setTexte] = useState<{ objet: string; corps: string } | null>(null);
  const t = texte ?? brouillon;
  const [ouverte, setOuverte] = useState(false);
  const auj = aujourdhui();
  const derniere = rel.rang >= reglages.maxRelances;
  const i = rel.institution;

  /** Garde le texte dans Courriers (pour le retoucher, l'imprimer ou l'archiver). */
  const versCourrier = async (statut: 'brouillon' | 'envoyé') => db.courriers.add({
    date: auj, statut, modeleId: brouillon.modele?.id, institutionId: i.id, contactId: rel.contact?.id, objet: t.objet, corps: t.corps,
  });
  const envoyee = async () => {
    const cid = await versCourrier('envoyé');
    await noterRelanceEnvoyee(db, rel, t.objet, auj, cid, reglages);
  };

  return (
    <div className="carte">
      <div className="entete" style={{ marginBottom: '.3rem' }}>
        <h2 style={{ margin: 0 }}><Link to={`/institutions/${i.id}`}>{i.nom}</Link></h2>
        <span className={`badge ${rel.due < auj ? 's-refuse' : 's-a-contacter'}`}>{derniere ? 'Dernier message' : `Relance ${rel.rang}`}</span>
      </div>
      <p className="discret" style={{ margin: '0 0 .6rem' }}>
        {[nomContact(rel.contact) && `${nomContact(rel.contact)}${rel.contact?.fonction ? ` (${rel.contact.fonction})` : ''}`, i.ville, rel.pieceTitre].filter(Boolean).join(' · ')}
        <br />
        {rel.serie.length > 1 ? `${rel.serie.length} envois sans réponse, le premier le ${formatDate(rel.premierEnvoi)}` : `Envoi du ${formatDate(rel.premierEnvoi)} (« ${rel.serie[0].objet || 'sans objet'} »)`}
        {` · ${rel.joursSansReponse} jours sans réponse`}{rel.prevue ? ` · relance prévue le ${formatDate(rel.due)}` : ''}
        <br />Ton choisi : {rel.ton}{brouillon.modele ? ` (modèle « ${brouillon.modele.titre} »)` : ''}
      </p>
      {rel.bloque && <div className="alerte-rgpd">⛔ Ne pas écrire à cette adresse : {rel.bloque}.</div>}
      {!rel.email && !rel.bloque && <div className="avertissement">Aucune adresse e-mail sur la fiche : ajoutez un contact ou relancez par téléphone.</div>}

      {ouverte ? (
        <div className="formulaire">
          <label className="champ large"><span>Objet</span><input value={t.objet} onChange={(e) => setTexte({ ...t, objet: e.target.value })} /></label>
          <label className="champ large"><span>Message</span><textarea rows={12} value={t.corps} onChange={(e) => setTexte({ ...t, corps: e.target.value })} /></label>
          {/\[[^\]\n]{2,80}\]/.test(t.corps + t.objet) && <p className="discret">Les passages [entre crochets] sont à compléter avant l'envoi.</p>}
        </div>
      ) : (
        <p style={{ whiteSpace: 'pre-line', margin: '.2rem 0 .6rem' }}><strong>{t.objet}</strong><br /><span className="discret">{t.corps.split('\n').filter(Boolean).slice(1, 3).join(' ').slice(0, 220)}…</span></p>
      )}

      <div className="actions">
        <button onClick={() => setOuverte(!ouverte)}>{ouverte ? 'Replier' : 'Lire et modifier'}</button>
        {rel.email && !rel.bloque && <a className="bouton principal" href={lienMailto(rel.email, t.objet, t.corps)}>Ouvrir dans la messagerie</a>}
        {!rel.bloque && <button onClick={envoyee} title="À cliquer une fois le message parti : l'échange est noté et la relance suivante programmée">Noter comme envoyée</button>}
        <button onClick={async () => navigate(`/courriers/${await versCourrier('brouillon')}`)}>Garder en brouillon</button>
        <button onClick={() => reporter(db, i.id!, dansNJours(7))}>Reporter d'une semaine</button>
        <Link className="bouton" to={`/institutions/${i.id}/rendez-vous`}>Préparer l'appel</Link>
      </div>
    </div>
  );
}
