import { NavLink, Route, Routes } from 'react-router-dom';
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
import { useCompagnie, EtatSynchro } from './components/ui';

const LIENS = [
  { to: '/', ico: '◎', label: 'Accueil' },
  { to: '/institutions', ico: '⌂', label: 'Institutions' },
  { to: '/contacts', ico: '☺', label: 'Contacts' },
  { to: '/echanges', ico: '⇄', label: 'Échanges' },
  { to: '/courriers', ico: '✉', label: 'Courriers' },
  { to: '/reglages', ico: '⚙', label: 'Réglages' },
];

export default function App({ utilisateur }: { utilisateur: string }) {
  const compagnie = useCompagnie();
  return (
    <div className="coque">
      <nav className="nav">
        <div className="marque">{compagnie.nom || 'La Compagnie'}</div>
        {LIENS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'}>
            <span className="ico" aria-hidden>{l.ico}</span>
            {l.label}
          </NavLink>
        ))}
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
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
      </main>
    </div>
  );
}
