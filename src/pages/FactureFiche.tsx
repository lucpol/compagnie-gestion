import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  aujourdhui, dansNJours, db, emetteurDe, formatDate, FACTURATION_DEFAUT, lireFacturation, ligneVide, maintenant, nouvelleFacture,
  STATUTS_DEVIS, type Facture, type LigneFacture, type TypeFacture,
} from '../db';
import { Champ, SelectInstitution, SelectProjet, useCompagnie, useFiche, useInstitutions } from '../components/ui';
import { estEmise, euros, mentionsLegales, prochainNumero, totaux } from '../lib/facturation';
import { lienMailto } from '../lib/courrier';
import { useCharte } from '../lib/useCharte';
import logoM from '../assets/mauteurs-M.png';

const TITRES: Record<TypeFacture, string> = { devis: 'Devis', facture: 'Facture', avoir: 'Avoir' };
const num = (v: string) => (v === '' ? '' : Number(v.replace(',', '.')));

export default function FactureFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const compagnie = useCompagnie();
  const charte = useCharte();
  const institutions = useInstitutions();
  const reglage = useLiveQuery(() => lireFacturation(), [], FACTURATION_DEFAUT);
  const type = (params.get('type') as TypeFacture) || 'facture';
  const { f, setF, nouveau } = useFiche(db.factures, id, () => nouvelleFacture({
    type, statut: 'Brouillon', lignes: [ligneVide(5.5)],
    projetId: params.get('projet') ? Number(params.get('projet')) : undefined,
    institutionId: params.get('institution') ? Number(params.get('institution')) : undefined,
  }));
  const liees = useLiveQuery(async () => (f?.id ? db.factures.filter((x) => x.origineId === f.id).toArray() : []), [f?.id], []);

  if (f === undefined) return null;
  if (!f) return <p>Document introuvable. <Link to="/factures">Retour</Link></p>;
  const e = emetteurDe(f, reglage);
  const assujetti = e.regimeTva === 'assujetti';
  const fige = estEmise(f) && f.type !== 'devis';
  const set = <K extends keyof Facture>(k: K, v: Facture[K]) => setF({ ...f, [k]: v });
  const majLigne = (lid: string, m: Partial<LigneFacture>) => set('lignes', f.lignes.map((l) => (l.id === lid ? { ...l, ...m } : l)));
  const t = totaux(f.lignes, assujetti);
  const institution = institutions.find((i) => i.id === f.institutionId);
  const client = f.client || (institution ? [institution.nom, institution.adresse, institution.ville].filter(Boolean).join('\n') : '');

  const enregistrer = async (m: Partial<Facture> = {}) => {
    const propre = { ...f, emetteurId: f.emetteurId ?? e.id, ...m, client: f.client || client, lignes: f.lignes.filter((l) => l.libelle.trim() || l.prixUnitaire !== '') };
    const nid = await db.factures.put(propre);
    if (nouveau) navigate(`/factures/${nid}`, { replace: true }); else setF({ ...propre, id: nid });
    return nid;
  };

  const emettre = async () => {
    if (!client.trim()) { alert('Indiquez le client (institution ou nom et adresse).'); return; }
    if (!f.lignes.some((l) => l.libelle.trim())) { alert('Ajoutez au moins une ligne.'); return; }
    if (f.type !== 'devis' && !confirm(`Émettre ${TITRES[f.type].toLowerCase()} ? Elle recevra un numéro définitif et ne pourra plus être modifiée (une erreur se corrige ensuite par un avoir).`)) return;
    const existants = await db.factures.toArray();
    const date = aujourdhui();
    await enregistrer({
      numero: prochainNumero(f.type, date, existants, e.prefixe), date, client, emetteurId: e.id,
      statut: f.type === 'devis' ? 'Envoyé' : 'Émise',
      echeance: f.echeance || dansNJours(f.type === 'devis' ? reglage.validiteDevisJours : reglage.delaiPaiementJours),
    });
  };

  const versFacture = async () => {
    const nid = await db.factures.add(nouvelleFacture({ ...f, id: undefined, type: 'facture', numero: '', date: aujourdhui(), echeance: '', statut: 'Brouillon', origineId: f.id, creeLe: maintenant(), lignes: f.lignes.map((l) => ({ ...l, id: ligneVide().id })) }));
    if (f.statut !== 'Accepté') await db.factures.update(f.id!, { statut: 'Accepté' });
    navigate(`/factures/${nid}`);
  };

  const avoir = async () => {
    const nid = await db.factures.add(nouvelleFacture({ ...f, id: undefined, type: 'avoir', numero: '', date: aujourdhui(), echeance: '', statut: 'Brouillon', origineId: f.id, objet: `Avoir sur la facture ${f.numero}`, creeLe: maintenant(), payeeLe: '', lignes: f.lignes.map((l) => ({ ...l, id: ligneVide().id })) }));
    navigate(`/factures/${nid}`);
  };

  const supprimer = async () => {
    if (!confirm('Supprimer ce brouillon ?')) return;
    await db.factures.delete(f.id!);
    navigate('/factures');
  };

  const email = institution?.email ?? '';
  const texteMail = `Bonjour,\n\nVeuillez trouver ci-joint ${f.type === 'devis' ? 'notre devis' : f.type === 'avoir' ? "l'avoir" : 'la facture'} ${f.numero} (${euros(t.ttc)})${f.objet ? ` pour : ${f.objet}` : ''}.\n${f.type === 'facture' && f.echeance ? `Échéance de paiement : ${formatDate(f.echeance)}.\n` : ''}\nBien cordialement,\n${compagnie.signataire}\n${e.nom || compagnie.nom}`;
  const mentions = mentionsLegales(e, f.type, reglage.validiteDevisJours);

  return (
    <>
      <div className="entete">
        <h1>{TITRES[f.type]} {f.numero || '(brouillon)'}</h1>
        <span className="badge">{f.statut}</span>
      </div>
      {fige && <div className="discret" style={{ marginBottom: '1rem' }}>Document émis : son contenu n'est plus modifiable. Pour corriger, créez un avoir.</div>}

      <div className="carte">
        <div className="formulaire">
          {reglage.emetteurs.length > 1 && (
            <Champ label="Émis par"><select disabled={estEmise(f)} value={e.id} onChange={(ev) => { const n = emetteurDe({ emetteurId: ev.target.value }, reglage); setF({ ...f, emetteurId: n.id, lignes: f.lignes.map((l) => ({ ...l, tauxTva: n.tauxDefaut })) }); }}>
              {reglage.emetteurs.map((x) => <option key={x.id} value={x.id}>{x.nom || '(sans nom)'}{x.forme === 'Entreprise individuelle' ? ' (EI)' : ''}</option>)}
            </select></Champ>
          )}
          <Champ label="Client (institution)"><SelectInstitution valeur={f.institutionId} onChange={(v) => setF({ ...f, institutionId: v, client: '' })} /></Champ>
          <Champ label="Projet"><SelectProjet valeur={f.projetId} onChange={(v) => set('projetId', v)} /></Champ>
          <Champ label="Objet"><input disabled={fige} value={f.objet} placeholder="Cession de « Titre », 2 représentations" onChange={(e) => set('objet', e.target.value)} /></Champ>
          <Champ label={f.type === 'devis' ? 'Valable jusqu\'au' : 'Échéance de paiement'}><input type="date" disabled={fige} value={f.echeance} onChange={(e) => set('echeance', e.target.value)} /></Champ>
          <Champ label="Nom et adresse du client (sur le document)" large><textarea disabled={fige} rows={3} style={{ minHeight: 0 }} value={f.client || client} onChange={(e) => set('client', e.target.value)} /></Champ>
          <Champ label="SIREN du client (s'il en a un)"><input disabled={fige} value={f.sirenClient} onChange={(e) => set('sirenClient', e.target.value)} /></Champ>
        </div>
        <table className="lignes-facture">
          <thead><tr><th>Désignation</th><th>Qté</th><th>Prix unitaire HT</th>{assujetti && <th>TVA %</th>}<th>Total HT</th><th /></tr></thead>
          <tbody>
            {f.lignes.map((l) => (
              <tr key={l.id}>
                <td><input disabled={fige} value={l.libelle} placeholder="Représentation du spectacle…" onChange={(e) => majLigne(l.id, { libelle: e.target.value })} /></td>
                <td><input disabled={fige} inputMode="decimal" value={l.quantite} onChange={(e) => majLigne(l.id, { quantite: num(e.target.value) })} /></td>
                <td><input disabled={fige} inputMode="decimal" value={l.prixUnitaire} onChange={(e) => majLigne(l.id, { prixUnitaire: num(e.target.value) })} /></td>
                {assujetti && <td><select disabled={fige} value={l.tauxTva} onChange={(e) => majLigne(l.id, { tauxTva: Number(e.target.value) })}>{[0, 2.1, 5.5, 10, 20].map((x) => <option key={x} value={x}>{String(x).replace('.', ',')}</option>)}</select></td>}
                <td className="montant">{euros((Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0))}</td>
                <td>{!fige && <button className="petit danger" onClick={() => set('lignes', f.lignes.filter((x) => x.id !== l.id))} aria-label="Retirer">✕</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!fige && <button className="petit" onClick={() => set('lignes', [...f.lignes, ligneVide(e.tauxDefaut)])}>+ Ligne</button>}
        <div className="totaux">
          <div>Total HT <strong>{euros(t.ht)}</strong></div>
          {t.tva.map((x) => <div key={x.taux}>TVA {String(x.taux).replace('.', ',')} % <strong>{euros(x.montant)}</strong></div>)}
          <div className="ttc">{assujetti ? 'Total TTC' : 'Net à payer'} <strong>{euros(t.ttc)}</strong></div>
          {!assujetti && <div className="discret">{mentions[0]}</div>}
        </div>
        <Champ label="Notes internes (non imprimées)"><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        {f.type === 'facture' && estEmise(f) && (
          <div className="formulaire">
            <Champ label="Payée le"><input type="date" value={f.payeeLe} onChange={(e) => setF({ ...f, payeeLe: e.target.value, statut: e.target.value ? 'Payée' : 'Émise' })} /></Champ>
            <Champ label="Mode de paiement"><select value={f.modePaiement} onChange={(e) => set('modePaiement', e.target.value)}>{['Virement', 'Chèque', 'Mandat administratif', 'Espèces', 'Autre'].map((m) => <option key={m}>{m}</option>)}</select></Champ>
          </div>
        )}
        {f.type === 'devis' && estEmise(f) && (
          <Champ label="Statut du devis"><select value={f.statut} onChange={(e) => set('statut', e.target.value)}>{STATUTS_DEVIS.map((s) => <option key={s}>{s}</option>)}</select></Champ>
        )}
        <div className="actions">
          <button className={estEmise(f) ? 'principal' : ''} onClick={() => enregistrer()}>Enregistrer</button>
          {!estEmise(f) && <button className="principal" onClick={emettre}>{f.type === 'devis' ? 'Finaliser le devis' : `Émettre ${f.type === 'avoir' ? "l'avoir" : 'la facture'}`}</button>}
          {estEmise(f) && <button onClick={() => window.print()}>Imprimer / PDF</button>}
          {estEmise(f) && email && <a className="bouton" href={lienMailto(email, `${TITRES[f.type]} ${f.numero} – ${e.nom || compagnie.nom}`, texteMail)}>✉ Envoyer (joindre le PDF)</a>}
          {f.type === 'devis' && estEmise(f) && f.statut !== 'Refusé' && <button onClick={versFacture}>Transformer en facture</button>}
          {f.type === 'facture' && estEmise(f) && <button onClick={avoir}>Créer un avoir</button>}
          {f.type === 'facture' && f.statut === 'Émise' && <button onClick={() => { const d = aujourdhui(); setF({ ...f, payeeLe: d, statut: 'Payée' }); void enregistrer({ payeeLe: d, statut: 'Payée' }); }}>✓ Payée aujourd'hui</button>}
          {!nouveau && !estEmise(f) && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
        {liees.length > 0 && <p className="discret">Lié : {liees.map((x) => <Link key={x.id} to={`/factures/${x.id}`}>{TITRES[x.type]} {x.numero || '(brouillon)'} </Link>)}</p>}
      </div>

      {/* Version imprimable */}
      <div className="impression facture-imprimee">
        <div className="fi-entete">
          <div className="expediteur">{e.forme !== 'Entreprise individuelle' && <div className="mx-entete"><img src={charte.logo || logoM} alt="" /></div>}<strong className="fi-nom">{e.nom || compagnie.nom}</strong>{'\n'}{e.adresse}{'\n'}{[e.email, e.telephone].filter(Boolean).join(' · ')}</div>
          <div><div className="fi-titre">{TITRES[f.type]} n° {f.numero}</div>Date : {formatDate(f.date)}{f.echeance && <><br />{f.type === 'devis' ? 'Valable jusqu\'au' : 'Échéance'} : {formatDate(f.echeance)}</>}</div>
        </div>
        <div className="destinataire">{f.client || client}{f.sirenClient && `\nSIREN ${f.sirenClient}`}</div>
        {f.objet && <div className="objet">Objet : {f.objet}</div>}
        <table className="fi-lignes">
          <thead><tr><th>Désignation</th><th>Qté</th><th>PU HT</th>{assujetti && <th>TVA</th>}<th>Total HT</th></tr></thead>
          <tbody>{f.lignes.map((l) => <tr key={l.id}><td>{l.libelle}</td><td>{l.quantite}</td><td>{euros(Number(l.prixUnitaire) || 0)}</td>{assujetti && <td>{String(l.tauxTva).replace('.', ',')} %</td>}<td>{euros((Number(l.quantite) || 0) * (Number(l.prixUnitaire) || 0))}</td></tr>)}</tbody>
        </table>
        <div className="fi-totaux">
          <div>Total HT : {euros(t.ht)}</div>
          {t.tva.map((x) => <div key={x.taux}>TVA {String(x.taux).replace('.', ',')} % : {euros(x.montant)}</div>)}
          <div><strong>{assujetti ? 'Total TTC' : 'Net à payer'} : {euros(t.ttc)}</strong></div>
        </div>
        <div className="fi-mentions">{mentions.map((m) => <p key={m}>{m}</p>)}</div>
      </div>
    </>
  );
}
