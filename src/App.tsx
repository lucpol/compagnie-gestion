import { Link, Route, Routes, useLocation } from 'react-router-dom';
import logoM from './assets/mauteurs-M.png';
import GardePage from './components/GardePage';
import Cloche from './components/Cloche';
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
import DossierAide from './pages/DossierAide';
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
import RendezVous from './pages/RendezVous';
import Relances from './pages/Relances';
import Support from './pages/Support';
import Actions from './pages/Actions';
import ActionFiche from './pages/ActionFiche';
import Newsletter from './pages/Newsletter';
import TableauBord from './pages/TableauBord';
import { useCallback, useEffect, useState } from 'react';
import { EnTeteCategorie, MenuPrincipal, RechercheRapide, useMemoireOnglets, useRaccourciRecherche } from './components/Navigation';
import { appliquerCharte } from './lib/charte';
import { useCharte } from './lib/useCharte';
import { useCompagnie, EtatSynchro } from './components/ui';

export default function App({ utilisateur }: { utilisateur: string }) {
  const compagnie = useCompagnie();
  const charte = useCharte();
  useEffect(() => appliquerCharte(charte), [charte]);
  const [recherche, setRecherche] = useState(false);
  const ouvrirRecherche = useCallback(() => setRecherche(true), []);
  useRaccourciRecherche(ouvrirRecherche);
  useMemoireOnglets();
  // Dernière page ouverte avant l'aide : le chat de support s'en sert pour situer la question.
  const { pathname } = useLocation();
  useEffect(() => { if (pathname !== '/support') sessionStorage.setItem('derniere-page', pathname); }, [pathname]);
  return (
    <div className="coque">
      <nav className="nav">
        <Link to="/" className="marque" aria-label={compagnie.nom || 'Compagnie Mauteurs'}><img src={logoM} alt="" /><span>{compagnie.nom || 'Compagnie Mauteurs'}</span></Link>
        <hr />
        <MenuPrincipal onRecherche={ouvrirRecherche} />
        <EtatSynchro utilisateur={utilisateur} />
      </nav>
      <main>
        <Cloche />
        <EnTeteCategorie />
        <GardePage>
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/tableau-de-bord" element={<TableauBord />} />
          <Route path="/institutions" element={<Institutions />} />
          <Route path="/institutions/:id" element={<InstitutionFiche />} />
          <Route path="/institutions/:id/rendez-vous" element={<RendezVous />} />
          <Route path="/relances" element={<Relances />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactFiche />} />
          <Route path="/echanges" element={<Echanges />} />
          <Route path="/echanges/:id" element={<EchangeFiche />} />
          <Route path="/courriers" element={<Courriers />} />
          <Route path="/courriers/:id" element={<CourrierRedaction />} />
          <Route path="/modeles/:id" element={<ModeleFiche />} />
          <Route path="/reglages" element={<Reglages />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/newsletter" element={<Newsletter />} />
          <Route path="/agenda/:id" element={<EvenementFiche />} />
          <Route path="/projets" element={<Projets />} />
          <Route path="/projets/:id" element={<ProjetFiche />} />
          <Route path="/catalogue" element={<Catalogue />} />
          <Route path="/catalogue/:id" element={<PieceFiche />} />
          <Route path="/financements" element={<Financements />} />
          <Route path="/financements/:id" element={<AppelFiche />} />
          <Route path="/financements/:id/dossier" element={<DossierAide />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/envoi" element={<Envoi />} />
          <Route path="/carte" element={<Carte />} />
          <Route path="/rgpd" element={<Rgpd />} />
          <Route path="/actions" element={<Actions />} />
          <Route path="/actions/:id" element={<ActionFiche />} />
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
          <Route path="/support" element={<Support />} />
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
        </GardePage>
      </main>
      <RechercheRapide ouverte={recherche} fermer={() => setRecherche(false)} />
    </div>
  );
}
