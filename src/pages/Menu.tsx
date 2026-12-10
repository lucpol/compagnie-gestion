import { Link } from 'react-router-dom';
import { AIDE, CATEGORIES, PLUS_MOBILE, REGLAGES, TOUTES } from '../lib/navigation';
import { IconeCategorie, useNouvellesDemandes, useVeilleNonLues } from '../components/Navigation';

/** Sur téléphone, « Plus » : les catégories absentes de la barre du bas, avec leurs onglets en pastilles. */
export default function Menu() {
  const nouvelles = useNouvellesDemandes();
  const veille = useVeilleNonLues().length;
  const categories = TOUTES.filter((c) => PLUS_MOBILE.includes(c.cle));
  return (
    <>
      <h1>Plus</h1>
      <div className="feuille-plus">
        {categories.map((c) => (
          <section key={c.cle}>
            <h2 className="surtitre">{c.label}</h2>
            <div className="pastilles">
              {c.onglets.map((o) => (
                <Link key={o.to} to={o.to} className="pastille-lien">{o.label}{o.to === '/demandes' && nouvelles > 0 && <span className="compteur">{nouvelles}</span>}{o.to === '/newsletter' && veille > 0 && <span className="compteur">{veille}</span>}</Link>
              ))}
            </div>
          </section>
        ))}
        <section>
          <h2 className="surtitre">Toutes les catégories</h2>
          <div className="pastilles">
            {[...CATEGORIES, AIDE, REGLAGES].map((c) => <Link key={c.cle} to={c.onglets[0].to} className="pastille-lien discret"><IconeCategorie c={c} /> {c.label}</Link>)}
          </div>
        </section>
      </div>
    </>
  );
}
