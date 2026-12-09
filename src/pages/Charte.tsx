import logoM from '../assets/mauteurs-M.png';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { Champ, useCompagnie } from '../components/ui';
import { CHARTE_DEFAUT, POLICES, adoucir, contraste, pile, type Charte as TCharte } from '../lib/charte';
import { useCharte } from '../lib/useCharte';

/** Réduit une image à 600 px maximum (PNG si transparence possible, sinon JPEG) pour la garder légère. */
async function imageLegere(fichier: File): Promise<string> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, 600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return fichier.type === 'image/jpeg' ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

function Contraste({ a, b, quoi }: { a: string; b: string; quoi: string }) {
  const r = contraste(a, b);
  return <div className={r >= 4.5 ? 'discret' : 'retard'}>{quoi} : contraste {String(r).replace('.', ',')} {r >= 4.5 ? '✓ lisible' : '⚠ trop faible (4,5 minimum)'}</div>;
}

/** Phase 4 : la charte graphique (identité) de la compagnie. */
export default function Charte() {
  const enBase = useCharte();
  const compagnie = useCompagnie();
  const [c, setC] = useState<TCharte | null>(null);
  const [info, setInfo] = useState('');
  useEffect(() => { db.reglages.get('charte').then((r) => setC({ ...CHARTE_DEFAUT, ...((r?.valeur as Partial<TCharte>) ?? {}) })); }, []);
  if (!c) return null;
  const set = <K extends keyof TCharte>(k: K, v: TCharte[K]) => setC({ ...c, [k]: v });
  const enregistrer = async () => { await db.reglages.put({ cle: 'charte', valeur: c }); setInfo('Charte enregistrée.'); setTimeout(() => setInfo(''), 2500); };
  const choisirLogo = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
    input.onchange = async () => { const f = input.files?.[0]; if (f) set('logo', await imageLegere(f)); };
    input.click();
  };
  const modifie = JSON.stringify(c) !== JSON.stringify(enBase);

  return (
    <>
      <div className="entete"><h1>Charte graphique</h1>{info && <span className="discret">{info}</span>}</div>
      <p className="discret">L'identité de la compagnie, utilisée par le <Link to="/site">site</Link>, l'en-tête des factures et, si vous le souhaitez, par cette application.</p>
      <div className="grille-2">
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Identité</h2>
          <Champ label="Phrase d'accroche (baseline)"><input value={c.baseline} placeholder="Théâtre contemporain et écritures d'aujourd'hui" onChange={(e) => set('baseline', e.target.value)} /></Champ>
          <Champ label="Présentation de la compagnie (site, dossiers)"><textarea value={c.presentation} onChange={(e) => set('presentation', e.target.value)} /></Champ>
          <Champ label="Ton éditorial (comment on écrit : tutoiement, registre, mots à éviter…)"><textarea value={c.tonEditorial} onChange={(e) => set('tonEditorial', e.target.value)} /></Champ>
          <div className="champ"><span>Logo</span>
            <div className="actions" style={{ alignItems: 'center' }}>
              {c.logo && <img src={c.logo} alt="Logo" className="apercu-logo" />}
              <button className="petit" onClick={choisirLogo}>{c.logo ? 'Changer' : 'Choisir une image…'}</button>
              {c.logo && <button className="petit danger" onClick={() => set('logo', '')}>Retirer</button>}
              <button className="petit" onClick={async () => set('logo', await imageLegere(new File([await (await fetch(logoM)).blob()], 'mauteurs-M.png', { type: 'image/png' })))}>Utiliser le M Mauteurs</button>
            </div>
          </div>
        </div>
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Couleurs et polices</h2>
          <div className="formulaire">
            {([['couleurPrincipale', 'Couleur principale'], ['couleurSecondaire', 'Couleur secondaire'], ['couleurFond', 'Fond'], ['couleurTexte', 'Texte']] as const).map(([k, l]) => (
              <Champ key={k} label={l}><span className="choix-couleur"><input type="color" value={c[k]} onChange={(e) => set(k, e.target.value)} /><input value={c[k]} onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && set(k, e.target.value)} /></span></Champ>
            ))}
            <Champ label="Police des titres"><select value={c.policeTitre} onChange={(e) => set('policeTitre', e.target.value)}>{POLICES.map((p) => <option key={p.nom}>{p.nom}</option>)}</select></Champ>
            <Champ label="Police du texte"><select value={c.policeTexte} onChange={(e) => set('policeTexte', e.target.value)}>{POLICES.map((p) => <option key={p.nom}>{p.nom}</option>)}</select></Champ>
          </div>
          <Contraste a="#ffffff" b={c.couleurPrincipale} quoi="Texte blanc sur la couleur principale" />
          <Contraste a={c.couleurTexte} b={c.couleurFond} quoi="Texte sur le fond" />
          <label className="coche" style={{ marginTop: '.8rem' }}><input type="checkbox" checked={c.appliquerALApplication} onChange={(e) => set('appliquerALApplication', e.target.checked)} /> Appliquer aussi ces couleurs et polices à l'application</label>
        </div>
      </div>
      <div className="carte">
        <h2 style={{ marginTop: 0 }}>Aperçu</h2>
        <div className="apercu-charte" style={{ background: c.couleurFond, color: c.couleurTexte, fontFamily: pile(c.policeTexte) }}>
          <div className="apercu-bandeau" style={{ background: c.couleurPrincipale }}>
            {c.logo && <img src={c.logo} alt="" />}
            <div style={{ fontFamily: pile(c.policeTitre) }} className="apercu-nom">{compagnie.nom || 'Nom de la compagnie'}</div>
            {c.baseline && <div>{c.baseline}</div>}
          </div>
          <div style={{ padding: '1rem 1.4rem' }}>
            <h3 style={{ fontFamily: pile(c.policeTitre), color: c.couleurPrincipale, margin: '0 0 .4rem' }}>Titre d'un spectacle</h3>
            <p style={{ margin: 0 }}>Un paragraphe de texte courant, tel qu'il apparaîtra sur le site et dans les documents.</p>
            <p><span className="apercu-pastille" style={{ background: c.couleurSecondaire }} /> couleur secondaire · <span style={{ background: adoucir(c.couleurPrincipale), padding: '0 .4rem', borderRadius: 4 }}>fond doux dérivé</span></p>
          </div>
        </div>
      </div>
      <div className="actions">
        <button className="principal" onClick={enregistrer} disabled={!modifie}>Enregistrer la charte</button>
        <button onClick={() => setC({ ...CHARTE_DEFAUT, presentation: c.presentation, baseline: c.baseline, logo: c.logo, tonEditorial: c.tonEditorial })}>Couleurs et polices Mauteurs</button>
      </div>
    </>
  );
}
