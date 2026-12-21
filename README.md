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
