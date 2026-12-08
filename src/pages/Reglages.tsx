import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, lireCompagnie, type Compagnie } from '../db';
import { exporterTout, institutionsDepuisCsv, restaurer, telecharger, versCsv } from '../lib/donnees';
import { Champ, useInstitutions } from '../components/ui';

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

  useEffect(() => { lireCompagnie().then(setC); }, []);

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
        <h2 style={{ marginTop: 0 }}>Sauvegarde</h2>
        <div className="avertissement">
          Les données sont enregistrées <strong>sur cet appareil uniquement</strong> ({compte?.institutions ?? 0} institutions,
          {' '}{compte?.contacts ?? 0} contacts, {compte?.echanges ?? 0} échanges, {compte?.courriers ?? 0} courriers).
          Faites une sauvegarde régulière ; elle permet aussi de transférer les données vers un autre appareil.
        </div>
        <div className="actions">
          <button className="principal" onClick={sauvegarder}>Télécharger une sauvegarde</button>
          <button onClick={restaurerSauvegarde}>Restaurer une sauvegarde…</button>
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
