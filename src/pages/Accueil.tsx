import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, STATUTS, aujourdhui, dansNJours, formatDate, nomContact, type Echange } from '../db';
import { DateRelance, Vide, useCompagnie, useContacts, useInstitutions, useOppositions } from '../components/ui';
import { aRegulariser } from '../lib/rgpd';
import { enRetard as factureEnRetard } from '../lib/facturation';
import { appelsARappeler } from '../lib/agenda';
import { aSurveiller } from '../lib/association';
import { ListeEntrees, useEntrees } from './Agenda';
import { Echeance } from './Financements';
import { enRetard as actionEnRetard, estOuverte, roleDe, trier } from '../lib/actions';
import { useVeilleNonLues } from '../components/Navigation';
import { dateNumero } from '../lib/veille';

export default function Accueil() {
  const compagnie = useCompagnie();
  const institutions = useInstitutions();
  const contacts = useContacts();
  const relances = useLiveQuery(
    () => db.echanges.where('relanceLe').between('0000', dansNJours(30), true, true)
      .filter((e) => !e.relanceFaite).sortBy('relanceLe'),
    [], [] as Echange[],
  );
  const derniers = useLiveQuery(() => db.echanges.orderBy('date').reverse().limit(6).toArray(), [], [] as Echange[]);

  const entrees = useEntrees();
  const appels = useLiveQuery(() => db.appels.toArray(), [], []);
  const rappels = appelsARappeler(appels, aujourdhui());
  const obligations = aSurveiller(useLiveQuery(() => db.obligations.toArray(), [], []), aujourdhui(), 30);
  const prochainement = entrees.filter((e) => e.genre !== 'relance' && e.genre !== 'date-limite'
    && (e.fin ?? e.date) >= aujourdhui() && e.date <= dansNJours(14));

  const inst = (id?: number) => institutions.find((i) => i.id === id);
  const cont = (id?: number) => contacts.find((c) => c.id === id);
  const enRetard = relances.filter((r) => r.relanceLe < aujourdhui()).length;

  const oppositions = useOppositions();
  const tousEchanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const rgpdBloquants = aRegulariser(contacts, institutions, tousEchanges, oppositions, aujourdhui()).filter((p) => p.gravite === 'bloquant').length;

  const facturesEnRetard = useLiveQuery(() => db.factures.toArray(), [], []).filter((f) => factureEnRetard(f, aujourdhui()));

  const nouvellesDemandes = useLiveQuery(() => db.demandes.where('statut').equals('Nouvelle').count(), [], 0);

  const actions = useLiveQuery(() => db.actions.toArray(), [], []);
  const actionsOuvertes = actions.filter(estOuverte);
  const actionsAVoir = trier(actionsOuvertes.filter((a) => actionEnRetard(a, aujourdhui()) || (a.echeance && a.echeance <= dansNJours(14)) || a.priorite === 'Haute'))
    .sort((a, b) => (a.echeance || '9').localeCompare(b.echeance || '9')).slice(0, 6);
  const veille = useVeilleNonLues();

  const marquerFaite = (e: Echange) => db.echanges.update(e.id!, { relanceFaite: true });

  return (
    <>
      <div className="entete">
        <h1>Bonjour{compagnie.signataire ? ` ${compagnie.signataire.split(' ')[0]}` : ''}</h1>
        <div className="actions">
          <Link className="bouton" to="/echanges/nouveau">+ Noter un échange</Link>
          <Link className="bouton principal" to="/courriers/nouveau">✉ Rédiger un courrier</Link>
        </div>
      </div>

      {veille[0] && (
        <div className="avertissement notification-veille" role="status">
          <strong>Nouvelle veille du vendredi</strong> : {veille[0].titre || `numéro du ${dateNumero(veille[0].date)}`}
          {veille[0].aRetenir[0] ? <> · {veille[0].aRetenir[0].slice(0, 160)}{veille[0].aRetenir[0].length > 160 ? '…' : ''}</> : null}
          {' '}<Link to={`/newsletter?n=${veille[0].id}`}>Lire la veille</Link>
          {veille.length > 1 && <span className="discret"> ({veille.length} numéros non lus)</span>}
        </div>
      )}

      {!compagnie.nom && (
        <div className="avertissement">
          Commencez par renseigner la compagnie dans les <Link to="/reglages">Réglages</Link> : son nom et la signature
          apparaîtront dans les courriers.
        </div>
      )}

      {nouvellesDemandes > 0 && (
        <div className="avertissement">
          {nouvellesDemandes} nouvelle{nouvellesDemandes > 1 ? 's' : ''} demande{nouvellesDemandes > 1 ? 's' : ''} reçue{nouvellesDemandes > 1 ? 's' : ''} par le site : <Link to="/demandes">les traiter</Link>.
        </div>
      )}

      {facturesEnRetard.length > 0 && (
        <div className="avertissement">
          {facturesEnRetard.length} facture(s) en retard de paiement : {facturesEnRetard.map((f) => <Link key={f.id} to={`/factures/${f.id}`}>{f.numero} </Link>)}
        </div>
      )}

      {rgpdBloquants > 0 && (
        <div className="avertissement">
          RGPD : {rgpdBloquants} point(s) à régler sur des adresses reconstituées. <Link to="/rgpd">Voir</Link>
        </div>
      )}

      {rappels.length > 0 && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Dossiers à déposer bientôt</h2>
          <ul className="liste">
            {rappels.map((a) => (
              <li key={a.id}>
                <Link className="ligne" to={`/financements/${a.id}`}>
                  <div className="titre">{a.titre}</div>
                  <div className="discret">{[a.organisme, a.statut].filter(Boolean).join(' · ')} · <Echeance a={a} /></div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {obligations.length > 0 && (
        <div className="carte">
          <div className="entete"><h2 style={{ margin: 0 }}>Obligations de l'association</h2><Link className="bouton petit" to="/association">Échéancier</Link></div>
          <ul className="liste">
            {obligations.map((o) => (
              <li key={o.id}>
                <Link className="ligne" to="/association">
                  <div className="titre">{o.titre}</div>
                  <div className="discret">{o.domaine} · {o.echeance < aujourdhui() ? <span className="alerte-texte">en retard depuis le {formatDate(o.echeance)}</span> : `avant le ${formatDate(o.echeance)}`}</div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {actionsOuvertes.length > 0 && (
        <div className="carte">
          <div className="entete">
            <h2 style={{ margin: 0 }}>Actions de l'équipe</h2>
            <Link className="bouton petit" to="/actions">Suivi des actions</Link>
          </div>
          <p className="discret" style={{ marginTop: 0 }}>
            {actionsOuvertes.filter((a) => a.etat === 'En cours').length} en cours · {actionsOuvertes.filter((a) => a.etat === 'En suspens').length} en suspens · {actionsOuvertes.filter((a) => a.etat === 'À faire').length} à faire
          </p>
          {actionsAVoir.length > 0 && (
            <ul className="liste">
              {actionsAVoir.map((a) => (
                <li key={a.id}>
                  <Link className="ligne" to={`/actions/${a.id}`}>
                    <div className="titre">{a.titre}</div>
                    <div className="discret">{roleDe(a.role).court} · {a.etat}{a.echeance && <> · <span className={actionEnRetard(a, aujourdhui()) ? 'retard' : ''}>pour le {formatDate(a.echeance)}</span></>}</div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="carte">
        <div className="entete"><h2 style={{ margin: 0 }}>Les deux prochaines semaines</h2><Link className="bouton petit" to="/agenda">Agenda</Link></div>
        <ListeEntrees entrees={prochainement} vide="Aucune date ni échéance dans les deux semaines." />
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>
          Relances des 30 prochains jours {enRetard > 0 && <span className="retard">({enRetard} en retard)</span>}
        </h2>
        {relances.length === 0 ? <Vide>Aucune relance prévue. Tout est à jour.</Vide> : (
          <ul className="liste">
            {relances.map((e) => (
              <li key={e.id}>
                <Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{e.prochaineAction || e.objet || 'Relance'}</div>
                  <div className="discret">
                    {[inst(e.institutionId)?.nom, nomContact(cont(e.contactId))].filter(Boolean).join(' · ')} — <DateRelance date={e.relanceLe} />
                  </div>
                </Link>
                <button className="petit" onClick={() => marquerFaite(e)}>✓ Fait</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Où en est le démarchage</h2>
        <div className="pipeline">
          {STATUTS.map((s) => (
            <Link key={s} to={`/institutions?statut=${encodeURIComponent(s)}`}>
              <div className="chiffre">{institutions.filter((i) => i.statut === s).length}</div>
              <div className="discret">{s}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Derniers échanges</h2>
        {derniers.length === 0 ? <Vide>Aucun échange noté pour l'instant.</Vide> : (
          <ul className="liste">
            {derniers.map((e) => (
              <li key={e.id}>
                <Link className="ligne" to={`/echanges/${e.id}`}>
                  <div className="titre">{e.objet || e.canal}</div>
                  <div className="discret">
                    {formatDate(e.date)} · {e.canal} {e.sens} · {[inst(e.institutionId)?.nom, nomContact(cont(e.contactId))].filter(Boolean).join(' · ')}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
