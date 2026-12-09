import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, maintenant, ROLES_MEMBRE, TYPES_REUNION, type Membre, type Obligation, type Reunion } from '../db';
import { Vide } from '../components/ui';
import {
  actifs, anneeCotisation, aSurveiller, convocation, cotisations, declarationApres, depuisModele, DOMAINES_OBLIGATION, etat, instances, marquerFaite,
  modelesManquants, trameDePv, type EtatObligation,
} from '../lib/association';
import { telecharger } from '../lib/donnees';
import { TYPE_XLSX, versXlsx } from '../lib/xlsx';

const ASSOCIATION = 'Mauteurs';
const ONGLETS = [{ cle: 'echeancier', libelle: 'Échéancier' }, { cle: 'membres', libelle: 'Membres et cotisations' }, { cle: 'reunions', libelle: 'AG, CA et bureau' }] as const;
const CLASSE_ETAT: Record<EtatObligation, string> = { 'en retard': 'etat-retard', 'ce mois-ci': 'etat-proche', 'à venir': 'etat-venir', 'date à saisir': 'etat-proche', faite: 'etat-faite', 'au fil de l\'eau': 'etat-venir' };
const membreVide = (): Membre => ({ prenom: '', nom: '', email: '', telephone: '', adresse: '', roles: ['Adhérent·e'], depuis: aujourdhui(), cotisations: {}, notes: '', sorti: '', creeLe: maintenant() });
const reunionVide = (): Reunion => ({ type: 'Assemblée générale ordinaire', date: aujourdhui(), lieu: '', ordreDuJour: '1. Rapport moral et rapport d\'activité\n2. Rapport financier et approbation des comptes\n3. Budget prévisionnel et montant de la cotisation\n4. Renouvellement des instances\n5. Questions diverses', presents: [], representes: [], decisions: '', pv: '', convocationEnvoyeeLe: '', pvSigneLe: '', creeLe: maintenant() });
const obligationVide = (): Obligation => ({ modele: '', titre: '', domaine: 'Vie associative', echeance: aujourdhui(), periodiciteMois: 12, detail: '', source: '', faiteLe: '', notes: '' });
const nom = (m: Membre) => `${m.prenom} ${m.nom}`.trim();

/** Gestion de l'association : échéancier des obligations, membres et cotisations, réunions (convocations, PV, registre). */
export default function Association() {
  const [params, setParams] = useSearchParams();
  const onglet = params.get('onglet') ?? 'echeancier';
  const obligations = useLiveQuery(() => db.obligations.toArray(), [], [] as Obligation[]);
  const membres = useLiveQuery(() => db.membres.toArray(), [], [] as Membre[]);
  const reunions = useLiveQuery(() => db.reunions.orderBy('date').reverse().toArray(), [], [] as Reunion[]);
  const auj = aujourdhui();
  const annee = anneeCotisation(auj);
  const cot = cotisations(membres, annee);
  const urgentes = aSurveiller(obligations, auj, 30);
  const enRetard = urgentes.filter((o) => o.echeance < auj).length;

  return (
    <div className="page">
      <div className="entete"><h1>Association</h1></div>
      <p className="discret">Mauteurs, association loi 1901 : ses obligations, ses membres, ses assemblées. Repères vérifiés sur les sources officielles (service-public.gouv.fr, culture.gouv.fr, urssaf.fr) ; ce ne sont pas des conseils juridiques.</p>
      <div className="tuiles">
        <div className={`tuile${enRetard ? ' alerte' : ''}`}><span>Obligations en retard</span><strong>{enRetard}</strong><small className="discret">{urgentes.length - enRetard} dans les 30 jours</small></div>
        <div className="tuile"><span>Membres</span><strong>{cot.membres}</strong><small className="discret">{instances(membres).filter((i) => !['Adhérent·e', 'Bénévole'].includes(i.role)).map((i) => i.role).join(', ') || 'instances à saisir'}</small></div>
        <div className="tuile"><span>Cotisations {annee}</span><strong>{cot.ajour} / {cot.membres}</strong><small className="discret">{cot.montant.toLocaleString('fr-FR')} € reçus</small></div>
        <div className="tuile"><span>Dernière AG</span><strong>{(() => { const ag = reunions.find((r) => r.type.startsWith('Assemblée') && r.date <= auj); return ag ? formatDate(ag.date) : '—'; })()}</strong><small className="discret">{reunions.filter((r) => r.date > auj).length} réunion(s) à venir</small></div>
      </div>
      <div className="onglets-rapports">
        {ONGLETS.map((o) => <button key={o.cle} className={onglet === o.cle ? 'actif' : ''} onClick={() => setParams({ onglet: o.cle })}>{o.libelle}</button>)}
      </div>
      {onglet === 'echeancier' && <Echeancier obligations={obligations} />}
      {onglet === 'membres' && <Membres membres={membres} annee={annee} />}
      {onglet === 'reunions' && <Reunions reunions={reunions} membres={membres} />}
    </div>
  );
}

function Echeancier({ obligations }: { obligations: Obligation[] }) {
  const auj = aujourdhui();
  const [edition, setEdition] = useState<Obligation | null>(null);
  const [ouverte, setOuverte] = useState<number | null>(null);
  const manquants = modelesManquants(obligations);
  const triees = useMemo(() => {
    const rang: Record<EtatObligation, number> = { 'en retard': 0, 'ce mois-ci': 1, 'date à saisir': 2, 'à venir': 3, 'au fil de l\'eau': 4, faite: 5 };
    return [...obligations].sort((a, b) => rang[etat(a, auj)] - rang[etat(b, auj)] || (a.echeance || '9').localeCompare(b.echeance || '9'));
  }, [obligations, auj]);
  const installer = async () => { await db.obligations.bulkAdd(manquants.map((m) => depuisModele(m, auj))); };
  const enregistrer = async () => { if (!edition) return; if (edition.id) await db.obligations.put(edition); else await db.obligations.add(edition); setEdition(null); };

  return (
    <>
      <div className="actions" style={{ margin: '.8rem 0' }}>
        {manquants.length > 0 && <button className="principal" onClick={installer}>Ajouter les obligations courantes ({manquants.length})</button>}
        <button onClick={() => setEdition(obligationVide())}>+ Obligation</button>
      </div>
      {obligations.length === 0 ? <Vide>Aucune obligation. « Ajouter les obligations courantes » installe l'échéancier type d'une association de spectacle : AG, comptes, subventions, licence, assurance, fiscalité, cotisations…</Vide> : (
        <div className="carte">
          <table className="tableau">
            <thead><tr><th>Échéance</th><th>Obligation</th><th>Domaine</th><th>État</th><th></th></tr></thead>
            <tbody>
              {triees.map((o) => {
                const e = etat(o, auj);
                return (
                  <Fragment key={o.id}>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap' }}>{o.echeance ? formatDate(o.echeance) : '—'}</td>
                      <td><button className="lien-texte" onClick={() => setOuverte(ouverte === o.id ? null : o.id!)}>{o.titre}</button>
                        <div className="discret">{o.periodiciteMois === 12 ? 'Chaque année' : o.periodiciteMois === 60 ? 'Tous les 5 ans' : o.periodiciteMois > 0 ? `Tous les ${o.periodiciteMois} mois` : 'Ponctuelle'}{o.faiteLe ? ` · faite le ${formatDate(o.faiteLe)}` : ''}</div></td>
                      <td>{o.domaine}</td>
                      <td><span className={`tag ${CLASSE_ETAT[e]}`}>{e}</span></td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {e !== 'faite' && e !== 'au fil de l\'eau' && o.echeance && <button className="petit" onClick={() => db.obligations.put(marquerFaite(o, auj))}>✓ Faite</button>}{' '}
                        <button className="petit" onClick={() => setEdition(o)}>Modifier</button>
                      </td>
                    </tr>
                    {ouverte === o.id && <tr><td></td><td colSpan={4}><p style={{ margin: '.2rem 0' }}>{o.detail}</p><p className="discret" style={{ margin: 0 }}>Source : {o.source || '—'}</p>{o.notes && <p style={{ margin: '.3rem 0 0' }}><strong>Notes :</strong> {o.notes}</p>}</td></tr>}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {edition && (
        <div className="fond-modal" onClick={() => setEdition(null)}>
          <div className="carte modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{edition.id ? 'Modifier l\'obligation' : 'Nouvelle obligation'}</h3>
            <div className="formulaire">
              <label className="champ large"><span>Intitulé</span><input value={edition.titre} onChange={(e) => setEdition({ ...edition, titre: e.target.value })} /></label>
              <label className="champ"><span>Échéance</span><input type="date" value={edition.echeance} onChange={(e) => setEdition({ ...edition, echeance: e.target.value })} /></label>
              <label className="champ"><span>Revient</span>
                <select value={edition.periodiciteMois} onChange={(e) => setEdition({ ...edition, periodiciteMois: Number(e.target.value) })}>
                  <option value={0}>Une fois</option><option value={1}>Chaque mois</option><option value={3}>Chaque trimestre</option><option value={12}>Chaque année</option><option value={36}>Tous les 3 ans</option><option value={60}>Tous les 5 ans</option>
                </select></label>
              <label className="champ"><span>Domaine</span>
                <select value={edition.domaine} onChange={(e) => setEdition({ ...edition, domaine: e.target.value })}>{DOMAINES_OBLIGATION.map((d) => <option key={d}>{d}</option>)}</select></label>
              <label className="champ"><span>Faite le</span><input type="date" value={edition.faiteLe} onChange={(e) => setEdition({ ...edition, faiteLe: e.target.value })} /></label>
              <label className="champ large"><span>Ce qu'il faut faire</span><textarea rows={4} value={edition.detail} onChange={(e) => setEdition({ ...edition, detail: e.target.value })} /></label>
              <label className="champ large"><span>Source</span><input value={edition.source} onChange={(e) => setEdition({ ...edition, source: e.target.value })} /></label>
              <label className="champ large"><span>Notes</span><textarea rows={2} value={edition.notes} onChange={(e) => setEdition({ ...edition, notes: e.target.value })} /></label>
            </div>
            <div className="actions">
              <button className="principal" onClick={enregistrer} disabled={!edition.titre}>Enregistrer</button>
              <button onClick={() => setEdition(null)}>Annuler</button>
              {edition.id && <button className="danger" onClick={async () => { if (confirm('Supprimer cette obligation ?')) { await db.obligations.delete(edition.id!); setEdition(null); } }}>Supprimer</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Membres({ membres, annee }: { membres: Membre[]; annee: string }) {
  const [edition, setEdition] = useState<Membre | null>(null);
  const [anciens, setAnciens] = useState(false);
  const [montant, setMontant] = useState(20);
  const liste = (anciens ? membres : actifs(membres)).sort((a, b) => a.nom.localeCompare(b.nom));
  const basculer = async (m: Membre) => {
    const c = { ...m.cotisations };
    if (c[annee]) delete c[annee]; else c[annee] = { montant, le: aujourdhui() };
    await db.membres.put({ ...m, cotisations: c });
  };
  const enregistrer = async () => { if (!edition) return; if (edition.id) await db.membres.put(edition); else await db.membres.add(edition); setEdition(null); };
  const exporter = () => {
    const lignes = membres.map((m) => [m.prenom, m.nom, m.roles.join(', '), m.email, m.telephone, m.adresse, m.depuis, m.sorti, ...[String(Number(annee) - 1), annee].map((a) => m.cotisations[a]?.montant ?? '')]);
    telecharger(`registre-membres-${aujourdhui()}.xlsx`, versXlsx([{ nom: 'Membres', colonnes: ['Prénom', 'Nom', 'Rôles', 'E-mail', 'Téléphone', 'Adresse', 'Entrée', 'Sortie', `Cotisation ${Number(annee) - 1}`, `Cotisation ${annee}`].map((titre) => ({ titre })), lignes }]), TYPE_XLSX);
  };
  const emails = actifs(membres).map((m) => m.email).filter(Boolean);

  return (
    <>
      <div className="actions" style={{ margin: '.8rem 0', alignItems: 'center' }}>
        <button className="principal" onClick={() => setEdition(membreVide())}>+ Membre</button>
        <button onClick={exporter} disabled={!membres.length}>⬇ Liste des membres (Excel)</button>
        {emails.length > 0 && <a className="bouton" href={`mailto:?bcc=${emails.join(',')}`}>✉ Écrire à tous</a>}
        <label className="discret case">Cotisation {annee} : <input style={{ width: '5rem' }} inputMode="decimal" value={montant} onChange={(e) => setMontant(Number(e.target.value) || 0)} /> €</label>
        <label className="discret case"><input type="checkbox" checked={anciens} onChange={(e) => setAnciens(e.target.checked)} /> anciens membres</label>
      </div>
      {liste.length === 0 ? <Vide>Aucun membre. Ajoutez le président, le trésorier, les membres du bureau et du CA, puis les adhérents.</Vide> : (
        <div className="carte">
          <table className="tableau">
            <thead><tr><th>Membre</th><th>Rôles</th><th>Contact</th><th>Cotisation {annee}</th><th></th></tr></thead>
            <tbody>
              {liste.map((m) => (
                <tr key={m.id} style={m.sorti ? { opacity: .55 } : undefined}>
                  <td><strong>{nom(m)}</strong><div className="discret">depuis {formatDate(m.depuis)}{m.sorti ? ` · sorti le ${formatDate(m.sorti)}` : ''}</div></td>
                  <td>{m.roles.map((r) => <span key={r} className="tag">{r}</span>)}</td>
                  <td className="discret">{[m.email, m.telephone].filter(Boolean).join(' · ')}</td>
                  <td><label className="case"><input type="checkbox" checked={!!m.cotisations[annee]} onChange={() => basculer(m)} disabled={!!m.sorti} /> {m.cotisations[annee] ? `${m.cotisations[annee].montant} € le ${formatDate(m.cotisations[annee].le)}` : 'à recevoir'}</label></td>
                  <td><button className="petit" onClick={() => setEdition(m)}>Modifier</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="discret">Les données des membres restent dans l'outil (synchronisées entre vos appareils) et ne servent qu'à la vie de l'association.</p>
      {edition && (
        <div className="fond-modal" onClick={() => setEdition(null)}>
          <div className="carte modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{edition.id ? nom(edition) : 'Nouveau membre'}</h3>
            <div className="formulaire">
              <label className="champ"><span>Prénom</span><input value={edition.prenom} onChange={(e) => setEdition({ ...edition, prenom: e.target.value })} /></label>
              <label className="champ"><span>Nom</span><input value={edition.nom} onChange={(e) => setEdition({ ...edition, nom: e.target.value })} /></label>
              <label className="champ"><span>E-mail</span><input type="email" value={edition.email} onChange={(e) => setEdition({ ...edition, email: e.target.value })} /></label>
              <label className="champ"><span>Téléphone</span><input value={edition.telephone} onChange={(e) => setEdition({ ...edition, telephone: e.target.value })} /></label>
              <label className="champ large"><span>Adresse</span><input value={edition.adresse} onChange={(e) => setEdition({ ...edition, adresse: e.target.value })} /></label>
              <label className="champ"><span>Membre depuis</span><input type="date" value={edition.depuis} onChange={(e) => setEdition({ ...edition, depuis: e.target.value })} /></label>
              <label className="champ"><span>Sorti le (démission…)</span><input type="date" value={edition.sorti} onChange={(e) => setEdition({ ...edition, sorti: e.target.value })} /></label>
              <div className="champ large"><span>Rôles</span>
                <div className="actions">{ROLES_MEMBRE.map((r) => (
                  <label key={r} className="discret case"><input type="checkbox" checked={edition.roles.includes(r)} onChange={(e) => setEdition({ ...edition, roles: e.target.checked ? [...edition.roles, r] : edition.roles.filter((x) => x !== r) })} /> {r}</label>
                ))}</div>
              </div>
              <label className="champ large"><span>Notes</span><textarea rows={2} value={edition.notes} onChange={(e) => setEdition({ ...edition, notes: e.target.value })} /></label>
            </div>
            <div className="actions">
              <button className="principal" onClick={enregistrer} disabled={!edition.nom && !edition.prenom}>Enregistrer</button>
              <button onClick={() => setEdition(null)}>Annuler</button>
              {edition.id && <button className="danger" onClick={async () => { if (confirm('Supprimer ce membre ? Pour garder l\'historique, indiquez plutôt une date de sortie.')) { await db.membres.delete(edition.id!); setEdition(null); } }}>Supprimer</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Reunions({ reunions, membres }: { reunions: Reunion[]; membres: Membre[] }) {
  const [edition, setEdition] = useState<Reunion | null>(null);
  const [changements, setChangements] = useState('');
  const [message, setMessage] = useState('');
  const actuels = actifs(membres);
  const enregistrer = async () => {
    if (!edition) return;
    const id = edition.id ? (await db.reunions.put(edition), edition.id) : await db.reunions.add(edition);
    if (changements) { await db.obligations.add(declarationApres({ ...edition, id }, changements)); setMessage('Rappel ajouté à l\'échéancier : déclarer les changements au greffe dans les 3 mois.'); }
    setEdition(null); setChangements('');
  };
  const cocher = (champ: 'presents' | 'representes', id: number, oui: boolean) => {
    if (!edition) return;
    const autre = champ === 'presents' ? 'representes' : 'presents';
    setEdition({ ...edition, [champ]: oui ? [...edition[champ], id] : edition[champ].filter((x) => x !== id), [autre]: edition[autre].filter((x) => x !== id) });
  };
  const emails = actuels.map((m) => m.email).filter(Boolean);
  const envoyerConvocation = (r: Reunion) => {
    const texte = convocation(r, ASSOCIATION);
    const [objet, ...corps] = texte.split('\n');
    window.location.href = `mailto:?bcc=${encodeURIComponent(emails.join(','))}&subject=${encodeURIComponent(objet.replace('Objet : ', ''))}&body=${encodeURIComponent(corps.join('\n').trim())}`;
  };

  return (
    <>
      <div className="actions" style={{ margin: '.8rem 0' }}>
        <button className="principal" onClick={() => setEdition(reunionVide())}>+ Réunion</button>
      </div>
      {message && <p className="avertissement">{message}</p>}
      {reunions.length === 0 ? <Vide>Aucune réunion. Chaque AG, CA ou bureau se prépare ici : ordre du jour, convocation, présents, décisions et procès-verbal. L'ensemble forme le registre des délibérations.</Vide> : (
        <div className="carte">
          <table className="tableau">
            <thead><tr><th>Date</th><th>Réunion</th><th>Présents</th><th>Convocation</th><th>PV signé</th><th></th></tr></thead>
            <tbody>
              {reunions.map((r) => (
                <tr key={r.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.date)}</td>
                  <td><strong>{r.type}</strong>{r.lieu && <div className="discret">{r.lieu}</div>}</td>
                  <td>{r.presents.length + r.representes.length}</td>
                  <td>{r.convocationEnvoyeeLe ? formatDate(r.convocationEnvoyeeLe) : <span className="tag etat-proche">à envoyer</span>}</td>
                  <td>{r.pvSigneLe ? formatDate(r.pvSigneLe) : r.date <= aujourdhui() ? <span className="tag etat-retard">à signer</span> : '—'}</td>
                  <td><button className="petit" onClick={() => setEdition(r)}>Ouvrir</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edition && (
        <div className="fond-modal" onClick={() => setEdition(null)}>
          <div className="carte modal large" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{edition.id ? `${edition.type} du ${formatDate(edition.date)}` : 'Nouvelle réunion'}</h3>
            <div className="formulaire">
              <label className="champ"><span>Type</span><select value={edition.type} onChange={(e) => setEdition({ ...edition, type: e.target.value as Reunion['type'] })}>{TYPES_REUNION.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="champ"><span>Date</span><input type="date" value={edition.date} onChange={(e) => setEdition({ ...edition, date: e.target.value })} /></label>
              <label className="champ large"><span>Lieu (ou visioconférence)</span><input value={edition.lieu} onChange={(e) => setEdition({ ...edition, lieu: e.target.value })} /></label>
              <label className="champ large"><span>Ordre du jour</span><textarea rows={5} value={edition.ordreDuJour} onChange={(e) => setEdition({ ...edition, ordreDuJour: e.target.value })} /></label>
              <label className="champ"><span>Convocation envoyée le</span><input type="date" value={edition.convocationEnvoyeeLe} onChange={(e) => setEdition({ ...edition, convocationEnvoyeeLe: e.target.value })} /></label>
              <div className="champ"><span>&nbsp;</span>
                <button onClick={() => { envoyerConvocation(edition); if (!edition.convocationEnvoyeeLe) setEdition({ ...edition, convocationEnvoyeeLe: aujourdhui() }); }} disabled={!emails.length} title={emails.length ? '' : 'Aucun membre avec e-mail'}>✉ Préparer la convocation ({emails.length})</button>
              </div>
              <div className="champ large"><span>Présents et représentés</span>
                {actuels.length === 0 ? <span className="discret">Ajoutez d'abord les membres.</span> : (
                  <div className="presences">{actuels.map((m) => (
                    <div key={m.id} className="presence"><span>{nom(m)}</span>
                      <label className="discret case"><input type="checkbox" checked={edition.presents.includes(m.id!)} onChange={(e) => cocher('presents', m.id!, e.target.checked)} /> présent</label>
                      <label className="discret case"><input type="checkbox" checked={edition.representes.includes(m.id!)} onChange={(e) => cocher('representes', m.id!, e.target.checked)} /> représenté</label></div>
                  ))}</div>
                )}
              </div>
              <label className="champ large"><span>Décisions</span><textarea rows={4} value={edition.decisions} onChange={(e) => setEdition({ ...edition, decisions: e.target.value })} placeholder="Ex. : comptes 2026 approuvés à l'unanimité ; cotisation maintenue à 20 €…" /></label>
              <label className="champ large"><span>Procès-verbal</span><textarea rows={10} value={edition.pv} onChange={(e) => setEdition({ ...edition, pv: e.target.value })} /></label>
              <div className="champ large actions">
                <button onClick={() => setEdition({ ...edition, pv: trameDePv(edition, membres, ASSOCIATION) })}>{edition.pv ? 'Refaire la trame du PV' : 'Préparer la trame du PV'}</button>
                <button onClick={() => telecharger(`PV-${edition.type.replace(/\W+/g, '-')}-${edition.date}.txt`, edition.pv || trameDePv(edition, membres, ASSOCIATION), 'text/plain;charset=utf-8')}>⬇ Télécharger le PV</button>
              </div>
              <label className="champ"><span>PV signé le</span><input type="date" value={edition.pvSigneLe} onChange={(e) => setEdition({ ...edition, pvSigneLe: e.target.value })} /></label>
              <label className="champ large"><span>Cette réunion change-t-elle les dirigeants, le siège ou les statuts ?</span>
                <select value={changements} onChange={(e) => setChangements(e.target.value)}>
                  <option value="">Non</option><option value="dirigeants">Oui : dirigeants</option><option value="siège">Oui : siège ou adresse</option><option value="statuts">Oui : statuts</option>
                </select></label>
            </div>
            <div className="actions">
              <button className="principal" onClick={enregistrer}>Enregistrer</button>
              <button onClick={() => setEdition(null)}>Annuler</button>
              {edition.id && <button className="danger" onClick={async () => { if (confirm('Supprimer cette réunion et son PV ?')) { await db.reunions.delete(edition.id!); setEdition(null); } }}>Supprimer</button>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
