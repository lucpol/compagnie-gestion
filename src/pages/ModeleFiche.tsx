import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db, type Modele } from '../db';
import { VARIABLES } from '../lib/courrier';
import { Champ } from '../components/ui';

const VIDE: Modele = { titre: '', categorie: 'Démarchage', objet: '', corps: '{{formule_appel}}\n\n\n\n{{formule_politesse}}\n\n{{compagnie.signataire}}\n{{compagnie.nom}}' };

export default function ModeleFiche() {
  const { id } = useParams();
  const nouveau = id === 'nouveau';
  const num = nouveau ? undefined : Number(id);
  const navigate = useNavigate();
  const [f, setF] = useState<Modele | null | undefined>(nouveau ? VIDE : undefined);
  const zone = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (num === undefined) { setF(VIDE); return; }
    db.modeles.get(num).then((m) => setF(m ?? null));
  }, [num]);

  if (f === undefined) return null;
  if (!f) return <p>Modèle introuvable. <Link to="/courriers">Retour</Link></p>;

  const inserer = (cle: string) => {
    const t = zone.current;
    const v = `{{${cle}}}`;
    if (!t) return setF({ ...f, corps: f.corps + v });
    const debut = t.selectionStart, fin = t.selectionEnd;
    setF({ ...f, corps: f.corps.slice(0, debut) + v + f.corps.slice(fin) });
    requestAnimationFrame(() => { t.focus(); t.selectionStart = t.selectionEnd = debut + v.length; });
  };

  const enregistrer = async () => {
    if (!f.titre.trim()) { alert('Donnez un titre au modèle.'); return; }
    await db.modeles.put(f);
    navigate('/courriers');
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Nouveau modèle' : 'Modèle de courrier'}</h1></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Titre du modèle"><input value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></Champ>
          <Champ label="Catégorie"><input value={f.categorie} list="categories" onChange={(e) => setF({ ...f, categorie: e.target.value })} /></Champ>
          <datalist id="categories"><option>Démarchage</option><option>Suivi</option><option>Diffusion</option><option>Administratif</option><option>Subventions</option></datalist>
          <Champ label="Objet" large><input value={f.objet} onChange={(e) => setF({ ...f, objet: e.target.value })} /></Champ>
        </div>
        <div className="aide-variables discret">
          <p>Cliquez sur une variable pour l'insérer à l'endroit du curseur. Écrivez entre [crochets] ce qui devra être complété à la main : l'application le signalera avant l'envoi.</p>
          {VARIABLES.map((v) => <code key={v.cle} title={v.aide} onClick={() => inserer(v.cle)}>{`{{${v.cle}}}`}</code>)}
        </div>
        <Champ label="Texte"><textarea ref={zone} className="lettre" value={f.corps} onChange={(e) => setF({ ...f, corps: e.target.value })} /></Champ>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {!nouveau && <button className="danger" onClick={async () => { if (confirm('Supprimer ce modèle ?')) { await db.modeles.delete(num!); navigate('/courriers'); } }}>Supprimer</button>}
        </div>
      </div>
    </>
  );
}
