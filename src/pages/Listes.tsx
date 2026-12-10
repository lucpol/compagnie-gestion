import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, STATUTS, TYPES_INSTITUTION, type Institution, type Liste } from '../db';
import { REGIONS } from '../data/regions';
import { BadgeStatut, BoutonCible, Vide, useInstitutions } from '../components/ui';
import { NoteInteret } from '../components/ConseilApproche';
import { sansAccents } from '../lib/filtres';
import TriInteret from '../components/TriInteret';
import { NOM_LISTE_VAGUE1, creerListeVague1 } from '../lib/vague1';
import { SEGMENTS_PLAN, creerListesPlan, enregistrerListe, nettoyerCriteres, selectionner, type Criteres } from '../lib/segments';

/** Contenu d'une liste : ses institutions, les mieux notées d'abord, avec lien vers la fiche, ajout à Cibles et retrait de la liste. */
function DetailListe({ liste, parId }: { liste: Liste; parId: Map<number, Institution> }) {
  const [q, setQ] = useState('');
  const r = sansAccents(q);
  const membres = liste.institutionIds.map((id) => parId.get(id)).filter((i): i is Institution => !!i)
    .filter((i) => !r || sansAccents(`${i.nom} ${i.ville} ${i.type}`).includes(r))
    .sort((a, b) => (b.interet?.score ?? -1) - (a.interet?.score ?? -1) || a.nom.localeCompare(b.nom, 'fr'));
  const disparues = liste.institutionIds.filter((id) => !parId.has(id)).length;
  const retirer = (id: number) => db.listes.update(liste.id!, { institutionIds: liste.institutionIds.filter((x) => x !== id) });
  return (
    <div className="detail-liste">
      {liste.institutionIds.length > 8 && <input style={{ maxWidth: 280, marginBottom: '.4rem' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans la liste…" />}
      {membres.length === 0 ? <p className="discret">Aucune institution{r ? ' ne correspond' : ' dans cette liste'}.</p> : (
        <ul className="liste">
          {membres.map((i) => (
            <li key={i.id}>
              <Link className="ligne" to={`/institutions/${i.id}`}>
                <div className="titre">{i.nom}</div>
                <div className="discret">{[i.type, i.ville, i.codeDepartement && `(${i.codeDepartement})`, i.email || 'sans e-mail'].filter(Boolean).join(' · ')}</div>
              </Link>
              {i.interet && <span title={`${i.interet.piece} · ${i.interet.raison}`}><NoteInteret score={i.interet.score} /></span>}
              <BadgeStatut statut={i.statut} />
              <BoutonCible institution={i} />
              <button className="petit" title="Retirer de cette liste (la fiche reste)" onClick={() => retirer(i.id!)}>✕</button>
            </li>
          ))}
        </ul>
      )}
      {disparues > 0 && <p className="discret">{pluriel(disparues, 'fiche supprimée')} depuis la création de la liste.</p>}
    </div>
  );
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

interface Proposition { nomListe: string; explication: string; criteres: Criteres }

async function demanderAssistant(demande: string): Promise<Proposition> {
  const rep = await fetch('api/assistant', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ demande, types: TYPES_INSTITUTION, statuts: STATUTS, regions: REGIONS.map((r) => r.nom) }),
  });
  const r = await rep.json().catch(() => ({}));
  if (!rep.ok) throw new Error(r.erreur ?? `Erreur ${rep.status}`);
  const c = r.criteres ?? {};
  return { nomListe: String(c.nomListe || demande).slice(0, 80), explication: String(c.explication ?? ''), criteres: nettoyerCriteres(c, { types: TYPES_INSTITUTION, statuts: STATUTS }) };
}

const resume = (c: Criteres) => [
  c.types.length && `Types : ${c.types.join(', ')}`,
  c.regions.length && `Régions : ${c.regions.join(', ')}`,
  c.departements.length && `Départements : ${c.departements.join(', ')}`,
  c.statuts.length && `Statuts : ${c.statuts.join(', ')}`,
  c.motsCles.length && `Mots-clés : ${c.motsCles.join(', ')}`,
  c.motsExclus.length && `Sans : ${c.motsExclus.join(', ')}`,
  c.avecEmail && 'Avec e-mail seulement',
  c.max && `${c.max} au plus`,
].filter(Boolean) as string[];

export default function Listes() {
  const institutions = useInstitutions();
  const listes = useLiveQuery(() => db.listes.orderBy('nom').toArray(), [], [] as Liste[]);
  const naviguer = useNavigate();
  const [etatPlan, setEtatPlan] = useState('');
  const [etatVague1, setEtatVague1] = useState('');
  const [demande, setDemande] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const [prop, setProp] = useState<Proposition | null>(null);
  const [info, setInfo] = useState('');
  const [ouverte, setOuverte] = useState<number>();

  const apercu = useMemo(() => (prop ? selectionner(institutions, prop.criteres) : []), [prop, institutions]);
  const avecEmail = apercu.filter((i) => i.email.trim()).length;
  const nomsInst = useMemo(() => new Map(institutions.map((i) => [i.id!, i])), [institutions]);

  const plan = async () => {
    setEtatPlan('Création des listes…');
    const r = await creerListesPlan();
    setEtatPlan(`${r.bilan.map((b) => `${b.nom.replace('Plan 2027 – ', '')} : ${b.n}`).join(' · ')}`
      + (r.reseau.creees || r.reseau.etiquetees ? ` — réseau chaud : ${r.reseau.creees} fiches ajoutées, ${r.reseau.etiquetees} étiquetées.` : ''));
  };

  const vague1 = async () => {
    setEtatVague1('Création de la liste…');
    try {
      const r = await creerListeVague1();
      setEtatVague1(`${r.total} fiches dans la liste. Fiches créées : ${r.creees}. Fiches existantes étiquetées : ${r.etiquetees}. Nouvelles entrées dans la liste : ${r.ajoutees}.`);
    } catch (x) { setEtatVague1(`Échec : ${(x as Error).message}`); }
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demande.trim()) return;
    setAttente(true); setErreur(''); setProp(null);
    try { setProp(await demanderAssistant(demande)); } catch (x) { setErreur((x as Error).message); } finally { setAttente(false); }
  };

  const garder = async () => {
    if (!prop || !apercu.length) return;
    const nom = prompt('Nom de la liste :', prop.nomListe);
    if (!nom) return;
    await enregistrerListe(nom, apercu.map((i) => i.id!));
    setInfo(`Liste « ${nom} » enregistrée (${apercu.length} structures).`);
    setProp(null); setDemande('');
  };

  return (
    <>
      <div className="entete"><h1>Listes de diffusion</h1>{info && <span className="discret">{info}</span>}</div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Fabriquer une liste en une phrase</h2>
        <p className="discret">Par exemple : « les scènes conventionnées d'Occitanie qui font du jeune public », « 40 collèges de Seine-et-Marne avec un e-mail », « les médiathèques des Hauts-de-France que je n'ai pas encore contactées ».
          Seule la phrase part chez Claude (Anthropic), jamais les fiches : la sélection se fait ensuite dans l'appli.</p>
        <form onSubmit={envoyer} className="actions" style={{ alignItems: 'stretch' }}>
          <textarea rows={2} style={{ flex: 1, minWidth: 260 }} value={demande} onChange={(e) => setDemande(e.target.value)} placeholder="Quelle liste voulez-vous ?"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          <button className="principal" disabled={attente || !demande.trim()}>{attente ? 'Réflexion…' : 'Proposer'}</button>
        </form>
        {erreur && <div className="avertissement">{erreur}</div>}
        {prop && (
          <div style={{ marginTop: '1rem' }}>
            <h3 style={{ margin: 0 }}>{prop.nomListe}</h3>
            {prop.explication && <p>{prop.explication}</p>}
            <p className="discret">{resume(prop.criteres).join(' · ') || 'Aucun critère : toute la base.'}</p>
            <p><strong>{apercu.length}</strong> structure{apercu.length > 1 ? 's' : ''} trouvée{apercu.length > 1 ? 's' : ''}, dont {avecEmail} avec un e-mail.</p>
            {apercu.length > 0 ? (
              <>
                <ul className="liste">
                  {apercu.slice(0, 30).map((i) => (
                    <li key={i.id}><div className="ligne"><div className="titre"><Link to={`/institutions/${i.id}`}>{i.nom}</Link></div>
                      <div className="discret">{[i.type, i.ville, i.codeDepartement && `(${i.codeDepartement})`, i.email || 'sans e-mail'].filter(Boolean).join(' · ')}</div></div></li>
                  ))}
                </ul>
                {apercu.length > 30 && <p className="discret">… et {apercu.length - 30} autres.</p>}
                <div className="actions"><button className="principal" onClick={garder}>Enregistrer comme liste</button><button onClick={() => setProp(null)}>Abandonner</button></div>
              </>
            ) : <p className="discret">Aucune fiche ne correspond. Essayez une demande plus large.</p>}
          </div>
        )}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Listes du plan marketing 2027</h2>
        <ul>{SEGMENTS_PLAN.map((s) => <li key={s.nom}><strong>{s.nom.replace('Plan 2027 – ', '')}</strong> : {s.description}</li>)}</ul>
        <p className="discret">Jusqu'à 50 structures par liste, celles qui ont un e-mail d'abord. Les lieux et associations du réseau chaud de « Je rêvais » qui manquent sont ajoutés (coordonnées à compléter). Relancer met les listes à jour.</p>
        <div className="actions"><button className="principal" onClick={plan}>Créer les listes du plan</button>{etatPlan && <span className="discret" style={{ alignSelf: 'center' }}>{etatPlan}</span>}</div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Vague 1 · conseils départementaux (#Moustiques)</h2>
        <p>Les 20 départements de la vague 1, en trois groupes : <strong>A</strong> Île-de-France (75, 78, 91, 92, 93, 94, 95), <strong>B</strong> départements voisins (60, 02, 51, 10, 89, 45, 28, 27), <strong>C</strong> réseau de la compagnie (59, 62, 40, 64, 63). La Seine-et-Marne, déjà partenaire, sert de référence et n'est pas dans la liste.</p>
        <p className="discret">Crée la liste « {NOM_LISTE_VAGUE1} ». Les fiches qui manquent sont créées au statut « À contacter », sans e-mail (à trouver au service éducation / collèges). Les fiches existantes ne sont pas modifiées, elles reçoivent seulement l'étiquette de leur groupe. Relancer ne crée pas de doublon.</p>
        <div className="actions"><button className="principal" onClick={vague1}>Créer la liste Vague 1</button>{etatVague1 && <span className="discret" style={{ alignSelf: 'center' }}>{etatVague1}</span>}</div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Mes listes ({listes.length})</h2>
        {listes.length === 0 ? <Vide>Aucune liste pour l'instant.</Vide> : (
          <ul className="liste">
            {listes.map((l) => {
              const sansEmail = l.institutionIds.filter((id) => !nomsInst.get(id)?.email.trim()).length;
              return (
                <li key={l.id} style={{ flexWrap: 'wrap' }}>
                  <button className="ligne lien-bouton" style={{ flex: 1, width: 'auto' }} onClick={() => setOuverte(ouverte === l.id ? undefined : l.id)} aria-expanded={ouverte === l.id}>
                    <div className="titre">{ouverte === l.id ? '▾' : '▸'} {l.nom}</div>
                    <div className="discret">{pluriel(l.institutionIds.length, 'structure')}{l.contactIds.length ? `, ${pluriel(l.contactIds.length, 'contact')}` : ''}{sansEmail ? ` · ${sansEmail} sans e-mail` : ''}</div>
                  </button>
                  <div className="actions" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <TriInteret institutions={l.institutionIds.map((id) => nomsInst.get(id)).filter((i): i is NonNullable<typeof i> => !!i)} />
                    <button className="petit" onClick={() => naviguer('/envoi', { state: { institutionIds: l.institutionIds, contactIds: l.contactIds } })}>Envoyer</button>
                    <button className="petit" onClick={() => naviguer(`/demarchage?liste=${l.id}`)}>Suivre la vague</button>
                    <button className="petit" onClick={async () => { if (confirm(`Supprimer la liste « ${l.nom} » ? Les fiches restent.`)) await db.listes.delete(l.id!); }}>Supprimer</button>
                  </div>
                  {ouverte === l.id && <DetailListe liste={l} parId={nomsInst} />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

