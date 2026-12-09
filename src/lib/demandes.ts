import { dansNJours, db, nouveauContact, nouvelEchange, nouvelleInstitution, type BaseCompagnie, type Demande } from '../db';

const simple = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Transforme une demande du site en fiches : retrouve (ou crée) la structure et le contact,
 * ajoute un échange « reçu » avec une relance dans 2 jours, et marque la demande comme traitée.
 */
export async function traiterDemande(d: Demande, base: BaseCompagnie = db): Promise<{ institutionId: number; contactId: number; echangeId: number }> {
  return base.transaction('rw', base.institutions, base.contacts, base.echanges, base.demandes, async () => {
    const email = d.email.trim().toLowerCase();
    const contactExistant = email ? (await base.contacts.toArray()).find((c) => c.email.trim().toLowerCase() === email) : undefined;
    let institutionId = contactExistant?.institutionId;
    if (institutionId == null) {
      const cle = simple(d.structure);
      const inst = cle ? (await base.institutions.toArray()).find((i) => simple(i.nom) === cle && (!d.ville || !i.ville || simple(i.ville) === simple(d.ville))) : undefined;
      institutionId = inst?.id ?? (await base.institutions.add(nouvelleInstitution({
        nom: d.structure.trim() || 'Structure à préciser', ville: d.ville.trim(), email, statut: 'En discussion',
        notes: `Fiche créée depuis une demande du site (${d.date.slice(0, 10)}).`,
      })));
    }
    const [prenom, ...reste] = d.nom.trim().split(/\s+/);
    const contactId = contactExistant?.id ?? (await base.contacts.add(nouveauContact({
      institutionId, prenom: reste.length ? prenom : '', nom: reste.length ? reste.join(' ') : prenom ?? '', fonction: d.fonction.trim(),
      email, telephone: d.telephone.trim(), origineEmail: 'Communiquée par la personne', sourceDonnees: 'Formulaire du site internet', collecteLe: d.date.slice(0, 10),
    })));
    const resume = [
      `Demande reçue par le site : ${d.objet || 'demande'}${d.pieces ? `, ${d.pieces}` : ''}.`,
      d.periode && `Période souhaitée : ${d.periode}.`,
      d.message && `Message : ${d.message}`,
      d.telephone && `Téléphone : ${d.telephone}.`,
    ].filter(Boolean).join('\n');
    const echangeId = await base.echanges.add(nouvelEchange({
      date: d.date.slice(0, 10), canal: 'E-mail', sens: 'reçu', institutionId, contactId,
      objet: `Site : ${d.objet || 'demande'}${d.pieces ? ` (${d.pieces})` : ''}`, resume,
      prochaineAction: /captation/i.test(d.objet) ? 'Envoyer le lien de la captation intégrale' : /dossier/i.test(d.objet) ? 'Envoyer le dossier de diffusion' : 'Répondre et préparer un devis',
      relanceLe: dansNJours(2), relanceFaite: false,
    }));
    await base.demandes.update(d.id!, { statut: 'Traitée', institutionId, contactId, echangeId });
    return { institutionId, contactId, echangeId };
  });
}

export const ecarterDemande = (d: Demande, base: BaseCompagnie = db) => base.demandes.update(d.id!, { statut: 'Écartée' });
export const nbNouvellesDemandes = (base: BaseCompagnie = db) => base.demandes.where('statut').equals('Nouvelle').count();
