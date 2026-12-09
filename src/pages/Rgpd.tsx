import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, nomContact, type Echange } from '../db';
import { Champ, Vide, useContacts, useInstitutions, useOppositions } from '../components/ui';
import { DELAI_PREMIER_CONTACT_JOURS, LIEN_CNIL, MENTION_OPPOSITION_DEFAUT, aRegulariser, valeurOpposition } from '../lib/rgpd';
import { telecharger, versCsv } from '../lib/donnees';

/** Page « RGPD » : liste d'opposition permanente, fiches à régulariser, mention de bas de message, registre. */
export default function Rgpd() {
  const oppositions = useOppositions();
  const contacts = useContacts();
  const institutions = useInstitutions();
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const [saisie, setSaisie] = useState({ valeur: '', nom: '', canal: 'E-mail', motif: '' });
  const [mention, setMention] = useState<string | null>(null);
  const [info, setInfo] = useState('');

  useEffect(() => { db.reglages.get('mentionRgpd').then((r) => setMention((r?.valeur as string) ?? MENTION_OPPOSITION_DEFAUT)); }, []);

  const points = aRegulariser(contacts, institutions, echanges, oppositions, aujourdhui());
  const triees = [...oppositions].sort((a, b) => b.date.localeCompare(a.date));

  const ajouter = async () => {
    const valeur = valeurOpposition(saisie.valeur);
    if (!/^[^\s@]*@[^\s@]+\.[^\s@]+$/.test(valeur)) { alert('Indiquez une adresse e-mail, ou un domaine comme « theatre-exemple.fr ».'); return; }
    if (oppositions.some((o) => o.valeur === valeur)) { alert('Déjà sur la liste.'); return; }
    await db.oppositions.add({ ...saisie, valeur, date: aujourdhui() });
    setSaisie({ valeur: '', nom: '', canal: 'E-mail', motif: '' });
  };

  const retirer = async (id: number, valeur: string) => {
    if (!confirm(`Retirer ${valeur} de la liste d'opposition ?\n\nÀ ne faire que si la personne a de nouveau donné son accord, par écrit.`)) return;
    await db.oppositions.delete(id);
  };

  const enregistrerMention = async () => {
    await db.reglages.put({ cle: 'mentionRgpd', valeur: mention ?? '' });
    setInfo('Mention enregistrée.'); setTimeout(() => setInfo(''), 2500);
  };

  const exporter = () => telecharger(`liste-opposition-${aujourdhui()}.csv`, versCsv(triees as unknown as Record<string, unknown>[], [
    { cle: 'valeur', titre: 'Adresse ou domaine' }, { cle: 'nom', titre: 'Nom' }, { cle: 'date', titre: 'Date' }, { cle: 'canal', titre: 'Canal' }, { cle: 'motif', titre: 'Motif' },
  ]), 'text/csv');

  return (
    <>
      <div className="entete"><h1>RGPD et prospection</h1>{info && <span className="discret">{info}</span>}</div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Les règles appliquées par l'outil</h2>
        <ul className="regles">
          <li><strong>Source documentée.</strong> Chaque contact indique l'origine de son adresse e-mail, où elle a été trouvée et quand.</li>
          <li><strong>Adresses reconstituées</strong> (déduites du format prenom.nom@…) : autorisées seulement au titre de l'intérêt légitime et au cas par cas. Il faut vérifier que la personne pouvait raisonnablement s'attendre à être contactée. C'est exclu quand la structure n'affiche qu'un formulaire de contact ou masque ses adresses. Tant que la vérification n'est pas faite, le contact est écarté des envois. Sans premier contact sous {DELAI_PREMIER_CONTACT_JOURS} jours, l'adresse doit être effacée.</li>
          <li><strong>Opposition permanente.</strong> Une personne qui demande à ne plus être sollicitée est inscrite ici et écartée de tout envoi, immédiatement et sans justification à fournir. Un domaine entier peut aussi être inscrit.</li>
          <li><strong>Information.</strong> Les envois groupés portent en bas une mention qui permet de s'opposer simplement.</li>
        </ul>
        <p className="discret">Référence : CNIL, <a href={LIEN_CNIL} target="_blank" rel="noreferrer">« Reconstitution d'adresses électroniques professionnelles : dans quel cadre est-ce autorisé ? »</a> (octobre 2026).</p>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>À régulariser ({points.length})</h2>
        {points.length === 0 ? <Vide>Tout est en ordre.</Vide> : (
          <ul className="liste">
            {points.map((p, n) => (
              <li key={n}>
                <Link className="ligne" to={`/contacts/${p.contact.id}`}>
                  <div className="titre">{p.gravite === 'bloquant' && '⛔ '}{nomContact(p.contact)} <span className="discret">{p.contact.email}</span></div>
                  <div className={p.gravite === 'bloquant' ? 'retard' : 'discret'}>{p.probleme}</div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <div className="entete">
          <h2 style={{ margin: 0 }}>Liste d'opposition ({oppositions.length})</h2>
          {oppositions.length > 0 && <button className="petit" onClick={exporter}>Exporter (CSV)</button>}
        </div>
        <div className="formulaire">
          <Champ label="Adresse e-mail ou domaine"><input value={saisie.valeur} placeholder="prenom.nom@theatre.fr ou theatre.fr" onChange={(e) => setSaisie({ ...saisie, valeur: e.target.value })} /></Champ>
          <Champ label="Nom (facultatif)"><input value={saisie.nom} onChange={(e) => setSaisie({ ...saisie, nom: e.target.value })} /></Champ>
          <Champ label="Demande reçue par">
            <select value={saisie.canal} onChange={(e) => setSaisie({ ...saisie, canal: e.target.value })}>
              {['E-mail', 'Téléphone', 'Courrier', 'De vive voix', 'Autre'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Champ>
          <Champ label="Motif ou mots de la personne"><input value={saisie.motif} onChange={(e) => setSaisie({ ...saisie, motif: e.target.value })} /></Champ>
        </div>
        <button className="principal" onClick={ajouter}>Inscrire sur la liste</button>
        {triees.length > 0 && (
          <ul className="liste" style={{ marginTop: '1rem' }}>
            {triees.map((o) => (
              <li key={o.id}>
                <div className="ligne">
                  <div className="titre">{o.valeur}{o.nom && <span className="discret"> · {o.nom}</span>}</div>
                  <div className="discret">Depuis le {formatDate(o.date)} · {o.canal}{o.motif && ` · ${o.motif}`}</div>
                </div>
                <button className="petit" onClick={() => retirer(o.id!, o.valeur)}>Retirer</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Mention en bas des envois groupés</h2>
        {mention !== null && <textarea className="lettre" style={{ minHeight: '7rem' }} value={mention} onChange={(e) => setMention(e.target.value)} />}
        <div className="actions">
          <button className="principal" onClick={enregistrerMention}>Enregistrer</button>
          <button onClick={() => setMention(MENTION_OPPOSITION_DEFAUT)}>Revenir au texte proposé</button>
        </div>
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Registre du traitement (résumé)</h2>
        <dl className="registre">
          <dt>Finalité</dt><dd>Prospection et suivi des relations professionnelles de la compagnie (diffusion des spectacles, partenariats, financements).</dd>
          <dt>Base légale</dt><dd>Intérêt légitime de la compagnie à faire connaître son travail aux professionnels concernés, au cas par cas pour les adresses reconstituées.</dd>
          <dt>Personnes concernées</dt><dd>Professionnels des structures culturelles, collectivités et partenaires (coordonnées professionnelles uniquement).</dd>
          <dt>Données</dt><dd>Nom, fonction, structure, coordonnées professionnelles, historique des échanges, source et date de collecte.</dd>
          <dt>Destinataires</dt><dd>La compagnie seule (comptes de l'application). Aucune cession à des tiers.</dd>
          <dt>Conservation</dt><dd>Adresse reconstituée sans premier contact : {DELAI_PREMIER_CONTACT_JOURS} jours. Contacts : 3 ans après le dernier échange. Liste d'opposition : sans limite, pour respecter la demande.</dd>
          <dt>Sécurité</dt><dd>Accès par mot de passe personnel, connexion chiffrée, données hébergées en France (Paris) sur un volume chiffré.</dd>
        </dl>
      </div>
    </>
  );
}
