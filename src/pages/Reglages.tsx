import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, FORMES_EMETTEUR, lireCompagnie, lireFacturation, nouvelEmetteur, REGIMES_TVA, type Compagnie, type Emetteur, type Facturation, type RegimeTva } from '../db';
import { exporterTout, institutionsDepuisCsv, restaurer, telecharger, versCsv } from '../lib/donnees';
import { Champ, useInstitutions } from '../components/ui';
import { changerMotDePasse, memoriser, seDeconnecter, utilisateurMemorise } from '../lib/compte';
import { nbAEnvoyer, oublierDonneesLocales, synchroniser } from '../lib/synchro';
import { decrireSauvegardeAuto, decrireSauvegardeManuelle, lireEtatSauvegarde, type EtatSauvegarde } from '../lib/sauvegarde';

const CHAMPS: { cle: keyof Compagnie; label: string; large?: boolean }[] = [
  { cle: 'nom', label: 'Nom de la compagnie' },
  { cle: 'signataire', label: 'Signataire des courriers' },
  { cle: 'fonctionSignataire', label: 'Fonction du signataire' },
  { cle: 'ville', label: 'Ville (pour « Fait à … »)' },
  { cle: 'email', label: 'E-mail' },
  { cle: 'telephone', label: 'Téléphone' },
  { cle: 'siteWeb', label: 'Site internet' },
  { cle: 'siret', label: 'SIRET' },
  { cle: 'licence', label: "Licence d'entrepreneur du spectacle" },
  { cle: 'adresse', label: 'Adresse postale', large: true },
];

export default function Reglages() {
  const [c, setC] = useState<Compagnie | null>(null);
  const [info, setInfo] = useState('');
  const institutions = useInstitutions();
  const compte = useLiveQuery(async () => ({
    institutions: await db.institutions.count(), contacts: await db.contacts.count(),
    echanges: await db.echanges.count(), courriers: await db.courriers.count(),
  }), []);
  const derniereManuelle = useLiveQuery(async () => (await db.reglages.get('derniereSauvegarde'))?.valeur as string | undefined, []);
  const [etatAuto, setEtatAuto] = useState<EtatSauvegarde | null | undefined>(undefined);
  useEffect(() => { lireEtatSauvegarde().then(setEtatAuto); }, []);
  const auto = etatAuto === undefined ? null : decrireSauvegardeAuto(etatAuto);

  const [fa, setFa] = useState<Facturation | null>(null);
  useEffect(() => { lireCompagnie().then(setC); lireFacturation().then(setFa); }, []);
  const enregistrerFacturation = async () => { if (fa) {
    const prefixes = fa.emetteurs.map((x) => x.prefixe.trim().toUpperCase());
    if (new Set(prefixes).size !== prefixes.length) { alert('Chaque émetteur doit avoir un préfixe de numérotation différent (par exemple M et B).'); return; }
    if (fa.emetteurs.some((x) => !x.nom.trim())) { alert('Donnez un nom à chaque émetteur.'); return; }
    fa.emetteurs = fa.emetteurs.map((x) => ({ ...x, prefixe: x.prefixe.trim().toUpperCase() })); await db.reglages.put({ cle: 'facturation', valeur: fa }); setInfo('Réglages de facturation enregistrés.'); } };

  const [mdp, setMdp] = useState({ actuel: '', nouveau: '', confirmation: '' });

  const changerMdp = async () => {
    if (mdp.nouveau !== mdp.confirmation) { alert('Les deux nouveaux mots de passe ne sont pas identiques.'); return; }
    try {
      await changerMotDePasse(mdp.actuel, mdp.nouveau);
      setMdp({ actuel: '', nouveau: '', confirmation: '' });
      setInfo('Mot de passe changé. Vos autres appareils devront se reconnecter.');
    } catch (e) { alert((e as Error).message); }
  };

  const deconnecter = async () => {
    await synchroniser().catch(() => undefined);
    if (nbAEnvoyer() > 0 && !confirm(`${nbAEnvoyer()} modification(s) n'ont pas encore pu être envoyées au serveur et seront perdues. Se déconnecter quand même ?`)) return;
    await seDeconnecter();
    memoriser(null);
    await oublierDonneesLocales();
    location.reload();
  };

  const enregistrer = async () => {
    if (!c) return;
    await db.reglages.put({ cle: 'compagnie', valeur: c });
    setInfo('Informations enregistrées.');
  };

  const sauvegarder = async () => {
    telecharger(`compagnie-sauvegarde-${aujourdhui()}.json`, JSON.stringify(await exporterTout(), null, 1));
    await db.reglages.put({ cle: 'derniereSauvegarde', valeur: new Date().toISOString() });
  };

  const lireFichier = (accept: string, traiter: (texte: string) => Promise<void>) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const fichier = input.files?.[0];
      if (!fichier) return;
      try { await traiter(await fichier.text()); } catch (e) { alert((e as Error).message); }
    };
    input.click();
  };

  const restaurerSauvegarde = () => lireFichier('.json,application/json', async (texte) => {
    if (!confirm('Restaurer cette sauvegarde ? Toutes les données actuelles de cet appareil seront remplacées.')) return;
    await restaurer(JSON.parse(texte));
    setC(await lireCompagnie());
    setInfo('Sauvegarde restaurée.');
  });

  const importerCsv = () => lireFichier('.csv,text/csv', async (texte) => {
    const liste = institutionsDepuisCsv(texte);
    const existants = new Set(institutions.map((i) => i.nom.toLowerCase()));
    const nouvelles = liste.filter((i) => !existants.has(i.nom.toLowerCase()));
    if (!confirm(`${nouvelles.length} institution(s) à importer (${liste.length - nouvelles.length} déjà présente(s), ignorée(s)). Continuer ?`)) return;
    await db.institutions.bulkAdd(nouvelles);
    setInfo(`${nouvelles.length} institution(s) importée(s).`);
  });

  const exporterInstitutions = () => telecharger(`institutions-${aujourdhui()}.csv`, versCsv(institutions as never, [
    { cle: 'nom', titre: 'Nom' }, { cle: 'type', titre: 'Type' }, { cle: 'statut', titre: 'Statut' },
    { cle: 'ville', titre: 'Ville' }, { cle: 'departement', titre: 'Département' }, { cle: 'region', titre: 'Région' },
    { cle: 'adresse', titre: 'Adresse' }, { cle: 'email', titre: 'E-mail' }, { cle: 'telephone', titre: 'Téléphone' },
    { cle: 'siteWeb', titre: 'Site web' }, { cle: 'tags', titre: 'Étiquettes' }, { cle: 'notes', titre: 'Notes' },
  ]), 'text/csv');

  const exporterContacts = async () => {
    const contacts = await db.contacts.toArray();
    const lignes = contacts.map((k) => ({ ...k, institution: institutions.find((i) => i.id === k.institutionId)?.nom ?? '' }));
    telecharger(`contacts-${aujourdhui()}.csv`, versCsv(lignes, [
      { cle: 'civilite', titre: 'Civilité' }, { cle: 'prenom', titre: 'Prénom' }, { cle: 'nom', titre: 'Nom' },
      { cle: 'fonction', titre: 'Fonction' }, { cle: 'institution', titre: 'Institution' },
      { cle: 'email', titre: 'E-mail' }, { cle: 'telephone', titre: 'Téléphone' }, { cle: 'notes', titre: 'Notes' },
      { cle: 'origineEmail', titre: "Origine de l'adresse" }, { cle: 'sourceDonnees', titre: 'Source' }, { cle: 'collecteLe', titre: 'Collectée le' },
    ]), 'text/csv');
  };

  return (
    <>
      <div className="entete"><h1>Réglages</h1>{info && <span className="discret">{info}</span>}</div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>La compagnie</h2>
        <p className="discret">Ces informations remplissent automatiquement l'en-tête et la signature des courriers.</p>
        {c && <div className="formulaire">
          {CHAMPS.map((ch) => (
            <Champ key={ch.cle} label={ch.label} large={ch.large}>
              {ch.large
                ? <textarea rows={2} style={{ minHeight: 0 }} value={c[ch.cle]} onChange={(e) => setC({ ...c, [ch.cle]: e.target.value })} />
                : <input value={c[ch.cle]} onChange={(e) => setC({ ...c, [ch.cle]: e.target.value })} />}
            </Champ>
          ))}
        </div>}
        <button className="principal" onClick={enregistrer} disabled={!c}>Enregistrer</button>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Facturation</h2>
        <p className="discret">Chaque émetteur (l'association, votre entreprise individuelle…) a ses propres mentions et sa propre numérotation (F-M-2027-001, F-B-2027-001…). Le régime de TVA dépend du statut : en cas de doute, demandez à votre expert-comptable.</p>
        {fa && <>
          {fa.emetteurs.map((em) => <FicheEmetteur key={em.id} e={em} seul={fa.emetteurs.length === 1}
            onChange={(m) => setFa({ ...fa, emetteurs: fa.emetteurs.map((x) => (x.id === em.id ? { ...x, ...m } : x)) })}
            onRetirer={() => { if (confirm(`Retirer l'émetteur « ${em.nom} » ? Ses documents déjà émis restent intacts (numéro et en-tête), mais ils seront rattachés au premier émetteur de la liste pour les nouveaux calculs.`)) setFa({ ...fa, emetteurs: fa.emetteurs.filter((x) => x.id !== em.id) }); }} />)}
          <button className="petit" onClick={() => setFa({ ...fa, emetteurs: [...fa.emetteurs, nouvelEmetteur({ forme: 'Entreprise individuelle', prefixe: 'B' })] })}>+ Ajouter un émetteur</button>
          <div className="formulaire" style={{ marginTop: '1rem' }}>
            <Champ label="Délai de paiement (jours)"><input type="number" value={fa.delaiPaiementJours} onChange={(e) => setFa({ ...fa, delaiPaiementJours: Number(e.target.value) })} /></Champ>
            <Champ label="Validité des devis (jours)"><input type="number" value={fa.validiteDevisJours} onChange={(e) => setFa({ ...fa, validiteDevisJours: Number(e.target.value) })} /></Champ>
          </div>
        </>}
        <button className="principal" onClick={enregistrerFacturation} disabled={!fa}>Enregistrer</button>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Sauvegarde</h2>
        <p className="discret">
          Les données ({compte?.institutions ?? 0} institutions, {compte?.contacts ?? 0} contacts, {compte?.echanges ?? 0} échanges,
          {' '}{compte?.courriers ?? 0} courriers) sont partagées entre tous les comptes et tous les appareils, et restent
          utilisables sans connexion. Une sauvegarde téléchargée de temps en temps reste une bonne précaution.
        </p>
        {auto && (auto.niveau === 'alerte'
          ? <div className="avertissement">{auto.texte}</div>
          : <p>{auto.texte}</p>)}
        <p className="discret">{decrireSauvegardeManuelle(derniereManuelle)}</p>
        <div className="avertissement">Restaurer une sauvegarde remplace les données <strong>pour tout le monde</strong>.</div>
        <div className="actions">
          <button className="principal" onClick={sauvegarder}>Télécharger une sauvegarde</button>
          <button onClick={restaurerSauvegarde}>Restaurer une sauvegarde…</button>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Mon compte : {utilisateurMemorise()?.identifiant}</h2>
        <div className="formulaire">
          <Champ label="Mot de passe actuel"><input type="password" autoComplete="current-password" value={mdp.actuel} onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })} /></Champ>
          <Champ label="Nouveau mot de passe (8 caractères min.)"><input type="password" autoComplete="new-password" value={mdp.nouveau} onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })} /></Champ>
          <Champ label="Confirmation"><input type="password" autoComplete="new-password" value={mdp.confirmation} onChange={(e) => setMdp({ ...mdp, confirmation: e.target.value })} /></Champ>
        </div>
        <div className="actions">
          <button onClick={changerMdp} disabled={!mdp.actuel || mdp.nouveau.length < 8}>Changer le mot de passe</button>
          <button className="danger" onClick={deconnecter}>Se déconnecter</button>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Tableurs (Excel, LibreOffice)</h2>
        <p className="discret">
          Import d'institutions depuis un fichier CSV : une ligne par institution, avec au moins une colonne « Nom ».
          Colonnes reconnues : Type, Ville, Département, Région, Adresse, E-mail, Téléphone, Site web, Statut, Étiquettes, Notes.
        </p>
        <div className="actions">
          <button onClick={importerCsv}>Importer des institutions (CSV)…</button>
          <button onClick={exporterInstitutions}>Exporter les institutions</button>
          <button onClick={exporterContacts}>Exporter les contacts</button>
        </div>
      </div>
    </>
  );
}

function FicheEmetteur({ e, seul, onChange, onRetirer }: { e: Emetteur; seul: boolean; onChange: (m: Partial<Emetteur>) => void; onRetirer: () => void }) {
  const champ = (k: keyof Emetteur, label: string, large = false, aide = '') => (
    <Champ label={label} large={large}>
      {large && k === 'adresse'
        ? <textarea rows={2} style={{ minHeight: 0 }} value={e[k] as string} onChange={(ev) => onChange({ [k]: ev.target.value })} />
        : <input value={e[k] as string} placeholder={aide} onChange={(ev) => onChange({ [k]: ev.target.value })} />}
    </Champ>
  );
  return (
    <fieldset className="emetteur">
      <legend>{e.nom || 'Nouvel émetteur'}{e.forme === 'Entreprise individuelle' ? ' (EI)' : ''}</legend>
      <div className="formulaire">
        {champ('nom', 'Nom sur les documents')}
        <Champ label="Forme"><select value={e.forme} onChange={(ev) => onChange({ forme: ev.target.value as Emetteur['forme'] })}>{FORMES_EMETTEUR.map((x) => <option key={x}>{x}</option>)}</select></Champ>
        {champ('adresse', 'Adresse', true)}
        {champ('email', 'E-mail')}
        {champ('telephone', 'Téléphone')}
        {champ('siret', 'SIRET')}
        {champ('ape', 'Code APE / NAF', false, '9001Z')}
        {champ('licence', "Licence d'entrepreneur du spectacle", false, 'PLATESV-…')}
        <Champ label="Régime de TVA">
          <select value={e.regimeTva} onChange={(ev) => onChange({ regimeTva: ev.target.value as RegimeTva })}>
            <option value="franchise">Franchise en base : {REGIMES_TVA.franchise}</option>
            <option value="association">Association non lucrative : {REGIMES_TVA.association}</option>
            <option value="assujetti">Assujetti à la TVA (TVA facturée)</option>
          </select>
        </Champ>
        {e.regimeTva === 'assujetti' && <Champ label="Taux par défaut (%)"><select value={e.tauxDefaut} onChange={(ev) => onChange({ tauxDefaut: Number(ev.target.value) })}>{[5.5, 10, 20, 2.1, 0].map((x) => <option key={x} value={x}>{String(x).replace('.', ',')} %{x === 5.5 ? ' (vente de spectacles)' : ''}</option>)}</select></Champ>}
        {champ('prefixe', 'Préfixe de numérotation', false, 'M')}
        {champ('iban', 'IBAN')}
        {champ('bic', 'BIC')}
        {champ('mentions', 'Mention libre en bas des documents', true)}
      </div>
      {!seul && <button className="petit danger" onClick={onRetirer}>Retirer cet émetteur</button>}
    </fieldset>
  );
}
