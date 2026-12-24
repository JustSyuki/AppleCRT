# AppleCRT

Panneau After Effects (CEP) pour ajouter un effet tube cathodique (CRT) à une composition. Tout est construit avec des effets et expressions natifs d'After Effects : aucun plug-in tiers n'est requis.

## Installation

1. Copier le dossier `AppleCRT` dans `~/Library/Application Support/Adobe/CEP/extensions/` (macOS) ou `%APPDATA%\Adobe\CEP\extensions\` (Windows). Un lien symbolique fonctionne aussi.
2. Activer les extensions non signées (mode debug CEP, CSXS 11 pour After Effects 2022 ou plus récent).
3. Ouvrir After Effects, puis `Fenêtre › Extensions › AppleCRT`.

En mode développeur, le port de débogage CEP est `8099` (fichier `.debug`).

## Utilisation

1. Ouvrir une composition et sélectionner éventuellement un calque (cible « Calque » dans Réglages).
2. Cliquer sur **Appliquer à la compo**. Le panneau crée un rig de 9 calques nommés `AppleCRT …` et un dossier `AppleCRT Assets` dans le projet.
3. Régler les paramètres : avec la **Synchro en direct**, chaque curseur met à jour le rig sans reconstruction.
4. Le rig reste 100 % animable dans After Effects : tous les réglages sont des curseurs du calque `AppleCRT Controls`.

Pour retirer proprement le rig, utiliser le bouton corbeille du panneau (il supprime les calques `AppleCRT …` et leurs expressions).

### Sections

- **Écran** : courbure, overscan, rayon des coins, cadre, luminosité, contraste, saturation, teinte.
- **Phosphore** : type de masque (ouverture, grille, aperture…), taille du masque, lignes de balayage.
- **Signal** : douceur, bavure chromatique, bruit, scintillement, ondulation H-sync, barre de balayage.
- **Couleur** : teinte du phosphore et intensité.
- **Objectif** : zoom macro, bulge, inclinaison X/Y, profondeur de champ, dérive. Cliquer sur l'aperçu pour placer le point focal ou le centre du bulge.
- **Animation** : boutons d'animation rapide (zoom avant, travelling, pulsation, mise au point) et pose de clés sur les réglages de l'objectif.
- **Presets** : 15 presets d'écran, recherche, et enregistrement de vos propres presets (stockés localement dans le panneau).

### Aperçu

L'aperçu WebGL (60 fps) simule le rendu du rig sans lancer After Effects. Il accepte une image ou une vidéo (bouton image ou glisser-déposer), un comparateur avant/après, et peut capturer l'image de la composition (`saveFrameToPng`, After Effects 2019+).

### Raccourcis

- `1`–`7` : changer de section
- `P` : aperçu fixe / défilant
- `Espace` : lecture / pause de la source
- `⌘/Ctrl + Entrée` : appliquer ou mettre à jour le rig
- `Maj + glisser` : réglage fin sur un curseur
- `Alt + molette` : pas à pas sur un curseur
- Double-clic sur la piste d'un curseur : valeur par défaut

## Structure

```
AppleCRT/
├── index.html
├── css/applecrt.css
├── js/app.js        · interface, aperçu, pont CEP
├── js/schema.js     · vues, paramètres, presets, thèmes
├── js/masks.js      · génération des textures masque / scan
├── js/renderer.js   · rendu WebGL de l'aperçu
├── jsx/host.jsx     · moteur ExtendScript (rig natif)
├── CSXS/manifest.xml
└── .debug
```

## Notes

- After Effects 2022 (22.0) ou plus récent.
- Les textures de masque et de scan sont écrites dans `…/Adobe/CEP/extensions/AppleCRT/masks` (dossier de données utilisateur d'AppleCRT) puis importées dans le projet.
- La qualité d'aperçu « Rapide » divise la résolution du canvas par deux pour les machines modestes.

## À propos

**AppleCRT 1.1.0** — extension CEP (bundle `com.applecrt.studio`) qui ajoute un effet tube cathodique à une composition After Effects : écran, phosphore, signal, couleur, objectif, animation et presets. Tout le rendu repose sur des effets et expressions natifs d'After Effects, donc les projets s'ouvrent partout, même sans AppleCRT installé. Hors After Effects, le panneau s'ouvre en mode aperçu/démo (WebGL) pour tester les réglages.

- Dépôt : <https://github.com/JustSyuki/AppleCRT>
- Testé hors After Effects (aperçu navigateur et auto-contrôles) ; à valider dans AE sur une composition réelle.

## Crédits

- **Conception, design et développement** : Alexandre Raposo Fernandes (JustSyuki), 2026.
- **Aucune ressource tierce** n'est embarquée : pas de plug-in, de police, de bibliothèque ou d'image externe. L'aperçu utilise le WebGL natif du navigateur CEP.
- Les presets et réglages s'inspirent des standards des effets CRT (moniteurs cathodiques, VHS, phosphore) sans reprendre de code ni d'assets d'un produit existant.

## Mentions

- Adobe, After Effects, ExtendScript et CEP sont des marques d'Adobe Inc. AppleCRT est un projet indépendant, non affilié à Adobe ni à aucun éditeur de plug-ins.
- Les noms de presets et de sections sont descriptifs et ne désignent aucun produit tiers.

## Licence

Licence **MIT** — © 2026 Alexandre Raposo Fernandes (JustSyuki). Voir [LICENSE](LICENSE).
