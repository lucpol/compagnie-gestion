import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, formatDate, lireCompagnie, lireFacturation } from '../db';
import { construireDossier, dossierEnTexte, structurePorteuse, type SectionDossier } from '../lib/aides';
import { Vide } from '../components/ui';

/** Dossier de demande d'aide prérempli à partir des fiches compagnie, pièce, projet et agenda. */
export default function DossierAide() {
  const { id } = useParams();
  const num = Number(id);
  const dossier = useLiveQuery(async () => {
    const appel = await db.appels.get(num);
    if (!appel) return null;
    const facturation = await lireFacturation();
    return construireDossier({
      appel, compagnie: await lireCompagnie(), structure: structurePorteuse(facturation.emetteurs),
      pieces: await db.pieces.toArray(), projets: await db.projets.toArray(), evenements: await db.evenements.toArray(),
      pistes: await db.pistes.toArray(), auj: aujourdhui(),
    });
  }, [num]);
  const [copie, setCopie] = useState('');
  const [pdf, setPdf] = useState(false);

  if (dossier === undefined) return null;
  if (!dossier) return <p>Financement introuvable. <Link to="/financements">Retour</Link></p>;
  const a = dossier.appel;

  const copier = async (texte: string, quoi: string) => {
    try { await navigator.clipboard.writeText(texte); setCopie(quoi); setTimeout(() => setCopie(''), 2500); } catch { alert('Copie impossible dans ce navigateur : sélectionnez le texte à la main.'); }
  };
  const telecharger = async () => {
    setPdf(true);
    try {
      const [{ default: pdfMake }, { preparerCharte }, { definitionDossierAide }] = await Promise.all([
        import('pdfmake/build/pdfmake'), import('../lib/policesPdf'), import('../lib/dossierAidePdf'),
      ]);
      const { logo } = await preparerCharte(pdfMake);
      const nom = a.titre.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 60);
      await pdfMake.createPdf(definitionDossierAide(dossier, { logo, edition: `édité le ${formatDate(aujourdhui())}` })).download(`Dossier-${nom}-Mauteurs.pdf`);
    } finally { setPdf(false); }
  };

  return (
    <>
      <div className="entete">
        <div>
          <p className="discret" style={{ margin: 0 }}>Dossier prérempli</p>
          <h1 style={{ marginTop: 0 }}>{a.titre}</h1>
        </div>
        <div className="actions">
          <button onClick={() => copier(dossierEnTexte(dossier), 'tout')}>{copie === 'tout' ? 'Copié' : 'Copier tout le texte'}</button>
          <button onClick={telecharger} disabled={pdf}>{pdf ? 'PDF en cours…' : 'Télécharger en PDF'}</button>
          <Link className="bouton" to={`/financements/${a.id}`}>Fiche du financement</Link>
        </div>
      </div>
      <p className="discret">
        Repris des Réglages (compagnie et facturation), du catalogue, du projet lié et de l'agenda. Copiez chaque partie dans le formulaire de l'organisme, puis relisez-la.
        {a.lien && <> Dépôt : <a href={a.lien.startsWith('http') ? a.lien : `https://${a.lien}`} target="_blank" rel="noreferrer">{a.lien}</a>.</>}
      </p>
      {dossier.manques.length > 0 && (
        <div className="carte">
          <p style={{ margin: 0 }}><strong className="retard">À compléter avant le dépôt : </strong>{dossier.manques.join(', ')}.</p>
          <p className="discret" style={{ marginBottom: 0 }}>
            Identité et SIRET : <Link to="/reglages">Réglages</Link>. Pièce : <Link to="/catalogue">Catalogue</Link> ou la fiche du financement.
            {dossier.projet ? <> Budget et description : <Link to={`/projets/${dossier.projet.id}`}>projet « {dossier.projet.titre} »</Link>.</> : <> Budget : liez un projet sur la <Link to={`/financements/${a.id}`}>fiche du financement</Link>.</>}
            {' '}Montant demandé : fiche du financement.
          </p>
        </div>
      )}
      <div className="grille-2">
        {dossier.sections.map((s) => <Section key={s.titre} s={s} copier={() => copier(dossierEnTexte(dossier, s), s.titre)} copie={copie === s.titre} />)}
      </div>
      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Pièces à fournir</h2>
        {dossier.aFournir.length === 0 ? <Vide>Aucune liste connue.</Vide> : (
          <ul className="liste-simple">
            {dossier.aFournir.map((p) => <li key={p.libelle}>{p.libelle} {p.pret ? <span className="tag">dans l'outil</span> : <span className="discret">(à réunir)</span>}</li>)}
          </ul>
        )}
      </div>
    </>
  );
}

function Section({ s, copier, copie }: { s: SectionDossier; copier: () => void; copie: boolean }) {
  return (
    <div className="carte">
      <div className="entete"><h2 style={{ margin: 0 }}>{s.titre}</h2><button className="petit" onClick={copier}>{copie ? 'Copié' : 'Copier'}</button></div>
      {s.champs.length > 0 && (
        <table>
          <tbody>
            {s.champs.map((c) => (
              <tr key={c.libelle}><th scope="row" className="discret" style={{ textAlign: 'left', fontWeight: 'normal', paddingRight: '1rem', verticalAlign: 'top' }}>{c.libelle}</th>
                <td>{c.valeur ? <span style={{ whiteSpace: 'pre-line' }}>{c.valeur}</span> : c.facultatif ? <span className="discret">facultatif</span> : <span className="retard">à compléter</span>}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {(s.texte ?? []).map((t) => <p key={t} style={{ whiteSpace: 'pre-line' }}>{t}</p>)}
      {s.note && <p className="discret">{s.note}</p>}
    </div>
  );
}
