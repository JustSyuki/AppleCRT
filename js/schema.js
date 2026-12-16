/* AppleCRT — paramètres, presets, thèmes */
window.ACRT = window.ACRT || {};
(function (A) {
  'use strict';
  A.VERSION = '1.1.0';

  A.VIEWS = [
    { id: 'presets',  icon: 'i-presets',  lab: 'Presets', tip: 'Presets',      title: 'Presets',      sub: 'Un clic, un écran. Survole pour prévisualiser.' },
    { id: 'screen',   icon: 'i-screen',   lab: 'Écran', tip: 'Écran',        title: 'Écran', sub: 'Géométrie du tube, cadre et vignettage.' },
    { id: 'lens',     icon: 'i-lens',     lab: 'Objectif', tip: 'Objectif',     title: 'Objectif',     sub: 'Bulge, zoom macro LCD, perspective et mise au point.' },
    { id: 'signal',   icon: 'i-signal',   lab: 'Signal', tip: 'Signal',       title: 'Signal',       sub: 'Défauts analogiques : bavure, bruit, H-sync.' },
    { id: 'phosphor', icon: 'i-phosphor', lab: 'Phosphore', tip: 'Luminophores', title: 'Luminophores', sub: 'Masque RGB, lignes de balayage et halo.' },
    { id: 'color',    icon: 'i-color',    lab: 'Couleur', tip: 'Couleur',      title: 'Couleur',      sub: 'Lumière, contraste et teinte du phosphore.' },
    { id: 'settings', icon: 'i-settings', lab: 'Réglages', tip: 'Réglages',     title: 'Réglages',     sub: 'Thèmes, verre liquide, performances.' }
  ];

  /* s = vue, g = groupe, l = libellé, ae = nom du curseur dans After Effects */
  A.PARAMS = [
    { k: 'curvature',    s: 'screen',   g: 'Géométrie',  l: 'Courbure',      ae: 'Curvature',      min: 0,    max: 100, d: 35,  u: '%' },
    { k: 'zoom',         s: 'screen',   g: 'Géométrie',  l: 'Overscan',      ae: 'Overscan',       min: 80,   max: 140, d: 104, u: '%' },
    { k: 'radius',       s: 'screen',   g: 'Cadre',      l: 'Arrondi des coins',    ae: 'Corner Radius',  min: 0,    max: 100, d: 40,  u: '%' },
    { k: 'bezel',        s: 'screen',   g: 'Cadre',      l: 'Épaisseur du cadre',   ae: 'Bezel',   min: 0,    max: 100, d: 16,  u: '%' },
    { k: 'bezelSoft',    s: 'screen',   g: 'Cadre',      l: 'Douceur du cadre',     ae: 'Bezel Softness', min: 0,    max: 100, d: 35,  u: '%' },
    { k: 'vignette',     s: 'screen',   g: 'Cadre',      l: 'Vignettage',    ae: 'Vignette',       min: 0,    max: 100, d: 35,  u: '%' },

    /* Objectif : point focal (en % de l'image), zoom macro, bulge, perspective, profondeur de champ */
    { k: 'fx',           s: 'lens',     g: 'Point focal',  l: 'Position X',   ae: null,      min: 0,    max: 100, d: 50,  u: '%', step: 0.1 },
    { k: 'fy',    s: 'lens',     g: 'Point focal',  l: 'Position Y',   ae: null,      min: 0,    max: 100, d: 50,  u: '%', step: 0.1 },
    { k: 'macro', s: 'lens',     g: 'Zoom macro',   l: 'Zoom',         ae: 'Macro Zoom',     min: 100,  max: 2500, d: 100, u: '%' },
    { k: 'bulge', s: 'lens',     g: 'Bulge', l: 'Intensité',           ae: 'Bulge Amount',   min: -100, max: 100, d: 0,   u: '' },
    { k: 'bulgeRadius',  s: 'lens',     g: 'Bulge',        l: 'Rayon',        ae: 'Bulge Radius',   min: 5,    max: 100, d: 40,  u: '%' },
    { k: 'bx',    s: 'lens',     g: 'Bulge',        l: 'Centre du bulge X',   ae: null,      min: 0,    max: 100, d: 50,  u: '%', step: 0.1, unl: true },
    { k: 'by',    s: 'lens',     g: 'Bulge', l: 'Centre du bulge Y',   ae: null,      min: 0,    max: 100, d: 50,  u: '%', step: 0.1, unl: true },
    { k: 'tiltX',        s: 'lens',     g: 'Perspective',  l: 'Inclinaison horizontale', ae: 'Tilt X',     min: -60,  max: 60,  d: 0,   u: '' },
    { k: 'tiltY', s: 'lens',     g: 'Perspective',  l: 'Inclinaison verticale',   ae: 'Tilt Y',     min: -60,  max: 60,  d: 0,   u: '' },
    { k: 'drift',        s: 'lens',     g: 'Point focal',  l: 'Dérive caméra (à la main)', ae: 'Drift', min: 0, max: 100, d: 0, u: '%' },
    { k: 'dof',   s: 'lens',     g: 'Mise au point', l: 'Profondeur de champ', ae: 'Depth of Field', min: 0,    max: 100, d: 0,   u: '%' },
    { k: 'focusSize',    s: 'lens',     g: 'Mise au point', l: 'Zone nette',         ae: 'Focus Size',     min: 0,    max: 100, d: 35,  u: '%' },

    { k: 'softness',     s: 'signal',   g: 'Image',      l: 'Douceur du faisceau',  ae: 'Softness',       min: 0,    max: 100, d: 14,  u: '%' },
    { k: 'bleed', s: 'signal',   g: 'Image',      l: 'Bavure chroma',        ae: 'Color Bleed',    min: 0,    max: 100, d: 22,  u: '%' },
    { k: 'noise', s: 'signal',   g: 'Image',      l: 'Bruit',         ae: 'Noise',          min: 0,    max: 100, d: 8,   u: '%' },
    { k: 'flicker',      s: 'signal',   g: 'Instabilité', l: 'Scintillement',       ae: 'Flicker',        min: 0,    max: 100, d: 6,   u: '%' },
    { k: 'wobble',       s: 'signal',   g: 'Instabilité', l: 'Ondulation H-sync',   ae: 'H-Sync Wobble',  min: 0,    max: 100, d: 0,   u: '%' },
    { k: 'roll',         s: 'signal',   g: 'Instabilité', l: 'Barre de balayage',   ae: 'Roll Bar',       min: 0,    max: 100, d: 16,  u: '%' },
    { k: 'rollSpeed',    s: 'signal',   g: 'Instabilité', l: 'Vitesse de la barre', ae: 'Roll Speed',     min: 0,    max: 100, d: 30,  u: '%' },

    { k: 'maskSize',     s: 'phosphor', g: 'Masque',     l: 'Pas du masque', ae: null,      min: 3,    max: 18,  d: 6,   u: ' px' },
    { k: 'maskStrength', s: 'phosphor', g: 'Masque',     l: 'Intensité du masque',  ae: 'Phosphor Mask',  min: 0,    max: 100, d: 55,  u: '%' },
    { k: 'scanlines',    s: 'phosphor', g: 'Balayage',   l: 'Lignes de balayage',   ae: 'Scanlines',      min: 0,    max: 100, d: 45,  u: '%' },
    { k: 'scanSize',     s: 'phosphor', g: 'Balayage',   l: 'Pas des lignes',       ae: null,      min: 2,    max: 16,  d: 4,   u: ' px' },
    { k: 'glow',         s: 'phosphor', g: 'Halo',       l: 'Halo (bloom)',  ae: 'Glow',    min: 0,    max: 100, d: 38,  u: '%' },
    { k: 'glowRadius',   s: 'phosphor', g: 'Halo',l: 'Rayon du halo',        ae: 'Glow Radius',    min: 0,    max: 100, d: 40,  u: '%' },

    { k: 'brightness',   s: 'color',    g: 'Lumière',    l: 'Luminosité',    ae: 'Brightness',     min: -50,  max: 50,  d: 6,   u: '' },
    { k: 'contrast',     s: 'color',    g: 'Lumière',    l: 'Contraste',     ae: 'Contrast',       min: -50,  max: 50,  d: 6,   u: '' },
    { k: 'saturation',   s: 'color',    g: 'Lumière',    l: 'Saturation',    ae: 'Saturation',     min: -100, max: 100, d: 12,  u: '' },
    { k: 'tintAmount',   s: 'color',    g: 'Phosphore',  l: 'Teinte monochrome',    ae: 'Tint Amount',    min: 0,    max: 100, d: 0,   u: '%' }
  ];

  A.PDEF = {};
  A.DEFAULTS = { maskType: 'aperture', tint: '#ffffff', link: true };
  A.PARAMS.forEach(function (d) { A.PDEF[d.k] = d; A.DEFAULTS[d.k] = d.d; });

  /* paramètres qui obligent à régénérer les textures de masque */
  A.GEOM_KEYS = ['maskType', 'maskSize', 'scanSize'];

  A.MASK_TYPES = [
    { id: 'aperture', label: 'Aperture', hint: 'Grille Trinitron' },
    { id: 'shadow',   label: 'Shadow',   hint: 'Masque à trous' },
    { id: 'slot',     label: 'Slot',     hint: 'Masque à fentes' },
    { id: 'lcd',      label: 'LCD',      hint: 'Sous-pixels' },
    { id: 'none',     label: 'Aucun',    hint: 'Sans masque' }
  ];

  A.TINTS = [
    { c: '#ffffff', n: 'Blanc' },
    { c: '#39ff7a', n: 'P1 · Vert' },
    { c: '#ffb000', n: 'P3 · Ambre' },
    { c: '#7fd4ff', n: 'P4 · Bleu' },
    { c: '#9bbc0f', n: 'Handheld' },
    { c: '#ff5fd2', n: 'Néon' }
  ];

  A.THEMES = [
    { id: 'aurora',   n: 'Aurora',   sw: 'linear-gradient(135deg,#5a5cff,#a44bff 55%,#00c8ff)' },
    { id: 'graphite', n: 'Graphite', sw: 'linear-gradient(135deg,#2a2c33,#5b5f6b 60%,#a9adb8)' },
    { id: 'phosphor', n: 'Phosphor', sw: 'linear-gradient(135deg,#04140b,#0f7a3c 55%,#39ff7a)' },
    { id: 'amber',    n: 'Amber',    sw: 'linear-gradient(135deg,#1a0c02,#a85400 55%,#ffb000)' },
    { id: 'sakura',   n: 'Sakura',   sw: 'linear-gradient(135deg,#b85cff,#ff6fae 55%,#ffc2dc)' },
    { id: 'pearl',    n: 'Pearl',    sw: 'linear-gradient(135deg,#f6f7fb,#c9d4ff 55%,#ffd3ec)' }
  ];

  A.SETTINGS_DEFAULT = {
    refraction: true, glass: 65, reduceMotion: false, live: true,
    quality: 'full', fps: true, target: 'comp', stagePct: 28, pinned: true
  };

  function P(o) { var r = {}; for (var k in A.DEFAULTS) r[k] = A.DEFAULTS[k]; for (var j in o) r[j] = o[j]; return r; }

  A.PRESETS = [
    { id: 'trinitron', name: 'Trinitron 98',     tag: 'Aperture grille', c: '#7c8cff', p: P({}) },
    { id: 'arcade',    name: 'Arcade Cabinet',   tag: 'Shadow mask',     c: '#ff4f9a', p: P({ maskType: 'shadow', maskSize: 9, maskStrength: 70, scanlines: 60, scanSize: 5, curvature: 55, zoom: 108, radius: 55, bezel: 22, vignette: 45, softness: 22, bleed: 35, noise: 10, flicker: 8, roll: 18, glow: 55, glowRadius: 55, saturation: 25, contrast: 12, brightness: 10 }) },
    { id: 'terminal',  name: 'Green Terminal',   tag: 'Phosphore P1',    c: '#39ff7a', p: P({ maskSize: 4, maskStrength: 35, scanlines: 70, scanSize: 4, curvature: 45, radius: 60, bezel: 24, vignette: 55, softness: 30, bleed: 10, noise: 14, flicker: 14, roll: 30, rollSpeed: 20, glow: 80, glowRadius: 60, saturation: -100, tint: '#39ff7a', tintAmount: 100, brightness: 10, contrast: 20 }) },
    { id: 'amber',     name: 'Amber Mono',tag: 'Phosphore P3',    c: '#ffb000', p: P({ maskType: 'slot', maskSize: 5, maskStrength: 35, scanlines: 65, scanSize: 4, curvature: 40, radius: 55, bezel: 22, vignette: 50, softness: 28, bleed: 8, noise: 10, flicker: 10, roll: 22, glow: 72, glowRadius: 55, saturation: -100, tint: '#ffb000', tintAmount: 100, brightness: 8, contrast: 16 }) },
    { id: 'broadcast', name: 'Broadcast Night',  tag: 'Slot mask',       c: '#00c8ff', p: P({ maskType: 'slot', maskSize: 7, maskStrength: 50, scanlines: 45, curvature: 35, roll: 25, rollSpeed: 15, noise: 12, softness: 25, bleed: 40, saturation: -10, contrast: 4, glow: 30 }) },
    { id: 'vhs',       name: 'VHS Degraded',     tag: 'Analogique',      c: '#b06bff', p: P({ maskType: 'shadow', maskSize: 6, maskStrength: 30, scanlines: 35, curvature: 25, softness: 45, bleed: 75, noise: 30, flicker: 18, wobble: 45, roll: 40, rollSpeed: 45, saturation: -25, glow: 30, brightness: 4 }) },
    { id: 'security',  name: 'Security Cam',     tag: 'Surveillance',    c: '#c8ffe0', p: P({ maskSize: 5, maskStrength: 25, scanlines: 55, scanSize: 3, curvature: 20, radius: 20, bezel: 10, vignette: 60, softness: 30, bleed: 15, noise: 40, flicker: 20, roll: 25, saturation: -100, tint: '#c8ffe0', tintAmount: 35, contrast: 18 }) },
    { id: 'lcd',       name: 'LCD Pixel',        tag: 'Écran plat',      c: '#a8f0ff', p: P({ maskType: 'lcd', maskSize: 9, maskStrength: 60, scanlines: 0, curvature: 0, zoom: 100, radius: 8, bezel: 6, bezelSoft: 10, vignette: 12, softness: 5, bleed: 0, noise: 3, flicker: 0, roll: 0, glow: 25, glowRadius: 30, saturation: 10 }) },
    { id: 'rave',      name: 'Rave Pulse',       tag: 'Néon saturé',     c: '#ff5fd2', p: P({ maskType: 'shadow', maskSize: 8, maskStrength: 60, scanlines: 50, curvature: 40, noise: 15, flicker: 45, roll: 35, rollSpeed: 80, glow: 95, glowRadius: 70, saturation: 85, contrast: 25, brightness: 12, bleed: 45 }) },
    { id: 'pocket',    name: 'Pocket Handheld',  tag: 'LCD vert', c: '#9bbc0f', p: P({ maskType: 'lcd', maskSize: 6, maskStrength: 55, scanlines: 0, curvature: 0, zoom: 100, radius: 10, bezel: 12, vignette: 18, softness: 8, bleed: 0, noise: 4, flicker: 0, roll: 0, glow: 15, tint: '#9bbc0f', tintAmount: 100, saturation: -100, contrast: 10 }) },
    { id: 'lcdmacro',  name: 'LCD Macro', tag: 'Zoom sur les pixels', c: '#7fd4ff', p: P({ maskType: 'lcd', maskSize: 6, maskStrength: 80, scanlines: 0, curvature: 0, zoom: 100, radius: 0, bezel: 0, bezelSoft: 0, vignette: 35, softness: 12, bleed: 5, noise: 3, flicker: 2, roll: 0, glow: 45, glowRadius: 45, saturation: 30, contrast: 10, brightness: 8, macro: 700, fx: 58, fy: 46, tiltX: 22, tiltY: -8, dof: 55, focusSize: 25 }) },
    { id: 'crtmacro',  name: 'CRT Macro',        tag: 'Masque à trous en gros plan', c: '#ffd36b', p: P({ maskType: 'shadow', maskSize: 8, maskStrength: 80, scanlines: 40, curvature: 0, zoom: 100, radius: 0, bezel: 0, vignette: 40, softness: 20, bleed: 25, noise: 6, roll: 0, glow: 60, glowRadius: 50, saturation: 35, contrast: 12, brightness: 10, macro: 500, fx: 45, fy: 55, bulge: 35, bulgeRadius: 60, tiltX: -14, tiltY: 10, dof: 40, focusSize: 35 }) },
    { id: 'bulgelens', name: 'Bulge Lens',       tag: 'Loupe bombée', c: '#ff9f5a', p: P({ maskType: 'shadow', maskSize: 7, maskStrength: 60, scanlines: 50, curvature: 40, radius: 50, bezel: 18, vignette: 40, softness: 18, bleed: 30, glow: 50, saturation: 20, bulge: 70, bulgeRadius: 38 }) },
    { id: 'clean',     name: 'Studio Clean',     tag: 'Subtil',          c: '#e8e9ee', p: P({ maskSize: 4, maskStrength: 30, scanlines: 25, scanSize: 3, curvature: 15, radius: 20, bezel: 6, vignette: 15, softness: 6, bleed: 8, noise: 2, flicker: 0, roll: 0, glow: 25 }) }
  ];
})(window.ACRT);
