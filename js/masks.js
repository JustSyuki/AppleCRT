/* AppleCRT — générateur des textures de luminophores et de balayage.
   Les mêmes formules sont reproduites dans le shader de l'aperçu (renderer.js),
   pour que l'aperçu et le rendu After Effects correspondent au pixel près. */
(function (A) {
  'use strict';
  var L = 0.35, D = 0.16;
  function fr(x) { return x - Math.floor(x); }
  function sm(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function tri(fx) { var i = Math.floor(fx * 3); return i < 1 ? [1, L, L] : i < 2 ? [L, 1, L] : [L, L, 1]; }
  function slotH(s) { return Math.max(2, 2 * Math.round(s * 0.75)); }

  function maskAt(t, x, y, s) {
    x += 0.5; y += 0.5;
    if (t === 'aperture') return tri(fr(x / s));
    if (t === 'shadow') {
      var rh = s / 2, row = Math.floor(y / rh), ox = (row % 2) * s / 2, fx = fr((x + ox) / s), c = tri(fx);
      var cx = (fr(fx * 3) - 0.5) * (s / 3), cy = (fr(y / rh) - 0.5) * rh;
      var rr = Math.min(s / 3, rh) * 0.5, k = 1 - sm(0.75, 1.2, Math.sqrt(cx * cx + cy * cy) / rr);
      return [D + (c[0] - D) * k, D + (c[1] - D) * k, D + (c[2] - D) * k];
    }
    if (t === 'slot') {
      var ci = Math.floor(x / s), h = slotH(s), yy = y + (ci % 2) * h / 2;
      return fr(yy / h) * h > h - 1 ? [D, D, D] : tri(fr(x / s));
    }
    if (t === 'lcd') {
      var gx = fr(x / s), gy = fr(y / s), g = s >= 4 && (gx * s > s - 1 || gy * s > s - 1);
      return g ? [D * 0.8, D * 0.8, D * 0.8] : tri(gx);
    }
    return [1, 1, 1];
  }
  function scanAt(y, S) { y += 0.5; return 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (fr(y / S) - 0.5))); }

  function period(t, s) {
    if (t === 'aperture') return [s, 1];
    if (t === 'shadow' || t === 'lcd') return [s, s];
    if (t === 'slot') return [2 * s, slotH(s)];
    return [1, 1];
  }

  function tile(kind, p) {
    var t = p.maskType, s = Math.round(p.maskSize), S = Math.round(p.scanSize);
    var dim = kind === 'scan' ? [1, S] : period(t, s);
    var c = document.createElement('canvas'); c.width = dim[0]; c.height = dim[1];
    var x = c.getContext('2d'), img = x.createImageData(dim[0], dim[1]), d = img.data;
    for (var j = 0; j < dim[1]; j++) for (var i = 0; i < dim[0]; i++) {
      var o = (j * dim[0] + i) * 4, v;
      if (kind === 'scan') { v = scanAt(j, S); d[o] = d[o + 1] = d[o + 2] = Math.round(v * 255); }
      else { v = maskAt(t, i, j, s); d[o] = Math.round(v[0] * 255); d[o + 1] = Math.round(v[1] * 255); d[o + 2] = Math.round(v[2] * 255); }
      d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  /* PNG pleine résolution (taille de la compo) encodé en base64 */
  /* les tailles de l'UI sont exprimées pour une compo 1080p */
  function scaled(p, h) {
    return { maskType: p.maskType, maskSize: Math.max(3, Math.round(p.maskSize * h / 1080)), scanSize: Math.max(2, Math.round(p.scanSize * h / 1080)) };
  }
  function png(kind, p, w, h) {
    p = scaled(p, h);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d');
    if (kind === 'phosphor' && p.maskType === 'none') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    else { x.fillStyle = x.createPattern(tile(kind, p), 'repeat'); x.fillRect(0, 0, w, h); }
    return c.toDataURL('image/png').split(',')[1];
  }

  function names(p, w, h) {
    p = scaled(p, h);
    return {
      phosphor: 'phosphor_' + p.maskType + '_' + Math.round(p.maskSize) + '_' + w + 'x' + h + '.png',
      scan: 'scan_' + Math.round(p.scanSize) + '_' + w + 'x' + h + '.png'
    };
  }

  /* vignette agrandie pour les boutons de type de masque */
  function swatch(canvas, type, size) {
    var z = 4, w = canvas.width, h = canvas.height, x = canvas.getContext('2d');
    var img = x.createImageData(w, h), d = img.data;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var v = maskAt(type, Math.floor(i / z), Math.floor(j / z), size || 6), o = (j * w + i) * 4;
      d[o] = v[0] * 255; d[o + 1] = v[1] * 255; d[o + 2] = v[2] * 255; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }

  A.Masks = { tile: tile, png: png, names: names, swatch: swatch, maskAt: maskAt, scanAt: scanAt };
})(window.ACRT);
