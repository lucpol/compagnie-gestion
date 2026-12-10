import { Link, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, emetteurDe, formatDate, lireFacturation, FACTURATION_DEFAUT, type Facture } from '../db';
import { Vide, useInstitutions } from '../components/ui';
import { enRetard, euros, syntheseAnnee, totaux } from '../lib/facturation';

const LIBELLES = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' } as const;

/** Onglet « Factures » : devis, factures et avoirs, avec la synthèse de l'année. */
export default function Factures() {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') ?? '';
  const annee = params.get('annee') ?? aujourdhui().slice(0, 4);
  const factures = useLiveQuery(() => db.factures.orderBy('date').reverse().toArray(), [], [] as Facture[]);
  const reglage = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const institutions = useInstitutions();
  const assujetti = (x: Facture) => emetteurDe(x, reglage).regimeTva === 'assujetti';
  const emetteur = params.get('emetteur') ?? '';
  const plusieurs = reglage.emetteurs.length > 1;
  const duEmetteur = factures.filter((f) => !emetteur || emetteurDe(f, reglage).id === emetteur);
  const s = syntheseAnnee(duEmetteur, annee, assujetti, aujourdhui());
  const annees = [...new Set([aujourdhui().slice(0, 4), ...factures.map((f) => f.date.slice(0, 4))])].sort().reverse();
  const liste = duEmetteur.filter((f) => (!type || f.type === type) && f.date.startsWith(annee));
  const maj = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };

  return (
    <>
      <div className="entete">
        <h1>Devis et factures</h1>
        <div className="actions">
          <Link className="bouton" to="/factures/nouvelle?type=devis">+ Devis</Link>
          <Link className="bouton principal" to="/factures/nouvelle?type=facture">+ Facture</Link>
        </div>
      </div>
      <div className="tuiles">
        <div className="tuile"><span>Facturé en {annee}{plusieurs && !emetteur ? ' (tous émetteurs)' : ''}</span><strong>{euros(s.facture)}</strong></div>
        <div className="tuile"><span>Encaissé</span><strong>{euros(s.encaisse)}</strong></div>
        <div className="tuile"><span>À encaisser</span><strong>{euros(s.aEncaisser)}</strong></div>
        <div className={`tuile${s.enRetard.length ? ' alerte' : ''}`}><span>En retard de paiement</span><strong>{s.enRetard.length}</strong></div>
      </div>
      <div className="filtres">
        <select value={type} onChange={(e) => maj('type', e.target.value)}>
          <option value="">Devis, factures et avoirs</option>
          <option value="devis">Devis</option><option value="facture">Factures</option><option value="avoir">Avoirs</option>
        </select>
        {plusieurs && <select value={emetteur} onChange={(e) => maj('emetteur', e.target.value)}><option value="">Tous les émetteurs</option>{reglage.emetteurs.map((x) => <option key={x.id} value={x.id}>{x.nom || '(sans nom)'}</option>)}</select>}
        <select value={annee} onChange={(e) => maj('annee', e.target.value)}>{annees.map((a) => <option key={a}>{a}</option>)}</select>
      </div>
      <div className="carte">
        {liste.length === 0 ? <Vide>Aucun document pour {annee}. Pensez à renseigner la facturation (TVA, IBAN) dans les Réglages.</Vide> : (
          <ul className="liste">
            {liste.map((f) => {
              const i = institutions.find((x) => x.id === f.institutionId);
              return (
                <li key={f.id}>
                  <Link className="ligne" to={`/factures/${f.id}`}>
                    <div className="titre">{LIBELLES[f.type]} {f.numero || '(brouillon)'} · {f.objet || 'Sans objet'}</div>
                    <div className="discret">{formatDate(f.date)} · {i?.nom ?? (f.client ?? '').split('\n')[0]}{plusieurs && ` · ${emetteurDe(f, reglage).nom}`}{f.echeance && f.type === 'facture' && f.statut === 'Émise' && ` · échéance ${formatDate(f.echeance)}`}</div>
                  </Link>
                  <strong className="montant">{euros(totaux(f.lignes, assujetti(f)).ttc)}</strong>
                  <span className={`badge${enRetard(f, aujourdhui()) ? ' s-refuse' : f.statut === 'Payée' || f.statut === 'Accepté' ? ' s-programme' : ''}`}>{enRetard(f, aujourdhui()) ? 'En retard' : f.statut}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
