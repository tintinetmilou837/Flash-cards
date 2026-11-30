# 漢字卡 – Flashcards de chinois traditionnel

Site web installable (PWA) pour réviser des cartes en chinois traditionnel (caractère, pinyin, zhuyin, audio, traduction) et s'entraîner à écrire les caractères trait par trait. Il s'héberge gratuitement sur GitHub Pages et s'ouvre depuis une icône sur l'écran d'accueil de l'iPhone ou de l'iPad.

## Contenu du dépôt
- `index.html`, `app.js`, `style.css` : l'application
- `sw.js`, `manifest.webmanifest`, `icons/` : installation et fonctionnement hors ligne
- `vendor/` : bibliothèque de tracé Hanzi Writer
- `decks/` : tes fichiers `.csv` (un fichier = un deck), si tu n'utilises pas Google Drive
- `google-apps-script.gs` : script prêt à coller sur Google Apps Script pour lire tes decks depuis Google Drive (Google Sheets et `.csv`)

## Mise en ligne
1. Crée un dépôt **public** sur GitHub (ex. `Flash-cards`).
2. Dézippe l'archive, puis *Add file → Upload files* et glisse **tout le contenu** (dossiers `decks`, `icons` et `vendor` inclus). Commit.
3. *Settings → Pages* : Source = *Deploy from a branch*, branche `main`, dossier `/ (root)`. Attends environ une minute.
4. Sur l'iPhone, ouvre `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/` dans **Safari** → Partager → **Sur l'écran d'accueil**. Lance ensuite l'app depuis l'icône.

## Mettre à jour l'application
Remplace les fichiers modifiés dans le dépôt (*Add file → Upload files*, les fichiers de même nom sont remplacés). Ne renvoie pas le dossier `decks` si tu y as déjà mis tes CSV.
Attends environ une minute, puis ferme complètement l'app et rouvre-la **deux fois**. Le numéro de version est affiché tout en bas de Réglages. Le bouton « Forcer la mise à jour de l'application » vide le cache de l'app (pas ta progression) et recharge.

## Ajouter des mots

### Option A : depuis Google Drive (Google Sheets ou CSV)
L'application peut charger tes decks directement depuis un dossier Google Drive (même privé) grâce au script `google-apps-script.gs` :
1. Ouvre [script.google.com](https://script.google.com) avec le compte Google propriétaire du dossier Drive, puis clique sur **Nouveau projet**.
2. Remplace le contenu par celui de `google-apps-script.gs` (vérifie que `FOLDER_ID` correspond bien à ton dossier Drive) et enregistre.
3. Clique sur **Déployer → Nouveau déploiement** → roue crantée → **Application Web** :
   - *Exécuter en tant que* : **Moi**
   - *Qui a accès* : **Tout le monde**
4. Autorise l'accès à Google Drive et Google Sheets, puis copie l'URL qui se termine par `/exec`.
5. Dans l'app : **Réglages → Source des decks**, colle l'URL puis touche **Enregistrer la source et recharger** (ou colle l'URL dans `DRV_URL` en haut de `app.js` pour qu'elle soit active automatiquement sur tous tes appareils).

Fonctionnement avec Google Sheets :
- Si le Google Sheet a **un seul onglet** visible, le nom du fichier devient le nom du deck.
- Si le Google Sheet a **plusieurs onglets** visibles, chaque onglet non vide devient un deck distinct. Les onglets masqués sont ignorés.
- Les éventuels fichiers `.csv` dans le même dossier sont aussi chargés.
- Une copie locale des decks est enregistrée dans le navigateur pour continuer à fonctionner hors ligne. Après modification du Google Sheet, touche **Réglages → ↻ Recharger les decks**.

### Option B : depuis le dépôt GitHub (`decks/`)
Si aucune URL Google Drive n'est configurée, dépose un fichier `.csv` dans le dossier `decks/` du dépôt (*Add file → Upload files*). Le nom du fichier devient le nom du deck. Dans l'app : Réglages → Recharger les decks (compte environ une minute avant que GitHub publie le fichier).

### Format des colonnes (Google Sheets ou CSV UTF-8, première ligne = en-têtes)

    hanzi,pinyin,zhuyin,tags,meaning
    貓,māo,ㄇㄠ,animals;lesson 2,chat

- `tags` : plusieurs tags séparés par `;`. `meaning` est optionnel.
- En-têtes reconnus : caractère = `hanzi`, `chinese`, `chinois`, `漢字` ; pinyin = `pinyin` ; zhuyin = `zhuyin`, `bopomofo`, `注音` ; tags = `tags`, `lesson`, `leçon`, `unit`, `category` ; traduction = `meaning`, `english`, `anglais`, `definition`, `traduction`. Les colonnes non reconnues sont ignorées.
- Une colonne `Lesson` contenant un nombre (`9`) donne le tag « lesson 9 » ; sinon la valeur est gardée telle quelle (`B3_L9`).
- En CSV : séparateur `,` ou `;` accepté. Depuis Excel : « CSV UTF-8 ».
- Un mot présent deux fois dans le même deck (sens différents) donne deux cartes distinctes, chacune avec sa propre progression.
- Tags supplémentaires : touche une carte dans l'onglet Cartes (ou « tag » au verso en révision). Ils sont stockés dans l'app, pas dans le fichier source.

## Réviser
- **Recto** : uniquement le caractère (ou le mot), dont la taille s'adapte à la longueur. **Verso** : caractère, pinyin, zhuyin, traduction et bouton 🔊 (lecture automatique réglable).
- **Niveaux** : Nouveau → F (oublié) · E · D · C · B · A (maîtrisé). Prochaine révision : F ≈ 10 min, E 1 j, D 3 j, C 7 j, B 14 j, A 30 j. Oublié → F · Difficile → −1 · Bien → +1 · Facile → +2 (une carte nouvelle démarre à F, E, D ou B).
- **Filtrer par niveau** : les tuiles Nouveau / A à F en haut de Réviser sont cliquables. Touche une ou plusieurs tuiles (par exemple F et E) pour ne garder que ces cartes ; rien de sélectionné = tous les niveaux. Le filtre s'applique aussi à Tableau, Mémo et Écriture. Les nombres affichés sur les tuiles tiennent compte des filtres decks et tags, pas du filtre de niveau.

Cinq modes de session (sélecteur **Mode**) :
- **Standard** : 50, 80 ou 100 cartes. Le compteur avance à **chaque réponse** (y compris « Oublié »). Une carte « Oublié » revient une fois en fin de session et s'ajoute au total (par exemple 7/8 après un oubli). Le compteur monte au moment où tu notes la carte, pas quand tu la retournes. Ordre : cartes à revoir (les plus faibles d'abord), puis nouvelles, puis prochaines à venir.
- **Réussite** : toutes les cartes du filtre (ou 50, 80, 100). Une carte « Oublié » revient 4 à 6 cartes plus loin, autant de fois que nécessaire, et le compteur n'avance que sur une réussite (Difficile, Bien ou Facile). La session se termine quand chaque carte a été réussie au moins une fois ; les échecs sont comptés à côté du compteur. Les niveaux des cartes sont mis à jour normalement.
- **Quiz tons** : le caractère s'affiche en haut ; choisis le pinyin avec les bons tons parmi 4 (les 3 autres ont les mêmes syllabes avec des tons modifiés). Le zhuyin, la traduction et l'audio apparaissent après la réponse.
- **Audio tons** : le mot est prononcé (le caractère est caché) ; choisis le bon pinyin parmi 4. Le caractère s'affiche après la réponse. Bouton 🔊 pour réécouter.
  Les mots sans aucun ton marqué dans le pinyin (par exemple « ma ») sont ignorés dans Quiz tons et Audio tons (10, 20 ou 30 questions). L'audio est la voix de synthèse de l'appareil : sur certains mots (par exemple un 3e ton suivi d'un autre 3e ton), elle peut différer du ton écrit.
- **Mémo** : planches de 16 tuiles visibles (grille 4×4) réunissant 8 mots en chinois et leur traduction anglaise à apparier. Choix du nombre de planches (1, 2, 3 ou Toutes). Chaque paire trouvée affiche le caractère, le pinyin, le zhuyin et la traduction en bas de l'écran et prononce le mot si l'audio automatique est activé. Seules les cartes ayant une traduction anglaise sont utilisées (deux cartes partageant le même mot chinois ou la même traduction ne sont jamais placées sur la même planche).
  Comme Quiz tons et Audio tons, le mode Mémo ne modifie ni les niveaux ni l'historique ; un récapitulatif des paires (avec les mots à revoir en premier et un bouton Rejouer) s'affiche à la fin.

## Mode Tableau
Dans l'onglet Réviser, le sélecteur **Flashcards / Tableau** change de mode. Le mode Tableau affiche toutes les cartes, une par ligne, avec Chinese, Pinyin, Zhuyin et English. Sur un grand écran (iPad), les quatre colonnes sont sur une seule ligne ; sur iPhone, Chinese, Pinyin et Zhuyin sont sur la première ligne et English sur la seconde. Les mêmes filtres decks / tags s'appliquent, plus une recherche texte (qui cherche aussi dans les tags et le nom du deck). Touche un caractère pour l'entendre. Le mode choisi est mémorisé.

## Onglet Cartes
Liste toutes les cartes chargées avec le caractère, le pinyin, le zhuyin, la **traduction anglaise**, le nom du deck, les tags et la pastille de niveau. La barre de recherche filtre instantanément sur l'ensemble de ces champs (mot chinois, pinyin, zhuyin, traduction anglaise, deck et tags). Touche une carte pour ajouter ou modifier ses tags personnalisés.

## Choisir ses decks et ses tags
Dans Réviser et Écriture, deux menus déroulants à cases à cocher : **decks** et **tags** (avec recherche, « Tout cocher » / « Tout décocher »). Rien de coché = tout. Plusieurs tags cochés = cartes ayant au moins l'un d'eux. Le choix est mémorisé, et la liste des tags ne montre que ceux des decks choisis.

## Écriture
Trace chaque caractère au doigt ou à l'Apple Pencil (iPad), un caractère à la fois (les mots de plusieurs caractères sont découpés). Le pinyin et le zhuyin sont affichés au-dessus de la zone de tracé.
- **Apprentissage** : le caractère est en filigrane, l'ordre des traits est animé, puis tu traces. Après une erreur, le bon trait clignote.
- **Sans modèle** : aucun fond, tu écris de mémoire. Consulter « Ordre des traits » plafonne la note à « Moyen ».
- **Notes** : 🌟 Parfait (0 erreur) · 👍 Bien (≤ 15 % de traits ratés) · 😐 Moyen (≤ 50 %) · 🔁 À refaire. Un trait faux 3 fois est validé d'office et compte comme erreur.
- 10, 20 ou 30 caractères par session ; les moins bien réussis reviennent en premier. Tolérance réglable (Stricte / Normale / Souple).
- Les données de tracé sont chargées depuis jsDelivr (hanzi-writer-data 2.0.1) et gardées en cache : un caractère vu une fois marche ensuite hors ligne.

## Historique
Deux sous-onglets, **Flashcards** et **Écriture**, chacun avec ses statistiques : total, série en cours et record, meilleur jour, 7 et 30 derniers jours, graphique, calendrier, temps moyen par jour (par jour pratiqué ; 60 s max par carte, 3 min max par caractère), taux de réussite et qualité des réponses.
- Flashcards : le taux de réussite compte les réponses hors « Oublié ». Dans le calendrier des Flashcards, un jour est **rouge** de 1 à 99 cartes (de plus en plus foncé) et **vert** à partir de 100 cartes (objectif du jour) ; le calendrier Écriture reste en bleu.
- Écriture : chaque tracé terminé compte (un « Recommencer » après un résultat compte comme un nouvel essai) ; le taux de réussite = tracés Bien ou Parfait.

## Réglages
Audio automatique, source des decks (URL Google Apps Script ou GitHub), liste des decks chargés, rechargement des decks, export / import de la progression (fichier JSON), mise à jour forcée, réinitialisation (progression, historique et tags ajoutés).

## Notes
- La progression est stockée dans le navigateur de l'appareil : fais un export JSON de temps en temps. L'icône de l'écran d'accueil et Safari ont chacun leurs propres données, et chaque appareil (iPhone, iPad) aussi.
- La progression d'une carte est liée au nom du deck : renommer un deck, un onglet Google Sheets ou déplacer des cartes vers un autre fichier les remet en « Nouveau ».
- L'audio utilise la voix mandarin de l'appareil (zh-TW). Si elle manque : Réglages iOS → Accessibilité → Contenu énoncé → Voix → Chinois → Taïwan. Vérifie aussi l'interrupteur silencieux.
- En mode GitHub, la liste des decks est lue via l'API publique de GitHub. Si elle ne se charge pas (domaine personnalisé, limite de requêtes), ajoute le nom du fichier dans `decks/index.json`.

## Crédits
Tracés : [Hanzi Writer](https://hanziwriter.org) (licence MIT, fichier dans `vendor/`) et données Make Me a Hanzi (Arphic Public License).
