import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, ETAPES_PISTE, FORMULES, maintenant, MARCHES, nomContact, nouvellePiste, type Piste } from '../db';
import { Champ, SelectInstitution, SelectPiece, useFiche } from '../components/ui';
import { chance, SIGNEES } from '../lib/ventes';

/** Prix catalogue proposés dans le plan de diffusion (à valider par Benjamin) : aide au chiffrage, modifiable. */
const PRIX_INDICATIFS: Record<string, [number, number]> = {
  'Représentation en salle': [2400, 2900],
  'Série de représentations': [1900, 2300],
  'Formule établissement': [1800, 2200],
  'Entreprise (représentation + débat)': [3200, 3600],
  'Théâtre-forum': [0, 2900],
};

export default function PisteFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { f, setF, nouveau } = useFiche(db.pistes, id, () => nouvellePiste({ institutionId: params.get('institution') ? Number(params.get('institution')) : undefined }));
  const contacts = useLiveQuery(() => (f?.institutionId ? db.contacts.where('institutionId').equals(f.institutionId).toArray() : []), [f?.institutionId], []);
  const pieces = useLiveQuery(() => db.pieces.toArray(), [], []);

  if (f === undefined) return null;
  if (!f) return <p>Piste introuvable. <Link to="/ventes">Retour</Link></p>;
  const set = <K extends keyof Piste>(k: K, v: Piste[K]) => setF({ ...f, [k]: v });
  const titre = pieces.find((p) => p.id === f.pieceId)?.titre.toLowerCase() ?? '';
  const indicatif = PRIX_INDICATIFS[f.formule]?.[titre.includes('moustiques') ? 1 : 0];

  const changerEtape = (etape: Piste['etape']) => {
    const signeeLe = SIGNEES.includes(etape) ? f.signeeLe || aujourdhui() : '';
    setF({ ...f, etape, signeeLe });
  };

  const enregistrer = async () => {
    if (!f.institutionId) { alert("Choisissez l'institution."); return; }
    await db.pistes.put({ ...f, modifieLe: maintenant() });
    navigate('/ventes');
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouvelle piste' : 'Piste'}</h1><span className="badge">{f.etape} · {Math.round(chance(f.etape) * 100)} %</span></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Institution *"><SelectInstitution valeur={f.institutionId} onChange={(v) => setF({ ...f, institutionId: v, contactId: undefined })} /></Champ>
          <Champ label="Contact qui décide">
            <select value={f.contactId ?? ''} onChange={(e) => set('contactId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— À identifier —</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{nomContact(c)}{c.fonction ? ` (${c.fonction})` : ''}</option>)}
            </select>
          </Champ>
          <Champ label="Pièce"><SelectPiece valeur={f.pieceId} onChange={(v) => set('pieceId', v)} /></Champ>
          <Champ label="Marché">
            <select value={f.marche} onChange={(e) => set('marche', e.target.value as Piste['marche'])}>{MARCHES.map((m) => <option key={m}>{m}</option>)}</select>
          </Champ>
          <Champ label="Formule">
            <select value={f.formule} onChange={(e) => set('formule', e.target.value as Piste['formule'])}>{FORMULES.map((m) => <option key={m}>{m}</option>)}</select>
          </Champ>
          <Champ label="Étape">
            <select value={f.etape} onChange={(e) => changerEtape(e.target.value as Piste['etape'])}>{ETAPES_PISTE.map((e) => <option key={e.etape} value={e.etape}>{e.etape} ({Math.round(e.chance * 100)} %)</option>)}</select>
          </Champ>
          <Champ label="Nombre de dates"><input type="number" min={1} value={f.nbDates} onChange={(e) => set('nbDates', Math.max(1, Number(e.target.value) || 1))} /></Champ>
          <Champ label={`Montant espéré (€, total des cessions)${indicatif ? ` · prix catalogue proposé : ${indicatif.toLocaleString('fr-FR')} € par date` : ''}`}>
            <input type="number" min={0} value={f.montant} onChange={(e) => set('montant', e.target.value === '' ? '' : Number(e.target.value))} />
          </Champ>
          <Champ label="Mois visé pour jouer"><input type="month" value={f.moisVise} onChange={(e) => set('moisVise', e.target.value)} /></Champ>
          {f.etape === 'Option posée' && <Champ label="Échéance de l'option"><input type="date" value={f.echeanceOption} onChange={(e) => set('echeanceOption', e.target.value)} /></Champ>}
          {SIGNEES.includes(f.etape) && <Champ label="Contrat signé le"><input type="date" value={f.signeeLe} onChange={(e) => set('signeeLe', e.target.value)} /></Champ>}
          <Champ label="Prochaine action"><input value={f.prochaineAction} placeholder="Relance J+7, appel, envoyer le devis…" onChange={(e) => set('prochaineAction', e.target.value)} /></Champ>
          <Champ label="Le"><input type="date" value={f.prochaineActionLe} onChange={(e) => set('prochaineActionLe', e.target.value)} /></Champ>
          {f.etape === 'Perdue ou en veille' && <Champ label="Raison (refus, pas de budget, à rappeler en…)" large><input value={f.raisonPerte} onChange={(e) => set('raisonPerte', e.target.value)} /></Champ>}
          <Champ label="Notes (budget, décideur, besoin, échéance de décision…)" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {f.institutionId && <Link className="bouton" to={`/institutions/${f.institutionId}`}>Fiche de l'institution</Link>}
          {f.institutionId && <Link className="bouton" to={`/institutions/${f.institutionId}/rendez-vous`}>Préparer le rendez-vous</Link>}
          {f.institutionId && ['Option posée', 'Devis envoyé'].includes(f.etape) && <Link className="bouton" to={`/factures/nouvelle?type=devis&institution=${f.institutionId}`}>Préparer le devis</Link>}
          {!nouveau && <button className="danger" onClick={async () => { if (confirm('Supprimer cette piste ?')) { await db.pistes.delete(Number(id)); navigate('/ventes'); } }}>Supprimer</button>}
        </div>
      </div>
    </>
  );
}
