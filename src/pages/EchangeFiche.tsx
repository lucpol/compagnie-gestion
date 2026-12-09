import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CANAUX, STATUTS, dansNJours, db, maintenant, nomContact, nouvelEchange, type Canal, type Echange, type Statut } from '../db';
import { Champ, useContacts, useInstitutions } from '../components/ui';

export default function EchangeFiche() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nouveau = id === 'nouveau';
  const num = nouveau ? undefined : Number(id);
  const navigate = useNavigate();
  const institutions = useInstitutions();
  const contacts = useContacts();
  const n = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined);
  const initial = () => nouvelEchange({ institutionId: n('institution'), contactId: n('contact') });
  const [f, setF] = useState<Echange | null | undefined>(nouveau ? initial() : undefined);
  const [statut, setStatut] = useState<Statut | ''>('');

  useEffect(() => {
    if (num === undefined) { setF(initial()); return; }
    db.echanges.get(num).then((e) => setF(e ?? null));
  }, [num]);

  if (f === undefined) return null;
  if (!f) return <p>Échange introuvable. <Link to="/echanges">Retour</Link></p>;
  const set = <K extends keyof Echange>(k: K, v: Echange[K]) => setF({ ...f, [k]: v });
  const contactsFiltres = f.institutionId ? contacts.filter((c) => c.institutionId === f.institutionId) : contacts;
  const institution = institutions.find((i) => i.id === f.institutionId);

  const enregistrer = async () => {
    await db.transaction('rw', db.echanges, db.institutions, async () => {
      await db.echanges.put(f);
      if (statut && f.institutionId) await db.institutions.update(f.institutionId, { statut, modifieLe: maintenant() });
    });
    navigate(-1);
  };

  const supprimer = async () => {
    if (!num || !confirm('Supprimer cet échange ?')) return;
    await db.echanges.delete(num);
    navigate(-1);
  };

  return (
    <>
      <div className="entete"><h1>{nouveau ? 'Noter un échange' : 'Échange'}</h1></div>
      <div className="carte">
        <div className="formulaire">
          <Champ label="Date"><input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></Champ>
          <Champ label="Canal">
            <select value={f.canal} onChange={(e) => set('canal', e.target.value as Canal)}>
              {CANAUX.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Champ>
          <Champ label="Sens">
            <select value={f.sens} onChange={(e) => set('sens', e.target.value as Echange['sens'])}>
              <option value="envoyé">Envoyé / à mon initiative</option>
              <option value="reçu">Reçu / à leur initiative</option>
            </select>
          </Champ>
          <Champ label="Institution">
            <select value={f.institutionId ?? ''} onChange={(e) => setF({ ...f, institutionId: e.target.value ? Number(e.target.value) : undefined, contactId: undefined })}>
              <option value="">— Aucune —</option>
              {institutions.map((i) => <option key={i.id} value={i.id}>{i.nom}</option>)}
            </select>
          </Champ>
          <Champ label="Contact">
            <select value={f.contactId ?? ''} onChange={(e) => set('contactId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">— Aucun —</option>
              {contactsFiltres.map((c) => <option key={c.id} value={c.id}>{nomContact(c)}</option>)}
            </select>
          </Champ>
          <Champ label="Objet" large><input value={f.objet} placeholder="Envoi du dossier, appel de suivi…" onChange={(e) => set('objet', e.target.value)} /></Champ>
          <Champ label="Ce qui s'est dit" large><textarea value={f.resume} onChange={(e) => set('resume', e.target.value)} /></Champ>
          <Champ label="Prochaine action"><input value={f.prochaineAction} placeholder="Relancer par téléphone, envoyer la captation…" onChange={(e) => set('prochaineAction', e.target.value)} /></Champ>
          <Champ label="Date de relance">
            <input type="date" value={f.relanceLe} onChange={(e) => setF({ ...f, relanceLe: e.target.value, relanceFaite: false })} />
          </Champ>
          <div className="large actions" style={{ marginBottom: '.8rem' }}>
            <span className="discret">Relancer dans :</span>
            {[7, 15, 30, 60].map((j) => (
              <button key={j} className="petit" onClick={() => setF({ ...f, relanceLe: dansNJours(j, new Date(f.date)), relanceFaite: false })}>{j} jours</button>
            ))}
            {f.relanceLe && <button className="petit" onClick={() => set('relanceLe', '')}>Pas de relance</button>}
            {f.relanceLe && (
              <label className="discret"><input type="checkbox" style={{ width: 'auto' }} checked={f.relanceFaite} onChange={(e) => set('relanceFaite', e.target.checked)} /> Relance faite</label>
            )}
          </div>
          {institution && (
            <Champ label={`Statut de ${institution.nom} (actuellement : ${institution.statut})`}>
              <select value={statut} onChange={(e) => setStatut(e.target.value as Statut | '')}>
                <option value="">Inchangé</option>
                {STATUTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Champ>
          )}
        </div>
        <div className="actions">
          <button className="principal" onClick={enregistrer}>Enregistrer</button>
          {f.courrierId && <Link className="bouton" to={`/courriers/${f.courrierId}`}>Voir le courrier</Link>}
          {!nouveau && <button className="danger" onClick={supprimer}>Supprimer</button>}
        </div>
      </div>
    </>
  );
}
