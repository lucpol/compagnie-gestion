import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, STATUTS_APPEL, type Appel, type Piece } from '../db';
import { joursRestants } from '../lib/agenda';
import { appelDepuisRepere, calendrier, type LigneCalendrier } from '../lib/aides';
import { RAPPEL_AIDES_JOURS, RELEVE_LE, REPERES_AIDES, type PieceVisee, type RepereAide } from '../data/aides-2027';
import { Vide } from '../components/ui';

const CLOS = ['Accepté', 'Refusé', 'Abandonné'];

export function Echeance({ a }: { a: Pick<Appel, 'dateLimite' | 'statut' | 'rappelJours' | 'aConfirmer'> }) {
  if (!a.dateLimite) return <span className="discret">sans date limite</span>;
  const j = joursRestants(a.dateLimite, aujourdhui());
  const ouvert = !['Déposé', ...CLOS].includes(a.statut);
  return (
    <span className={ouvert && j <= (a.rappelJours || RAPPEL_AIDES_JOURS) ? 'retard' : ''}>
      limite {formatDate(a.dateLimite)}{a.aConfirmer && ' (à confirmer)'}{ouvert && (j < 0 ? ' (dépassée)' : j === 0 ? " (aujourd'hui)" : ` (J-${j})`)}
    </span>
  );
}

export default function Financements() {
  const [params, setParams] = useSearchParams();
  const vue = params.get('vue') === 'calendrier' ? 'calendrier' : 'suivi';
  const appels = useLiveQuery(() => db.appels.toArray(), [], [] as Appel[]);
  const pieces = useLiveQuery(() => db.pieces.toArray(), [], [] as Piece[]);

  return (
    <>
      <div className="entete">
        <h1>Financements</h1>
        <Link className="bouton principal" to="/financements/nouveau">+ Appel ou subvention</Link>
      </div>
      <div className="onglets" role="group" aria-label="Présentation" style={{ marginBottom: '.8rem' }}>
        <button className={vue === 'suivi' ? 'actif' : ''} onClick={() => setParams({})}>Mes dossiers</button>
        <button className={vue === 'calendrier' ? 'actif' : ''} onClick={() => setParams({ vue: 'calendrier' })}>Calendrier des aides</button>
      </div>
      {vue === 'suivi' ? <Suivi appels={appels} /> : <Calendrier appels={appels} pieces={pieces} />}
    </>
  );
}

function Suivi({ appels }: { appels: Appel[] }) {
  const [filtre, setFiltre] = useState('ouverts');
  const liste = appels
    .filter((a) => filtre === 'tous' || (filtre === 'ouverts' ? !CLOS.includes(a.statut) : a.statut === filtre))
    .sort((a, b) => (a.dateLimite || '9').localeCompare(b.dateLimite || '9'));
  return (
    <>
      <p className="discret">Appels à projets, subventions, résidences, aides à l'écriture : leur date limite apparaît dans l'agenda, et la cloche prévient avant (6 semaines par défaut). Chaque dossier a son « dossier prérempli » à partir des fiches de l'outil.</p>
      <div className="filtres">
        <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
          <option value="ouverts">En cours (repérés, en préparation, déposés)</option>
          <option value="tous">Tous</option>
          {STATUTS_APPEL.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="carte">
        {liste.length === 0 ? <Vide>Aucun financement suivi. Le <Link to="/financements?vue=calendrier">calendrier des aides</Link> en propose pour Mauteurs.</Vide> : (
          <ul className="liste">
            {liste.map((a) => (
              <li key={a.id}>
                <Link className="ligne" to={`/financements/${a.id}`}>
                  <div className="titre">{a.titre}</div>
                  <div className="discret">{[a.type, a.organisme, a.montant].filter(Boolean).join(' · ')} · <Echeance a={a} /></div>
                </Link>
                <span className={`badge ${a.statut === 'Accepté' ? 's-programme' : a.statut === 'Refusé' ? 's-refuse' : a.statut === 'Déposé' ? 's-interesse' : 's-a-contacter'}`}>{a.statut}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

const PIECES_VISEES: PieceVisee[] = ['Moustiques', "Je rêvais d'un autre monde", 'Nouvelle création'];

function Calendrier({ appels, pieces }: { appels: Appel[]; pieces: Piece[] }) {
  const auj = aujourdhui();
  const [piece, setPiece] = useState<PieceVisee | ''>('');
  const [passees, setPassees] = useState(false);
  const { hash } = useLocation();
  const mois = calendrier(REPERES_AIDES, appels, auj, { piece, passees, pieces });
  const aSuivre = mois.flatMap((m) => m.lignes).filter((l) => !l.appel && l.repere && !l.passee);

  // Lien de la cloche : faire défiler jusqu'au repère.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash]);

  const suivre = async (r: RepereAide) => { await db.appels.put(appelDepuisRepere(r, pieces)); };
  const toutSuivre = async () => {
    if (!confirm(`Suivre les ${aSuivre.length} appels affichés ? Chacun devient un dossier, rappelé 6 semaines avant sa date limite.`)) return;
    await db.appels.bulkPut(aSuivre.map((l) => appelDepuisRepere(l.repere!, pieces)));
  };

  return (
    <>
      <p className="discret">
        Les dates limites utiles à Mauteurs (DRAC, Région, Ville de Paris, Culture et Santé, ARTCENA, Beaumarchais-SACD, Off d'Avignon, départements…), relevées le {formatDate(RELEVE_LE)} sur les sites des organismes.
        Une date « à confirmer » est estimée d'après l'édition précédente. « Suivre » crée le dossier : la cloche le rappelle {RAPPEL_AIDES_JOURS / 7} semaines avant, et la fiche prépare le dossier prérempli.
      </p>
      <div className="filtres">
        <select value={piece} onChange={(e) => setPiece(e.target.value as PieceVisee | '')} aria-label="Pièce">
          <option value="">Toutes les pièces</option>
          {PIECES_VISEES.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      <div className="actions" style={{ alignItems: 'center', marginBottom: '.8rem' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '.35rem' }}><input type="checkbox" style={{ width: 'auto' }} checked={passees} onChange={(e) => setPassees(e.target.checked)} /> Montrer les dates passées</label>
        {aSuivre.length > 1 && <button className="petit" onClick={toutSuivre}>Suivre les {aSuivre.length} appels affichés</button>}
      </div>
      {mois.length === 0 && <div className="carte"><Vide>Aucune date limite pour ce choix.</Vide></div>}
      {mois.map((m) => (
        <div className="carte" key={m.mois || 'sans-date'}>
          <h2 style={{ marginTop: 0 }}>{m.libelle}</h2>
          <ul className="liste">
            {m.lignes.map((l) => <LigneAide key={l.cle} l={l} auj={auj} suivre={suivre} />)}
          </ul>
        </div>
      ))}
    </>
  );
}

function LigneAide({ l, auj, suivre }: { l: LigneCalendrier; auj: string; suivre: (r: RepereAide) => void }) {
  const j = l.date ? joursRestants(l.date, auj) : null;
  const proche = j != null && j >= 0 && j <= RAPPEL_AIDES_JOURS;
  const quand = !l.date ? 'date à trouver' : `${formatDate(l.date)}${l.aConfirmer ? ' (à confirmer)' : ''}${j != null && j >= 0 ? ` · J-${j}` : ' · passée'}`;
  return (
    <li id={l.repere?.cle} style={{ alignItems: 'flex-start' }}>
      <div className="ligne" style={{ flex: 1 }}>
        <div className="titre">{l.appel ? <Link to={`/financements/${l.appel.id}`}>{l.titre}</Link> : l.titre}</div>
        <div className="discret"><span className={proche ? 'retard' : ''}>{quand}</span> · {l.organisme}{l.montant && ` · ${l.montant}`}</div>
        {l.pourMauteurs && <div style={{ marginTop: '.2rem' }}>{l.pourMauteurs}</div>}
        <div style={{ marginTop: '.2rem' }}>
          {l.pieces.map((p) => <span key={p} className="tag">{p}</span>)}
          {l.repere && <a className="discret" href={l.repere.source} target="_blank" rel="noreferrer">source ↗</a>}
        </div>
      </div>
      {l.appel
        ? <Link className="bouton petit" to={`/financements/${l.appel.id}`}>Suivi · {l.appel.statut}</Link>
        : l.repere && !l.passee && <button className="petit principal" onClick={() => suivre(l.repere!)}>Suivre</button>}
    </li>
  );
}
