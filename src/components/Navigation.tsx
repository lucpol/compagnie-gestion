import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nomContact } from '../db';
import { nonLues, suivreLues } from '../lib/veille';
import {
  AIDE, BARRE_MOBILE, CATEGORIES, PLUS_MOBILE, chercherOnglets, destination, REGLAGES, retenir, sansAccents, situer, TOUTES, type Categorie,
} from '../lib/navigation';

/** Nombre de demandes du site encore « Nouvelle ». */
export function useNouvellesDemandes() {
  return useLiveQuery(() => db.demandes.where('statut').equals('Nouvelle').count(), [], 0);
}

/** Numéros de la veille du vendredi pas encore ouverts sur cet appareil (notification). */
export function useVeilleNonLues() {
  const numeros = useLiveQuery(() => db.newsletters.toArray(), [], []);
  const [, rafraichir] = useState(0);
  useEffect(() => suivreLues(() => rafraichir((x) => x + 1)), []);
  return nonLues(numeros);
}

/** Retient le sous-onglet ouvert pour que la catégorie y revienne. */
export function useMemoireOnglets() {
  const { pathname, search } = useLocation();
  useEffect(() => { const s = situer(pathname); if (s) retenir(s.categorie.cle, pathname + search); }, [pathname, search]);
}

/** Icône du chat d'aide : une bulle de dialogue avec un point d'interrogation. */
export function IconeAide() {
  return (
    <svg className="icone-aide" viewBox="0 0 24 24" width="1.15em" height="1.15em" aria-hidden focusable="false">
      <path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17.5H4A1.5 1.5 0 0 1 2.5 16V6A1.5 1.5 0 0 1 4 4.5z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.6 9.2a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .8-1 1.5v.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="15.2" r="1" fill="currentColor" />
    </svg>
  );
}

/** Icône d'une catégorie (texte, ou dessin pour l'aide). */
export const IconeCategorie = ({ c }: { c: Categorie }) => (c.cle === 'aide' ? <IconeAide /> : <>{c.ico}</>);

function LigneMenu({ c, active, badge, mobile }: { c: Categorie; active: boolean; badge?: number; mobile?: boolean }) {
  return (
    <Link to={destination(c)} className={`${active ? 'active' : ''} ${mobile ? '' : 'seul-ordi'}`} aria-current={active ? 'page' : undefined}>
      <span className="ico" aria-hidden><IconeCategorie c={c} /></span>
      <span className="libelle-long">{c.label}</span><span className="libelle-court">{c.court ?? c.label}</span>
      {badge ? <span className="compteur" title={c.cle === 'newsletter' ? 'Nouvelle veille à lire' : 'Demandes nouvelles'}>{badge}</span> : <span className="nb-onglets">{c.onglets.length}</span>}
    </Link>
  );
}

/** Menu de gauche (ordinateur) et barre du bas (téléphone). */
export function MenuPrincipal({ onRecherche }: { onRecherche: () => void }) {
  const { pathname } = useLocation();
  const ici = situer(pathname)?.categorie.cle ?? (pathname === '/menu' ? 'plus' : '');
  const nouvelles = useNouvellesDemandes();
  const veille = useVeilleNonLues().length;
  return (
    <>
      <button type="button" className="recherche-rapide seul-ordi" onClick={onRecherche}><span>Rechercher…</span><kbd>Ctrl K</kbd></button>
      {CATEGORIES.map((c) => <LigneMenu key={c.cle} c={c} active={ici === c.cle} badge={c.cle === 'image' ? nouvelles : c.cle === 'newsletter' ? veille : 0} mobile={BARRE_MOBILE.includes(c.cle)} />)}
      <div className="nav-bas seul-ordi"><LigneMenu c={AIDE} active={ici === 'aide'} /><LigneMenu c={REGLAGES} active={ici === 'reglages'} /></div>
      <Link to="/menu" className={`seul-mobile${ici === 'plus' || PLUS_MOBILE.includes(ici) ? ' active' : ''}`}><span className="ico" aria-hidden>☰</span>Plus</Link>
    </>
  );
}

/** En haut de chaque page : sous-onglets de la catégorie et surtitre. */
export function EnTeteCategorie() {
  const { pathname } = useLocation();
  const s = situer(pathname);
  const nouvelles = useNouvellesDemandes();
  const veille = useVeilleNonLues().length;
  const rangee = useRef<HTMLElement>(null);
  const [suite, setSuite] = useState({ gauche: false, droite: false });
  // Sur téléphone, la rangée défile : on montre l'onglet actif et un fondu du côté où il reste des onglets.
  useEffect(() => {
    const el = rangee.current;
    if (!el) return;
    const mesurer = () => setSuite({ gauche: el.scrollLeft > 4, droite: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    const actif = el.querySelector<HTMLElement>('a.actif');
    if (actif && el.scrollWidth > el.clientWidth) el.scrollLeft = actif.offsetLeft - (el.clientWidth - actif.offsetWidth) / 2;
    mesurer();
    el.addEventListener('scroll', mesurer, { passive: true });
    window.addEventListener('resize', mesurer);
    return () => { el.removeEventListener('scroll', mesurer); window.removeEventListener('resize', mesurer); };
  }, [pathname]);
  if (!s) return null;
  return (
    <div className="entete-categorie">
      {s.categorie.onglets.length > 1 && (
        <nav ref={rangee} className={`sous-onglets${suite.gauche ? ' suite-gauche' : ''}${suite.droite ? ' suite-droite' : ''}`} aria-label={s.categorie.label}>
          {s.categorie.onglets.map((o) => (
            <Link key={o.to} to={o.to} className={o === s.onglet ? 'actif' : ''} aria-current={o === s.onglet ? 'page' : undefined}>
              <span className="libelle-long">{o.label}</span><span className="libelle-court">{o.court ?? o.label}</span>
              {o.to === '/demandes' && nouvelles > 0 && <span className="compteur">{nouvelles}</span>}
              {o.to === '/newsletter' && veille > 0 && <span className="compteur" title="Nouvelle veille à lire">{veille}</span>}
            </Link>
          ))}
        </nav>
      )}
      <div className="surtitre">{s.categorie.label}</div>
    </div>
  );
}

interface Resultat { cle: string; titre: string; sous: string; to: string }

/** Recherche rapide (Ctrl K) : un onglet, une institution, un contact ou une pièce. */
export function RechercheRapide({ ouverte, fermer }: { ouverte: boolean; fermer: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const navigate = useNavigate();
  const champ = useRef<HTMLInputElement>(null);
  const donnees = useLiveQuery(async () => (ouverte ? {
    institutions: await db.institutions.toArray(), contacts: await db.contacts.toArray(), pieces: await db.pieces.toArray(),
  } : null), [ouverte]);
  useEffect(() => { if (ouverte) { setQ(''); setSel(0); setTimeout(() => champ.current?.focus(), 0); } }, [ouverte]);

  const resultats = useMemo<Resultat[]>(() => {
    const n = sansAccents(q.trim());
    const onglets = (n ? chercherOnglets(q) : TOUTES.flatMap((categorie) => categorie.onglets.map((onglet) => ({ onglet, categorie }))).slice(0, 8))
      .map(({ onglet, categorie }) => ({ cle: `o${onglet.to}`, titre: onglet.label, sous: categorie.label, to: onglet.to }));
    if (!n || !donnees) return onglets;
    const t = (s: string) => sansAccents(s).includes(n);
    const inst = donnees.institutions.filter((i) => t(`${i.nom} ${i.ville}`)).slice(0, 6)
      .map((i) => ({ cle: `i${i.id}`, titre: i.nom, sous: ['Institution', i.ville].filter(Boolean).join(' · '), to: `/institutions/${i.id}` }));
    const cont = donnees.contacts.filter((c) => t(`${nomContact(c)} ${c.email}`)).slice(0, 5)
      .map((c) => ({ cle: `c${c.id}`, titre: nomContact(c) || c.email, sous: ['Contact', c.fonction].filter(Boolean).join(' · '), to: `/contacts/${c.id}` }));
    const pie = donnees.pieces.filter((p) => t(p.titre)).slice(0, 3)
      .map((p) => ({ cle: `p${p.id}`, titre: p.titre, sous: 'Pièce', to: `/catalogue/${p.id}` }));
    return [...onglets, ...inst, ...cont, ...pie];
  }, [q, donnees]);

  if (!ouverte) return null;
  const aller = (r?: Resultat) => { if (!r) return; fermer(); navigate(r.to); };
  return (
    <div className="fond-modal recherche" onClick={fermer}>
      <div className="carte modal palette" role="dialog" aria-label="Recherche rapide" onClick={(e) => e.stopPropagation()}>
        <input ref={champ} type="search" placeholder="Aller à un onglet, une institution, un contact, une pièce…" value={q}
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, resultats.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
            if (e.key === 'Enter') { e.preventDefault(); aller(resultats[sel]); }
            if (e.key === 'Escape') fermer();
          }} />
        <ul className="resultats">
          {resultats.map((r, i) => (
            <li key={r.cle}><button type="button" className={i === sel ? 'choisi' : ''} onMouseEnter={() => setSel(i)} onClick={() => aller(r)}>
              <strong>{r.titre}</strong><span className="discret">{r.sous}</span></button></li>
          ))}
          {q && resultats.length === 0 && <li className="discret" style={{ padding: '.5rem' }}>Rien trouvé.</li>}
        </ul>
        <p className="discret" style={{ margin: '.4rem 0 0', fontSize: '.8rem' }}>↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.</p>
      </div>
    </div>
  );
}

/** Ouvre la recherche rapide avec Ctrl K (ou ⌘ K). */
export function useRaccourciRecherche(ouvrir: () => void) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrir(); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [ouvrir]);
}
