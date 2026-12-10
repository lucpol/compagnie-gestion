import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Newsletter as Numero } from '../db';
import { Vide } from '../components/ui';
import { chercherVeille, dateNumero, lues, marquerLue } from '../lib/veille';

/**
 * Veille du vendredi : chaque numéro (PDF à la charte, envoyé aussi par mail) arrive ici tout seul.
 * On y relit les points à retenir, les articles avec leurs liens et les actions conseillées, et on cherche dans toutes les veilles.
 */
export default function Newsletter() {
  const numeros = useLiveQuery(() => db.newsletters.orderBy('date').reverse().toArray(), [], [] as Numero[]);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const choisi = numeros.find((n) => String(n.id) === params.get('n')) ?? numeros[0];
  const dejaLues = lues();

  useEffect(() => { if (choisi?.id != null) marquerLue(choisi.id); }, [choisi?.id]);

  const resultats = useMemo(() => chercherVeille(numeros, q), [numeros, q]);
  const themes = useMemo(() => {
    const m = new Map<string, Numero['articles']>();
    for (const a of choisi?.articles ?? []) m.set(a.theme || 'Divers', [...(m.get(a.theme || 'Divers') ?? []), a]);
    return [...m];
  }, [choisi]);

  return (
    <>
      <div className="entete">
        <h1>Newsletter</h1>
        <div className="actions">
          <input type="search" placeholder="Chercher dans toutes les veilles…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Chercher dans les veilles" />
        </div>
      </div>
      <p className="discret">La veille du vendredi arrive chaque semaine à 10 h : par mail à la compagnie, en PDF, et ici. Elle suit les aides et appels à projets, l'éducation artistique, les scènes, les festivals, les politiques culturelles, le champ social, la veille légale, les thèmes des pièces et l'actualité des compagnies, puis propose des actions avec un responsable.</p>

      {q.trim() && (
        <div className="carte">
          <h2>Recherche : {resultats.length} résultat{resultats.length > 1 ? 's' : ''}</h2>
          {resultats.length === 0 ? <Vide>Rien trouvé dans les veilles reçues.</Vide> : (
            <ul className="liste">
              {resultats.slice(0, 100).map((r, i) => (
                <li key={i} style={{ display: 'block' }}>
                  <div className="titre">{r.lien ? <a href={r.lien} target="_blank" rel="noreferrer noopener">{r.titre}</a> : <strong>{r.titre}</strong>}</div>
                  <div className="discret">{r.detail} · <button type="button" className="lien-texte" onClick={() => { setParams({ n: String(r.numero.id) }); setQ(''); }}>veille du {dateNumero(r.numero.date)}</button></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {numeros.length === 0 ? (
        <div className="carte"><Vide>Aucune veille reçue pour l'instant. Le premier numéro arrivera vendredi à 10 h.</Vide></div>
      ) : choisi && (
        <div className="grille-veille">
          <div className="carte">
            <div className="entete" style={{ marginBottom: '.5rem' }}>
              <div>
                <h2 style={{ margin: 0 }}>{choisi.titre}</h2>
                <div className="discret">{dateNumero(choisi.date)}</div>
              </div>
              {choisi.pdf && <a className="bouton principal" href={choisi.pdf} target="_blank" rel="noreferrer">Ouvrir le PDF</a>}
            </div>

            {choisi.aRetenir.length > 0 && (<>
              <h3>À retenir</h3>
              <ol>{choisi.aRetenir.map((r, i) => <li key={i}>{r}</li>)}</ol>
            </>)}

            {themes.map(([theme, articles]) => (
              <section key={theme}>
                <h3>{theme}</h3>
                <ul>
                  {articles.map((a, i) => (
                    <li key={i}>
                      {a.lien ? <a href={a.lien} target="_blank" rel="noreferrer noopener">{a.titre}</a> : <strong>{a.titre}</strong>}
                      {a.resume && <div className="discret">{a.resume}</div>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {choisi.actions.length > 0 && (<>
              <h3>Actions conseillées</h3>
              <div className="tableau-defilant">
                <table>
                  <thead><tr><th>Action</th><th>Responsable</th><th>Échéance</th></tr></thead>
                  <tbody>{choisi.actions.map((a, i) => <tr key={i}><td>{a.action}</td><td>{a.responsable}</td><td>{a.echeance}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="discret">Chaque action est proposée à Benjamin Oppert, qui la valide ou l'écarte.</p>
            </>)}
          </div>

          <div className="carte">
            <h3 style={{ marginTop: 0 }}>Tous les numéros</h3>
            <ul className="liste">
              {numeros.map((n) => (
                <li key={n.id}>
                  <button type="button" className="lien-texte" onClick={() => setParams({ n: String(n.id) })}>
                    {n.id === choisi.id ? <strong>{dateNumero(n.date)}</strong> : dateNumero(n.date)}
                  </button>
                  {n.id != null && !dejaLues.includes(n.id) && n.id !== choisi.id && <span className="compteur" title="Pas encore lue">nouveau</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
