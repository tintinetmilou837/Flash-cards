# 漢字卡 – Flashcards de chinois traditionnel

Site web installable (PWA) pour réviser des cartes en chinois traditionnel (caractère, pinyin, zhuyin, audio, traduction, phrase d'exemple) et s'entraîner à écrire les caractères trait par trait. Il s'héberge gratuitement sur GitHub Pages et s'ouvre depuis une icône sur l'écran d'accueil de l'iPhone ou de l'iPad.

## Contenu du dépôt
- `index.html`, `app.js`, `style.css` : l'application
- `sw.js`, `manifest.webmanifest`, `icons/` : installation et fonctionnement hors ligne
- `vendor/` : bibliothèque de tracé Hanzi Writer
- `decks/` : tes fichiers `.csv` sur GitHub (un fichier = un deck), `decks/index.json` et optionnellement `decks/examples.json` (phrases d'exemple intégrées hors ligne)

## Mise en ligne
1. Crée un dépôt **public** sur GitHub (ex. `Flash-cards`).
2. Dézippe l'archive, puis *Add file → Upload files* et glisse **tout le contenu** (dossiers `decks`, `icons` et `vendor` inclus). Commit.
3. *Settings → Pages* : Source = *Deploy from a branch*, branche `main`, dossier `/ (root)`. Attends environ une minute.
4. Sur l'iPhone, ouvre `https://TON-PSEUDO.github.io/NOM-DU-DEPOT/` dans **Safari** → Partager → **Sur l'écran d'accueil**. Lance ensuite l'app depuis l'icône.

## Mettre à jour l'application
Remplace les fichiers modifiés dans le dépôt (*Add file → Upload files*, les fichiers de même nom sont remplacés). Ne renvoie pas le dossier `decks` si tu y as déjà mis tes CSV.
Attends environ une minute, puis ferme complètement l'app et rouvre-la **deux fois**. Le numéro de version est affiché tout en bas de Réglages. Le bouton « Forcer la mise à jour de l'application » vide le cache de l'app (pas ta progression ni la copie locale des decks et des exemples) et recharge.

## Ajouter des mots
L'application charge automatiquement tous les fichiers `.csv` du dossier `decks/` sur GitHub **et**, si une URL Google Apps Script est renseignée dans Réglages, y **ajoute** les cartes provenant du Google Sheet (les deux sources sont fusionnées).

### Ouverture instantanée et cache persistant
Une copie complète des decks (GitHub + Google Sheet, avec pinyin et zhuyin déjà calculés) est enregistrée localement sur l'appareil. À chaque ouverture de l'application, tes decks s'affichent immédiatement sans avoir à cliquer sur « Recharger les decks », même hors ligne. En arrière-plan, l'application vérifie silencieusement les mises à jour et ne supprime jamais les decks en cache en cas de coupure réseau ou de limite d'API GitHub.

### Depuis le dépôt GitHub (`decks/`)
Dépose un fichier `.csv` dans le dossier `decks/` du dépôt (*Add file → Upload files*). Le nom du fichier devient le nom du deck. Dans l'app : Réglages → Recharger les decks (compte environ une minute avant que GitHub publie le fichier).

**Recommandé (`decks/index.json`) :** l'API publique de GitHub limite les requêtes à 60 par heure par adresse IP (erreur `HTTP 403`). Pour garantir un chargement fiable à 100 % en permanence, liste les noms de tes fichiers `.csv` dans `decks/index.json`, par exemple :

    ["deck1.csv", "deck2.csv"]

### En complément : depuis un Google Sheet (Google Apps Script)
Pour ajouter un Google Sheet en plus des decks GitHub (avec synchronisation en un clic et copie hors ligne) :
1. Ouvre ton Google Sheet → **Extensions → Apps Script**, puis colle un script `@OnlyCurrentDoc` (protégé par un code secret `?key=...`) qui regroupe tous les onglets visibles dans un seul deck au nom du fichier, utilise chaque nom d'onglet comme **tag** (numéroté selon sa position dans le fichier : `1 - ...`, `2 - ...`, etc.) et ignore la première ligne d'en-tête.
2. Déploie en **Application Web** (*Exécuter en tant que : Moi* · *Qui a accès : Tout le monde*) et copie l'URL `/exec` suivie de `?key=TON_CODE`.
3. Dans l'app : **Réglages → Source des decks**, colle l'URL puis touche **Enregistrer la source et recharger**. L'URL reste stockée uniquement sur ton appareil (laisse `DRV_URL=''` dans `app.js` sur un dépôt public).

Fonctionnement avec Google Sheets :
- Le fichier Google Sheet entier forme **un seul deck** (portant le nom du fichier) et chaque onglet visible non vide devient un **tag** appliqué aux cartes de cet onglet. Les onglets masqués et la première ligne d'en-tête sont ignorés.
- Une copie locale est gardée dans le navigateur pour afficher tes decks dès l'ouverture et continuer à fonctionner hors ligne. Après modification du Google Sheet, touche **Réglages → ↻ Recharger les decks** si tu veux forcer une synchronisation immédiate.
- Si l'URL Google Drive est vidée dans Réglages, seuls les decks GitHub sont chargés.

### Format des colonnes et génération automatique Pinyin / Zhuyin
Première ligne = en-têtes (UTF-8) :

    hanzi,pinyin,zhuyin,tags,meaning
    貓,māo,ㄇㄠ,animals;lesson 2,chat

- `tags` : plusieurs tags séparés par `;`. `meaning` est optionnel.
- En-têtes reconnus : caractère = `hanzi`, `chinese`, `chinois`, `漢字`, `正體中文(zh-tw)` ; pinyin = `pinyin`, `拼音`, `拼音(pinyin)` ; zhuyin = `zhuyin`, `bopomofo`, `注音` ; tags = `tags`, `lesson`, `leçon`, `unit`, `category` ; traduction = `meaning`, `english`, `anglais`, `英文(En)`, `definition`, `traduction`.
- Colonnes d'exemple optionnelles : `example` (ou `例句`), `example_pinyin` (optionnel, généré automatiquement si absent) et `example_en`. Les colonnes non reconnues sont ignorées.
- **Pinyin et Zhuyin automatiques** : si une carte n'a pas de pinyin, l'application le génère automatiquement à partir du chinois traditionnel (via `pinyin-pro`, mis en cache hors ligne après le premier chargement, avec ajustements pour les prononciations usuelles de Taïwan). Si le zhuyin manque, il est généré automatiquement hors ligne à partir du pinyin (tonal ou numéroté). Les pinyin et zhuyin déjà présents dans tes fichiers ne sont jamais écrasés.
- Une colonne `Lesson` contenant un nombre (`9`) donne le tag « lesson 9 » ; sinon la valeur est gardée telle quelle (`B3_L9`).
- En CSV : séparateur `,` ou `;` accepté. Depuis Excel : « CSV UTF-8 ».
- Un mot présent deux fois dans le même deck (sens différents) donne deux cartes distinctes, chacune avec sa propre progression.
- Tags supplémentaires : touche une carte dans l'onglet Cartes (ou « tag » au verso en révision). Ils sont stockés dans l'app, pas dans le fichier source.

## Réviser
- **Recto** : uniquement le caractère (ou le mot), dont la taille s'adapte à la longueur.
- **Verso** : caractère, pinyin, zhuyin, traduction, bouton 🔊 (lecture automatique réglable) et **phrase d'exemple** (phrase simple en chinois traditionnel avec le mot mis en évidence, son pinyin, sa traduction anglaise, un bouton 🔊 pour écouter la phrase, un bouton ✎ pour ajouter ou modifier l'exemple, et un bouton ↻ pour changer d'exemple).
  - **100 % hors ligne :** toutes les phrases d'exemple enregistrées sont conservées durablement dans l'appareil (sans limite de nombre) et chargées instantanément sans connexion Internet.
  - Dans **Réglages → Phrases d'exemple hors ligne**, touche **⬇ Télécharger les exemples hors ligne** une fois connecté pour pré-enregistrer les exemples de tous tes mots en une seule fois. La recherche Tatoeba couvre le chinois traditionnel et le chinois simplifié (converti automatiquement en chinois traditionnel de Taïwan via OpenCC).
  - Tu peux ensuite **Exporter `examples.json`** et le déposer dans `decks/examples.json` sur GitHub (ou l'importer sur un autre appareil) pour que toutes les phrases soient intégrées de façon permanente dans l'application.
  - Si ton CSV ou Google Sheet contient déjà des colonnes `example` / `example_pinyin` / `example_en`, elles sont affichées en priorité. Une option avancée dans Réglages permet aussi, si souhaité, de renseigner une clé API Gemini gratuite.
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
Audio automatique, phrases d'exemple au verso, téléchargement hors ligne et export/import de `examples.json`, source des decks (GitHub + URL Google Apps Script optionnelle), liste des decks chargés, rechargement des decks, export / import de la progression (fichier JSON), mise à jour forcée.

## Notes
- La progression est stockée dans le navigateur de l'appareil : fais un export JSON de temps en temps. L'icône de l'écran d'accueil et Safari ont chacun leurs propres données, et chaque appareil (iPhone, iPad) aussi.
- La progression d'une carte est liée au nom du deck : renommer un deck ou déplacer des cartes vers un autre fichier les remet en « Nouveau ».
- L'audio utilise la voix mandarin de l'appareil (zh-TW). Si elle manque : Réglages iOS → Accessibilité → Contenu énoncé → Voix → Chinois → Taïwan. Vérifie aussi l'interrupteur silencieux.

## Crédits
Tracés : [Hanzi Writer](https://hanziwriter.org) (licence MIT, fichier dans `vendor/`) et données Make Me a Hanzi (Arphic Public License). Pinyin automatique : [pinyin-pro](https://github.com/zh-lx/pinyin-pro) (licence MIT). Conversion simplifié → traditionnel : [opencc-js](https://github.com/nk2028/opencc-js) (licence MIT). Phrases d'exemple : [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR).
