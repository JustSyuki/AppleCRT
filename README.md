<div align="center">
  <img src="docs/banner.jpg" alt="AppleCRT — le tube cathodique, 100 % natif dans After Effects" width="100%">

  <p>
    <img src="https://img.shields.io/badge/After%20Effects-22%2B-9999FF?style=flat-square" alt="After Effects 22+">
    <img src="https://img.shields.io/badge/CEP-CSXS%2011-0A84FF?style=flat-square" alt="CEP (CSXS 11)">
    <img src="https://img.shields.io/badge/JavaScript%20%2B%20WebGL-natif-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript et WebGL natifs">
    <img src="https://img.shields.io/badge/Effets%20natifs-aucun%20plug--in%20tiers-39FF7A?style=flat-square" alt="Effets natifs, aucun plug-in tiers">
    <img src="https://img.shields.io/badge/Licence-MIT-3DA639?style=flat-square" alt="Licence MIT">
    <img src="https://img.shields.io/badge/Version-1.1.0-B44BFF?style=flat-square" alt="Version 1.1.0">
  </p>

  <p><strong>AppleCRT</strong> — extension CEP pour After Effects : un effet <strong>tube cathodique</strong> complet, construit uniquement avec des effets et expressions natifs.</p>
</div>

## 📸 Aperçu

<img src="docs/presets.jpg" alt="AppleCRT en mode démo : aperçu CRT, 15 presets et dock de navigation" width="100%">

<table align="center">
  <tr>
    <td align="center" width="50%"><img src="docs/ecran.jpg" alt="Section Écran : courbure, cadre, vignettage" width="100%"><br><sub><b>Écran</b> · géométrie du tube, cadre, vignettage</sub></td>
    <td align="center" width="50%"><img src="docs/objectif.jpg" alt="Section Objectif : bulge, zoom, mise au point" width="100%"><br><sub><b>Objectif</b> · bulge, zoom macro, mise au point</sub></td>
  </tr>
</table>

<p align="center"><sub>Captures prises en mode démo (hors After Effects), avec l’aperçu WebGL réel du panneau.</sub></p>

## À propos

**AppleCRT 1.1.0** — extension CEP (bundle `com.applecrt.studio`) pour After Effects 2022 (22.0) ou plus récent. Le panneau ajoute un effet tube cathodique à une composition : écran, phosphore, signal, couleur, objectif, animation et presets. Tout le rendu repose sur des **effets et expressions natifs d’After Effects** : les projets s’ouvrent partout, même sans AppleCRT installé.

- Dépôt : <https://github.com/JustSyuki/AppleCRT>
- Développé par Alexandre Raposo Fernandes (JustSyuki), 2026 — licence MIT.
- Testé hors After Effects (aperçu navigateur et auto-contrôles) ; à valider dans AE sur une composition réelle.

## Installation

1. Copier le dossier `AppleCRT` dans `~/Library/Application Support/Adobe/CEP/extensions/` (macOS) ou `%APPDATA%\Adobe\CEP\extensions\` (Windows). Un lien symbolique fonctionne aussi.
2. Activer les extensions non signées (mode debug CEP, CSXS 11 pour After Effects 2022 ou plus récent) :

   ```bash
   # macOS
   defaults write com.adobe.CSXS.11 PlayerDebugMode 1

   # Windows (PowerShell)
   reg add HKCU\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_SZ /d 1
   ```

3. Ouvrir After Effects, puis **Fenêtre › Extensions › AppleCRT**.

En mode développeur, le port de débogage CEP est `8099` (fichier `.debug`). Sans After Effects, `index.html` s’ouvre dans un navigateur Chromium en **mode aperçu/démo**.

## Utilisation

1. Ouvrir une composition et sélectionner éventuellement un calque (cible « Calque » dans Réglages).
2. Cliquer sur **Appliquer à la compo**. Le panneau crée un rig de 9 calques nommés `AppleCRT …` et un dossier `AppleCRT Assets` dans le projet.
3. Régler les paramètres : avec la **Synchro en direct**, chaque curseur met à jour le rig sans reconstruction.
4. Le rig reste 100 % animable dans After Effects : tous les réglages sont des curseurs du calque `AppleCRT Controls`.

Pour retirer proprement le rig, utiliser le bouton corbeille du panneau (il supprime les calques `AppleCRT …` et leurs expressions).

### Sections

| # | Section | Réglages |
| --- | --- | --- |
| 1 | **Presets** | 15 presets d’écran, recherche, et enregistrement de vos propres presets (stockés localement dans le panneau) |
| 2 | **Écran** | courbure, overscan, rayon des coins, cadre, luminosité, contraste, saturation, teinte |
| 3 | **Objectif** | zoom macro, bulge, inclinaison X/Y, profondeur de champ, dérive — cliquer sur l’aperçu pour placer le point focal ou le centre du bulge |
| 4 | **Signal** | douceur, bavure chromatique, bruit, scintillement, ondulation H-sync, barre de balayage |
| 5 | **Phosphore** | type de masque (ouverture, grille, aperture…), taille du masque, lignes de balayage |
| 6 | **Couleur** | teinte du phosphore et intensité |
| 7 | **Animation** | boutons d’animation rapide (zoom avant, travelling, pulsation, mise au point) et pose de clés sur les réglages de l’objectif |

### Aperçu

L’aperçu WebGL (60 fps) simule le rendu du rig sans lancer After Effects. Il accepte une image ou une vidéo (bouton image ou glisser-déposer), un comparateur avant/après, et peut capturer l’image de la composition (`saveFrameToPng`, After Effects 2019+).

### Raccourcis

- `1`–`7` : changer de section
- `P` : aperçu fixe / défilant
- `Espace` : lecture / pause de la source
- `⌘/Ctrl + Entrée` : appliquer ou mettre à jour le rig
- `Maj + glisser` : réglage fin sur un curseur
- `Alt + molette` : pas à pas sur un curseur
- Double-clic sur la piste d’un curseur : valeur par défaut

## Structure

```
AppleCRT/
├── index.html
├── css/applecrt.css
├── js/app.js        · interface, aperçu, pont CEP
├── js/schema.js     · vues, paramètres, presets, thèmes
├── js/masks.js      · génération des textures masque / scan
├── js/renderer.js   · rendu WebGL de l’aperçu
├── jsx/host.jsx     · moteur ExtendScript (rig natif)
├── CSXS/manifest.xml
├── docs/            · bannière, icône et captures du README
└── .debug
```

## Notes

- After Effects 2022 (22.0) ou plus récent.
- Les textures de masque et de scan sont écrites dans `…/Adobe/CEP/extensions/AppleCRT/masks` (dossier de données utilisateur d’AppleCRT) puis importées dans le projet.
- La qualité d’aperçu « Rapide » divise la résolution du canvas par deux pour les machines modestes.

## Crédits

- **Conception, design et développement** : Alexandre Raposo Fernandes (JustSyuki), 2026.
- **Aucune ressource tierce** n’est embarquée : pas de plug-in, de police, de bibliothèque ou d’image externe. L’aperçu utilise le WebGL natif du navigateur CEP.
- Les presets et réglages s’inspirent des standards des effets CRT (moniteurs cathodiques, VHS, phosphore) sans reprendre de code ni d’assets d’un produit existant.
- **Bannière, icône et captures du README** : créées pour AppleCRT à partir de l’aperçu réel du panneau.

## Mentions

- Adobe, After Effects, ExtendScript et CEP sont des marques d’Adobe Inc. AppleCRT est un projet indépendant, non affilié à Adobe ni à aucun éditeur de plug-ins.
- Les noms de presets et de sections sont descriptifs et ne désignent aucun produit tiers.

## Licence

Licence **MIT** — © 2026 Alexandre Raposo Fernandes (JustSyuki). Voir [LICENSE](LICENSE).
