import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { db, maintenant } from '../db';
import { Vide, useInstitutions } from '../components/ui';
import { NOMS_DEPARTEMENTS } from '../data/noms-departements';
import { REGIONS } from '../data/regions';
import { SOURCES, bilanImportees, chercher, effacerInstitutions, estImportee, typeReclasse, fusionner, indexDoublons, versInstitution, type Candidat, type SourceOD } from '../lib/opendata';

const TOUS_DEPS = NOMS_DEPARTEMENTS.map(([c]) => c);
const PAR_PAGE = 300;

/** Pré-remplit la base à partir de l'Open Data (Basilic, PLATESV, festivals, annuaire des entreprises). */
export default function ImportOpenData() {
  const institutions = useInstitutions();
  const [zone, setZone] = useState('FR');
  const [sources, setSources] = useState<Set<SourceOD>>(new Set(['Basilic', 'Festivals', 'PLATESV']));
  const [resultats, setResultats] = useState<Candidat[] | null>(null);
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [progres, setProgres] = useState('');
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [filtre, setFiltre] = useState({ source: '', type: '', q: '' });
  const [visibles, setVisibles] = useState(PAR_PAGE);
  const arret = useRef(false);
  const [effacement, setEffacement] = useState('');
  const [reclassement, setReclassement] = useState<{ changements: { id: number; type: string }[]; bilan: [string, number][] } | null>(null);
  const [etatReclasse, setEtatReclasse] = useState('');

  const analyser = () => {
    const changements: { id: number; type: string }[] = [];
    const bilan = new Map<string, number>();
    for (const i of institutions) {
      const t = typeReclasse(i);
      if (!t) continue;
      changements.push({ id: i.id!, type: t });
      const k = `${i.type} → ${t}`;
      bilan.set(k, (bilan.get(k) ?? 0) + 1);
    }
    setReclassement({ changements, bilan: [...bilan].sort((a, b) => b[1] - a[1]) });
    setEtatReclasse('');
  };

  const reclasser = async () => {
    if (!reclassement) return;
    const { changements } = reclassement;
    const t = maintenant();
    for (let k = 0; k < changements.length; k += 1000) {
      const lot = changements.slice(k, k + 1000);
      await db.transaction('rw', db.institutions, async () => {
        for (const c of lot) await db.institutions.update(c.id, { type: c.type, modifieLe: t });
      });
      setEtatReclasse(`Reclassement : ${Math.min(k + 1000, changements.length)} / ${changements.length}`);
    }
    setEtatReclasse(`${changements.length} fiches reclassées.`);
    setReclassement(null);
  };

  const effacer = async () => {
    const { intactes, travaillees } = await bilanImportees();
    if (!intactes.length && !travaillees.length) { alert('Aucune fiche importée depuis l\'Open Data.'); return; }
    let ids = intactes.map((i) => i.id!);
    if (!confirm(`Effacer les ${intactes.length} fiches importées auxquelles rien n'a été ajouté ?\n\nL'effacement vaut pour tous les appareils et tous les comptes. Vous pourrez réimporter plus tard. La liste d'opposition (RGPD) n'est pas touchée.`)) return;
    if (travaillees.length && confirm(`${travaillees.length} autres fiches importées ont été travaillées (statut changé, ou reliées à un contact, un échange, un courrier, une liste, un projet…).\n\nOK : les effacer aussi (les contacts et échanges restent, sans institution).\nAnnuler : les garder.`)) ids = ids.concat(travaillees.map((i) => i.id!));
    setEffacement(`Effacement : 0 / ${ids.length}`);
    await effacerInstitutions(ids, undefined, (n) => setEffacement(`Effacement : ${n} / ${ids.length}`));
    setEffacement(`${ids.length} fiches effacées.`);
  };

  const deps = zone === 'FR' ? TOUS_DEPS : zone.startsWith('R') ? REGIONS.find((r) => r.code === zone.slice(1))!.deps : [zone];
  const connu = useMemo(() => indexDoublons(institutions).connu, [institutions]);

  const lancer = async () => {
    arret.current = false;
    setResultats(null); setErreurs([]); setChoix(new Set());
    const trouves: Candidat[] = [];
    const errs: string[] = [];
    let n = 0;
    const total = deps.length * sources.size;
    for (const src of sources) {
      for (const dep of deps) {
        if (arret.current) break;
        setProgres(`${SOURCES[src].nom} – département ${dep} (${++n}/${total}) · ${trouves.length} trouvé(s)`);
        try { trouves.push(...(await chercher(src, dep))); }
        catch (e) { errs.push(`${SOURCES[src].nom}, ${dep} : ${(e as Error).message}`); }
      }
    }
    const uniques = fusionner(trouves);
    setResultats(uniques);
    setChoix(new Set(uniques.filter((c) => !connu(c)).map((c) => c.cle)));
    setErreurs(errs);
    setProgres('');
    setVisibles(PAR_PAGE);
  };

  const filtres = (resultats ?? []).filter((c) => (!filtre.source || c.source === filtre.source) && (!filtre.type || c.type === filtre.type)
    && (!filtre.q || `${c.nom} ${c.ville} ${c.details}`.toLowerCase().includes(filtre.q.toLowerCase())));
  const types = [...new Set((resultats ?? []).map((c) => c.type))].sort();
  const nbChoisis = (resultats ?? []).filter((c) => choix.has(c.cle)).length;

  const importer = async () => {
    const aImporter = (resultats ?? []).filter((c) => choix.has(c.cle) && !connu(c));
    if (!aImporter.length || !confirm(`Créer ${aImporter.length} fiche(s) d'institution ? Elles seront marquées « open data », statut « À contacter », avec leur source.`)) return;
    try {
      for (let i = 0; i < aImporter.length; i += 500) {
        setProgres(`Import ${Math.min(i + 500, aImporter.length)}/${aImporter.length}…`);
        await db.institutions.bulkAdd(aImporter.slice(i, i + 500).map((c) => versInstitution(c)));
      }
    } catch (e) {
      setProgres('');
      alert(`L'import s'est arrêté : ${(e as Error).message}. Relancez la recherche : les fiches déjà créées seront reconnues.`);
      return;
    }
    setProgres('');
    setChoix(new Set());
    alert(`${aImporter.length} institution(s) importée(s). Elles se synchronisent avec le serveur en arrière-plan.`);
  };

  const basculerTout = (val: boolean) => setChoix((x) => {
    const n = new Set(x);
    filtres.forEach((c) => { if (val && !connu(c)) n.add(c.cle); else n.delete(c.cle); });
    return n;
  });

  return (
    <>
      <div className="entete"><h1>Importer depuis l'Open Data</h1></div>
      <div className="carte">
        <p className="discret" style={{ marginTop: 0 }}>Données publiques et gratuites (Licence Ouverte), interrogées en direct. Chaque fiche créée garde sa source et la date d'import (RGPD). Ces bases ne donnent pas les e-mails nominatifs : les contacts se qualifient ensuite à la main.</p>
        <div className="formulaire">
          <label className="champ"><span>Zone</span>
            <select value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="FR">Toute la France (métropole et Corse)</option>
              <optgroup label="Régions">{REGIONS.map((r) => <option key={r.code} value={`R${r.code}`}>{r.nom}</option>)}</optgroup>
              <optgroup label="Départements">{NOMS_DEPARTEMENTS.map(([c, n]) => <option key={c} value={c}>{c} – {n}</option>)}</optgroup>
            </select>
          </label>
        </div>
        {(Object.keys(SOURCES) as SourceOD[]).map((s) => (
          <label key={s} className="coche">
            <input type="checkbox" checked={sources.has(s)} onChange={(e) => setSources((x) => { const n = new Set(x); if (e.target.checked) n.add(s); else n.delete(s); return n; })} />
            <span><strong>{SOURCES[s].nom}</strong> : {SOURCES[s].detail}. <a href={SOURCES[s].url} target="_blank" rel="noreferrer">Source</a>
              {s === 'Ecoles' && <span className="discret"> Environ 2 000 établissements en Île-de-France. Étiquetés collège ou lycée, public ou privé, section théâtre, éducation prioritaire.</span>}
              {s === 'Entreprises' && <span className="discret"> Très nombreuses (dizaines de milliers en France) : plutôt par région ou département.</span>}</span>
          </label>
        ))}
        <div className="actions">
          <button disabled={!!progres} title="Vague 1 du démarchage" onClick={() => { setZone('R11'); setSources(new Set(['Ecoles'])); }}>Raccourci : collèges et lycées d'Île-de-France</button>
          <button className="principal" disabled={!!progres || !sources.size} onClick={lancer}>Chercher ({deps.length} département{deps.length > 1 ? 's' : ''})</button>
          {progres && <button onClick={() => { arret.current = true; }}>Arrêter</button>}
          {progres && <span className="discret" style={{ alignSelf: 'center' }}>{progres}</span>}
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Reclasser les fiches importées</h2>
        <p className="discret">Repère les vrais programmateurs cachés dans les fiches « Autre » ou « Compagnie / partenaire » : lieux recensés par Basilic, licences PLATESV de catégorie 1 (exploitants de lieux), code NAF 90.04Z (gestion de salles), mots du nom (salle, festival, scène…). À l'inverse, une structure de l'annuaire des entreprises nommée « Théâtre de… » mais en NAF 90.01Z (troupe) repasse en compagnie. Seules les fiches importées sont concernées, et vous voyez le détail avant d'appliquer.</p>
        <div className="actions">
          <button onClick={analyser} disabled={etatReclasse.startsWith('Reclassement')}>Analyser</button>
          {reclassement && reclassement.changements.length > 0 && <button className="principal" onClick={reclasser}>Appliquer ({reclassement.changements.length} fiches)</button>}
          {etatReclasse && <span className="discret" style={{ alignSelf: 'center' }}>{etatReclasse}</span>}
        </div>
        {reclassement && (reclassement.changements.length === 0 ? <p className="discret">Rien à reclasser.</p> : (
          <ul className="liste">{reclassement.bilan.map(([k, n]) => <li key={k}><span>{k}</span><strong className="montant">{n}</strong></li>)}</ul>
        ))}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Effacer les données importées</h2>
        <p className="discret">Retire toutes les fiches venues de l'Open Data. Celles que vous avez complétées (statut, contact, échange…) ne sont effacées que si vous le confirmez. Vos fiches saisies à la main ne sont jamais touchées.</p>
        <div className="actions">
          <button className="danger" disabled={!!progres || effacement.startsWith('Effacement')} onClick={effacer}>Effacer les fiches importées ({institutions.filter(estImportee).length})</button>
          {effacement && <span className="discret" style={{ alignSelf: 'center' }}>{effacement}</span>}
        </div>
      </div>

      {erreurs.length > 0 && <div className="avertissement">{erreurs.length} recherche(s) en échec (source momentanément indisponible ?) : {erreurs.slice(0, 5).join(' ; ')}{erreurs.length > 5 && '…'}</div>}

      {resultats && (
        <div className="carte">
          <div className="entete">
            <h2 style={{ margin: 0 }}>{resultats.length} structure(s) trouvée(s) · {nbChoisis} à importer</h2>
            <button className="principal" disabled={!nbChoisis || !!progres} onClick={importer}>Importer {nbChoisis} fiche(s)</button>
          </div>
          <div className="filtres">
            <input type="search" placeholder="Filtrer (nom, ville…)" value={filtre.q} onChange={(e) => setFiltre({ ...filtre, q: e.target.value })} />
            <select value={filtre.source} onChange={(e) => setFiltre({ ...filtre, source: e.target.value })}>
              <option value="">Toutes les sources</option>{(Object.keys(SOURCES) as SourceOD[]).map((s) => <option key={s} value={s}>{SOURCES[s].nom}</option>)}
            </select>
            <select value={filtre.type} onChange={(e) => setFiltre({ ...filtre, type: e.target.value })}>
              <option value="">Tous les types</option>{types.map((t) => <option key={t}>{t}</option>)}
            </select>
            <button className="petit" onClick={() => basculerTout(true)}>Tout cocher ({filtres.length})</button>
            <button className="petit" onClick={() => basculerTout(false)}>Tout décocher</button>
          </div>
          {filtres.length === 0 ? <Vide>Aucun résultat.</Vide> : (
            <ul className="liste">
              {filtres.slice(0, visibles).map((c) => {
                const deja = connu(c);
                return (
                  <li key={c.cle} className={deja ? 'bloque' : undefined}>
                    <input type="checkbox" disabled={deja} checked={!deja && choix.has(c.cle)} onChange={() => setChoix((x) => { const n = new Set(x); if (n.has(c.cle)) n.delete(c.cle); else n.add(c.cle); return n; })} />
                    <div className="ligne">
                      <div className="titre">{c.nom}</div>
                      <div className="discret">{[c.type, c.ville || c.codePostal, c.codeDepartement && `(${c.codeDepartement})`, SOURCES[c.source].nom].filter(Boolean).join(' · ')}</div>
                      {c.details && <div className="discret">{c.details}</div>}
                      {deja && <div className="discret">Déjà dans la base</div>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {filtres.length > visibles && <button className="petit" onClick={() => setVisibles(visibles + PAR_PAGE)}>Afficher {Math.min(PAR_PAGE, filtres.length - visibles)} de plus ({filtres.length - visibles} restants)</button>}
        </div>
      )}
      <p className="discret"><Link to="/institutions">← Institutions</Link></p>
    </>
  );
}
