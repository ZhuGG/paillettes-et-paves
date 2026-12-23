# L’Arcade — Paillettes & Pavés

[Jouer sur GitHub Pages](https://zhugg.github.io/paillettes-et-paves/)

Six jeux avec Marcel et Zaza. Choisir Solo ou Duo local, puis une affiche. En portrait, les duels chronométrés se jouent face à face par défaut. Décocher cette option pour orienter les deux zones dans le même sens. Tourner l’appareil pour jouer côte à côte. Le volley se joue sur un seul terrain.

| Jeu | But | Commandes de gauche à droite |
| --- | --- | --- |
| Micro panique | Suivre les 45 secondes de la partition à 120 BPM | Pif, Paf, Boum |
| Pavé volley | Marquer cinq points contre Zaza ou un proche | Gauche, saut, droite |
| Colle sauvage | Imprimer le plus d’affiches en 45 secondes | Rond, triangle, étoile |
| Sur le fil | Traverser les toits de Lyon en 45 secondes | Baisser, sauter |
| Papier volant | Traverser les anneaux en avion de papier | Gauche, vrille, droite |
| Flip cabaret | Allumer les trois cibles et déclencher le jackpot | Gauche, droite |

**Grand Cabaret** enchaîne six actes. En solo, les trois seuils de chaque jeu rapportent jusqu’à 18 étoiles sur la tournée. En duo, chaque victoire vaut une manche et une égalité ne rapporte rien. Les scores des jeux restent disponibles dans Records.

Le bouton plein écran et la touche F demandent le plein écran du navigateur lorsque celui-ci l’autorise. En cas de refus, le jeu reste disponible dans la fenêtre courante.

Au clavier, Marcel utilise Q/S/D (A/S/D sur QWERTY) et Zaza les flèches gauche/bas/droite. Sur le fil et Flip cabaret utilisent les deux touches extérieures. Les flèches fonctionnent aussi en solo. P ou Échap met en pause, tout comme la perte de focus. La musique originale et les bruitages Web Audio sont activés après interaction, sauf si le son a été coupé. Les records solo et le choix du son sont enregistrés dans le navigateur quand le stockage est disponible.

## Développement

Node.js 24, sans dépendance d’exécution. Lancer `npm ci`, `npm run check`, `npm test`, `npm run build` puis `npm start`. Ouvrir http://127.0.0.1:4185/. L’export statique dans `dist/` est recréé par le build. Le workflow Pages publie cet export après les contrôles sur chaque push vers `main`.

- `arcade.js` gère l’accueil, les feuillets, le son, les entrées multipoints, le clavier et la boucle de simulation à pas fixe.
- `micro.mjs`, `volley.mjs`, `affiche.mjs`, `fil.mjs`, `avion.mjs` et `flipper.mjs` contiennent les simulations et le rendu Canvas 2D. Papier volant projette la géométrie 3D en perspective.
- `tournee.mjs` contient les barèmes et le décompte des actes. `orchestre.mjs` synthétise la partition et les effets audio.
- `build.mjs` copie une liste explicite de fichiers et contrôle le poids de l’export. Le kart a été retiré. Les anciens prototypes et leur musique ne sont pas distribués.

## Agenda et journal

`agenda.json` est une copie éditoriale. Pour la rafraîchir sur le poste contenant le site de la compagnie, lancer `node sync-site.mjs` depuis ce dossier. Le script lit `../../site/content/data/agenda.json` et `../../site/content/journal/`. Il conserve les liens de la compagnie. Pour une nouvelle photo, copier le WebP publié depuis `../../site/public/images/` dans `assets/` avec le même nom. Vérifier les changements, les tests et l’export puis publier le commit. Les mises à jour du site ne déclenchent pas de synchronisation distante.

Les brouillons sont exclus à l’import et à l’export. Ne jamais déposer de contenu privé dans le dépôt. Le navigateur écarte les dates passées en heure de Paris. L’acte en attente n’a pas de date inventée.

## Crédits

Logo, photos, personnages et textes de Paillettes & Pavés / La Compagnie Monstre. Les six affiches et la bannière sont des illustrations générées avec ImageGen à partir des sprites de Marcel et Zaza du projet, en style sérigraphie. Leurs couleurs, la mise en page, les effets et la partition sont intégrés localement. Les visuels du projet ne sont pas fournis sous licence libre. Les licences d’Aileron et d’Anton accompagnent les polices dans `assets/`.
