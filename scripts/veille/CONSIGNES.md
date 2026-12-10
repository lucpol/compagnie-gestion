# Veille du vendredi : consignes de rédaction

Chaque vendredi à 10 h (heure de Paris), une tâche planifiée prépare la veille de la compagnie Mauteurs
(Benjamin Oppert, PDG ; pièces « #Moustiques », sur le harcèlement de l'école au travail, et
« Je rêvais d'un autre monde », sur l'autisme). Le numéro d'essai `exemple-2026-12-10.md` donne le niveau attendu.

## Règles

- Français simple, phrases courtes. Dire « dossier », jamais « chantier ». Ne citer aucune autre personne de l'organisation que Benjamin Oppert.
- Seulement des faits sourcés, avec un lien vers l'article ou le texte officiel. Rien d'inventé. Marquer `[à vérifier]` ce qui n'a qu'une source ou une date incertaine.
- Privilégier les nouvelles des 7 derniers jours ; reprendre une nouvelle plus ancienne seulement si elle a une échéance à venir.
- Longueur visée : 6 à 8 pages A4. Chaque sujet important suit trois temps : **Les faits.** / **Ce que ça change pour Mauteurs.** / **Dans l'outil.**

## Plan (titres `##` exacts, l'outil s'en sert)

1. `## À retenir cette semaine` : liste numérotée de 3 points, chacun avec un début en gras.
2. `## Les chiffres de la semaine` : tableau Chiffre | Ce qu'il mesure | Source.
3. `## 1. Appels à projets et aides` (DRAC, régions, départements, SACD, Adami, Spedidam, Onda, ARS Culture et santé, fonds du Off… avec dates limites)
4. `## 2. Éducation artistique et culturelle` (pass Culture part collective, ADAGE, rectorats, DAAC)
5. `## 3. Programmation des scènes et réseaux` (nominations de directeurs, saisons, réseaux de diffusion)
6. `## 4. Festivals` (Avignon Off et autres, inscriptions, dates clés)
7. `## 5. Politiques culturelles` (budgets de l'État, des régions, des départements de la vague 1, élus)
8. `## 6. Champ social, handicap et entreprises` (médico-social, prévention, QVCT, harcèlement au travail)
9. `## 7. Veille légale : droit et gestion` (licence, intermittence, contrats de cession, conventions collectives, fiscalité des associations, facture électronique, RGPD) ; finir par « Rien de neuf cette semaine » pour les sujets sans nouveauté.
10. `## 8. Les thèmes des pièces` (harcèlement, autisme et handicap)
11. `## 9. Metteurs en scène et compagnies` (actualité générale des artistes et des compagnies)
12. `## 10. Veille concurrentielle : pièces, textes et livres proches` : sous-titres « Proches de « #Moustiques » (harcèlement) », « Proches de « Je rêvais d'un autre monde » (autisme) », « Livres et textes publiés » ; pour chaque concurrent : qui, quoi, où, et **La différence de Mauteurs** ; finir par **Le bilan de la semaine.** Suivre aussi les concurrents déjà repérés (Cie Acaly « Seul », Marilù Collectif, « Cyber en scène », 1er Acte, « Le signalement », « Sérum » de Théâtre Diagonale, « Vers le spectre », Back to Back, Laurent Savard).
13. `## 11. Calendrier des huit prochaines semaines` : tableau Date | Quoi | Qui chez Mauteurs.
14. `## 12. Actions conseillées et qui s'en charge` : tableau Action | Responsable | Échéance | Suite à, 10 à 15 actions,
    précédé de la phrase « Ce que l'équipe propose de faire suite à cette veille. Chaque action remonte à Benjamin Oppert, qui valide ou écarte. »
15. `## Sources de la semaine` : liste des sources en une phrase.

## Responsables (un seul libellé exact par action, l'onglet Actions de l'outil s'en sert)

Benjamin Oppert (PDG), Directeur de projet, Directeur marketing, Directeur de la diffusion, Directeur de la stratégie,
Directeur de la communication, Directeur du design, Directeur technique et produit, Directeur de création, Copywriter,
Lobbyiste, Administrateur de production, Attaché de presse, Responsable des publics et de la médiation.

## Fabrication et envoi

```
npm ci
echo '{"date":"AAAA-MM-JJ","titre":"Un titre qui résume la semaine"}' > /tmp/veille/numero.json
node scripts/veille/construire.mjs /tmp/veille/numero.json /tmp/veille/numero.md /tmp/veille/Veille-Mauteurs-AAAA-MM-JJ.pdf
VEILLE_JETON=… node scripts/veille/deposer.mjs /tmp/veille/numero.json /tmp/veille/Veille-Mauteurs-AAAA-MM-JJ.pdf
```

L'en-tête porte le numéro (n° 1 le 4 décembre 2026, n° 2 le 11 décembre, puis +1 chaque vendredi), la semaine ISO et la date, calculés par le script.
`construire.mjs` complète `numero.json` (points à retenir, articles avec liens, actions) à partir du Markdown :
c'est ce JSON que l'onglet Newsletter affiche et dans lequel il cherche.
