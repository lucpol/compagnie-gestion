import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseCompagnie, COMPAGNIE_VIDE, nouvelEvenement, nouvelleInstitution, type Demande } from '../db';
import { CHARTE_DEFAUT } from './charte';
import { genererPages, idYoutube, slugPiece, videoLocale } from './site';
import { SITE_DEFAUT } from './siteReglages';
import { PIECES_MAUTEURS, complementsSite } from '../data/pieces-mauteurs';
import { traiterDemande } from './demandes';

const pieces = PIECES_MAUTEURS.map((p, i) => ({ ...p, id: i + 1 }));

describe('site complet', () => {
  it('montre les bandes-annonces fournies avec l\'outil, sous-titrées, sur les fiches et l\'accueil', () => {
    expect(videoLocale('moustiques-bande-annonce.mp4')).toEqual({ base: 'moustiques-bande-annonce' });
    expect(videoLocale('https://youtu.be/abcdefghijk')).toBeNull();
    expect(videoLocale('../secret.mp4')).toBeNull();
    const s = genererPages({ charte: CHARTE_DEFAUT, compagnie: COMPAGNIE_VIDE, pieces, evenements: [], institutions: [], aujourdhui: '2026-12-10', reglages: SITE_DEFAUT });
    const fiche = s.pages['spectacles/moustiques.html'];
    expect(fiche).toContain('<div id="bande-annonce">');
    expect(fiche).toContain('<source src="../videos/moustiques-bande-annonce.mp4" type="video/mp4">');
    expect(fiche).toContain('poster="../videos/moustiques-bande-annonce.jpg"');
    expect(fiche).toContain('src="../videos/moustiques-bande-annonce.vtt" default');
    expect(fiche).toContain('preload="none"');
    expect(s.pages['index.html']).toContain('id="bandes-annonces"');
    expect(s.pages['index.html']).toContain('src="videos/je-revais-bande-annonce.mp4"');
    expect(s.manques.join()).not.toContain('bande-annonce');
  });

  it('fabrique les pages des pièces, l\'espace pro non indexé, le plan du site et les images', () => {
    const s = genererPages({
      charte: CHARTE_DEFAUT, compagnie: { ...COMPAGNIE_VIDE, nom: 'Compagnie Mauteurs', email: 'theatre.mauteurs@gmail.com' },
      pieces: [{ ...pieces[0], teaser: 'https://youtu.be/abcdefghijk' }, { ...pieces[1], teaser: '' }],
      evenements: [nouvelEvenement({ debut: '2027-04-02', pieceId: 2, institutionId: 9, billetterie: 'https://billet.fr/x' }), nouvelEvenement({ debut: '2025-07-10', pieceId: 1, lieu: 'Espace Alya' })],
      institutions: [nouvelleInstitution({ id: 9, nom: 'Théâtre de Pau', ville: 'Pau' })], aujourdhui: '2026-12-09', reglages: SITE_DEFAUT,
    });
    expect(Object.keys(s.pages)).toEqual(expect.arrayContaining(['index.html', 'spectacles/moustiques.html', 'spectacles/je-revais-d-un-autre-monde.html', 'pro/moustiques.html', 'agenda.html', 'contact.html', 'mentions-legales.html', 'sitemap.xml', 'robots.txt', '404.html']));
    expect(s.pages['pro/moustiques.html']).toContain('<meta name="robots" content="noindex">');
    expect(s.pages['spectacles/moustiques.html']).not.toContain('noindex');
    expect(s.pages['spectacles/moustiques.html']).toContain('data-yt="abcdefghijk"');
    expect(s.pages['spectacles/moustiques.html']).toContain('href="../pro/moustiques.html?objet=captation#demande"');
    expect(s.pages['spectacles/moustiques.html']).toContain('Déjà joué 1 fois');
    expect(s.pages['agenda.html']).toContain('Théâtre de Pau, Pau');
    expect(s.pages['agenda.html']).toContain('"@type":"TheaterEvent"');
    expect(s.pages['sitemap.xml']).toContain('https://mauteurs.fr/spectacles/moustiques');
    expect(s.pages['sitemap.xml']).not.toContain('/pro');
    expect(s.images).toContain('moustiques-lutte.jpg');
    expect(s.images).toContain('moustiques-livre.jpg');
    expect(s.pages['index.html']).toContain('moustiques-lutte.jpg" style="object-position: 52% 40%"');
    expect(s.pages['spectacles/moustiques.html']).toContain('Photo : Mona Le Thanh');
    expect(s.pages['spectacles/moustiques.html']).not.toContain('Photo : Photo');
    expect(s.pages['index.html']).not.toContain('Photo : Photo');
    expect(s.pages['spectacles/moustiques.html']).toContain('Couverture : L&#39;Avant-Scène Théâtre');
    expect(s.images).toContain('moustiques-video-trio-ados.jpg');
    const cadre = genererPages({ charte: CHARTE_DEFAUT, compagnie: COMPAGNIE_VIDE, pieces: [{ ...pieces[0], photos: 'a.jpg | Jean | bas\nb.jpg | Jean | 60%' }], evenements: [], institutions: [], aujourdhui: '2026-12-09', reglages: SITE_DEFAUT });
    expect(cadre.pages['spectacles/moustiques.html']).toContain('a.jpg" style="object-position: 50% 90%"');
    expect(cadre.pages['spectacles/moustiques.html']).toContain('b.jpg" style="object-position: 50% 60%"');
    expect(s.manques).toEqual(expect.arrayContaining(['bande-annonce de Je rêvais d\'un autre monde', 'adresse du siège']));
    expect(s.pages['index.html']).toContain('Version de test');
    expect(s.pages['contact.html']).toContain('À compléter : adresse du siège');
    // La captation reste privée.
    const avecCaptation = genererPages({ charte: CHARTE_DEFAUT, compagnie: COMPAGNIE_VIDE, pieces: [{ ...pieces[0], captation: 'https://vimeo.com/secret' }], evenements: [], institutions: [], aujourdhui: '2026-12-09', reglages: { ...SITE_DEFAUT, brouillon: false } });
    expect(Object.values(avecCaptation.pages).join('')).not.toContain('vimeo.com/secret');
    expect(Object.values(avecCaptation.pages).join('')).not.toMatch(/À compléter|Version de test/);
  });

  it('met en page les textes du copywriter : chemins par public, pour qui, arguments pro, FAQ', () => {
    const s = genererPages({ charte: CHARTE_DEFAUT, compagnie: { ...COMPAGNIE_VIDE, nom: 'Compagnie Mauteurs', signataire: 'Benjamin Oppert' }, pieces, evenements: [], institutions: [], aujourdhui: '2026-12-09', reglages: { accroche: 'Un théâtre citoyen, qui fait entendre ce qu\'on tait' } as never });
    // Un ancien texte par défaut resté tel quel prend le nouveau.
    expect(s.pages['index.html']).toContain('Deux pièces pour parler du harcèlement et de l&#39;autisme');
    expect(s.pages['index.html']).toContain('Ce que nous proposons, selon votre structure');
    expect(s.pages['index.html']).toContain('href="etablissements-scolaires.html"');
    expect(s.pages['spectacles/moustiques.html']).toContain('<h2>Pour qui</h2>');
    expect(s.pages['spectacles/moustiques.html']).toContain('pro/moustiques.html?objet=captation#demande');
    expect(s.pages['pro/moustiques.html']).toContain('Pourquoi la programmer');
    expect(s.pages['pro.html']).toContain('Comment ça se passe');
    expect(s.pages['pro.html']).toContain('Benjamin Oppert répond sous 48 heures');
    expect(s.pages['contact.html']).toContain("q.get('objet') === 'captation'");
  });

  it('remplace les anciens textes des fiches, jamais un texte retouché', () => {
    const ancien = "Dans une société au bord du précipice, deux autistes sont propulsés à la tête du gouvernement. Une farce sociale et surréaliste pour changer le regard sur l'autisme et la différence.";
    const c = complementsSite([{ ...pieces[1], accroche: ancien, resume: 'Mon résumé' }]);
    expect(c[0].changements.accroche).toContain('Zenitha et Doubist');
    expect(c[0].changements.resume).toBeUndefined();
  });

  it('lit les liens YouTube et fabrique les adresses', () => {
    expect(idYoutube('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('dQw4w9WgXcQ');
    expect(idYoutube('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(idYoutube('https://vimeo.com/1')).toBeNull();
    expect(slugPiece('#Moustiques')).toBe('moustiques');
  });

  it('complète les fiches existantes sans écraser ce qui est saisi', () => {
    const c = complementsSite([{ ...pieces[0], accroche: 'Mienne', citations: undefined, photos: '' }]);
    expect(c[0].changements.accroche).toBeUndefined();
    expect(c[0].changements.citations).toContain('RFI');
    expect(c[0].changements.photos).toContain('moustiques-lutte.jpg');
  });

  it('remplace les anciennes photos par défaut de #Moustiques par celles de Mona Le Thanh', () => {
    const anciennes = 'moustiques-3.jpg | [crédit à confirmer]\nmoustiques-1.jpg | [crédit à confirmer]\nmoustiques-2.jpg | [crédit à confirmer]\n' +
      'moustiques-4.jpg | [crédit à confirmer]\nmoustiques-5.jpg | [crédit à confirmer]\nmoustiques-affiche.jpg | [crédit à confirmer]';
    expect(complementsSite([{ ...pieces[0], photos: anciennes }])[0].changements.photos).toContain('Mona Le Thanh');
    expect(complementsSite([{ ...pieces[0], photos: 'ma-photo.jpg | X' }])[0]?.changements.photos).toBeUndefined();
  });

  it('transforme une demande en structure, contact et échange avec relance', async () => {
    const base = new BaseCompagnie(`t-${Math.random()}`);
    const instId = await base.institutions.add(nouvelleInstitution({ nom: 'Théâtre du Nord', ville: 'Lille' }));
    const d: Demande = { date: '2026-12-09T10:00:00Z', statut: 'Nouvelle', structure: 'theatre du nord', nom: 'Anne Martin', fonction: 'Programmatrice', email: 'Anne@tdn.fr', telephone: '', ville: 'Lille', pieces: '#Moustiques', objet: 'Recevoir la captation intégrale', periode: 'mars', message: 'Bonjour', page: '/pro/moustiques' };
    d.id = await base.demandes.add(d);
    const r = await traiterDemande(d, base);
    expect(r.institutionId).toBe(instId);
    const contact = await base.contacts.get(r.contactId);
    expect(contact).toMatchObject({ prenom: 'Anne', nom: 'Martin', email: 'anne@tdn.fr', origineEmail: 'Communiquée par la personne' });
    const ech = await base.echanges.get(r.echangeId);
    expect(ech).toMatchObject({ sens: 'reçu', prochaineAction: 'Envoyer le lien de la captation intégrale' });
    expect(ech!.relanceLe).not.toBe('');
    expect((await base.demandes.get(d.id))!.statut).toBe('Traitée');
    // Une deuxième demande du même contact ne crée pas de doublon.
    const d2: Demande = { ...d, id: undefined, structure: 'Autre nom' };
    d2.id = await base.demandes.add(d2);
    const r2 = await traiterDemande(d2, base);
    expect(r2.contactId).toBe(r.contactId);
    expect(await base.contacts.count()).toBe(1);
  });
});
