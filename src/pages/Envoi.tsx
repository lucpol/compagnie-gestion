import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, dansNJours, db, maintenant, nouvelEchange, type Liste, type Modele } from '../db';
import { aCompleter, lienMailto, remplir } from '../lib/courrier';
import { lots, mailtoCci, resoudreDestinataires } from '../lib/envoi';
import { Champ, SelectInstitution, Vide, useCompagnie, useContacts, useInstitutions, useOppositions } from '../components/ui';
import { MENTION_OPPOSITION_DEFAUT, peutSolliciter, peutSolliciterInstitution } from '../lib/rgpd';

const TAILLE_LOT = 40;

export default function Envoi() {
  const etat = (useLocation().state ?? {}) as { institutionIds?: number[]; contactIds?: number[] };
  const institutions = useInstitutions();
  const contacts = useContacts();
  const compagnie = useCompagnie();
  const modeles = useLiveQuery(() => db.modeles.toArray(), [], [] as Modele[]);
  const listes = useLiveQuery(() => db.listes.orderBy('nom').toArray(), [], [] as Liste[]);
  const oppositions = useOppositions();
  const mention = useLiveQuery(async () => ((await db.reglages.get('mentionRgpd'))?.valeur as string) ?? MENTION_OPPOSITION_DEFAUT, [], MENTION_OPPOSITION_DEFAUT);
  const [avecMention, setAvecMention] = useState(true);

  const [sel, setSel] = useState({ institutionIds: etat.institutionIds ?? [], contactIds: etat.contactIds ?? [] });
  const [exclus, setExclus] = useState<Set<string>>(new Set());
  const [objet, setObjet] = useState('');
  const [corps, setCorps] = useState('');
  const [modeleId, setModeleId] = useState<number>();
  const [mode, setMode] = useState<'cci' | 'perso'>('cci');
  const [ouverts, setOuverts] = useState<Set<string>>(new Set());
  const [relance, setRelance] = useState(15);
  const [info, setInfo] = useState('');

  useEffect(() => {
    const m = modeles.find((x) => x.id === modeleId);
    if (m) { setObjet(m.objet); setCorps(m.corps); }
  }, [modeleId]);

  const { destinataires, sansEmail } = useMemo(() => resoudreDestinataires(sel, institutions, contacts), [sel, institutions, contacts]);
  // RGPD : liste d'opposition et adresses reconstituées non vérifiées sont toujours écartées.
  const bloque = (d: (typeof destinataires)[number]) => (d.contact ? peutSolliciter(d.contact, d.institution, oppositions) : peutSolliciterInstitution(d.institution!, oppositions));
  const actifs = destinataires.filter((d) => !exclus.has(d.cle) && bloque(d).ok);
  const corpsFinal = avecMention && mention.trim() ? `${corps.trimEnd()}\n\n${mention}` : corps;
  const flash = (t: string) => { setInfo(t); setTimeout(() => setInfo(''), 3000); };

  // En copie cachée, tout le monde reçoit le même texte : variables remplies sans destinataire (formule neutre).
  const commun = { objet: remplir(objet, { compagnie }, { sansDestinataire: true }), corps: remplir(corpsFinal, { compagnie }, { sansDestinataire: true }) };
  const perso = (d: (typeof actifs)[number]) => ({
    objet: remplir(objet, { compagnie, contact: d.contact, institution: d.institution }),
    corps: remplir(corpsFinal, { compagnie, contact: d.contact, institution: d.institution }),
  });
  const manques = aCompleter(`${commun.objet}\n${commun.corps}`);
  const varsPerso = /\{\{\s*(contact|institution)\./.test(objet + corps);

  const chargerListe = (id: number) => {
    const l = listes.find((x) => x.id === id);
    if (l) setSel({ institutionIds: [...new Set([...sel.institutionIds, ...l.institutionIds])], contactIds: [...new Set([...sel.contactIds, ...l.contactIds])] });
  };

  const enregistrerListe = async () => {
    const nom = prompt('Nom de la liste de diffusion :', 'Programmateurs');
    if (!nom) return;
    const existante = listes.find((l) => l.nom.toLowerCase() === nom.toLowerCase());
    const contactIds = actifs.filter((d) => d.contact).map((d) => d.contact!.id!);
    const institutionIds = actifs.filter((d) => !d.contact).map((d) => d.institution!.id!);
    await db.listes.put({ ...(existante ?? {}), nom, contactIds, institutionIds });
    flash(`Liste « ${nom} » enregistrée (${actifs.length} destinataires).`);
  };

  const noterEnvoi = async () => {
    if (!confirm(`Noter cet envoi dans l'historique de ${actifs.length} destinataire(s), avec une relance dans ${relance} jours ?`)) return;
    await db.transaction('rw', db.echanges, db.institutions, async () => {
      for (const d of actifs) {
        await db.echanges.add(nouvelEchange({
          date: aujourdhui(), canal: 'E-mail', sens: 'envoyé', institutionId: d.institution?.id, contactId: d.contact?.id,
          objet: mode === 'cci' ? commun.objet : perso(d).objet, resume: 'Envoi groupé',
          prochaineAction: relance ? 'Relancer si pas de réponse' : '', relanceLe: relance ? dansNJours(relance) : '',
        }));
        if (d.institution?.statut === 'À contacter') await db.institutions.update(d.institution.id!, { statut: 'Contacté', modifieLe: maintenant() });
      }
    });
    flash(`Envoi noté pour ${actifs.length} destinataire(s).`);
  };

  const copier = async (t: string, quoi: string) => { await navigator.clipboard.writeText(t); flash(`${quoi} copié(es).`); };

  return (
    <>
      <div className="entete"><h1>Envoi groupé</h1>{info && <span className="discret">{info}</span>}</div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>1. Destinataires ({actifs.length})</h2>
          <div className="actions">
            {listes.length > 0 && (
              <select style={{ width: 'auto' }} value="" onChange={(e) => e.target.value && chargerListe(Number(e.target.value))}>
                <option value="">Ajouter une liste…</option>
                {listes.map((l) => <option key={l.id} value={l.id}>{l.nom} ({l.contactIds.length + l.institutionIds.length})</option>)}
              </select>
            )}
            <div style={{ width: 230 }}>
              <SelectInstitution vide="Ajouter une institution…" onChange={(v) => v && setSel({ ...sel, institutionIds: [...new Set([...sel.institutionIds, v])] })} />
            </div>
            {actifs.length > 0 && <button className="petit" onClick={enregistrerListe}>Enregistrer comme liste</button>}
          </div>
        </div>
        {destinataires.length === 0 ? (
          <Vide>Aucun destinataire. Sélectionnez des institutions (onglet Institutions) ou des contacts, ou ajoutez une liste.</Vide>
        ) : (
          <ul className="liste">
            {destinataires.map((d) => {
              const v = bloque(d);
              return (
                <li key={d.cle} className={v.ok ? undefined : 'bloque'}>
                  <input type="checkbox" disabled={!v.ok} checked={v.ok && !exclus.has(d.cle)} onChange={() => setExclus((x) => { const n = new Set(x); if (n.has(d.cle)) n.delete(d.cle); else n.add(d.cle); return n; })} />
                  <div className="ligne">
                    <div className="titre">{d.nom}</div>
                    <div className="discret">{d.email}{d.contact && d.institution && ` · ${d.institution.nom}`}</div>
                    {!v.ok && <div className="retard">Écarté (RGPD) : {v.raison}{d.contact && <> · <Link to={`/contacts/${d.contact.id}`}>voir la fiche</Link></>}</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {sansEmail.length > 0 && <div className="avertissement">Sans adresse e-mail, donc ignoré(s) : {sansEmail.join(', ')}.</div>}
        {(sel.institutionIds.length > 0 || sel.contactIds.length > 0) && <button className="petit" onClick={() => { setSel({ institutionIds: [], contactIds: [] }); setExclus(new Set()); }}>Vider la sélection</button>}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>2. Message</h2>
        <div className="formulaire">
          <Champ label="Partir d'un modèle">
            <select value={modeleId ?? ''} onChange={(e) => setModeleId(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— Page blanche —</option>
              {modeles.map((m) => <option key={m.id} value={m.id}>{m.titre}</option>)}
            </select>
          </Champ>
          <Champ label="Envoi">
            <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="cci">Même message pour tous, en copie cachée</option>
              <option value="perso">Personnalisé, un e-mail par destinataire</option>
            </select>
          </Champ>
          <Champ label="Objet" large><input value={objet} onChange={(e) => setObjet(e.target.value)} /></Champ>
          <Champ label="Texte (variables {{…}} acceptées)" large><textarea className="lettre" style={{ minHeight: '16rem' }} value={corps} onChange={(e) => setCorps(e.target.value)} /></Champ>
        </div>
        <label className="coche"><input type="checkbox" checked={avecMention} onChange={(e) => setAvecMention(e.target.checked)} /> Ajouter en bas la mention « répondez STOP pour ne plus être sollicité(e) » (recommandé, modifiable dans <Link to="/rgpd">RGPD</Link>).</label>
        {mode === 'cci' && varsPerso && (
          <div className="avertissement">En copie cachée, tout le monde reçoit le même texte : la formule d'appel devient « Madame, Monsieur, » et les variables du destinataire restent vides. Choisissez « Personnalisé » pour les remplir.</div>
        )}
        {manques.length > 0 && <div className="avertissement"><strong>À compléter avant l'envoi :</strong> {[...new Set(manques)].join(' · ')}</div>}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>3. Envoyer</h2>
        {actifs.length === 0 || !objet ? <Vide>Choisissez des destinataires et écrivez un objet.</Vide> : mode === 'cci' ? (
          <>
            <p className="discret">Votre messagerie s'ouvre avec les destinataires en copie cachée (Cci), par lots de {TAILLE_LOT}. Si le texte n'apparaît pas (message trop long pour le lien), utilisez « Copier le texte ».</p>
            <div className="actions">
              {lots(actifs, TAILLE_LOT).map((l, n, t) => (
                <a key={n} className="bouton principal" href={mailtoCci(l.map((d) => d.email), commun.objet, commun.corps)}>
                  Ouvrir la messagerie{t.length > 1 ? ` (lot ${n + 1}/${t.length})` : ''}
                </a>
              ))}
              <button onClick={() => copier(actifs.map((d) => d.email).join(', '), 'Adresses')}>Copier les adresses</button>
              <button onClick={() => copier(commun.corps, 'Texte')}>Copier le texte</button>
            </div>
          </>
        ) : (
          <>
            <p className="discret">Chaque e-mail s'ouvre prêt à partir, avec le nom et l'institution du destinataire.</p>
            <ul className="liste">
              {actifs.map((d) => {
                const m = perso(d);
                return (
                  <li key={d.cle}>
                    <div className="ligne"><div className="titre">{ouverts.has(d.cle) && '✓ '}{d.nom}</div><div className="discret">{m.objet}</div></div>
                    <a className={`bouton petit${ouverts.has(d.cle) ? '' : ' principal'}`} href={lienMailto(d.email, m.objet, m.corps)} onClick={() => setOuverts((o) => new Set(o).add(d.cle))}>Ouvrir</a>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {actifs.length > 0 && objet && (
          <div className="actions" style={{ marginTop: '1rem', alignItems: 'center' }}>
            <span className="discret">Une fois envoyé :</span>
            <select style={{ width: 'auto' }} value={relance} onChange={(e) => setRelance(Number(e.target.value))}>
              <option value={0}>sans relance</option>
              {[7, 15, 30].map((j) => <option key={j} value={j}>relance dans {j} jours</option>)}
            </select>
            <button onClick={noterEnvoi}>✓ Noter l'envoi dans l'historique</button>
          </div>
        )}
      </div>
      <p className="discret"><Link to="/institutions">← Retour aux institutions</Link></p>
    </>
  );
}
