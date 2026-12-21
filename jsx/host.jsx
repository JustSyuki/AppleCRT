/* =====================================================================
   AppleCRT 1.1 — moteur After Effects (ExtendScript)
   Construit un "rig" CRT 100 % natif (aucun plug-in tiers requis) :

     [AppleCRT Focus]     flou de mise au point, masqué autour du point focal
     [AppleCRT Lens]      objectif : zoom macro, perspective (Corner Pin), bulge
     [AppleCRT Bezel]     solide noir + masque arrondi (cadre)
     [AppleCRT Screen]    calque d'effets : lumière, couleur, halo, courbure, overscan, vignette
     [AppleCRT Roll]      barre de balayage animée
     [AppleCRT Scan]      texture des lignes de balayage (Produit)
     [AppleCRT Phosphor]  texture du masque RGB (Produit)
     [AppleCRT Signal]    calque d'effets : douceur, bavure, H-sync, bruit
     [AppleCRT Controls]  nul de contrôle : tous les curseurs, animables

   Tout est piloté par expressions depuis le nul de contrôle : on peut
   animer chaque paramètre dans After Effects, même sans le panneau.
   Les effets sont adressés par matchName et index de propriété pour
   fonctionner quelle que soit la langue d'After Effects.
   ===================================================================== */

var ACRT = (function () {
  var TAG = 'AppleCRT';
  var grabHidden = [];
  var N = {
    controls: 'AppleCRT Controls', signal: 'AppleCRT Signal', phosphor: 'AppleCRT Phosphor',
    scan: 'AppleCRT Scan', roll: 'AppleCRT Roll', screen: 'AppleCRT Screen', bezel: 'AppleCRT Bezel',
    lens: 'AppleCRT Lens', focus: 'AppleCRT Focus'
  };
  var SLIDERS = ['Curvature', 'Overscan', 'Corner Radius', 'Bezel', 'Bezel Softness', 'Vignette',
    'Softness', 'Color Bleed', 'Noise', 'Flicker', 'H-Sync Wobble', 'Roll Bar', 'Roll Speed',
    'Phosphor Mask', 'Scanlines', 'Glow', 'Glow Radius',
    'Brightness', 'Contrast', 'Saturation', 'Tint Amount',
    'Macro Zoom', 'Bulge Amount', 'Bulge Radius', 'Tilt X', 'Tilt Y', 'Depth of Field', 'Focus Size', 'Drift'];
  /* valeurs neutres des contrôles ajoutés à un ancien rig */
  var LENS_DEF = { 'Macro Zoom': 100, 'Bulge Amount': 0, 'Bulge Radius': 40, 'Tilt X': 0, 'Tilt Y': 0, 'Depth of Field': 0, 'Focus Size': 35, 'Drift': 0 };

  /* ---------- utilitaires ---------- */
  function q(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ') + '"'; }
  function ok(o) { return ser(o); }
  function err(m) { return ser({ ok: false, error: m }); }
  function ser(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v === 'string') return q(v);
    if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(ser(v[i])); return '[' + a.join(',') + ']'; }
    var o = []; for (var k in v) if (v.hasOwnProperty(k)) o.push(q(k) + ':' + ser(v[k])); return '{' + o.join(',') + '}';
  }
  function comp() { var c = app.project && app.project.activeItem; return (c && c instanceof CompItem) ? c : null; }
  function layer(c, name) { for (var i = 1; i <= c.numLayers; i++) if (c.layer(i).name === name) return c.layer(i); return null; }
  function fx(l, match) { return l.property('ADBE Effect Parade').addProperty(match); }
  function setP(e, idx, val) { try { e.property(idx).setValue(val); } catch (x) {} }
  function exP(e, idx, expr) { try { e.property(idx).expression = expr; } catch (x) {} }
  function hexRGB(h) {
    h = String(h).replace('#', '');
    return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255, 1];
  }
  function rgbHex(c) {
    function t(v) { var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + t(c[0]) + t(c[1]) + t(c[2]);
  }
  function tagLayer(l, extra) { l.comment = TAG + (extra ? '|' + extra : ''); }

  /* préambule commun des expressions */
  var PRE = 'var C=thisComp.layer("' + N.controls + '");function c(n){return C.effect(n)(1).value;}var k=thisComp.height/1080;';

  function maskFolder() {
    var f = new Folder(Folder.userData.fsName + '/AppleCRT/masks');
    if (!f.exists) f.create();
    return f;
  }

  function importPNG(path) {
    var f = new File(path);
    if (!f.exists) return null;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it instanceof FootageItem && it.file && it.file.fsName === f.fsName) return it;
    }
    var item = app.project.importFile(new ImportOptions(f));
    item.parentFolder = binFolder();
    return item;
  }
  function binFolder() {
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it instanceof FolderItem && it.name === 'AppleCRT Assets') return it;
    }
    return app.project.items.addFolder('AppleCRT Assets');
  }

  /* chemin rectangle arrondi (cadre) : expression createPath */
  var BEZEL_PATH = PRE +
    'var w=thisComp.width,h=thisComp.height,i=c("Bezel")/100*0.12*h,' +
    'r=Math.min(c("Corner Radius")/100*0.18*h,(Math.min(w,h)-2*i)/2),t=r*0.5523,' +
    'L=i,R=w-i,T=i,B=h-i;' +
    'createPath([[L+r,T],[R-r,T],[R,T+r],[R,B-r],[R-r,B],[L+r,B],[L,B-r],[L,T+r]],' +
    '[[-t,0],[0,0],[0,-t],[0,0],[t,0],[0,0],[0,t],[0,0]],' +
    '[[0,0],[t,0],[0,0],[0,t],[0,0],[-t,0],[0,0],[0,-t]],true);';

  /* ---------- objectif : mêmes formules que l'aperçu (renderer.js, A.lensState) ---------- */
  var LENS = PRE +
    'var W=thisComp.width,H=thisComp.height,P=C.effect("Focus Point")(1).value,d=c("Drift")/100*0.06*H,' +
    'fx=P[0]+d*Math.sin(time*0.9)+d*0.5*Math.sin(time*2.3+1),fy=P[1]+d*Math.cos(time*0.7)+d*0.4*Math.sin(time*1.7),' +
    'ax=c("Tilt X")*Math.PI/180,ay=c("Tilt Y")*Math.PI/180,sa=Math.sin(ax),ca=Math.cos(ax),sb=Math.sin(ay),cb=Math.cos(ay);';
  /* perspective : homographie autour du point focal (coins du Corner Pin) */
  var PC = 'function pc(x,y){var s=1+(Math.abs(sa)+Math.abs(sb))*1.2,f=4*Math.max(W,H),wx=(x-fx)*s,wy=(y-fy)*s,D=f+sa*wx+sb*wy;return [fx+f*ca*wx/D,fy+f*cb*wy/D];}';
  /* zone nette : ellipse étirée selon l'inclinaison */
  var ELL = 'var b=c("Focus Size")/100*0.6*H+1,A=Math.abs(sa),B=Math.abs(sb),rx=b*(1+1.5*B)/(1+A),ry=b*(1+1.5*A)/(1+B);';

  function ensureControls(ctl) {
    var parade = ctl.property('ADBE Effect Parade');
    for (var s = 0; s < SLIDERS.length; s++) {
      if (!parade.property(SLIDERS[s])) {
        var e = fx(ctl, 'ADBE Slider Control'); e.name = SLIDERS[s];
        if (LENS_DEF[SLIDERS[s]] != null) e.property(1).setValue(LENS_DEF[SLIDERS[s]]);
      }
    }
    var c = ctl.containingComp, mid = [c.width / 2, c.height / 2];
    if (!parade.property('Focus Point')) { var a = fx(ctl, 'ADBE Point Control'); a.name = 'Focus Point'; a.property(1).setValue(mid); }
    if (!parade.property('Bulge Center')) { var b = fx(ctl, 'ADBE Point Control'); b.name = 'Bulge Center'; b.property(1).setValue(mid); }
    if (!parade.property('Link Bulge')) { var k = fx(ctl, 'ADBE Checkbox Control'); k.name = 'Link Bulge'; k.property(1).setValue(1); }
  }

  /* crée les calques Objectif + Mise au point s'ils manquent (rig neuf ou rig 1.0) */
  function ensureLens(c) {
    var lens = layer(c, N.lens), focus = layer(c, N.focus), created = false;
    var W = c.width, H = c.height;
    if (!lens) {
      created = true;
      lens = c.layers.addSolid([1, 1, 1], N.lens, W, H, c.pixelAspect, c.duration);
      lens.adjustmentLayer = true; lens.label = 9;
      var tr = fx(lens, 'ADBE Geometry2');     // zoom macro autour du point focal
      exP(tr, 1, LENS + '[fx,fy];'); exP(tr, 2, LENS + '[fx,fy];');
      setP(tr, 3, 1); exP(tr, 4, PRE + 'Math.max(100,c("Macro Zoom"));');
      var cp = fx(lens, 'ADBE Corner Pin');     // perspective
      exP(cp, 1, LENS + PC + 'pc(0,0);'); exP(cp, 2, LENS + PC + 'pc(W,0);');
      exP(cp, 3, LENS + PC + 'pc(0,H);'); exP(cp, 4, LENS + PC + 'pc(W,H);');
      var bg = fx(lens, 'ADBE Bulge');   // bulge
      exP(bg, 1, PRE + 'c("Bulge Radius")/100*0.6*thisComp.height;');
      exP(bg, 2, PRE + 'c("Bulge Radius")/100*0.6*thisComp.height;');
      exP(bg, 3, LENS + 'C.effect("Link Bulge")(1).value?[fx,fy]:C.effect("Bulge Center")(1).value;');
      exP(bg, 4, PRE + 'c("Bulge Amount")/100*2;');
      tagLayer(lens);
    }
    if (!focus) {
      created = true;
      focus = c.layers.addSolid([1, 1, 1], N.focus, W, H, c.pixelAspect, c.duration);
      focus.adjustmentLayer = true; focus.label = 9;
      var gb = fx(focus, 'ADBE Gaussian Blur 2');
      exP(gb, 1, PRE + 'c("Depth of Field")*0.36*k;'); setP(gb, 3, 1);
      var m = focus.property('ADBE Mask Parade').addProperty('ADBE Mask Atom');
      m.maskMode = MaskMode.SUBTRACT;     // flou en dehors de la zone nette
      m.property('ADBE Mask Shape').expression = LENS + ELL + 'var t=0.5523;' +
        'createPath([[fx,fy-ry],[fx+rx,fy],[fx,fy+ry],[fx-rx,fy]],' +
        '[[-rx*t,0],[0,-ry*t],[rx*t,0],[0,ry*t]],[[rx*t,0],[0,ry*t],[-rx*t,0],[0,-ry*t]],true);';
      m.property('ADBE Mask Feather').expression = LENS + ELL + '[rx,ry];';
      tagLayer(focus);
    }
    if (created) {
      /* au sommet du rig : Focus > Lens > Bezel */
      var bz = layer(c, N.bezel);
      if (bz) { lens.moveBefore(bz); focus.moveBefore(lens); lens.inPoint = focus.inPoint = bz.inPoint; lens.outPoint = focus.outPoint = bz.outPoint; }
    }
    return { lens: lens, focus: focus };
  }

  /* applique une valeur ; si la propriété est animée, crée/modifie la clé à l'instant courant
     (comportement natif d'After Effects quand le chrono est activé) */
  function put(pr, v, t) {
    if (pr.numKeys === 0) { pr.setValue(v); return; }
    var cur = pr.valueAtTime(t, true), diff = 0;
    if (cur instanceof Array) { for (var i = 0; i < cur.length; i++) diff = Math.max(diff, Math.abs(cur[i] - v[i])); }
    else diff = Math.abs(cur - v);
    if (diff > 1e-3) pr.setValueAtTime(t, v);
  }
  function pct(c, a) { return [a[0] / 100 * c.width, a[1] / 100 * c.height]; }
  function easeKey(pr, i) {
    var e = new KeyframeEase(0, 75), dims = [[e], [e, e], [e, e, e]];
    for (var d = 0; d < dims.length; d++) { try { pr.setTemporalEaseAtKey(i, dims[d], dims[d]); return; } catch (x) {} }
  }
  function keyAt(pr, t, v) { pr.setValueAtTime(t, v); var i = pr.nearestKeyIndex(t); easeKey(pr, i); }

  /* ---------- API ---------- */

  function info() {
    var c = comp();
    if (!c) return ok({ ok: true, comp: null });
    var sel = c.selectedLayers, selName = sel.length ? sel[0].name : '';
    var rig = layer(c, N.controls), enabled = !!rig;
    if (rig) {
      enabled = false;
      for (var i = 1; i <= c.numLayers; i++) {
        var l = c.layer(i);
        if (String(l.comment).indexOf(TAG) === 0 && l.name !== N.controls && l.enabled) { enabled = true; break; }
      }
    }
    return ok({ ok: true, comp: { name: c.name, w: c.width, h: c.height, fps: c.frameRate }, sel: sel.length, selName: selName, rig: !!rig, enabled: enabled, maskDir: maskFolder().fsName });
  }

  function build(p, files, target) {
    var c = comp();
    if (!c) return err('Aucune composition active.');
    app.beginUndoGroup('AppleCRT : appliquer');
    try {
      removeRig(c);
      var anchor = null, inP = 0, outP = c.duration;
      if (target === 'layer' && c.selectedLayers.length) {
        anchor = c.selectedLayers[0]; inP = anchor.inPoint; outP = anchor.outPoint;
      }
      var W = c.width, H = c.height;

      /* 1. Contrôles */
      var ctl = c.layers.addNull(); ctl.name = N.controls;
      ctl.label = 9; ctl.shy = false;
      ensureControls(ctl);
      var col = fx(ctl, 'ADBE Color Control'); col.name = 'Tint Color';
      tagLayer(ctl, [p.maskType, p.maskSize, p.scanSize].join('|'));

      /* 2. Signal */
      var sig = c.layers.addSolid([1, 1, 1], N.signal, W, H, c.pixelAspect, c.duration);
      sig.adjustmentLayer = true; sig.label = 9;
      var e1 = fx(sig, 'ADBE Motion Blur');     // flou directionnel
      setP(e1, 1, 90); exP(e1, 2, PRE + 'c("Softness")*0.06*k;');
      var e2 = fx(sig, 'ADBE Channel Blur');    // bavure chroma
      exP(e2, 1, PRE + 'c("Color Bleed")*0.12*k;'); exP(e2, 3, PRE + 'c("Color Bleed")*0.12*k;');
      setP(e2, 5, 1); setP(e2, 6, 2);
      var e3 = fx(sig, 'ADBE Wave Warp');// ondulation H-sync
      setP(e3, 1, 1); exP(e3, 2, PRE + 'c("H-Sync Wobble")*0.08*k;');
      exP(e3, 3, PRE + '140*k;'); setP(e3, 4, 0); setP(e3, 5, 2.5);
      var e4 = fx(sig, 'ADBE Noise');    // bruit
      exP(e4, 1, PRE + 'c("Noise")*0.3;');
      tagLayer(sig);

      /* 3. Textures phosphore + balayage */
      var phItem = importPNG(files.phosphor), scItem = importPNG(files.scan);
      if (!phItem || !scItem) throw new Error('Textures introuvables dans ' + maskFolder().fsName);
      var ph = c.layers.add(phItem); ph.name = N.phosphor; ph.blendingMode = BlendingMode.MULTIPLY;
      ph.opacity.expression = PRE + 'c("Phosphor Mask");'; ph.label = 9; tagLayer(ph);
      var sc = c.layers.add(scItem); sc.name = N.scan; sc.blendingMode = BlendingMode.MULTIPLY;
      sc.opacity.expression = PRE + 'c("Scanlines");'; sc.label = 9; tagLayer(sc);

      /* 4. Barre de balayage */
      var rb = c.layers.addSolid([1, 1, 1], N.roll, W, Math.round(H * 0.22), c.pixelAspect, c.duration);
      rb.blendingMode = BlendingMode.ADD; rb.label = 9;
      var m = rb.property('ADBE Mask Parade').addProperty('ADBE Mask Atom');
      var sh = new Shape(); sh.vertices = [[0, 0], [W, 0], [W, H * 0.22], [0, H * 0.22]]; sh.closed = true;
      m.property('ADBE Mask Shape').setValue(sh);
      m.property('ADBE Mask Feather').setValue([0, H * 0.09]);
      rb.opacity.expression = PRE + 'c("Roll Bar")*0.22;';
      rb.position.expression = PRE + 'var h=thisComp.height,s=0.03+c("Roll Speed")/100*0.5;[thisComp.width/2,((time*s)%1)*h*1.4-h*0.2];';
      tagLayer(rb);

      /* 5. Écran (après le masque, comme un vrai tube) */
      var scr = c.layers.addSolid([1, 1, 1], N.screen, W, H, c.pixelAspect, c.duration);
      scr.adjustmentLayer = true; scr.label = 9;
      var b = fx(scr, 'ADBE Brightness & Contrast 2');
      exP(b, 1, PRE + 'seedRandom(Math.floor(time*24),true);c("Brightness")+c("Phosphor Mask")*0.35+c("Scanlines")*0.22+(random()-0.5)*c("Flicker")*0.6;');
      exP(b, 2, PRE + 'c("Contrast");'); setP(b, 3, 0);
      var hls = fx(scr, 'ADBE Color Balance (HLS)');
      exP(hls, 3, PRE + 'c("Saturation");');
      var tn = fx(scr, 'ADBE Tint');
      setP(tn, 1, [0, 0, 0, 1]);
      exP(tn, 2, 'thisComp.layer("' + N.controls + '").effect("Tint Color")(1);');
      exP(tn, 3, PRE + 'c("Tint Amount");');
      var gl = fx(scr, 'ADBE Glo2');
      exP(gl, 2, PRE + '100-c("Glow")*0.45;');
      exP(gl, 3, PRE + '(6+c("Glow Radius")*0.9)*k;');
      exP(gl, 4, PRE + 'c("Glow")*0.022;');
      var oc = fx(scr, 'ADBE Optics Compensation');
      exP(oc, 1, PRE + 'c("Curvature")*0.9;'); setP(oc, 2, 0); // barillet = bombé du tube
      var tr = fx(scr, 'ADBE Geometry2');
      setP(tr, 3, 1); exP(tr, 4, PRE + 'c("Overscan");');
      try { var vg = fx(scr, 'CC Vignette'); exP(vg, 1, PRE + 'c("Vignette")*0.9;'); } catch (x) {}
      tagLayer(scr);

      /* 6. Cadre */
      var bz = c.layers.addSolid([0.012, 0.012, 0.014], N.bezel, W, H, c.pixelAspect, c.duration);
      bz.label = 9;
      var bm = bz.property('ADBE Mask Parade').addProperty('ADBE Mask Atom');
      bm.maskMode = MaskMode.SUBTRACT;
      bm.property('ADBE Mask Shape').expression = BEZEL_PATH;
      bm.property('ADBE Mask Feather').expression = PRE + 'var f=c("Bezel Softness")*0.12*k;[f,f];';
      tagLayer(bz);

      /* empilement : addSolid/add placent en haut => ordre final correct.
         On remonte ensuite le rig juste au-dessus du calque ciblé. */
      /* 7. Objectif + mise au point (au sommet) */
      var ln = ensureLens(c);
      var rig = [ln.focus, ln.lens, bz, scr, rb, sc, ph, sig, ctl];
      if (anchor) {
        for (var r = 0; r < rig.length; r++) {
          rig[r].moveBefore(anchor);
   rig[r].inPoint = inP; rig[r].outPoint = outP;
        }
      }
      setValues(c, p);
      app.endUndoGroup();
      return ok({ ok: true, msg: 'Rig AppleCRT appliqué sur « ' + c.name + ' »' + (anchor ? ' (au-dessus de ' + anchor.name + ')' : '') });
    } catch (ex) {
      app.endUndoGroup();
      return err(ex.toString() + (ex.line ? ' (ligne ' + ex.line + ')' : ''));
    }
  }

  function setValues(c, p) {
    var ctl = layer(c, N.controls); if (!ctl) return false;
    var map = p.__ae || {}, t = c.time, only = null;
    /* __only : liste des réglages réellement modifiés (synchro en direct) */
    if (p.__only) { only = {}; for (var o = 0; o < p.__only.length; o++) only[p.__only[o]] = true; }
    var parade = ctl.property('ADBE Effect Parade');
    for (var name in map) if (map.hasOwnProperty(name)) {
      if (only && !only[name]) continue;
      var e = parade.property(name);
      if (e) put(e.property(1), map[name], t);
    }
    if (p.tint && (!only || only.__tint)) { var tc = parade.property('Tint Color'); if (tc) put(tc.property(1), hexRGB(p.tint), t); }
    var pts = p.__pts;
    if (pts && (!only || only.__pts)) {
      var fp = parade.property('Focus Point'), bc = parade.property('Bulge Center'), lk = parade.property('Link Bulge');
      if (fp) put(fp.property(1), pct(c, pts.focus), t);
      if (bc) put(bc.property(1), pct(c, pts.bulge), t);
      if (lk) put(lk.property(1), pts.link ? 1 : 0, t);
    }
    return true;
  }

  function update(p, files) {
    var c = comp(); if (!c) return err('Aucune composition active.');
    var ctl = layer(c, N.controls); if (!ctl) return ok({ ok: true, rig: false });
    app.beginUndoGroup('AppleCRT : réglage');
    try {
      if (!layer(c, N.lens) || !ctl.property('ADBE Effect Parade').property('Focus Point')) { ensureControls(ctl); ensureLens(c); }
      setValues(c, p);
      if (files) {
        var ph = layer(c, N.phosphor), sc = layer(c, N.scan);
        var a = importPNG(files.phosphor), b = importPNG(files.scan);
        if (ph && a && ph.source !== a) ph.replaceSource(a, false);
        if (sc && b && sc.source !== b) sc.replaceSource(b, false);
        tagLayer(ctl, [p.maskType, p.maskSize, p.scanSize].join('|'));
      }
    } catch (ex) { app.endUndoGroup(); return err(ex.toString()); }
    app.endUndoGroup();
    return ok({ ok: true, rig: true });
  }

  function read() {
    var c = comp(); if (!c) return ok({ ok: true, rig: false });
    var ctl = layer(c, N.controls); if (!ctl) return ok({ ok: true, rig: false });
    var parade = ctl.property('ADBE Effect Parade'), out = {};
    for (var s = 0; s < SLIDERS.length; s++) {
      var e = parade.property(SLIDERS[s]); if (e) out[SLIDERS[s]] = e.property(1).valueAtTime(c.time, false);
    }
    var tc = parade.property('Tint Color'), meta = String(ctl.comment).split('|'), pts = null;
    var fp = parade.property('Focus Point'), bc = parade.property('Bulge Center'), lk = parade.property('Link Bulge');
    if (fp && bc) {
      var a = fp.property(1).valueAtTime(c.time, false), b = bc.property(1).valueAtTime(c.time, false);
      pts = { focus: [a[0] / c.width * 100, a[1] / c.height * 100], bulge: [b[0] / c.width * 100, b[1] / c.height * 100], link: lk ? !!lk.property(1).valueAtTime(c.time, false) : true };
    }
    return ok({ ok: true, rig: true, ae: out, pts: pts, tint: tc ? rgbHex(tc.property(1).value) : '#ffffff',
      maskType: meta[1] || 'aperture', maskSize: Number(meta[2]) || 6, scanSize: Number(meta[3]) || 4 });
  }

  function removeRig(c) {
    for (var i = c.numLayers; i >= 1; i--) {
      var l = c.layer(i);
      if (String(l.comment).indexOf(TAG) === 0) { l.locked = false; l.remove(); }
    }
  }
  function remove() {
    var c = comp(); if (!c) return err('Aucune composition active.');
    app.beginUndoGroup('AppleCRT : retirer'); removeRig(c); app.endUndoGroup();
    return ok({ ok: true, msg: 'Rig retiré.' });
  }

  function toggle() {
    var c = comp(); if (!c) return err('Aucune composition active.');
    if (!layer(c, N.controls)) return err('Applique d\'abord le rig AppleCRT.');
    var on = null;
    app.beginUndoGroup('AppleCRT : activer/désactiver');
    for (var i = 1; i <= c.numLayers; i++) {
      var l = c.layer(i);
      if (String(l.comment).indexOf(TAG) === 0 && l.name !== N.controls) { if (on === null) on = !l.enabled; l.enabled = on; }
    }
    app.endUndoGroup();
    if (on === null) return err('Aucun calque de rig trouvé.');
    return ok({ ok: true, enabled: on });
  }

  /* capture de l'image courante pour l'aperçu (AE 2019+) */
  function grab() {
    var c = comp(); if (!c) return err('Aucune composition active.');
    var f = new File(maskFolder().parent.fsName + '/preview.png');
    if (f.exists) f.remove();
    grabHidden = [];
    for (var i = 1; i <= c.numLayers; i++) {
      var l = c.layer(i);
      if (String(l.comment).indexOf(TAG) === 0 && l.enabled && l.name !== N.controls) { l.enabled = false; grabHidden.push(l); }
    }
    try { c.saveFrameToPng(c.time, f); }
    catch (ex) { for (var j = 0; j < grabHidden.length; j++) grabHidden[j].enabled = true; grabHidden = []; return err('Capture indisponible dans cette version d\'After Effects.'); }
    /* saveFrameToPng est asynchrone : on réactive le rig côté panneau via restore() */
    return ok({ ok: true, path: f.fsName, hidden: grabHidden.length });
  }
  function restore() {
    var c = comp(); if (!c) return ok({ ok: true });
    /* ne réactive que les calques masqués par grab(), pas ceux que l'utilisateur avait déjà désactivés */
    for (var i = 0; i < grabHidden.length; i++) { try { grabHidden[i].enabled = true; } catch (x) {} }
    grabHidden = [];
    return ok({ ok: true });
  }

  /* ---------- animation ---------- */
  var LENS_KEYS = ['Macro Zoom', 'Bulge Amount', 'Bulge Radius', 'Tilt X', 'Tilt Y', 'Depth of Field', 'Focus Size'];
  function timeStr(c, t) { try { return timeToCurrentFormat(t, c.frameRate); } catch (x) { return (Math.round(t * 100) / 100) + ' s'; } }

  /* pose une clé (ease in/out) sur tous les réglages de l'objectif à l'instant courant */
  function keyLens(p) {
    var c = comp(); if (!c) return err('Aucune composition active.');
    var ctl = layer(c, N.controls); if (!ctl) return err('Applique d\'abord le rig AppleCRT.');
    app.beginUndoGroup('AppleCRT : clé objectif');
    try {
      ensureControls(ctl); ensureLens(c);
      var parade = ctl.property('ADBE Effect Parade'), t = c.time, map = p.__ae || {}, n = 0;
      for (var i = 0; i < LENS_KEYS.length; i++) {
        var e = parade.property(LENS_KEYS[i]);
        if (e && map[LENS_KEYS[i]] != null) { keyAt(e.property(1), t, map[LENS_KEYS[i]]); n++; }
      }
      if (p.__pts) {
        keyAt(parade.property('Focus Point').property(1), t, pct(c, p.__pts.focus)); n++;
        if (!p.__pts.link) { keyAt(parade.property('Bulge Center').property(1), t, pct(c, p.__pts.bulge)); n++; }
      }
    } catch (ex) { app.endUndoGroup(); return err(ex.toString()); }
    app.endUndoGroup();
    return ok({ ok: true, msg: n + ' clés posées à ' + timeStr(c, c.time) });
  }

  /* animations rapides : remplacent les clés de la propriété concernée, à partir de l'instant courant */
  function animate(kind, p) {
    var c = comp(); if (!c) return err('Aucune composition active.');
    var ctl = layer(c, N.controls); if (!ctl) return err('Applique d\'abord le rig AppleCRT.');
    app.beginUndoGroup('AppleCRT : animation');
    try {
      ensureControls(ctl); ensureLens(c);
      var parade = ctl.property('ADBE Effect Parade'), t = c.time, map = p.__ae || {}, msg = '';
      var prop = function (n) { var pr = parade.property(n).property(1); while (pr.numKeys) pr.removeKey(1); return pr; };
      var f = pct(c, p.__pts.focus);
      if (kind === 'push') {
        var z = prop('Macro Zoom'), to = Math.max(400, map['Macro Zoom'] || 0);
 keyAt(z, t, 100); keyAt(z, t + 3, to); msg = 'Zoom avant 100 % → ' + Math.round(to) + ' % sur 3 s';
      } else if (kind === 'pan') {
        var fp = prop('Focus Point'), dx = c.width * 0.18;
        keyAt(fp, t, [Math.max(0, f[0] - dx), f[1]]); keyAt(fp, t + 4, [Math.min(c.width, f[0] + dx), f[1]]);
        msg = 'Travelling horizontal sur 4 s';
      } else if (kind === 'pulse') {
        var b = prop('Bulge Amount'), v = Math.abs(map['Bulge Amount']) > 5 ? map['Bulge Amount'] : 60;
        keyAt(b, t, 0); keyAt(b, t + 1, v); keyAt(b, t + 2, 0); msg = 'Pulsation du bulge sur 2 s';
      } else if (kind === 'rack') {
        var d = prop('Depth of Field'), v2 = Math.max(60, map['Depth of Field'] || 0);
        keyAt(d, t, v2); keyAt(d, t + 1.5, 0); msg = 'Mise au point sur 1,5 s';
      } else if (kind === 'clear') {
        for (var i = 0; i < LENS_KEYS.length; i++) prop(LENS_KEYS[i]);
 prop('Focus Point'); prop('Bulge Center'); msg = 'Animations de l\'objectif supprimées';
      }
    } catch (ex) { app.endUndoGroup(); return err(ex.toString()); }
    app.endUndoGroup();
    return ok({ ok: true, msg: msg });
  }

  return { info: info, build: build, update: update, read: read, remove: remove, toggle: toggle, grab: grab, restore: restore, keyLens: keyLens, animate: animate };
})();
