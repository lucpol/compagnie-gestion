import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  enBlocs, etatSupport, garderConversation, lireConversation, poser, QUESTIONS_EXEMPLES, type MessageSupport, type Morceau,
} from '../lib/support';

function Ligne({ m }: { m: Morceau[] }) {
  return <>{m.map((x, i) => {
    if (x.t === 'gras') return <strong key={i}>{x.v}</strong>;
    if (x.t === 'italique') return <em key={i}>{x.v}</em>;
    if (x.t === 'code') return <code key={i}>{x.v}</code>;
    if (x.t === 'lien') return x.interne ? <Link key={i} to={x.href}>{x.v}</Link> : <a key={i} href={x.href} target="_blank" rel="noreferrer noopener">{x.v}</a>;
    return <Fragment key={i}>{x.v}</Fragment>;
  })}</>;
}

/** Réponse de l'assistant : Markdown réduit, sans HTML brut. */
export function Reponse({ texte }: { texte: string }) {
  return <>{enBlocs(texte).map((b, i): ReactNode => {
    if (b.t === 'p') return <p key={i}>{b.l.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Ligne m={l} /></Fragment>)}</p>;
    const Liste = b.t;
    return <Liste key={i}>{b.items.map((it, j) => <li key={j}><Ligne m={it} /></li>)}</Liste>;
  })}</>;
}

export default function Support() {
  const [messages, setMessages] = useState<MessageSupport[]>(lireConversation);
  const [question, setQuestion] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  const [restant, setRestant] = useState<number | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { etatSupport().then((e) => e && setRestant(e.restantJour)); }, []);
  useEffect(() => { garderConversation(messages); fin.current?.scrollIntoView({ block: 'end' }); }, [messages, attente]);

  async function envoyer(texte: string) {
    const q = texte.trim();
    if (!q || attente) return;
    const suite: MessageSupport[] = [...messages, { role: 'user', content: q }];
    setMessages(suite); setQuestion(''); setErreur(''); setAttente(true);
    try {
      const r = await poser(suite, sessionStorage.getItem('derniere-page') ?? '');
      setMessages([...suite, { role: 'assistant', content: r.reponse }]);
      setRestant(r.restantJour);
    } catch (e) {
      setErreur(e instanceof Error && e.message !== 'Failed to fetch' ? e.message : 'Pas de connexion au serveur : vérifiez internet puis réessayez.');
      setMessages(messages); setQuestion(q);
    } finally { setAttente(false); }
  }
  const soumettre = (e: FormEvent) => { e.preventDefault(); void envoyer(question); };

  return (
    <div className="support">
      <div className="entete">
        <h1>Aide et support</h1>
        {messages.length > 0 && <button onClick={() => { setMessages([]); setErreur(''); }}>Nouvelle conversation</button>}
      </div>
      <p className="discret">
        Posez votre question sur l'utilisation de l'outil : l'assistant répond à partir du guide d'utilisateur.
        Il ne voit pas vos fiches et ne modifie rien. Seule la conversation est envoyée à Claude (Anthropic) pour obtenir la réponse.
      </p>

      <div className="fil-support" aria-live="polite">
        {messages.length === 0 && (
          <div className="carte">
            <p><strong>Exemples de questions</strong></p>
            <div className="actions">
              {QUESTIONS_EXEMPLES.map((q) => <button key={q} className="petit" onClick={() => void envoyer(q)}>{q}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`bulle ${m.role === 'user' ? 'question' : 'reponse'}`}>
            {m.role === 'user' ? <p>{m.content}</p> : <Reponse texte={m.content} />}
          </div>
        ))}
        {attente && <div className="bulle reponse discret">L'assistant cherche dans le guide…</div>}
        <div ref={fin} />
      </div>

      {erreur && <div className="avertissement">{erreur}</div>}
      <form onSubmit={soumettre} className="saisie-support">
        <textarea
          value={question} onChange={(e) => setQuestion(e.target.value)} rows={2} maxLength={2000}
          placeholder="Votre question (Entrée pour envoyer, Maj + Entrée pour aller à la ligne)"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void envoyer(question); } }}
          aria-label="Votre question"
        />
        <button className="principal" disabled={attente || !question.trim()}>{attente ? '…' : 'Envoyer'}</button>
      </form>
      {restant !== null && <p className="discret">{restant > 0 ? `${restant} question${restant > 1 ? 's' : ''} encore possible${restant > 1 ? 's' : ''} aujourd'hui.` : 'Limite du jour atteinte : le chat revient demain.'}</p>}
    </div>
  );
}
