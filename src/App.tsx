import { Link, NavLink, Route, Routes } from 'react-router-dom';
import logoM from './assets/mauteurs-M.png';
import Accueil from './pages/Accueil';
import Institutions from './pages/Institutions';
import InstitutionFiche from './pages/InstitutionFiche';
import Contacts from './pages/Contacts';
import ContactFiche from './pages/ContactFiche';
import Echanges from './pages/Echanges';
import EchangeFiche from './pages/EchangeFiche';
import Courriers from './pages/Courriers';
import CourrierRedaction from './pages/CourrierRedaction';
import ModeleFiche from './pages/ModeleFiche';
import Reglages from './pages/Reglages';
import Agenda from './pages/Agenda';
import EvenementFiche from './pages/EvenementFiche';
import Projets from './pages/Projets';
import ProjetFiche from './pages/ProjetFiche';
import Catalogue from './pages/Catalogue';
import PieceFiche from './pages/PieceFiche';
import Financements from './pages/Financements';
import AppelFiche from './pages/AppelFiche';
import Menu from './pages/Menu';
import Envoi from './pages/Envoi';
import Carte from './pages/Carte';
import Rgpd from './pages/Rgpd';
import Factures from './pages/Factures';
import FactureFiche from './pages/FactureFiche';
import Pilotage from './pages/Pilotage';
import Charte from './pages/Charte';
import Site from './pages/Site';
import Demandes from './pages/Demandes';
import ImportOpenData from './pages/ImportOpenData';
import Listes from './pages/Listes';
import Cibles from './pages/Cibles';
import Export from './pages/Export';
import Demarchage from './pages/Demarchage';
import Comptes from './pages/Comptes';
import Association from './pages/Association';
import Ventes from './pages/Ventes';
import PisteFiche from './pages/PisteFiche';
import { useEffect } from 'react';
import { appliquerCharte } from './lib/charte';
import { useCharte } from './lib/useCharte';
import { useCompagnie, EtatSynchro } from './components/ui';

/** `mobile` : affiché dans la barre du bas sur téléphone ; les autres sont dans « Plus ». */
export const LIENS = [
  { to: '/', ico: '◎', label: 'Accueil', mobile: true },
  { to: '/agenda', ico: '▦', label: 'Agenda', mobile: true },
  { to: '/institutions', ico: '⌂', label: 'Institutions', mobile: true },
  { to: '/contacts', ico: '☺', label: 'Contacts' },
  { to: '/echanges', ico: '⇄', label: 'Échanges' },
  { to: '/courriers', ico: '✉', label: 'Courriers', mobile: true },
  { to: '/ventes', ico: '◆', label: 'Ventes' },
  { to: '/cibles', ico: '◉', label: 'Cibles' },
  { to: '/listes', ico: '☰', label: 'Listes de diffusion' },
  { to: '/demarchage', ico: '↻', label: 'Suivi du démarchage' },
  { to: '/export', ico: '⬇', label: 'Exporter' },
  { to: '/envoi', ico: '✈', label: 'Envoi groupé' },
  { to: '/projets', ico: '◇', label: 'Projets' },
  { to: '/catalogue', ico: '❡', label: 'Catalogue' },
  { to: '/financements', ico: '€', label: 'Financements' },
  { to: '/factures', ico: '₣', label: 'Devis et factures' },
  { to: '/comptes', ico: '⚖', label: 'Comptes et budgets' },
  { to: '/association', ico: '⚑', label: 'Association' },
  { to: '/pilotage', ico: '◔', label: 'Tableaux de bord' },
  { to: '/charte', ico: '✎', label: 'Charte graphique' },
  { to: '/site', ico: '⌘', label: 'Site internet' },
  { to: '/demandes', ico: '✆', label: 'Demandes du site' },
  { to: '/rgpd', ico: '⛨', label: 'RGPD' },
  { to: '/reglages', ico: '⚙', label: 'Réglages' },
];

export default function App({ utilisateur }: { utilisateur: string }) {
  const compagnie = useCompagnie();
  const charte = useCharte();
  useEffect(() => appliquerCharte(charte), [charte]);
  return (
    <div className="coque">
      <nav className="nav">
        <Link to="/" className="marque" aria-label={compagnie.nom || 'Compagnie Mauteurs'}><img src={logoM} alt="" /><span>{compagnie.nom || 'Compagnie Mauteurs'}</span></Link>
        <hr />
        {LIENS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className={l.mobile ? undefined : 'seul-ordi'}>
            <span className="ico" aria-hidden>{l.ico}</span>
            {l.label}
          </NavLink>
        ))}
        <NavLink to="/menu" className="seul-mobile"><span className="ico" aria-hidden>☰</span>Plus</NavLink>
        <EtatSynchro utilisateur={utilisateur} />
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/institutions" element={<Institutions />} />
          <Route path="/institutions/:id" element={<InstitutionFiche />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactFiche />} />
          <Route path="/echanges" element={<Echanges />} />
          <Route path="/echanges/:id" element={<EchangeFiche />} />
          <Route path="/courriers" element={<Courriers />} />
          <Route path="/courriers/:id" element={<CourrierRedaction />} />
          <Route path="/modeles/:id" element={<ModeleFiche />} />
          <Route path="/reglages" element={<Reglages />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/agenda/:id" element={<EvenementFiche />} />
          <Route path="/projets" element={<Projets />} />
          <Route path="/projets/:id" element={<ProjetFiche />} />
          <Route path="/catalogue" element={<Catalogue />} />
          <Route path="/catalogue/:id" element={<PieceFiche />} />
          <Route path="/financements" element={<Financements />} />
          <Route path="/financements/:id" element={<AppelFiche />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/envoi" element={<Envoi />} />
          <Route path="/carte" element={<Carte />} />
          <Route path="/rgpd" element={<Rgpd />} />
          <Route path="/pilotage" element={<Pilotage />} />
          <Route path="/charte" element={<Charte />} />
          <Route path="/site" element={<Site />} />
          <Route path="/demandes" element={<Demandes />} />
          <Route path="/import" element={<ImportOpenData />} />
          <Route path="/listes" element={<Listes />} />
          <Route path="/cibles" element={<Cibles />} />
          <Route path="/export" element={<Export />} />
          <Route path="/demarchage" element={<Demarchage />} />
          <Route path="/comptes" element={<Comptes />} />
          <Route path="/association" element={<Association />} />
          <Route path="/ventes" element={<Ventes />} />
          <Route path="/ventes/:id" element={<PisteFiche />} />
          <Route path="/factures" element={<Factures />} />
          <Route path="/factures/:id" element={<FactureFiche />} />
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
      </main>
    </div>
  );
}
