import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, type Evenement } from '../db';
import { Champ, useCompagnie, useInstitutions, usePieces } from '../components/ui';
import { useCharte } from '../lib/useCharte';
import { genererPages, piecesDuSite, datesDuSite } from '../lib/site';
import { enregistrerSiteReglages, useSiteReglages, type SiteReglages } from '../lib/siteReglages';
import { lireVisites, publierSite, zipSite } from '../lib/publication';
import { telecharger } from '../lib/donnees';

/** Phase 5 : le site de la compagnie, construit à partir de la charte, du catalogue, de l'agenda et des réglages ci-dessous. */
export default function Site() {
  const charte = useCharte();
  const compagnie = useCompagnie();
  const pieces = usePieces();
  const institutions = useInstitutions();
  const reglagesEnregistres = useSiteReglages();
  const [r, setR] = useState<SiteReglages | null>(null);
  const reglages = r ?? reglagesEnregistres;
  const evenements = useLiveQuery(() => db.evenements.toArray(), [], [] as Evenement[]);
  const site = useMemo(() => genererPages({ charte, compagnie, pieces, evenements, institutions, aujourdhui: aujourdhui(), reglages }), [charte, compagnie, pieces, evenements, institutions, reglages]);
  const chemins = Object.keys(site.pages).filter((c) => c.endsWith('.html'));
  const [pageVue, setPageVue] = useState('index.html');
  const [etat, setEtat] = useState('');
  const [visites, setVisites] = useState<{ page: string; n: number }[]>([]);
  useEffect(() => { void lireVisites().then(setVisites).catch(() => undefined); }, []);

  const set = <K extends keyof SiteReglages>(k: K, v: SiteReglages[K]) => setR({ ...reglages, [k]: v });
  const nbPieces = piecesDuSite(pieces).length;
  const nbDates = datesDuSite(evenements, aujourdhui()).length;
  const bases = [
    !compagnie.nom && <>le nom de la compagnie (<Link to="/reglages">Réglages</Link>)</>,
    !compagnie.email && <>l'e-mail de contact (<Link to="/reglages">Réglages</Link>)</>,
    nbPieces === 0 && <>au moins un spectacle coché « sur le site » (<Link to="/catalogue">Catalogue</Link>)</>,
  ].filter(Boolean);

  // Aperçu : les images pointent vers celles de l'outil, la page s'affiche sans ses liens internes.
  const dossierImages = new URL('site-images/', location.href).href;
  const dossierVideos = new URL('videos/', location.href).href;
  const apercu = (site.pages[pageVue] ?? '').replace(/(?:\.\.\/)*images\//g, dossierImages).replace(/(?:\.\.\/)*videos\//g, dossierVideos);

  const enregistrer = async () => { if (r) { await enregistrerSiteReglages(r); setR(null); } };
  const publier = async () => {
    if (bases.length) { alert('Complétez d\'abord les informations signalées en haut de la page.'); return; }
    if (!confirm(reglages.brouillon ? 'Publier la version de test du site (les cadres jaunes « À compléter » seront visibles) ?' : 'Publier le site ? Il remplacera la version en ligne.')) return;
    setEtat('Publication en cours…');
    try {
      if (r) await enregistrerSiteReglages(r);
      const res = await publierSite(site);
      await enregistrerSiteReglages({ ...reglages, publieLe: res.publieLe });
      setR(null);
      setEtat(`Site publié : ${res.fichiers} fichiers.`);
    } catch (e) { setEtat(`Échec de la publication : ${(e as Error).message}`); }
  };
  const zip = async () => {
    try { telecharger(`site-${(compagnie.nom || 'compagnie').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`, (await zipSite(site)) as BlobPart, 'application/zip'); }
    catch (e) { alert((e as Error).message); }
  };

  return (
    <>
      <div className="entete">
        <h1>Site internet</h1>
        <div className="actions">
          <a className="bouton" href="site/" target="_blank" rel="noreferrer">Voir le site en ligne ↗</a>
          <button onClick={zip}>Télécharger (.zip)</button>
          <button className="principal" onClick={publier}>Publier le site</button>
        </div>
      </div>
      <p className="discret">
        Le site se construit tout seul à partir de la <Link to="/charte">charte</Link>, du <Link to="/catalogue">catalogue</Link> ({nbPieces} spectacle{nbPieces > 1 ? 's' : ''}, champs « Pour le site internet » de chaque fiche),
        de l'<Link to="/agenda">agenda</Link> ({nbDates} représentation{nbDates > 1 ? 's' : ''} à venir) et des textes ci-dessous. Après chaque modification, cliquez sur « Publier le site ».
        {reglages.publieLe && <> Dernière publication : {new Date(reglages.publieLe).toLocaleString('fr-FR')}.</>}
        {' '}Les demandes envoyées par le formulaire arrivent dans <Link to="/demandes">Demandes du site</Link>.
      </p>
      {etat && <div className="avertissement" role="status">{etat}</div>}
      {bases.length > 0 && <div className="avertissement">À compléter : {bases.map((m, i) => <span key={i}>{i > 0 && ' · '}{m}</span>)}</div>}
      {site.manques.length > 0 && (
        <details className="carte">
          <summary><strong>{site.manques.length} élément{site.manques.length > 1 ? 's' : ''} à compléter avant le lancement</strong></summary>
          <ul>{site.manques.map((m) => <li key={m}>{m}</li>)}</ul>
        </details>
      )}

      <div className="carte" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="actions" style={{ padding: '.6rem 1rem', alignItems: 'center' }}>
          <label>Page : <select value={pageVue} onChange={(e) => setPageVue(e.target.value)}>{chemins.map((c) => <option key={c} value={c}>{c.replace(/\.html$/, '')}</option>)}</select></label>
        </div>
        <iframe title="Aperçu du site" className="apercu-site" srcDoc={apercu} sandbox="" />
      </div>

      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Textes du site</h2>
        <div className="formulaire">
          <Champ label="Surtitre de la page d'accueil (catégorie et publics)" large><input value={reglages.surtitre ?? ''} onChange={(e) => set('surtitre', e.target.value)} /></Champ>
          <Champ label="Accroche de la page d'accueil" large><input value={reglages.accroche} onChange={(e) => set('accroche', e.target.value)} /></Champ>
          <Champ label="Introduction de la page d'accueil" large><textarea rows={3} value={reglages.introduction} onChange={(e) => set('introduction', e.target.value)} /></Champ>
          <Champ label="Un chemin par public (un par ligne : titre | texte | page | libellé du lien)" large><textarea rows={5} value={reglages.publics ?? ''} onChange={(e) => set('publics', e.target.value)} /></Champ>
          <Champ label="Photo de l'accueil (fichier ou lien | crédit)" large><input value={reglages.photoAccueil} onChange={(e) => set('photoAccueil', e.target.value)} /></Champ>
          <Champ label="Présentation de la compagnie (vide : celle de la charte)" large><textarea rows={5} value={reglages.presentation} onChange={(e) => set('presentation', e.target.value)} /></Champ>
          <Champ label="L'auteur" large><textarea rows={4} value={reglages.auteur} onChange={(e) => set('auteur', e.target.value)} /></Champ>
          <Champ label="Actions culturelles (une par ligne : titre | description)" large><textarea rows={6} value={reglages.actionsCulturelles} onChange={(e) => set('actionsCulturelles', e.target.value)} /></Champ>
          <Champ label="Page des établissements scolaires" large><textarea rows={5} value={reglages.scolaires} onChange={(e) => set('scolaires', e.target.value)} /></Champ>
          <Champ label="Partenaires et soutiens (séparés par des virgules)" large><textarea rows={2} value={reglages.partenaires} onChange={(e) => set('partenaires', e.target.value)} /></Champ>
          <Champ label="Contact presse"><input value={reglages.contactPresse} onChange={(e) => set('contactPresse', e.target.value)} /></Champ>
          <Champ label="Nom de domaine"><input value={reglages.domaine} placeholder="mauteurs.fr" onChange={(e) => set('domaine', e.target.value)} /></Champ>
          <Champ label="Hébergeur (mentions légales)" large><input value={reglages.hebergeur} onChange={(e) => set('hebergeur', e.target.value)} /></Champ>
          <Champ label="Version de test">
            <select value={reglages.brouillon ? 'oui' : 'non'} onChange={(e) => set('brouillon', e.target.value === 'oui')}>
              <option value="oui">Oui : montrer ce qui reste à compléter</option><option value="non">Non : version définitive</option>
            </select>
          </Champ>
        </div>
        <div className="actions"><button className="principal" disabled={!r} onClick={enregistrer}>Enregistrer les textes</button>{r && <button onClick={() => setR(null)}>Annuler</button>}</div>
      </div>

      {visites.length > 0 && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Pages vues (90 derniers jours)</h2>
          <ul className="liste">{visites.slice(0, 15).map((v) => <li key={v.page} className="ligne"><span>{v.page}</span><strong>{v.n}</strong></li>)}</ul>
        </div>
      )}
    </>
  );
}
