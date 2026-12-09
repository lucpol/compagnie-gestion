import { Navigate, useSearchParams } from 'react-router-dom';

/** Ancienne adresse « Carte » : vue Carte de l'onglet Institutions (mêmes filtres, même liste). */
export default function Carte() {
  const [params] = useSearchParams();
  const dep = params.get('dep');
  return <Navigate to={`/institutions?vue=carte${dep ? `&dep=${dep}` : ''}`} replace />;
}
