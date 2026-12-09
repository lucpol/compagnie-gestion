import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { aujourdhui, db, type Analyse, type Courrier, type Echange, type Liste } from '../db';
import { Vide, useInstitutions } from '../components/ui';
import { cibles, type Critere } from '../lib/cibles';
import { telecharger } from '../lib/donnees';
import { sansAccents } from '../lib/filtres';
import { TYPE_XLSX } from '../lib/xlsx';
import { assembler, classeurCibles, classeurContacts, definitionPdf, versJson, versMarkdown, versVcard, type CibleComplete } from '../lib/export';

const CRITERES: { cle: Critere; libelle: string }[] = [
  { cle: 'ajoutee', libelle: 'Ajoutées à la main' },
  { cle: 'liste', libelle: 'Dans une liste' },
  { cle: 'contactee', libelle: 'Contactées' },
  { cle: 'analysee', libelle: 'Avec un conseil d\'approche' },
];

const FORMATS: { cle: string; titre: string; detail: string; faire: (l: CibleComplete[]) => void | Promise<void> }[] = [
  { cle: 'xlsx', titre: 'Classeur Excel', detail: 'Quatre feuilles : Cibles (une ligne par cible : coordonnées, statut, note par pièce, listes, prochaine étape), Contacts, Échanges et Approches. Fichier .xlsx.',
    faire: (l) => telecharger(`cibles-${aujourdhui()}.xlsx`, classeurCibles(l), TYPE_XLSX) },
  { cle: 'contacts', titre: 'Contacts des cibles (Excel)', detail: 'Une ligne par personne, avec son institution et la note : prêt pour un publipostage. Fichier .xlsx.',
    faire: (l) => telecharger(`contacts-cibles-${aujourdhui()}.xlsx`, classeurContacts(l), TYPE_XLSX) },
  { cle: 'vcf', titre: 'Carnet d\'adresses (vCard)', detail: 'Les contacts des cibles, à importer dans Gmail, Outlook ou un téléphone. Fichier .vcf.',
    faire: (l) => telecharger(`contacts-cibles-${aujourdhui()}.vcf`, versVcard(l), 'text/vcard;charset=utf-8') },
  { cle: 'pdf', titre: 'Fiches (PDF)', detail: 'Une fiche lisible par cible : coordonnées, note d\'intérêt, contacts, échanges et dernière approche conseillée. Fichier .pdf.',
    faire: async (l) => {
      const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
      pdfMake.addVirtualFileSystem(vfs);
      await pdfMake.createPdf(definitionPdf(l)).download(`cibles-${aujourdhui()}.pdf`);
    } },
  { cle: 'md', titre: 'Texte (Markdown)', detail: 'Les mêmes fiches en texte simple : à relire, coller dans un mail ou donner à un assistant. Fichier .md.',
    faire: (l) => telecharger(`cibles-${aujourdhui()}.md`, versMarkdown(l), 'text/markdown;charset=utf-8') },
  { cle: 'json', titre: 'Données complètes (JSON)', detail: 'Tout : fiche, contacts, échanges, courriers, note d\'intérêt et historique des approches. Pour un autre logiciel ou une archive.',
    faire: (l) => telecharger(`cibles-${aujourdhui()}.json`, versJson(l)) },
];

export default function Export() {
  const institutions = useInstitutions();
  const listes = useLiveQuery(() => db.listes.toArray(), [], [] as Liste[]);
  const echanges = useLiveQuery(() => db.echanges.toArray(), [], [] as Echange[]);
  const courriers = useLiveQuery(() => db.courriers.toArray(), [], [] as Courrier[]);
  const analyses = useLiveQuery(() => db.analyses.toArray(), [], [] as Analyse[]);
  const [criteres, setCriteres] = useState<Set<Critere>>(new Set(CRITERES.map((c) => c.cle)));
  const [noteMin, setNoteMin] = useState(0);
  const [piece, setPiece] = useState('');
  const [listeId, setListeId] = useState('');
  const [q, setQ] = useState('');
  const [attente, setAttente] = useState('');

  const toutes = useMemo(() => cibles(institutions, listes, echanges, courriers, analyses), [institutions, listes, echanges, courriers, analyses]);
  const pieces = useMemo(() => [...new Set(toutes.flatMap((c) => c.institution.interet?.parPiece.map((p) => p.piece) ?? []))].sort(), [toutes]);
  const r = sansAccents(q);
  const choisies = toutes.filter((c) => {
    const i = c.institution;
    if (!c.criteres.some((k) => criteres.has(k))) return false;
    if (listeId && !c.listes.some((l) => String(l.id) === listeId)) return false;
    const note = piece ? i.interet?.parPiece.find((p) => p.piece === piece)?.score : i.interet?.score;
    if (noteMin > 0 && (note ?? -1) < noteMin) return false;
    if (piece && note == null) return false;
    return !r || sansAccents(`${i.nom} ${i.ville} ${i.type}`).includes(r);
  });

  const exporter = async (f: (typeof FORMATS)[number]) => {
    setAttente(f.cle);
    try {
      const contacts = await db.contacts.toArray();
      await f.faire(assembler(choisies, contacts, echanges, courriers));
    } catch (x) { alert(`Export impossible : ${(x as Error).message}`); } finally { setAttente(''); }
  };

  return (
    <>
      <div className="entete"><h1>Exporter les cibles</h1></div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>1. Quelles cibles ?</h3>
        <div className="actions" style={{ marginBottom: '.6rem' }}>
          {CRITERES.map((k) => (
            <label key={k.cle} className="coche">
              <input type="checkbox" checked={criteres.has(k.cle)} onChange={() => setCriteres((s) => { const n = new Set(s); if (n.has(k.cle)) n.delete(k.cle); else n.add(k.cle); return n; })} />
              <span>{k.libelle}</span>
            </label>
          ))}
        </div>
        <div className="actions">
          <select style={{ width: 'auto' }} value={listeId} onChange={(e) => setListeId(e.target.value)}>
            <option value="">Toutes les listes</option>
            {listes.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
          <select style={{ width: 'auto' }} value={piece} onChange={(e) => setPiece(e.target.value)}>
            <option value="">Note : meilleure pièce</option>
            {pieces.map((p) => <option key={p} value={p}>Note pour « {p} »</option>)}
          </select>
          <select style={{ width: 'auto' }} value={noteMin} onChange={(e) => setNoteMin(Number(e.target.value))}>
            <option value={0}>Toutes les notes (et sans note)</option>
            <option value={30}>Note ≥ 30</option>
            <option value={50}>Note ≥ 50</option>
            <option value={70}>Note ≥ 70</option>
          </select>
          <input style={{ width: 220 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, ville, type…" />
        </div>
        <p style={{ marginBottom: 0 }}><strong>{choisies.length}</strong> cible{choisies.length > 1 ? 's' : ''} sur {toutes.length}.</p>
      </div>

      <h3>2. Quel format ?</h3>
      {choisies.length === 0 ? <Vide>Aucune cible ne correspond à ces critères.</Vide> : (
        <div className="grille-cibles">
          {FORMATS.map((f) => (
            <div key={f.cle} className="carte">
              <h3 style={{ marginTop: 0 }}>{f.titre}</h3>
              <p className="discret">{f.detail}</p>
              <button className="principal" disabled={!!attente} onClick={() => exporter(f)}>{attente === f.cle ? 'Préparation…' : `⬇ Exporter ${choisies.length} cible${choisies.length > 1 ? 's' : ''}`}</button>
            </div>
          ))}
        </div>
      )}
      <p className="discret">Ces fichiers contiennent des données personnelles (noms, e-mails, téléphones) : à garder pour la compagnie, sans les diffuser (voir l'onglet RGPD).</p>
    </>
  );
}
