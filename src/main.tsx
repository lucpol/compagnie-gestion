import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import Acces from './components/Acces';
import { brancherSuivi } from './lib/synchro';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-700.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-400-italic.css';
import '@fontsource/bebas-neue/latin-400.css';
import './styles.css';

registerSW({ immediate: true });
brancherSuivi();
if (navigator.storage?.persist) navigator.storage.persist().catch(() => undefined);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <Acces>{(u) => <App utilisateur={u.identifiant} />}</Acces>
    </HashRouter>
  </React.StrictMode>,
);
