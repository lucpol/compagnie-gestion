import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { CHARTE_DEFAUT, type Charte } from './charte';

export function useCharte(): Charte {
  return useLiveQuery(async () => ({ ...CHARTE_DEFAUT, ...(((await db.reglages.get('charte'))?.valeur as Partial<Charte>) ?? {}) }), [], CHARTE_DEFAUT);
}
