import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, STATUTS, type Echange, type Liste, type Statut } from '../db';
import { BadgeStatut, Vide, useContacts, useInstitutions } from '../components/ui';
import Graphique from '../components/Graphique';
import { svgBarres } from '../lib/graphiques';
import { bilan, ETAPES, institutionsDeListe, noterRelance, noterReponse, RELANCES, suivre, type Etape, type SuiviInstitution } from '../lib/demarchage';

const LIBELLES: Record<Etape, string> = {
  'à envoyer': 'Pas encore envoyé', envoyé: 'Envoyé, en attente', 'relance 1': `Relance 1 à faire (J+${RELANCES[0]})`,
  'relance 2': `Relance 2 à faire (J+${RELANCES[1]})`, 'sans réponse': 'Sans réponse après 2 relances', répondu: 'A répondu',
};

/** Suivi d'une vague de démarchage : qui a reçu le mail, qui a répondu, qui relancer aujourd'hui. */
export default function Demarchage() {
  const [params, setParams] = useSearchParams();
  const institutions = useInstitutions();
  const contacts = useContacts();
  const listes = useLiveQuery(() => db.listes.toArray(), [], [] as Liste[]);
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const [etape, setEtape] = useState<Etape | ''>('');
  const [reponse, setReponse] = useState<{ s: SuiviInstitution; statut: Statut; resume: string } | null>(null);
  const auj = aujourdhui();
  const listeId = Number(params.get('liste')) || listes[0]?.id;
  const liste = listes.find((l) => l.id === listeId);

  const suivis = useMemo(() => {
    if (!liste) return [];
    return institutionsDeListe(liste, institutions, contacts).map((i) => suivre(i, echanges, auj, liste.debutVague ?? ''))
      .sort((a, b) => ETAPES.indexOf(b.etape) - ETAPES.indexOf(a.etape) || (a.relanceDue || '9').localeCompare(b.relanceDue || '9') || a.institution.nom.localeCompare(b.institution.nom, 'fr'));
  }, [liste, institutions, contacts, echanges, auj]);
  const b = bilan(suivis);
  const ordre: Etape[] = ['relance 1', 'relance 2', 'envoyé', 'à envoyer', 'répondu', 'sans réponse'];
  const visibles = suivis.filter((s) => !etape || s.etape === etape).sort((a, c) => ordre.indexOf(a.etape) - ordre.indexOf(c.etape));

  // Relances dues dans toutes les vagues.
  const aRelancerPartout = useMemo(() => {
    const vus = new Set<number>();
    return listes.flatMap((l) => institutionsDeListe(l, institutions, contacts).map((i) => ({ l, s: suivre(i, echanges, auj, l.debutVague ?? '') })))
      .filter(({ s }) => (s.etape === 'relance 1' || s.etape === 'relance 2') && !vus.has(s.institution.id!) && vus.add(s.institution.id!));
  }, [listes, institutions, contacts, echanges, auj]);

  if (!listes.length) return <><div className="entete"><h1>Suivi du démarchage</h1></div><Vide>Créez d'abord une liste de diffusion (onglet Listes) : chaque liste envoyée devient une vague à suivre ici.</Vide></>;

  return (
    <>
      <div className="entete">
        <h1>Suivi du démarchage</h1>
        <div className="actions">
          <select style={{ width: 'auto' }} value={listeId} onChange={(e) => setParams({ liste: e.target.value })}>
            {listes.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
          {liste && (
            <label className="coche" title="Les envois antérieurs ne comptent pas dans cette vague">
              <span>Début de la vague</span>
              <input type="date" style={{ width: 'auto' }} value={liste.debutVague ?? ''} onChange={(e) => db.listes.update(liste.id!, { debutVague: e.target.value })} />
            </label>
          )}
          {liste && <Link className="bouton" to="/envoi" state={{ institutionIds: liste.institutionIds, contactIds: liste.contactIds }}>Envoyer à la liste</Link>}
        </div>
      </div>

      <div className="tuiles">
        <div className="tuile"><span>Destinataires</span><strong>{b.destinataires}</strong></div>
        <div className="tuile"><span>Envoyés</span><strong>{b.envoyes}</strong></div>
        <div className="tuile"><span>Réponses</span><strong>{b.reponses}</strong><small className="discret">{b.tauxReponse == null ? '—' : `${b.tauxReponse} % des envois`}</small></div>
        <div className="tuile"><span>Intéressés</span><strong>{b.interesses}</strong></div>
        <div className="tuile"><span>Programmés</span><strong>{b.programmes}</strong></div>
        <div className={`tuile${b.relancesAFaire ? ' alerte' : ''}`}><span>Relances à faire</span><strong>{b.relancesAFaire}</strong></div>
      </div>

      <div className="grille-2">
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Où en est la vague</h2>
          <Graphique svg={svgBarres(b.parEtape.map((x) => ({ libelle: LIBELLES[x.libelle], valeur: x.valeur })))} titre="Répartition par étape" />
          <p className="discret">Relances automatiques : J+{RELANCES[0]} puis J+{RELANCES[1]} après le premier envoi. Les rappels apparaissent aussi dans l'agenda. Les ouvertures de mail ne sont pas mesurables : les envois partent de votre messagerie.</p>
        </div>
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>À relancer aujourd'hui, toutes vagues ({aRelancerPartout.length})</h2>
          {aRelancerPartout.length === 0 ? <p className="discret">Aucune relance en attente.</p> : (
            <ul className="liste">
              {aRelancerPartout.slice(0, 12).map(({ l, s }) => (
                <li key={`${l.id}-${s.institution.id}`}>
                  <Link className="ligne" to={`/institutions/${s.institution.id}`}>
                    <div className="titre">{s.institution.nom}</div>
                    <div className="discret">{l.nom} · {LIBELLES[s.etape]} depuis le {formatDate(s.relanceDue)}</div>
                  </Link>
                  <button className="petit" onClick={() => noterRelance(db, s, auj)}>✓ Relancé</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>Institutions de la vague ({visibles.length})</h2>
          <select style={{ width: 'auto' }} value={etape} onChange={(e) => setEtape(e.target.value as Etape | '')}>
            <option value="">Toutes les étapes</option>
            {ETAPES.map((x) => <option key={x} value={x}>{LIBELLES[x]}</option>)}
          </select>
        </div>
        {visibles.length === 0 ? <Vide>Aucune institution à cette étape.</Vide> : (
          <ul className="liste">
            {visibles.map((s) => (
              <li key={s.institution.id}>
                <Link className="ligne" to={`/institutions/${s.institution.id}`}>
                  <div className="titre">{s.institution.nom}</div>
                  <div className="discret">
                    {[s.institution.ville, s.premierEnvoi ? `envoyé le ${formatDate(s.premierEnvoi)}` : 'pas encore envoyé',
                      s.relancesFaites ? `${s.relancesFaites} relance${s.relancesFaites > 1 ? 's' : ''}` : '',
                      s.reponse ? `réponse le ${formatDate(s.reponse.date)}` : '',
                      s.relanceDue && s.etape === 'envoyé' ? `relance prévue le ${formatDate(s.relanceDue)}` : ''].filter(Boolean).join(' · ')}
                  </div>
                </Link>
                <span className={`tag etape-${s.etape.replace(/\s/g, '-')}${s.enRetard ? ' en-retard' : ''}`}>{LIBELLES[s.etape]}</span>
                <BadgeStatut statut={s.institution.statut} />
                {(s.etape === 'relance 1' || s.etape === 'relance 2' || s.etape === 'envoyé') && <button className="petit" onClick={() => noterRelance(db, s, auj)}>✓ Relancé</button>}
                {s.premierEnvoi && s.etape !== 'répondu' && <button className="petit" onClick={() => setReponse({ s, statut: 'En discussion', resume: '' })}>Réponse reçue</button>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {reponse && (
        <div className="fond-modal" onClick={() => setReponse(null)}>
          <div className="carte modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Réponse de {reponse.s.institution.nom}</h3>
            <label className="champ"><span>Nouveau statut</span>
              <select value={reponse.statut} onChange={(e) => setReponse({ ...reponse, statut: e.target.value as Statut })}>
                {STATUTS.filter((x) => x !== 'À contacter' && x !== 'Contacté').map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>
            <label className="champ large"><span>Ce qu'ils ont répondu</span>
              <textarea rows={3} value={reponse.resume} onChange={(e) => setReponse({ ...reponse, resume: e.target.value })} placeholder="Ex. : intéressés pour une date en avril, rappeler la chargée des publics…" />
            </label>
            <div className="actions">
              <button className="principal" onClick={async () => { await noterReponse(db, reponse.s, reponse.statut, reponse.resume, auj); setReponse(null); }}>Enregistrer</button>
              <button onClick={() => setReponse(null)}>Annuler</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
