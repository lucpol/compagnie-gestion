import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, STATUTS, TYPES_INSTITUTION, formatDate, maintenant, nomContact, nouvelleInstitution, type Institution, type Statut } from '../db';
import { BadgeStatut, Champ, DateRelance, Vide } from '../components/ui';
import ConseilApproche, { NoteInteret, NotesParPiece } from '../components/ConseilApproche';
import TriInteret from '../components/TriInteret';
import { aLocaliser, cleGeocodage, localiser } from '../lib/carte';
import { indexDoublons, nomDepartement, rechercherEntreprise, type Candidat } from '../lib/opendata';

export default function InstitutionFiche() {
  const { id } = useParams();
  const nouvelle = id === 'nouvelle';
  const num = nouvelle ? undefined : Number(id);
  const navigate = useNavigate();
  const [f, setF] = useState<Institution | null | undefined>(nouvelle ? nouvelleInstitution() : undefined);
  const [tags, setTags] = useState('');
  const [modifie, setModifie] = useState(false);
  const [annuaire, setAnnuaire] = useState<{ etat: string; res: Candidat[] }>({ etat: '', res: [] });

  useEffect(() => {
    if (num === undefined) { setF(nouvelleInstitution()); setTags(''); return; }
    db.institutions.get(num).then((i) => { setF(i ?? null); setTags(i?.tags.join(', ') ?? ''); setModifie(false); });
  }, [num]);

  const contacts = useLiveQuery(() => (num ? db.contacts.where('institutionId').equals(num).sortBy('nom') : []), [num], []);
  const echanges = useLiveQuery(async () => (num ? (await db.echanges.where('institutionId').equals(num).sortBy('date')).reverse() : []), [num], []);
  const liens = useLiveQuery(async () => (num ? {
    projets: await db.projets.where('partenaires').equals(num).toArray(),
    dates: (await db.evenements.where('institutionId').equals(num).sortBy('debut')).reverse(),
    appels: await db.appels.where('institutionId').equals(num).toArray(),
  } : { projets: [], dates: [], appels: [] }), [num], { projets: [], dates: [], appels: [] });
  const courriers = useLiveQuery(async () => (num ? (await db.courriers.where('institutionId').equals(num).sortBy('date')).reverse() : []), [num], []);

  if (f === undefined) return null;
  if (!f) return <p>Institution introuvable. <Link to="/institutions">Retour à la liste</Link></p>;

  const set = <K extends keyof Institution>(k: K, v: Institution[K]) => { setF({ ...f, [k]: v }); setModifie(true); };

  const chercherAnnuaire = async () => {
    if (f.nom.trim().length < 3) { alert("Tapez d'abord le nom de la structure."); return; }
    setAnnuaire({ etat: 'Recherche…', res: [] });
    try {
      const res = await rechercherEntreprise(f.nom, f.codeDepartement);
      setAnnuaire({ etat: res.length ? '' : 'Aucun résultat dans l\'annuaire des entreprises.', res });
    } catch { setAnnuaire({ etat: "Annuaire injoignable (pas de connexion ?).", res: [] }); }
  };

  const reprendre = (c: Candidat) => {
    const maj: Institution = {
      ...f, siret: c.siret, naf: c.naf, adresse: f.adresse || c.adresse, ville: f.ville || c.ville,
      codeDepartement: f.codeDepartement || c.codeDepartement, departement: f.departement || nomDepartement(c.codeDepartement),
      sourceDonnees: f.sourceDonnees || 'Annuaire des entreprises (données publiques, Licence Ouverte)',
    };
    if (c.lat != null && c.lon != null && !f.lat) { maj.lat = c.lat; maj.lon = c.lon; maj.geocodeDe = cleGeocodage(maj); }
    setF(maj); setModifie(true); setAnnuaire({ etat: '', res: [] });
  };

  const enregistrer = async () => {
    if (!f.nom.trim()) { alert('Le nom est obligatoire.'); return; }
    // Anti-doublon : même SIRET, ou même nom dans la même ville.
    const autres = (await db.institutions.toArray()).filter((i) => i.id !== f.id);
    if (indexDoublons(autres).connu({ cle: f.idSource ?? `fiche:${f.id ?? 'nouvelle'}`, siret: f.siret ?? '', nom: f.nom.trim(), ville: f.ville })
      && !confirm('Une institution semblable (même SIRET, ou même nom dans la même ville) existe déjà. Enregistrer quand même ?')) return;
    let donnees = { ...f, nom: f.nom.trim(), tags: tags.split(',').map((t) => t.trim()).filter(Boolean), modifieLe: maintenant() };
    // Place l'institution sur la carte si sa ville ou son adresse a changé (sans bloquer hors connexion).
    if (aLocaliser(donnees)) donnees = await localiser(donnees);
    const nid = await db.institutions.put(donnees);
    setModifie(false);
    setF({ ...donnees, id: nid });
    if (nouvelle) navigate(`/institutions/${nid}`, { replace: true });
  };

  const supprimer = async () => {
    if (!num || !confirm(`Supprimer « ${f.nom} » ? Ses contacts et échanges sont conservés, sans institution.`)) return;
    await db.transaction('rw', db.institutions, db.contacts, db.echanges, db.courriers, async () => {
      await db.contacts.where('institutionId').equals(num).modify({ institutionId: undefined });
      await db.echanges.where('institutionId').equals(num).modify({ institutionId: undefined });
      await db.courriers.where('institutionId').equals(num).modify({ institutionId: undefined });
      await db.institutions.delete(num);
    });
    navigate('/institutions');
  };

  return (
    <>
      <div className="entete">
        <h1>{nouvelle ? 'Nouvelle institution' : f.nom}</h1>
        {!nouvelle && <BadgeStatut statut={f.statut} />}
      </div>

      {!nouvelle && <InteretFiche id={num!} />}

      <div className="carte">
        <div className="formulaire">
          <Champ label="Nom *"><input value={f.nom} onChange={(e) => set('nom', e.target.value)} autoFocus={nouvelle} /></Champ>
          <Champ label="Type">
            <select value={f.type} onChange={(e) => set('type', e.target.value)}>
              {TYPES_INSTITUTION.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Champ>
          <Champ label="Statut du démarchage">
            <select value={f.statut} onChange={(e) => set('statut', e.target.value as Statut)}>
              {STATUTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Champ>
          <Champ label="Priorité">
            <select value={f.priorite} onChange={(e) => set('priorite', Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>★ Haute</option><option value={2}>Normale</option><option value={3}>Basse</option>
            </select>
          </Champ>
          <Champ label="Ville"><input value={f.ville} onChange={(e) => set('ville', e.target.value)} /></Champ>
          <Champ label="Département"><input value={f.departement} onChange={(e) => set('departement', e.target.value)} /></Champ>
          <Champ label="N° de département (carte)"><input value={f.codeDepartement ?? ''} placeholder="rempli d'après la ville" onChange={(e) => set('codeDepartement', e.target.value.trim().toUpperCase() || undefined)} /></Champ>
          <Champ label="Région"><input value={f.region} onChange={(e) => set('region', e.target.value)} /></Champ>
          <Champ label="Pays"><input value={f.pays ?? ''} placeholder="France" list="pays" onChange={(e) => set('pays', e.target.value)} /></Champ>
          <datalist id="pays">{['France', 'Belgique', 'Suisse', 'Luxembourg', 'Monaco', 'Canada', 'Allemagne', 'Italie', 'Espagne', 'Royaume-Uni'].map((p) => <option key={p}>{p}</option>)}</datalist>
          <Champ label="Téléphone"><input type="tel" value={f.telephone} onChange={(e) => set('telephone', e.target.value)} /></Champ>
          <Champ label="E-mail général"><input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Champ>
          <Champ label="Site internet"><input value={f.siteWeb} onChange={(e) => set('siteWeb', e.target.value)} /></Champ>
          <Champ label="Adresse postale" large><textarea rows={2} style={{ minHeight: 0 }} value={f.adresse} onChange={(e) => set('adresse', e.target.value)} /></Champ>
          <Champ label="Étiquettes (séparées par des virgules)" large>
            <input value={tags} placeholder="jeune public, Occitanie, saison 2027-2028" onChange={(e) => { setTags(e.target.value); setModifie(true); }} />
          </Champ>
          <Champ label="SIRET">
            <span className="choix-couleur"><input value={f.siret ?? ''} onChange={(e) => set('siret', e.target.value)} /><button type="button" className="petit" onClick={chercherAnnuaire}>Chercher</button></span>
          </Champ>
          <Champ label="Code NAF / APE"><input value={f.naf ?? ''} placeholder="90.01Z" onChange={(e) => set('naf', e.target.value)} /></Champ>
          {(annuaire.etat || annuaire.res.length > 0) && (
            <div className="champ large encadre-rgpd">
              <span>Annuaire des entreprises : cliquez sur la bonne structure pour reprendre SIRET, adresse et code NAF</span>
              {annuaire.etat && <p className="discret">{annuaire.etat}</p>}
              <ul className="liste">
                {annuaire.res.map((c) => (
                  <li key={c.cle}><button type="button" className="ligne lien-bouton" onClick={() => reprendre(c)}>
                    <div className="titre">{c.nom}</div><div className="discret">{[c.adresse, c.naf, `SIRET ${c.siret}`].filter(Boolean).join(' · ')}</div>
                  </button></li>
                ))}
              </ul>
            </div>
          )}
          <Champ label="Source des coordonnées (RGPD)"><input value={f.sourceDonnees ?? ''} placeholder="site de la structure, annuaire, salon…" onChange={(e) => set('sourceDonnees', e.target.value)} /></Champ>
          <Champ label="Contact uniquement par formulaire ?">
            <select value={f.formulaireSeul ? 'oui' : 'non'} onChange={(e) => set('formulaireSeul', e.target.value === 'oui')}>
              <option value="non">Non : la structure publie des adresses</option>
              <option value="oui">Oui : pas d'adresse nominative (ne pas en reconstituer)</option>
            </select>
          </Champ>
          <Champ label="Notes" large><textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Champ>
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer} disabled={!modifie && !nouvelle}>Enregistrer</button>
          {f.siteWeb && <a className="bouton" href={f.siteWeb.startsWith('http') ? f.siteWeb : `https://${f.siteWeb}`} target="_blank" rel="noreferrer">Site ↗</a>}
          {f.telephone && <a className="bouton" href={`tel:${f.telephone}`}>Appeler</a>}
          {!nouvelle && <Link className="bouton" to={`/institutions/${num}/rendez-vous`}>Préparer le rendez-vous</Link>}
          {!nouvelle && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
      </div>

      {!nouvelle && (
        <>
          <div className="carte">
            <div className="entete"><h2 style={{ margin: 0 }}>Contacts</h2>
              <Link className="bouton petit" to={`/contacts/nouveau?institution=${num}`}>+ Contact</Link></div>
            {contacts.length === 0 ? <Vide>Aucun contact dans cette institution.</Vide> : (
              <ul className="liste">
                {contacts.map((c) => (
                  <li key={c.id}>
                    <Link className="ligne" to={`/contacts/${c.id}`}>
                      <div className="titre">{nomContact(c)}</div>
                      <div className="discret">{[c.fonction, c.email, c.telephone].filter(Boolean).join(' · ')}</div>
                    </Link>
                    <Link className="bouton petit" to={`/courriers/nouveau?institution=${num}&contact=${c.id}`}>✉</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="carte">
            <div className="entete"><h2 style={{ margin: 0 }}>Historique des échanges</h2>
              <div className="actions">
                <Link className="bouton petit" to={`/ventes/nouvelle?institution=${num}`}>+ Piste de vente</Link>
                <Link className="bouton petit" to={`/agenda/nouveau?institution=${num}`}>+ Date</Link>
                <Link className="bouton petit" to={`/echanges/nouveau?institution=${num}`}>+ Échange</Link>
              </div></div>
            {echanges.length === 0 ? <Vide>Aucun échange pour l'instant.</Vide> : (
              <ul className="liste">
                {echanges.map((e) => (
                  <li key={e.id}>
                    <Link className="ligne" to={`/echanges/${e.id}`}>
                      <div className="titre">{formatDate(e.date)} · {e.objet || e.canal}</div>
                      <div className="discret">
                        {e.canal} {e.sens}{e.resume && ` — ${e.resume.slice(0, 120)}`}
                        {e.relanceLe && !e.relanceFaite && <> · Relance : <DateRelance date={e.relanceLe} /></>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {liens.projets.length + liens.dates.length + liens.appels.length > 0 && (
            <div className="carte">
              <h2 style={{ marginTop: 0 }}>Projets, dates et financements</h2>
              <ul className="liste">
                {liens.projets.map((p) => <li key={`p${p.id}`}><Link className="ligne" to={`/projets/${p.id}`}><div className="titre">{p.titre}</div><div className="discret">Projet · {p.type} · {p.statut}</div></Link></li>)}
                {liens.dates.map((d) => <li key={`d${d.id}`}><Link className="ligne" to={`/agenda/${d.id}`}><div className="titre">{formatDate(d.debut)} · {d.titre || d.type}</div><div className="discret">{d.type}</div></Link></li>)}
                {liens.appels.map((a) => <li key={`a${a.id}`}><Link className="ligne" to={`/financements/${a.id}`}><div className="titre">{a.titre}</div><div className="discret">{a.type} · {a.statut}{a.dateLimite && ` · limite ${formatDate(a.dateLimite)}`}</div></Link></li>)}
              </ul>
            </div>
          )}

          <div className="carte">
            <div className="entete"><h2 style={{ margin: 0 }}>Courriers</h2>
              <Link className="bouton petit" to={`/courriers/nouveau?institution=${num}`}>✉ Rédiger</Link></div>
            {courriers.length === 0 ? <Vide>Aucun courrier.</Vide> : (
              <ul className="liste">
                {courriers.map((c) => (
                  <li key={c.id}>
                    <Link className="ligne" to={`/courriers/${c.id}`}>
                      <div className="titre">{c.objet}</div>
                      <div className="discret">{formatDate(c.date)} · {c.statut}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ConseilApproche institution={f} contacts={contacts} echanges={echanges}
            ajouterNote={(t) => set('notes', f.notes.trim() ? `${f.notes.trimEnd()}\n\n${t}` : t)} />
        </>
      )}
    </>
  );
}

/** Note d'intérêt par pièce de cette institution (lue en direct, pour suivre un nouveau calcul). */
function InteretFiche({ id }: { id: number }) {
  const i = useLiveQuery(() => db.institutions.get(id), [id]);
  if (!i) return null;
  return (
    <div className="carte interet-fiche">
      <div className="entete" style={{ marginBottom: '.3rem' }}>
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '.6rem' }}>Intérêt a priori {i.interet && <NoteInteret score={i.interet.score} grand />}</h2>
        <div className="actions"><TriInteret institutions={[i]} sansClassement libelle={i.interet ? 'Recalculer la note' : "Noter l'intérêt par pièce"} /></div>
      </div>
      {i.interet ? (
        <>
          <NotesParPiece scores={i.interet.parPiece} />
          <p className="discret" style={{ margin: 0 }}>{i.interet.raison} · calculée le {formatDate(i.interet.date)}</p>
        </>
      ) : <p className="discret" style={{ margin: 0 }}>Pas encore notée : Claude estime, d'après le profil de la structure, la probabilité qu'elle s'intéresse à chacune de vos pièces.</p>}
    </div>
  );
}
