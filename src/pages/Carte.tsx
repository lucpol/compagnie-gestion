import { Navigate, useSearchParams } from 'react-router-dom';

/** Ancien onglet « Carte » : la carte est maintenant en haut de l'onglet Institutions (mêmes filtres, même liste). */
export default function Carte() {
  const [params] = useSearchParams();
  const dep = params.get('dep');
  return <Navigate to={`/institutions${dep ? `?dep=${dep}` : ''}`} replace />;
}
