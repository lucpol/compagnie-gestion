import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, emetteurDe, FACTURATION_DEFAUT, formatDate, lireFacturation, type Facture } from '../db';
import { Vide, useCompagnie } from '../components/ui';
import { useNotifications } from '../components/Cloche';
import { roleDe } from '../lib/actions';
import { chargerRelances } from '../lib/relances';
import {
  actionsDeLaSemaine, bilanMensuel, chiffrePrevu, datesSignees, decisionsEnAttente, nomMois, pourquoiPrioritaire, semaine, type SourcesBilan,
} from '../lib/tableauBord';

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const moisCourt = (m: string) => { const [a, mm] = m.split('-').map(Number); return new Date(a, mm - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
const jourCourt = (iso: string) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };

/** Le tableau de bord de Benjamin : une seule page à lire le lundi matin. */
export default function TableauBord() {
  const auj = aujourdhui();
  const compagnie = useCompagnie();
  const sources = useLiveQuery(async (): Promise<SourcesBilan> => ({
    pistes: await db.pistes.toArray(), evenements: await db.evenements.toArray(), actions: await db.actions.toArray(),
    demandes: await db.demandes.toArray(), factures: await db.factures.toArray(),
    institutions: (await db.institutions.toArray()).map((i) => ({ id: i.id, nom: i.nom, ville: i.ville })),
    pieces: (await db.pieces.toArray()).map((p) => ({ id: p.id, titre: p.titre })),
    echanges: await db.echanges.toArray(), appels: await db.appels.toArray(), obligations: await db.obligations.toArray(),
    relancesPretes: (await chargerRelances(db, auj)).filter((r) => !r.aClore && !r.bloque).length,
  }), [auj]);
  const facturation = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const assujetti = (f: Facture) => emetteurDe(f, facturation).regimeTva === 'assujetti';
  const { toutes: alertes } = useNotifications();

  // Bilan : le mois dernier par défaut (le mois en cours dès le 25).
  const moisDefaut = Number(auj.slice(8, 10)) >= 25 ? auj.slice(0, 7) : precedent(auj.slice(0, 7));
  const [mois, setMois] = useState(moisDefaut);
  const [pdf, setPdf] = useState(false);
  const choixMois = useMemo(() => Array.from({ length: 13 }, (_, k) => decaler(auj.slice(0, 7), -k)), [auj]);

  if (!sources) return null;
  const { lundi, dimanche } = semaine(auj);
  const dates = datesSignees(sources, auj);
  const chiffre = chiffrePrevu(sources.pistes, sources.factures, auj, assujetti);
  const decisions = decisionsEnAttente(sources, auj);
  const cinq = actionsDeLaSemaine(sources.actions, auj);
  const bilan = bilanMensuel(sources, mois, auj, assujetti);

  const telecharger = async () => {
    setPdf(true);
    try {
      const [{ default: pdfMake }, { preparerCharte }, { definitionBilan }] = await Promise.all([
        import('pdfmake/build/pdfmake'), import('../lib/policesPdf'), import('../lib/bilanPdf'),
      ]);
      const { logo } = await preparerCharte(pdfMake);
      await pdfMake.createPdf(definitionBilan(bilan, { logo, structure: compagnie.nom, edition: `édité le ${formatDate(auj)}` })).download(`Bilan-${mois}-Mauteurs.pdf`);
    } finally { setPdf(false); }
  };

  return (
    <>
      <div className="entete">
        <div>
          <h1 style={{ marginBottom: 0 }}>Tableau de bord du lundi</h1>
          <p className="discret" style={{ margin: 0 }}>Semaine du {formatDate(lundi).replace(/ \d{4}$/, '')} au {formatDate(dimanche)} · pour Benjamin Oppert, PDG</p>
        </div>
        <div className="actions">
          <button onClick={() => window.print()}>Imprimer</button>
        </div>
      </div>

      <div className="tuiles">
        <div className="tuile"><span>Dates signées, saison {dates.saison}</span><strong>{dates.nbSaison}{dates.objectifSaison ? ` / ${dates.objectifSaison}` : ''}</strong><small className="discret">{dates.nbDates} au total, objectif du plan : {dates.objectifTotal}</small></div>
        <div className="tuile"><span>Chiffre signé</span><strong>{eur(chiffre.signe)}</strong><small className="discret">cessions des dates signées</small></div>
        <div className="tuile"><span>Chiffre prévu</span><strong>{eur(chiffre.prevu)}</strong><small className="discret">signé + {eur(chiffre.pondere)} probables sur {eur(chiffre.enJeu)} en jeu</small></div>
        <div className="tuile"><span>Encaissé en {auj.slice(0, 4)}</span><strong>{eur(chiffre.annee.encaisse)}</strong><small className="discret">{eur(chiffre.annee.aEncaisser)} à encaisser</small></div>
        <div className={`tuile${decisions.some((d) => d.urgente) ? ' alerte' : ''}`}><span>Vous attendent</span><strong>{decisions.length}</strong><small className="discret">décisions et actions</small></div>
      </div>

      <div className="grille-2">
        <div className="carte">
          <div className="entete"><h2 style={{ margin: 0 }}>Ce qui vous attend</h2><Link className="bouton petit" to="/actions?role=pdg">Vos actions</Link></div>
          {decisions.length === 0 ? <Vide>Aucune décision en attente. Rien à trancher cette semaine.</Vide> : (
            <ul className="liste">
              {decisions.slice(0, 10).map((d) => (
                <li key={d.cle}>
                  <Link className="ligne" to={d.lien}>
                    <div className="titre">{d.urgente && <span className="retard">● </span>}{d.titre}</div>
                    <div className="discret">{[d.detail, d.avant && `avant le ${formatDate(d.avant)}`].filter(Boolean).join(' · ')}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {decisions.length > 10 && <p className="discret">Et {decisions.length - 10} de plus.</p>}
        </div>

        <div className="carte">
          <div className="entete"><h2 style={{ margin: 0 }}>Les 5 actions de la semaine</h2><Link className="bouton petit" to="/actions">Suivi des actions</Link></div>
          {cinq.length === 0 ? <Vide>Aucune action ouverte dans l'équipe.</Vide> : (
            <ol className="liste">
              {cinq.map((a) => (
                <li key={a.id}>
                  <Link className="ligne" to={`/actions/${a.id}`}>
                    <div className="titre">{a.titre}</div>
                    <div className="discret">{roleDe(a.role).court} · {a.etat}{pourquoiPrioritaire(a, auj) && <> · <span className={pourquoiPrioritaire(a, auj) === 'en retard' ? 'retard' : ''}>{pourquoiPrioritaire(a, auj)}</span></>}{a.echeance && ` · pour le ${formatDate(a.echeance)}`}</div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="grille-2">
        <div className="carte">
          <div className="entete"><h2 style={{ margin: 0 }}>Dates signées à venir</h2><Link className="bouton petit" to="/ventes">Ventes</Link></div>
          {dates.signeesSemaine.length > 0 && <p className="avertissement" style={{ marginTop: 0 }}>Signé depuis lundi : {dates.signeesSemaine.map((d) => d.institution).join(', ')}.</p>}
          {dates.aVenir.length === 0 ? <Vide>Aucune date signée à venir pour l'instant.</Vide> : (
            <ul className="liste">
              {dates.aVenir.slice(0, 8).map((d) => (
                <li key={d.piste.id}>
                  <Link className="ligne" to={`/ventes/${d.piste.id}`}>
                    <div className="titre">{d.institution}</div>
                    <div className="discret">{[d.mois ? moisCourt(d.mois) : 'mois à préciser', d.piece, `${d.piste.nbDates} date${d.piste.nbDates > 1 ? 's' : ''}`, d.piste.montant ? eur(Number(d.piste.montant) || 0) : ''].filter(Boolean).join(' · ')}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="carte">
          <div className="entete"><h2 style={{ margin: 0 }}>Le chiffre des trois prochains mois</h2></div>
          <table className="tableau">
            <thead><tr><th>Mois</th><th style={{ textAlign: 'right' }}>Dates probables</th><th style={{ textAlign: 'right' }}>Chiffre probable</th><th style={{ textAlign: 'right' }}>Objectif</th></tr></thead>
            <tbody>
              {chiffre.troisMois.map((p) => (
                <tr key={p.mois}>
                  <td>{moisCourt(p.mois)}</td>
                  <td style={{ textAlign: 'right' }}>{p.datesPonderees.toLocaleString('fr-FR')}{p.datesAssurees ? ` (${p.datesAssurees} signées)` : ''}</td>
                  <td style={{ textAlign: 'right' }}>{eur(p.montantPondere)}</td>
                  <td className="discret" style={{ textAlign: 'right' }}>{p.objectifJouees == null ? '—' : `${p.objectifJouees} jouées`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="discret">Chaque piste compte pour sa chance de signer : 50 % pour une option posée, 70 % pour un devis envoyé, 100 % une fois signée.</p>
        </div>
      </div>

      <div className="carte">
        <div className="entete"><h2 style={{ margin: 0 }}>Relances et alertes</h2><Link className="bouton petit" to="/relances">Relances</Link></div>
        {alertes.length === 0 ? <Vide>Rien à signaler. Tout est à jour.</Vide> : (
          <ul className="liste">
            {alertes.slice(0, 10).map((n) => (
              <li key={n.cle}>
                <Link className="ligne" to={n.lien}>
                  <div className="titre">{n.urgente && <span className="retard">● </span>}{n.titre}</div>
                  {n.detail && <div className="discret">{n.detail}</div>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>Bilan mensuel</h2>
          <div className="actions" style={{ display: 'flex', gap: '.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select value={mois} onChange={(e) => setMois(e.target.value)} aria-label="Mois du bilan" style={{ width: 'auto' }}>
              {choixMois.map((m) => <option key={m} value={m}>{nomMois(m)}</option>)}
            </select>
            <button className="principal" onClick={telecharger} disabled={pdf}>{pdf ? 'PDF en cours…' : 'Télécharger le bilan en PDF'}</button>
          </div>
        </div>
        <p className="discret" style={{ marginTop: 0 }}>
          Ce qui a avancé, ce qui bloque et les chiffres de {bilan.libelle}{bilan.enCours ? ` (mois en cours, arrêté au ${jourCourt(bilan.jour)})` : ''}. Le PDF suit la charte des documents internes.
        </p>
        <div className="tuiles">
          <div className="tuile"><span>Dates signées</span><strong>{bilan.chiffres.datesSignees}{bilan.chiffres.objectifSignees != null ? ` / ${bilan.chiffres.objectifSignees}` : ''}</strong><small className="discret">{eur(bilan.chiffres.montantSigne)}</small></div>
          <div className="tuile"><span>Facturé / encaissé</span><strong>{eur(bilan.chiffres.encaisse)}</strong><small className="discret">{eur(bilan.chiffres.facture)} facturés</small></div>
          <div className="tuile"><span>Messages envoyés</span><strong>{bilan.chiffres.envoyes}</strong><small className="discret">{bilan.chiffres.lieuxRepondu} sur {bilan.chiffres.lieuxEcrits} lieux écrits ont répondu</small></div>
          <div className="tuile"><span>Actions terminées</span><strong>{bilan.chiffres.actionsTerminees}</strong><small className="discret">{bilan.avance.length} avancées · {bilan.bloque.length} blocages</small></div>
        </div>
      </div>
    </>
  );
}

function decaler(mois: string, n: number): string {
  const [a, m] = mois.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const precedent = (mois: string) => decaler(mois, -1);
