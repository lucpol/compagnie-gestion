import { Link } from 'react-router-dom';
import { LIENS } from '../App';

/** Sur téléphone : toutes les rubriques, y compris celles absentes de la barre du bas. */
export default function Menu() {
  return (
    <>
      <h1>Toutes les rubriques</h1>
      <div className="grille-menu">
        {LIENS.map((l) => (
          <Link key={l.to} to={l.to} className="carte">
            <span className="ico" aria-hidden>{l.ico}</span>{l.label}
          </Link>
        ))}
      </div>
    </>
  );
}
