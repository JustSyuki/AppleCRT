/* =====================================================================
   AppleCRT — application du panneau
   ===================================================================== */
(function (A) {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function icon(id) { return '<svg><use href="#' + id + '"/></svg>'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function load(k, d) { try { var v = localStorage.getItem('applecrt.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('applecrt.' + k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- état ---------- */
  var S = {
    p: Object.assign(copy(A.DEFAULTS), load('params', {})),
    view: load('view', 'presets'),
    preset: load('preset', 'trinitron'),
    settings: Object.assign(copy(A.SETTINGS_DEFAULT), load('settings', {})),
    theme: load('theme', 'aurora'),
    user: load('userPresets', []),
    comp: null, rig: false, playing: true, split: false, splitX: 0.5, hover: null
  };
  var disp = copy(S.p);        // valeurs affichées (interpolées)
  var sliders = {};     // k -> api du curseur

  /* ---------- pont After Effects ---------- */
  var cep = window.__adobe_cep__, CONNECTED = !!(cep && cep.evalScript);
  function call(fn, args) {
    return new Promise(function (res) {
      if (!CONNECTED) return res({ ok: false, error: 'demo' });
      var code = 'ACRT.' + fn + '(' + (args || []).map(function (a) { return JSON.stringify(a); }).join(',') + ')';
      try {
        cep.evalScript(code, function (r) {
   try { res(JSON.parse(r)); } catch (e) { res({ ok: false, error: String(r) }); }
 });
      } catch (e) { res({ ok: false, error: e.message }); }
    });
  }
  function aeValues(p) {
    var o = {};
    A.PARAMS.forEach(function (d) { if (d.ae) o[d.ae] = (d.k === 'maskStrength' && p.maskType === 'none') ? 0 : +p[d.k]; });
    return o;
  }
  function payload(p) {
    var o = copy(p); o.__ae = aeValues(p);
    o.__pts = { focus: [p.fx, p.fy], bulge: [p.bx, p.by], link: p.link !== false };
    return o;
  }

  function writeMasks(p) {
    if (!S.comp || !window.cep || !window.cep.fs) return null;
    var w = S.comp.w, hh = S.comp.h, n = A.Masks.names(p, w, hh), dir = S.maskDir.replace(/\\/g, '/');
    var files = { phosphor: dir + '/' + n.phosphor, scan: dir + '/' + n.scan };
    ['phosphor', 'scan'].forEach(function (kind) {
      var st = window.cep.fs.stat(files[kind]);
      if (st.err !== 0) window.cep.fs.writeFile(files[kind], A.Masks.png(kind, p, w, hh), window.cep.encoding.Base64);
    });
    return files;
  }

  /* ---------- statut ---------- */
  var statusEl = $('#status'), statusTxt = $('#statusText');
  function setStatus(cls, txt) { statusEl.className = 'status glass-pill ' + cls; statusTxt.textContent = txt; }
  function refreshInfo(readBack) {
    if (!CONNECTED) { setStatus('off', 'Mode démo'); return Promise.resolve(); }
    return call('info').then(function (r) {
      if (!r || !r.ok) { setStatus('off', 'After Effects indisponible'); return; }
      var prevRig = S.rig, prevComp = S.comp && S.comp.name;
      S.comp = r.comp; S.rig = !!r.rig; S.maskDir = r.maskDir; S.selName = r.selName;
      if (!r.comp) setStatus('', 'Aucune compo active');
      else setStatus('ok', r.comp.name + ' · ' + r.comp.w + '×' + r.comp.h + (S.rig ? ' · rig actif' : ''));
      $('#applyLabel').textContent = S.rig ? 'Mettre à jour le rig' : (S.settings.target === 'layer' && r.sel ? 'Appliquer sur ' + r.selName : 'Appliquer à la compo');
      $('#btnToggle').classList.toggle('off', S.rig && r.enabled === false);
      if (S.rig && (readBack || !prevRig || prevComp !== (r.comp && r.comp.name))) pullFromAE();
    });
  }
  function pullFromAE() {
    call('read').then(function (r) {
      if (!r || !r.ok || !r.rig) return;
      A.PARAMS.forEach(function (d) { if (d.ae && r.ae[d.ae] != null) S.p[d.k] = Math.round(r.ae[d.ae] * 10) / 10; });
      S.p.tint = r.tint; S.p.maskType = r.maskType; S.p.maskSize = r.maskSize; S.p.scanSize = r.scanSize;
      if (r.pts) {
        var rd = function (v) { return Math.round(v * 10) / 10; };
        S.p.fx = rd(r.pts.focus[0]); S.p.fy = rd(r.pts.focus[1]); S.p.bx = rd(r.pts.bulge[0]); S.p.by = rd(r.pts.bulge[1]); S.p.link = r.pts.link;
      }
      syncUI(); persist();
    });
  }

  /* ---------- synchronisation en direct ---------- */
  var liveT = null, geomT = null, pending = {};
  function onlyKey(k) {
    if (k === 'fx' || k === 'fy' || k === 'bx' || k === 'by' || k === 'link') return '__pts';
    if (k === 'tint') return '__tint';
    var d = A.PDEF[k]; return d && d.ae ? d.ae : '__none';
  }
  function changed(k) {
    S.preset = null; markPreset(); persist();
    if (!CONNECTED || !S.rig || !S.settings.live) return;
    var geom = A.GEOM_KEYS.indexOf(k) >= 0;
    clearTimeout(liveT); clearTimeout(geomT);
    if (geom) { geomT = setTimeout(function () { var o = payload(S.p); o.__only = []; call('update', [o, writeMasks(S.p)]); }, 380); return; }
    pending[onlyKey(k)] = true;
    liveT = setTimeout(function () {
      var o = payload(S.p); o.__only = Object.keys(pending); pending = {};
      call('update', [o, null]);
    }, 90);
  }
  var persistT;
  function persist() { clearTimeout(persistT); persistT = setTimeout(function () { save('params', S.p); save('preset', S.preset); }, 250); }

  /* ---------- toasts & tooltip ---------- */
  function toast(msg, err) {
    var t = h('div', 'toast glass-pill' + (err ? ' err' : ''), icon(err ? 'i-reset' : 'i-check') + '<span></span>');
    t.querySelector('span').textContent = msg; t.setAttribute('data-glass', '');
    $('#toasts').appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 380); }, err ? 4200 : 2400);
  }
  var tip = $('#tooltip'), tipT;
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    clearTimeout(tipT);
    if (!el) { tip.classList.remove('show'); return; }
    tipT = setTimeout(function () {
      var r = el.getBoundingClientRect();
      tip.textContent = el.getAttribute('data-tip');
      var above = r.top > 60;
      tip.style.left = clamp(r.left + r.width / 2, 60, innerWidth - 60) + 'px';
      tip.style.top = (above ? r.top - 34 : r.bottom + 8) + 'px';
      tip.classList.add('show');
    }, 380);
  });

  /* =====================================================================
     COMPOSANTS
     ===================================================================== */

  /* --- curseur liquide --- */
  function Slider(d) {
    if (d.d == null) d.d = d.min;
    var el = h('div', 'slider stg');
    el.innerHTML = '<div class="slider-head"><label></label><output></output></div><div class="track"><div class="fill"></div>' + (d.min < 0 ? '<div class="zero"></div>' : '') + '<div class="thumb"></div></div>';
    $('label', el).textContent = d.l;
    var out = $('output', el), track = $('.track', el), thumb = $('.thumb', el), fill = $('.fill', el), zero = $('.zero', el);
    var stretch = 0, lastX = 0, lastT = 0, nat = null;
    if (zero) zero.style.left = ((0 - d.min) / (d.max - d.min) * 100) + '%';
    out.title = 'Cliquer pour saisir · double-clic sur la piste pour réinitialiser';

    function fmt(v) { return (Math.round(v * 10) / 10) + d.u; }
    function paint() {
      var v = S.p[d.k], t = (v - d.min) / (d.max - d.min) * 100, z = d.min < 0 ? (0 - d.min) / (d.max - d.min) * 100 : 0;
      el.style.setProperty('--p', t + '%');
      el.style.setProperty('--f0', Math.min(t, z) + '%'); el.style.setProperty('--fw', Math.abs(t - z) + '%');
      out.textContent = fmt(v);
      out.classList.toggle('mod', v !== d.d);
      if (nat && +nat.value !== v) nat.value = v;
    }
    function set(v) {
      var step = d.step || 1;
      v = clamp(Math.round(v / step) * step, d.min, d.max);
      if (v === S.p[d.k]) return;
      S.p[d.k] = v; paint(); changed(d.k);
    }
    function fromX(x) { var r = track.getBoundingClientRect(); return d.min + clamp((x - r.left) / r.width, 0, 1) * (d.max - d.min); }

    /* Glisser : un vrai <input type="range"> invisible posé sur la piste.
       C'est le navigateur lui-même qui gère le glisser (la méthode qui marche
       dans After Effects, comme dans MotionLab). Le visuel en verre reste par-dessous. */
    nat = h('input', 'native');
    nat.type = 'range'; nat.min = d.min; nat.max = d.max; nat.step = d.step || 1; nat.value = S.p[d.k];
    nat.setAttribute('aria-label', d.l);
    track.appendChild(nat);
    nat.addEventListener('input', function () {
      var now = performance.now(), v = +nat.value, x = (v - d.min) / (d.max - d.min) * track.offsetWidth;
      var vel = (x - lastX) / Math.max(1, now - lastT);
      stretch = clamp(stretch * 0.5 + Math.abs(vel) * 0.18, 0, 0.45); lastX = x; lastT = now;
      set(v);
    });
    nat.addEventListener('mousedown', function () { el.classList.add('drag'); lastT = performance.now(); });
    nat.addEventListener('change', function () { el.classList.remove('drag'); });
    window.addEventListener('mouseup', function () { el.classList.remove('drag'); });
    nat.addEventListener('dblclick', function () { set(d.d); toast(d.l + ' réinitialisé'); });
    nat.addEventListener('wheel', function (e) { if (!e.altKey) return; e.preventDefault(); set(S.p[d.k] + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    out.addEventListener('click', function () {
      var inp = h('input', 'edit'); inp.value = Math.round(S.p[d.k] * 10) / 10; out.replaceWith(inp); inp.focus(); inp.select();
      function done(ok) { if (ok) { var v = parseFloat(String(inp.value).replace(',', '.')); if (!isNaN(v)) set(v); } inp.replaceWith(out); paint(); }
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
      inp.addEventListener('blur', function () { if (inp.parentNode) done(true); });
    });
    /* goutte : étirement selon la vitesse, retour élastique */
    var api = { el: el, paint: paint, tick: function () {
      if (stretch < 0.002) { if (stretch) { stretch = 0; thumb.style.setProperty('--sx', 1); thumb.style.setProperty('--sy', 1); } return; }
      stretch *= 0.86;
      thumb.style.setProperty('--sx', 1 + stretch); thumb.style.setProperty('--sy', 1 - stretch * 0.45);
    } };
    if (d.unl) el.classList.add('unl');
    paint(); sliders[d.k] = api; return el;
  }

  /* --- contrôle segmenté --- */
  function Seg(options, value, onChange) {
    var el = h('div', 'seg stg'), blob = h('i', 'seg-blob'); el.appendChild(blob);
    var btns = [];
    function place() { var on = $('button.on', el); if (!on) return; blob.style.left = on.offsetLeft + 'px'; blob.style.width = on.offsetWidth + 'px'; }
    options.forEach(function (o) {
      var b = h('button', o.id === value ? 'on' : ''); b.textContent = o.label;
      b.setAttribute('aria-pressed', o.id === value ? 'true' : 'false');
      b.onclick = function () {
        if (b.classList.contains('on')) return;
        btns.forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); place(); onChange(o.id);
      };
      btns.push(b); el.appendChild(b);
    });
    el._place = place;
    el._set = function (v) {
      btns.forEach(function (b, i) { var on = options[i].id === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      place();
    };
    requestAnimationFrame(place); return el;
  }

  function Switch(on, onChange) {
    var b = h('button', 'switch' + (on ? ' on' : ''));
    b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on ? 'true' : 'false');
    b.onclick = function () { var v = !b.classList.contains('on'); b.classList.toggle('on', v); b.setAttribute('aria-checked', v ? 'true' : 'false'); onChange(v); };
    b._set = function (v) { var on = !!v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); };
    return b;
  }
  function row(title, sub, ctrl) {
    var r = h('div', 'row'), t = h('div'); t.innerHTML = '<b></b><small></small>';
    $('b', t).textContent = title; $('small', t).textContent = sub; r.appendChild(t); r.appendChild(ctrl);
    if (ctrl.classList.contains('switch') && !ctrl.getAttribute('aria-label')) ctrl.setAttribute('aria-label', title);
    return r;
  }
  function group(title, cls) {
    var g = h('section', 'group glass stg ' + (cls || '')); g.setAttribute('data-glass', '');
    if (title) { var t = h('div', 'group-title'); t.textContent = title; g.appendChild(t); }
    return g;
  }

  /* =====================================================================
     VUES
     ===================================================================== */
  var stack = $('#viewStack'), views = {};

  function buildParamView(id) {
    var v = h('div', 'view'), groups = {};
    if (id === 'phosphor') {
      var gm = group('Type de masque'); v.appendChild(gm);
      var grid = h('div', 'masks');
      A.MASK_TYPES.forEach(function (m) {
        var b = h('button', 'mask-btn'), cv = h('canvas'); cv.width = 48; cv.height = 48;
        A.Masks.swatch(cv, m.id, 6);
 b.appendChild(cv); b.appendChild(h('span', '', m.label)); b.setAttribute('data-tip', m.hint); b.dataset.m = m.id;
        b.onclick = function () { if (S.p.maskType === m.id) return; S.p.maskType = m.id; swapFlash(); syncMasks(); changed('maskType'); };
        grid.appendChild(b);
      });
      gm.appendChild(grid); groups['Masque'] = gm;
    }
    if (id === 'color') {
      var gt = group('Teinte du phosphore');
      var tints = h('div', 'tints');
      A.TINTS.forEach(function (t) {
        var b = h('button', 'tint'); b.style.setProperty('--c', t.c); b.dataset.c = t.c; b.setAttribute('data-tip', t.n); b.setAttribute('aria-label', t.n);
        b.onclick = function () { setTint(t.c); };
        tints.appendChild(b);
      });
      var cu = h('button', 'tint custom'); cu.setAttribute('data-tip', 'Couleur libre'); cu.setAttribute('aria-label', 'Couleur libre');
      var ci = h('input'); ci.type = 'color'; ci.setAttribute('aria-label', 'Choisir une couleur'); ci.oninput = function () { setTint(ci.value); }; cu.appendChild(ci); tints.appendChild(cu);
      gt.appendChild(tints); groups['Phosphore'] = gt;
    }
    if (id === 'lens') buildLensTop(v);
    A.PARAMS.filter(function (d) { return d.s === id; }).forEach(function (d) {
      if (!groups[d.g]) { groups[d.g] = group(d.g); v.appendChild(groups[d.g]); }
      groups[d.g].appendChild(Slider(d));
    });
    if (groups['Phosphore'] && !groups['Phosphore'].parentNode) v.appendChild(groups['Phosphore']);
    return v;
  }
  /* --- Objectif : cible à l'écran + animation --- */
  var pickWhat = 'focus', linkSwitch = null, pickSeg = null;
  function buildLensTop(v) {
    var gc = group('Cible à l\'écran');
    var hint = h('p', 'lens-tip'); hint.innerHTML = icon('i-focus') + '<span>Clique ou glisse directement sur l\'aperçu pour placer le point. Maj + flèches pour l\'ajuster.</span>';
    gc.appendChild(hint);
    gc.appendChild(row('Bulge lié au point focal', 'Le bulge suit le point de zoom', linkSwitch = Switch(S.p.link !== false, function (on) {
      S.p.link = on;
      if (!on) { S.p.bx = S.p.fx; S.p.by = S.p.fy; sliders.bx.paint(); sliders.by.paint(); }
      else pickWhat = 'focus';
      syncLens(); changed('link');
    })));
    pickSeg = Seg([{ id: 'focus', label: 'Déplacer le point focal' }, { id: 'bulge', label: 'Déplacer le bulge' }], pickWhat, function (w) { pickWhat = w; });
    pickSeg.classList.add('pick-seg');
    gc.appendChild(pickSeg);
    v.appendChild(gc);

    var ga = group('Animer');
    var grid = h('div', 'anim-grid');
    [{ k: 'key', i: 'i-key', l: 'Poser une clé', t: 'Clé avec ease in/out sur tout l\'objectif, à l\'instant courant' },
     { k: 'push', i: 'i-zoom', l: 'Zoom avant', t: 'Zoom 100 % → zoom macro, 3 s' },
     { k: 'pan', i: 'i-pan', l: 'Travelling', t: 'Le point focal glisse de gauche à droite, 4 s' },
     { k: 'pulse', i: 'i-pulse', l: 'Pulsation', t: 'Le bulge gonfle puis revient, 2 s' },
     { k: 'rack', i: 'i-focus', l: 'Mise au point', t: 'Flou → net, 1,5 s' },
     { k: 'clear', i: 'i-trash', l: 'Effacer', t: 'Supprime les clés de l\'objectif' }
    ].forEach(function (a) {
      var b = h('button', 'anim-btn' + (a.k === 'key' ? ' primary' : '') + (a.k === 'clear' ? ' danger' : ''), icon(a.i) + '<span></span>');
      $('span', b).textContent = a.l; b.setAttribute('data-tip', a.t);
      b.onclick = function () { runAnim(a.k, b); };
      grid.appendChild(b);
    });
    ga.appendChild(grid);
    var note = h('p', 'lens-note');
    note.textContent = 'Les animations démarrent au temps courant d\'After Effects. Si un réglage est déjà animé, le modifier dans le panneau crée une clé à l\'instant courant.';
    ga.appendChild(note);
    v.appendChild(ga);
  }
  function syncLens() {
    var linked = S.p.link !== false;
    if (linkSwitch) linkSwitch.classList.toggle('on', linked);
    if (pickSeg) { pickSeg.classList.toggle('hide', linked); if (linked) pickWhat = 'focus'; $$('button', pickSeg).forEach(function (b, i) { b.classList.toggle('on', (i === 0) === (pickWhat === 'focus')); }); pickSeg._place && pickSeg._place(); }
    $$('.slider.unl').forEach(function (el) { el.classList.toggle('hide', linked); });
  }

  /* aperçu local des animations rapides (même timing / easing que les clés AE) */
  var anim = null;
  function easeIO(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function runAnim(kind, btn) {
    btn.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    if (kind !== 'key' && kind !== 'clear') {
      var p = S.p;
      anim = { kind: kind, t0: clock, dur: { push: 3, pan: 4, pulse: 2, rack: 1.5 }[kind],
        to: Math.max(400, p.macro), b: Math.abs(p.bulge) > 5 ? p.bulge : 60, dof: Math.max(60, p.dof) };
      if (!S.playing) setPlay(true);
    }
    if (!CONNECTED) return toast(kind === 'key' || kind === 'clear' ? 'Disponible dans After Effects' : 'Aperçu de l\'animation (les clés seront posées dans After Effects)', kind === 'key' || kind === 'clear');
    if (!S.rig) return toast('Applique d\'abord le rig pour animer dans After Effects', true);
    var job = kind === 'key' ? call('keyLens', [payload(S.p)]) : call('animate', [kind, payload(S.p)]);
    job.then(function (r) { if (r && r.ok) toast(r.msg); else toast(r && r.error ? r.error : 'Échec', true); });
  }
  function applyAnim(d) {
    if (!anim) return;
    var t = (clock - anim.t0) / anim.dur;
    if (t >= 1.25) { anim = null; return; }
    var e = easeIO(clamp(t, 0, 1));
    if (anim.kind === 'push') d.macro = 100 + (anim.to - 100) * e;
    else if (anim.kind === 'pan') { d.fx = clamp(S.p.fx - 18 + 36 * e, 0, 100); }
    else if (anim.kind === 'pulse') { var e2 = t < .5 ? easeIO(t * 2) : 1 - easeIO((t - .5) * 2); d.bulge = anim.b * clamp(e2, 0, 1); }
    else if (anim.kind === 'rack') d.dof = anim.dof * (1 - e);
  }

  function setTint(c) { S.p.tint = c; if (S.p.tintAmount < 5) { S.p.tintAmount = 100; sliders.tintAmount.paint(); } syncTints(); changed('tint'); }
  function syncTints() {
    var cur = String(S.p.tint).toLowerCase(), match = false;
    $$('.tint[data-c]').forEach(function (b) { var on = b.dataset.c.toLowerCase() === cur; b.classList.toggle('on', on); if (on) match = true; });
    var cu = $('.tint.custom');
    if (cu) { cu.classList.toggle('on', !match); var ci = $('input', cu); if (ci && String(ci.value).toLowerCase() !== cur) ci.value = S.p.tint; }
  }
  function syncMasks() { $$('.mask-btn').forEach(function (b) { b.classList.toggle('on', b.dataset.m === S.p.maskType); }); }

  /* --- presets --- */
  var thumbR = null, thumbCanvas = null, demoThumb = new A.Demo(480, 300);
  function presetThumb(p) {
    try {
      if (!thumbR) { thumbCanvas = h('canvas'); thumbCanvas.width = 320; thumbCanvas.height = 200; thumbR = new A.Renderer(thumbCanvas); }
      thumbR.source(demoThumb.paint(2.2)); thumbR.draw(p, 1.3, 0);
      return thumbCanvas.toDataURL('image/jpeg', 0.86);
    } catch (e) { return ''; }
  }
  function buildPresets() {
    var v = h('div', 'view');
    var s = h('label', 'search glass stg'); s.setAttribute('data-glass', '');
    s.innerHTML = icon('i-sparkle') + '<input placeholder="Rechercher un écran…" aria-label="Rechercher un écran">';
    v.appendChild(s);
    var grid = h('div', 'preset-grid'); v.appendChild(grid);
    function render() {
      grid.innerHTML = '';
      var q = $('input', s).value.trim().toLowerCase(), i = 0;
      A.PRESETS.concat(S.user).forEach(function (pr) {
        if (q && (pr.name + ' ' + pr.tag).toLowerCase().indexOf(q) < 0) return;
 var b = h('button', 'preset glass stg' + (S.preset === pr.id ? ' on' : ''));
        b.setAttribute('data-glass', ''); b.dataset.id = pr.id; b.style.setProperty('--i', Math.min(i++, 8));
        b.style.setProperty('--c', pr.c || 'var(--accent)');
        b.innerHTML = '<span class="badge">' + icon('i-check') + '</span><div class="thumbimg"><img alt=""></div><b></b><small><i></i><span></span></small>';
        if (pr.user) { var del = h('span', 'del', icon('i-trash')); del.setAttribute('data-tip', 'Supprimer'); b.appendChild(del);
   del.onclick = function (e) { e.stopPropagation(); S.user = S.user.filter(function (u) { return u.id !== pr.id; }); save('userPresets', S.user); render(); toast('Preset supprimé'); }; }
        $('b', b).textContent = pr.name; $('small span', b).textContent = pr.tag;
        var img = $('img', b); setTimeout(function () { img.src = presetThumb(pr.p); }, 30 + i * 16);
        b.onclick = function () { applyPreset(pr); };
 b.onmouseenter = function () { S.hover = pr.p; };
        b.onmouseleave = function () { if (S.hover === pr.p) S.hover = null; b.style.transform = ''; };
 b.onmousemove = function (e) {
   var r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
   b.style.transform = 'perspective(600px) rotateX(' + ((0.5 - y) * 9) + 'deg) rotateY(' + ((x - 0.5) * 11) + 'deg) translateY(-3px)';
          b.style.setProperty('--px', x * 100 + '%'); b.style.setProperty('--py', y * 100 + '%');
        };
        grid.appendChild(b);
      });
      var add = h('button', 'preset add stg', icon('i-plus') + '<span>Enregistrer le réglage</span>');
      add.style.setProperty('--i', Math.min(i, 8));
      add.onclick = function () {
        if ($('input', add)) return;
        /* saisie en ligne (prompt() n'est pas fiable dans CEP) */
        var inp = h('input'); inp.value = 'Mon écran ' + (S.user.length + 1);
        inp.style.cssText = 'width:86%;padding:7px 9px;border-radius:9px;border:0;outline:1.5px solid var(--accent);background:rgba(0,0,0,.3);color:var(--ink);font:600 12px var(--font-text);text-align:center';
        $('span', add).replaceWith(inp); inp.focus(); inp.select();
        inp.onclick = function (e) { e.stopPropagation(); };
        inp.onkeydown = function (e) { if (e.key === 'Enter') commit(inp.value.trim()); if (e.key === 'Escape') render(); };
        inp.onblur = function () { if (inp.parentNode) render(); };
      };
      function commit(name) {
        if (!name) return render();
        var pr = { id: 'u' + new Date().getTime(), name: name, tag: 'Personnel', c: 'var(--accent)', user: true, p: copy(S.p) };
        S.user.push(pr); save('userPresets', S.user); S.preset = pr.id; persist(); render(); toast('Preset « ' + name + ' » enregistré');
      };
      grid.appendChild(add);
    }
    $('input', s).addEventListener('input', render);
    v._render = render; render();
    return v;
  }
  function pushAll() {
    if (!CONNECTED || !S.rig || !S.settings.live) return;
    call('update', [payload(S.p), writeMasks(S.p)]);
  }
  function applyPreset(pr) {
    var geomChanged = A.GEOM_KEYS.some(function (k) { return pr.p[k] !== S.p[k]; });
    var gv = S.p.__glass, sv = S.p.__stage;
    S.p = Object.assign(copy(A.DEFAULTS), copy(pr.p)); S.hover = null;
    if (gv != null) S.p.__glass = gv; if (sv != null) S.p.__stage = sv;
    if (geomChanged) swapFlash();
    syncUI(); S.preset = pr.id; markPreset(); persist();
    pushAll();
  }
  function markPreset() { $$('.preset[data-id]').forEach(function (b) { b.classList.toggle('on', b.dataset.id === S.preset); }); }

  /* --- réglages --- */
  var settingsSync = [];
  function buildSettings() {
    var v = h('div', 'view');
    var gt = group('Thème'), th = h('div', 'themes');
    A.THEMES.forEach(function (t) {
      var b = h('button', 'theme' + (S.theme === t.id ? ' on' : '')); b.style.setProperty('--sw', t.sw); b.dataset.theme = t.id;
      b.innerHTML = '<i></i><span></span>'; $('span', b).textContent = t.n;
      b.onclick = function () { S.theme = t.id; save('theme', t.id); document.documentElement.setAttribute('data-theme', t.id); $$('.theme', th).forEach(function (x) { x.classList.toggle('on', x === b); }); };
      th.appendChild(b);
    });
    gt.appendChild(th); v.appendChild(gt);

    var refrSwitch = Switch(S.settings.refraction, function (on) { setSetting('refraction', on); });
    var fpsSwitch, calmSwitch, liveSwitch, qualitySeg, targetSeg;
    var gg = group('Verre liquide');
    gg.appendChild(row('Réfraction', 'Distorsion liquide du fond (GPU)', refrSwitch));
    var gs = Slider({ k: '__glass', l: 'Intensité du verre', min: 0, max: 100, d: 65, u: '%' });
    gg.appendChild(gs); v.appendChild(gg);

    var gp = group('Aperçu & performances');
    gp.appendChild(row('Aperçu fixe', 'Activé : l\'aperçu reste en place. Désactivé : il défile avec le contenu', pinSwitch = Switch(S.settings.pinned, function (on) { setPinned(on); })));
    gp.appendChild(Slider({ k: '__stage', l: 'Taille de l\'aperçu', min: 10, max: 60, d: 28, u: '%' }));
    qualitySeg = Seg([{ id: 'full', label: 'Pleine' }, { id: 'half', label: 'Rapide' }], S.settings.quality, function (q) { setSetting('quality', q); });
    gp.appendChild(row('Qualité de l\'aperçu', 'Pleine résolution ou rapide', qualitySeg));
    fpsSwitch = Switch(S.settings.fps, function (on) { setSetting('fps', on); });
    gp.appendChild(row('Compteur FPS', 'Affiché sur le moniteur', fpsSwitch));
    calmSwitch = Switch(S.settings.reduceMotion, function (on) { setSetting('reduceMotion', on); });
    gp.appendChild(row('Animations réduites', 'Transitions minimales', calmSwitch));
    v.appendChild(gp);

    var ga = group('After Effects');
    liveSwitch = Switch(S.settings.live, function (on) { setSetting('live', on); });
    ga.appendChild(row('Synchro en direct', 'Les curseurs pilotent le rig en temps réel', liveSwitch));
    targetSeg = Seg([{ id: 'comp', label: 'Compo' }, { id: 'layer', label: 'Calque' }], S.settings.target, function (t) { setSetting('target', t); refreshInfo(); });
    ga.appendChild(row('Cible', 'Compo entière ou au-dessus du calque', targetSeg));
    v.appendChild(ga);

    var ab = h('div', 'about stg'); ab.innerHTML = '<b>AppleCRT ' + A.VERSION + '</b><br>Rig 100 % natif After Effects · aperçu WebGL 60 fps<br>Raccourcis : 1–7 sections · P aperçu fixe · Espace lecture · ⌘/Ctrl + Entrée appliquer<br>Maj + glisser = réglage fin · Alt + molette = pas à pas';
    v.appendChild(ab);
    settingsSync.push(function () {
      refrSwitch._set(S.settings.refraction); fpsSwitch._set(S.settings.fps);
      calmSwitch._set(S.settings.reduceMotion); liveSwitch._set(S.settings.live);
      pinSwitch._set(S.settings.pinned !== false);
      qualitySeg._set(S.settings.quality); targetSeg._set(S.settings.target);
      $$('.theme', th).forEach(function (x) { x.classList.toggle('on', x.dataset.theme === S.theme); });
    });
    return v;
  }
  /* le curseur d'intensité du verre n'est pas un paramètre CRT */
  A.PDEF.__glass = true;
  function setSetting(k, v) { S.settings[k] = v; save('settings', S.settings); applySettings(); }
  var pinSwitch = null;
  function applySettings() {
    var st = S.settings, b = document.body;
    b.classList.toggle('refract', !!st.refraction);
    b.classList.toggle('calm', !!st.reduceMotion);
    b.classList.toggle('unpinned', st.pinned === false);
    var g = st.glass / 100;
    document.documentElement.style.setProperty('--glass-blur', (8 + g * 30) + 'px');
    document.documentElement.style.setProperty('--glass-sat', (120 + g * 100) + '%');
    $('#fpsChip').style.display = st.fps ? '' : 'none';
    var cw = st.quality === 'half' ? 640 : 1280, ch = Math.round(cw * 9 / 16);
    if (canvas.width !== cw) { canvas.width = cw; canvas.height = ch; }
  }

  /* --- assemblage des vues --- */
  A.VIEWS.forEach(function (vw) {
    var el = vw.id === 'presets' ? buildPresets() : vw.id === 'settings' ? buildSettings() : buildParamView(vw.id);
    el.dataset.view = vw.id; views[vw.id] = el; stack.appendChild(el);
    $$('.stg', el).forEach(function (s, i) { if (!s.style.getPropertyValue('--i')) s.style.setProperty('--i', Math.min(i, 7)); });
  });
  /* le curseur d'intensité du verre lit/écrit S.settings.glass */
  (function () {
    var gs = sliders.__glass; S.p.__glass = S.settings.glass; gs.paint();
    S.p.__stage = S.settings.stagePct; sliders.__stage.paint();
    var orig = changed;
    changed = function (k) {
      if (k === '__glass') { setSetting('glass', S.p.__glass); return; }
      if (k === '__stage') { setStage(S.p.__stage); return; }
      orig(k);
    };
  })();

  function syncUI() {
    Object.keys(sliders).forEach(function (k) { if (k.indexOf('__') !== 0) sliders[k].paint(); });
    syncMasks(); syncTints(); markPreset(); syncLens();
  }

  /* =====================================================================
     DOCK FLOTTANT + NAVIGATION
     ===================================================================== */
  var dock = $('#dock'), blob = $('#dockBlob'), dockBtns = {};
  A.VIEWS.forEach(function (vw, i) {
    /* icône + libellé : on voit toujours où on va */
    var b = h('button', 'dock-btn', icon(vw.icon) + '<span></span>');
    $('span', b).textContent = vw.lab || vw.tip;
    b.setAttribute('data-tip', vw.title + '  ·  touche ' + (i + 1));
    b.onclick = function () { go(vw.id); }; dockBtns[vw.id] = b; dock.appendChild(b);
  });
  /* lentille : ressort physique sur la position et la largeur -> effet goutte.
     Sa taille suit celle des boutons (qui varie avec la taille du panneau). */
  var bl = { x: 0, v: 0, w: 58, wv: 0, tx: 0, base: 58 };
  function blobTarget() {
    var b = dockBtns[S.view]; bl.tx = b.offsetLeft; bl.base = b.offsetWidth || 58;
    blob.style.height = (b.offsetHeight || 50) + 'px'; blob.style.top = b.offsetTop + 'px';
  }
  function blobTick(dt) {
    var k = 260, c = 22, base = bl.base;
    var a = (bl.tx - bl.x) * k - bl.v * c; bl.v += a * dt; bl.x += bl.v * dt;
    var tw = base + Math.min(30, Math.abs(bl.v) * 0.045);
    var aw = (tw - bl.w) * 320 - bl.wv * 24; bl.wv += aw * dt; bl.w += bl.wv * dt;
    var sy = clamp(1 - (bl.w - base) / 140, 0.8, 1);
    blob.style.transform = 'translate3d(' + (bl.x - (bl.w - base) / 2) + 'px,0,0) scaleY(' + sy + ')';
    blob.style.width = bl.w + 'px';
    /* le reflet de tout le verre tourne avec la navigation */
    document.documentElement.style.setProperty('--ang', (200 + (bl.x / Math.max(1, dock.offsetWidth)) * 140) + 'deg');
  }

  function go(id, instant) {
    if (!views[id]) id = 'presets';
    var prevIdx = A.VIEWS.findIndex(function (x) { return x.id === S.view; }), idx = A.VIEWS.findIndex(function (x) { return x.id === id; });
    var dir = idx >= prevIdx ? 1 : -1, prev = views[S.view];
    var meta = A.VIEWS[idx];
    Object.keys(dockBtns).forEach(function (k) { dockBtns[k].classList.toggle('on', k === id); });
    if (prev && prev !== views[id]) {
      prev.style.setProperty('--dir', dir); prev.classList.add('leave'); prev.classList.remove('active');
      setTimeout(function () { prev.classList.remove('leave'); }, 520);
    }
    var nv = views[id]; nv.style.setProperty('--dir', dir); nv.scrollTop = 0;
    if (S.settings.pinned === false && !instant) {
      var viewsTop = $('#views').offsetTop - 6;
      if (scroller.scrollTop > viewsTop) smoothScroll(viewsTop);
    }
    requestAnimationFrame(function () { nv.classList.add('active'); $$('.seg', nv).forEach(function (s) { s._place && s._place(); }); });
    var head = $('.view-head'); head.classList.add('out');
    setTimeout(function () { $('#vTitle').textContent = meta.title; $('#vSub').textContent = meta.sub; $('#viewTitle').textContent = meta.title; head.classList.remove('out'); }, instant ? 0 : 200);
    S.view = id; save('view', id); blobTarget();
    monitor.classList.toggle('picking', id === 'lens');
    if (id === 'lens' && !instant) { var hn = $('#lensHint'); hn.style.animation = 'none'; void hn.offsetWidth; hn.style.animation = ''; }
    if (instant) { bl.x = bl.tx; bl.v = 0; }
  }

  /* =====================================================================
     APERÇU TEMPS RÉEL
     ===================================================================== */
  var canvas = $('#preview'), monitor = $('#monitor'), R = null, demo = new A.Demo(960, 540), media = null, mediaKind = 'demo';
  try { R = new A.Renderer(canvas); } catch (e) { toast('Aperçu WebGL indisponible : ' + e.message, true); }

  function swapFlash() { monitor.classList.add('swap'); setTimeout(function () { monitor.classList.remove('swap'); }, 170); }
  function setSource(el, kind, label) {
    if (media && media.pause) media.pause();
    media = el; mediaKind = kind; $('#srcChip').textContent = label; $('#srcChip').classList.toggle('live', kind === 'video');
    swapFlash();
  }
  var curURL = null;
  function loadFile(f) {
    if (!f) return;
    if (curURL) { try { URL.revokeObjectURL(curURL); } catch (e) {} }
    var url = curURL = URL.createObjectURL(f);
    if (/^video/.test(f.type)) {
      var vd = document.createElement('video'); vd.src = url; vd.loop = true; vd.muted = true; vd.playsInline = true;
      vd.oncanplay = function () { vd.oncanplay = null; vd.play(); setSource(vd, 'video', 'VIDÉO'); };
    } else {
      var im = new Image(); im.onload = function () { setSource(im, 'image', 'IMAGE'); }; im.src = url;
    }
  }
  $('#btnImage').onclick = function () { $('#file').click(); };
  $('#file').onchange = function (e) { loadFile(e.target.files[0]); e.target.value = ''; };
  ['dragenter', 'dragover'].forEach(function (ev) { monitor.addEventListener(ev, function (e) { e.preventDefault(); monitor.classList.add('dragging'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { monitor.addEventListener(ev, function (e) { e.preventDefault(); monitor.classList.remove('dragging'); }); });
  monitor.addEventListener('drop', function (e) { loadFile(e.dataTransfer.files[0]); });
  monitor.addEventListener('dblclick', function (e) {
    if (e.target.closest('.hud')) return;
    if (!S.split && S.view !== 'lens' && mediaKind !== 'demo') { setSource(null, 'demo', 'DÉMO'); }
  });

  $('#btnGrab').onclick = function () {
    if (!CONNECTED) return toast('Disponible dans After Effects', true);
    call('grab').then(function (r) {
      if (!r || !r.ok) return toast(r && r.error !== 'demo' ? r.error : 'Capture impossible', true);
      var p = r.path.replace(/\\/g, '/'), url = (p.charAt(0) === '/' ? 'file://' : 'file:///') + encodeURI(p), tries = 0;
      (function attempt() {
        var im = new Image();
        im.onload = function () { setSource(im, 'image', 'IMAGE AE'); call('restore'); toast('Image de la compo capturée'); };
        im.onerror = function () { if (++tries < 15) setTimeout(attempt, 200); else { call('restore'); toast('Capture introuvable', true); } };
        im.src = url + '?t=' + new Date().getTime();
      })();
    });
  };
  var playBtn = $('#btnPlay');
  function setPlay(on) {
    S.playing = on; playBtn.innerHTML = icon(on ? 'i-pause' : 'i-play');
    playBtn.setAttribute('aria-label', on ? 'Mettre l\'aperçu en pause' : 'Lire l\'aperçu');
    if (media && media.play) on ? media.play() : media.pause();
  }
  playBtn.onclick = function () { setPlay(!S.playing); };
  $('#btnSplit').onclick = function () {
    S.split = !S.split; monitor.classList.toggle('splitting', S.split);
    $('#btnSplit').classList.toggle('on', S.split); $('#btnSplit').setAttribute('aria-pressed', S.split ? 'true' : 'false');
    $('#splitRange').value = S.splitX * 100;
  };
  /* avant / après : curseur natif invisible sur toute l'image
     -> on attrape n'importe où et on glisse, géré par le navigateur */
  var splitRange = $('#splitRange');
  splitRange.addEventListener('input', function () { S.splitX = +splitRange.value / 100; });
  splitRange.addEventListener('mousedown', function () { monitor.classList.add('grab'); });
  window.addEventListener('mouseup', function () { monitor.classList.remove('grab'); });
  /* Alt + flèches : réglage fin de la séparation */
  addEventListener('keydown', function (e) {
    if (!S.split || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    S.splitX = clamp(S.splitX + (e.key === 'ArrowRight' ? 0.02 : -0.02), 0.02, 0.98); splitRange.value = S.splitX * 100;
  }, true);

  /* ---------- cible de l'objectif : clic / glisser sur l'aperçu ----------
     Un simple clic suffit (fiable partout). Le glisser utilise mousedown
     + mousemove sur la fenêtre, avec le bouton testé à chaque mouvement. */
  var picking = false, lensUI = $('#lensUI'), focusCross = $('#focusCross'), bulgeRing = $('#bulgeRing'), dofRing = $('#dofRing');
  function placeAt(e) {
    var r = monitor.getBoundingClientRect();
    var x = Math.round(clamp((e.clientX - r.left) / r.width * 100, 0, 100) * 10) / 10;
    var y = Math.round(clamp((e.clientY - r.top) / r.height * 100, 0, 100) * 10) / 10;
    if (pickWhat === 'bulge' && S.p.link === false) { S.p.bx = x; S.p.by = y; sliders.bx.paint(); sliders.by.paint(); changed('bx'); }
    else { S.p.fx = x; S.p.fy = y; sliders.fx.paint(); sliders.fy.paint(); changed('fx'); }
  }
  monitor.addEventListener('mousedown', function (e) {
    if (S.view !== 'lens' || S.split || e.button !== 0 || e.target.closest('.hud')) return;
    e.preventDefault(); picking = true; monitor.classList.add('grab'); placeAt(e);
  });
  window.addEventListener('mousemove', function (e) {
    if (!picking) return;
    if (e.buttons === 0) { picking = false; monitor.classList.remove('grab'); return; }
    placeAt(e);
  });
  window.addEventListener('mouseup', function () { if (picking) { picking = false; monitor.classList.remove('grab'); } });
  /* Maj + flèches : ajustement fin */
  addEventListener('keydown', function (e) {
    if (S.view !== 'lens' || !e.shiftKey || e.target.tagName === 'INPUT') return;
    var dx = e.key === 'ArrowLeft' ? -0.5 : e.key === 'ArrowRight' ? 0.5 : 0, dy = e.key === 'ArrowUp' ? -0.5 : e.key === 'ArrowDown' ? 0.5 : 0;
    if (!dx && !dy) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var b = pickWhat === 'bulge' && S.p.link === false, kx = b ? 'bx' : 'fx', ky = b ? 'by' : 'fy';
    S.p[kx] = clamp(S.p[kx] + dx, 0, 100); S.p[ky] = clamp(S.p[ky] + dy, 0, 100);
    sliders[kx].paint(); sliders[ky].paint(); changed(kx);
  }, true);
  function drawLensUI(L) {
    var show = S.view === 'lens' && !S.split;
    lensUI.classList.toggle('show', show);
    if (!show || !L) return;
    var cw = canvas.width, ch = canvas.height, pc = function (v, m) { return (v / m * 100) + '%'; };
    focusCross.style.left = pc(L.fx, cw); focusCross.style.top = pc(L.fy, ch);
    bulgeRing.style.left = pc(L.bx, cw); bulgeRing.style.top = pc(L.by, ch);
    bulgeRing.style.width = pc(L.brad * 2, cw); bulgeRing.style.height = pc(L.brad * 2, ch);
    bulgeRing.classList.toggle('off', Math.abs(L.bul) < 0.01);
    bulgeRing.classList.toggle('active', pickWhat === 'bulge' && S.p.link === false);
    dofRing.style.left = pc(L.fx, cw); dofRing.style.top = pc(L.fy, ch);
    dofRing.style.width = pc(L.rx * 2, cw); dofRing.style.height = pc(L.ry * 2, ch);
    dofRing.classList.toggle('off', L.dof < 0.5);
  }

  /* ---------- aperçu fixe / qui défile ---------- */
  var scroller = $('#scroll'), peek = $('#peek'), peekCv = $('#peekCanvas'), peekCtx = peekCv.getContext('2d'), peekOn = false;
  function smoothScroll(to, dur) {
    var from = scroller.scrollTop, t0 = performance.now(); dur = dur || 520;
    var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }; /* ease-in-out */
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur); scroller.scrollTop = from + (to - from) * ease(t);
      if (t < 1) requestAnimationFrame(step);
    })(t0);
  }
  function updatePeek() {
    var show = S.settings.pinned === false && scroller.scrollTop > $('#stage').offsetHeight * 0.65;
    if (show === peekOn) return;
    peekOn = show; peek.classList.toggle('show', show);
    var top = $('.top'); peek.style.setProperty('--peek-top', (top.offsetTop + top.offsetHeight + 8) + 'px');
  }
  scroller.addEventListener('scroll', updatePeek, { passive: true });
  peek.addEventListener('click', function () { smoothScroll(0); });
  function setPinned(on) {
    /* garder la section visible au moment du changement : l'aperçu glisse en douceur */
    S.settings.pinned = on; save('settings', S.settings);
    if (pinSwitch) pinSwitch.classList.toggle('on', on);
    var vs = views[S.view], keep = vs.scrollTop;
    document.body.classList.toggle('unpinned', !on);
    if (!on) { scroller.scrollTop = 0; }
    else { scroller.scrollTop = 0; vs.scrollTop = keep; }
    updatePeek();
    $('#btnPin').setAttribute('data-tip', on ? 'Aperçu fixe (activé)  ·  P' : 'Aperçu qui défile (activé)  ·  P');
    $('#btnPin').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('.stage').animate([{ transform: 'scale(.97)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    setTimeout(blobTarget, 60);
  }
  $('#btnPin').onclick = function () { setPinned(S.settings.pinned === false); toast(S.settings.pinned === false ? 'L\'aperçu défile avec le contenu' : 'Aperçu fixe'); };

  /* taille de l'aperçu : un clic sur la poignée fait défiler
     Compact -> Moyen -> Grand, en animation douce (aucun glisser nécessaire).
     Réglage précis : Réglages › Taille de l'aperçu. */
  var SIZES = [{ v: 14, n: 'Compact' }, { v: 28, n: 'Moyen' }, { v: 44, n: 'Grand' }];
  function setStage(pct, silent) {
    S.settings.stagePct = clamp(Math.round(pct), 10, 60); save('settings', S.settings);
    document.documentElement.style.setProperty('--stage-h', S.settings.stagePct + 'vh');
    S.p.__stage = S.settings.stagePct; if (sliders.__stage) sliders.__stage.paint();
    var idx = 0; SIZES.forEach(function (s, i) { if (Math.abs(s.v - S.settings.stagePct) < Math.abs(SIZES[idx].v - S.settings.stagePct)) idx = i; });
    $$('#stageResize b').forEach(function (b, i) { b.classList.toggle('on', i === idx); });
    if (!silent) setTimeout(blobTarget, 520);
    return SIZES[idx];
  }
  $('#stageResize').addEventListener('click', function () {
    var cur = S.settings.stagePct, next = SIZES[0];
    for (var i = 0; i < SIZES.length; i++) if (SIZES[i].v > cur + 1) { next = SIZES[i]; break; }
    setStage(next.v); toast('Aperçu : ' + next.n);
  });

  /* =====================================================================
     ACTIONS AFTER EFFECTS
     ===================================================================== */
  var applyBtn = $('#btnApply');
  applyBtn.onclick = function () {
    if (!CONNECTED) { pulse(applyBtn); return toast('Mode démo : ouvre AppleCRT dans After Effects (Fenêtre › Extensions)', true); }
    if (!S.comp) {
      refreshInfo(true).then(function () {
        if (S.comp) applyBtn.click();
        else toast('Ouvre une composition d\'abord', true);
      });
      return;
    }
    applyBtn.classList.add('busy'); $('#applyLabel').textContent = 'Construction du rig…';
    setTimeout(function () {
      var files = writeMasks(S.p);
      var job = S.rig ? call('update', [payload(S.p), files]) : call('build', [payload(S.p), files, S.settings.target]);
      job.then(function (r) {
        applyBtn.classList.remove('busy');
        if (!r || r.ok === false) { toast(r && r.error ? r.error : 'Échec', true); refreshInfo(); return; }
        applyBtn.classList.add('done'); $('#applyLabel').textContent = S.rig ? 'Rig mis à jour' : 'Appliqué';
 burst(applyBtn); if (r.msg) toast(r.msg);
        setTimeout(function () { applyBtn.classList.remove('done'); refreshInfo(); }, 1300);
      });
    }, 30);
  };
  $('#btnRemove').onclick = function () {
    if (!CONNECTED) return toast('Disponible dans After Effects', true);
    call('remove').then(function (r) { toast(r.ok ? r.msg : r.error, !r.ok); refreshInfo(); });
  };
  $('#btnToggle').onclick = function () {
    if (!CONNECTED) return toast('Disponible dans After Effects', true);
    call('toggle').then(function (r) { if (r.ok) { $('#btnToggle').classList.toggle('off', r.enabled === false); toast(r.enabled === false ? 'Rig masqué' : 'Rig visible'); } else toast(r.error, true); });
  };
  statusEl.onclick = function () { refreshInfo(true); };
  $('#btnReset').onclick = function () {
    var id = S.view;
    if (id === 'settings') {
      S.settings = copy(A.SETTINGS_DEFAULT); save('settings', S.settings);
      S.theme = 'aurora'; save('theme', S.theme); document.documentElement.setAttribute('data-theme', S.theme);
      S.p.__glass = S.settings.glass; sliders.__glass.paint();
      applySettings(); setStage(S.settings.stagePct, true); setPinned(true);
      if (settingsSync[0]) settingsSync[0]();
      return toast('Réglages réinitialisés');
    }
    A.PARAMS.forEach(function (d) { if (id === 'presets' || d.s === id) S.p[d.k] = d.d; });
    if (id === 'presets' || id === 'phosphor') S.p.maskType = A.DEFAULTS.maskType;
    if (id === 'presets' || id === 'color') { S.p.tint = A.DEFAULTS.tint; }
    if (id === 'presets' || id === 'lens') { S.p.link = A.DEFAULTS.link; }
    S.preset = null;
    syncUI(); markPreset(); persist(); pushAll();
    toast('Section réinitialisée');
  };

  function pulse(el) { el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 380, easing: 'cubic-bezier(.65,0,.35,1)' }); }
  function burst(el) {
    var r = el.getBoundingClientRect();
    for (var i = 0; i < 14; i++) {
      var d = h('i'); var a = Math.PI * 2 * i / 14, dist = 40 + Math.random() * 30;
      d.style.cssText = 'position:fixed;z-index:99;pointer-events:none;width:6px;height:6px;border-radius:50%;background:' + ['#ff3b5c', '#3bff8a', '#3b8cff'][i % 3] + ';box-shadow:0 0 8px currentColor;left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height / 2) + 'px';
      document.body.appendChild(d);
      d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * dist + 'px),calc(-50% + ' + Math.sin(a) * dist + 'px)) scale(0)', opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = (function (n) { return function () { n.remove(); }; })(d);
    }
  }

  /* =====================================================================
     RÉACTION AU CURSEUR : reflets du verre + boutons magnétiques
     ===================================================================== */
  var mouse = { x: innerWidth / 2, y: 0, dirty: true };
  addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.dirty = true; }, { passive: true });
  function cursorTick() {
    if (!mouse.dirty) return; mouse.dirty = false;
    $$('[data-glass]').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      el.style.setProperty('--mx', ((mouse.x - r.left) / r.width * 100).toFixed(1) + '%');
      el.style.setProperty('--my', ((mouse.y - r.top) / r.height * 100).toFixed(1) + '%');
    });
    var pb = applyBtn.getBoundingClientRect();
    applyBtn.style.setProperty('--mx', (mouse.x - pb.left) + 'px'); applyBtn.style.setProperty('--my', (mouse.y - pb.top) + 'px');
  }
  /* boutons magnétiques (transform inline : compatible Chromium 88 / CEP 11) */
  /* boutons magnétiques (transform inline, compatible avec le Chromium d'After Effects) */
  $$('[data-magnet]').forEach(function (el) {
    var tx = 0, ty = 0, sc = 1;
    function apply() { el.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + sc + ')'; }
    el.addEventListener('mousemove', function (e) {
      var r = el.getBoundingClientRect();
      tx = (e.clientX - (r.left + r.width / 2)) * 0.14; ty = (e.clientY - (r.top + r.height / 2)) * 0.2;
      el.style.transition = 'transform .12s cubic-bezier(.16,1,.3,1)'; apply();
    });
    el.addEventListener('mousedown', function () { sc = 0.93; apply(); });
    el.addEventListener('mouseup', function () { sc = 1; apply(); });
    el.addEventListener('mouseleave', function () {
      tx = ty = 0; sc = 1; el.style.transition = 'transform .6s cubic-bezier(.34,1.56,.64,1)'; apply();
    });
  });
  addEventListener('resize', function () { blobTarget(); bl.x = bl.tx; $$('.seg').forEach(function (s) { s._place && s._place(); }); });

  /* clavier */
  addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.altKey) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= A.VIEWS.length) go(A.VIEWS[n - 1].id);
    else if (e.key === 'p' || e.key === 'P') $('#btnPin').click();
    else if (e.key === ' ') { e.preventDefault(); setPlay(!S.playing); }
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) applyBtn.click();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      var i = A.VIEWS.findIndex(function (x) { return x.id === S.view; }) + (e.key === 'ArrowRight' ? 1 : -1);
      go(A.VIEWS[(i + A.VIEWS.length) % A.VIEWS.length].id);
    }
  });

  /* =====================================================================
     BOUCLE PRINCIPALE 60 FPS
     ===================================================================== */
  var last = performance.now(), clock = 0, frames = 0, fpsT = 0, fpsChip = $('#fpsChip');
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.playing) clock += dt;
    /* interpolation douce des paramètres (aperçu des presets au survol inclus) */
    var target = S.hover || S.p, ease = 1 - Math.exp(-dt * 11);
    A.PARAMS.forEach(function (d) { var t = target[d.k]; if (t == null) t = d.d; disp[d.k] += (t - disp[d.k]) * ease; });
    disp.maskType = target.maskType; disp.maskSize = target.maskSize; disp.scanSize = target.scanSize; disp.tint = target.tint; disp.link = target.link;
    /* le point placé à la souris suit sans retard */
    if (picking) { disp.fx = S.p.fx; disp.fy = S.p.fy; disp.bx = S.p.bx; disp.by = S.p.by; }
    var shown = disp;
    if (anim) { shown = Object.assign({}, disp); applyAnim(shown); }
    if (R) {
      var src = mediaKind === 'demo' || !media ? demo.paint(clock) : media;
      if (mediaKind !== 'image' || !R._img || R._img !== media) { R.source(src); R._img = mediaKind === 'image' ? media : null; }
      drawLensUI(R.draw(shown, clock, S.split ? S.splitX : 0));
      if (peekOn && (frames & 1)) { try { peekCtx.drawImage(canvas, 0, 0, peekCv.width, peekCv.height); } catch (e) {} }
      monitor.style.setProperty('--split', (S.splitX * 100) + '%');
    }
    blobTick(dt);
    cursorTick();
    Object.keys(sliders).forEach(function (k) { sliders[k].tick(); });
    frames++; fpsT += dt;
    if (fpsT > 0.5) { fpsChip.textContent = Math.round(frames / fpsT) + ' FPS'; frames = 0; fpsT = 0; }
    requestAnimationFrame(loop);
  }

  /* =====================================================================
     DÉMARRAGE
     ===================================================================== */
  document.documentElement.setAttribute('data-theme', S.theme);
  applySettings();
  setStage(S.settings.stagePct || 28, true);
  if (S.settings.pinned === false) setPinned(false);
  syncUI();
  go(S.view, true);
  requestAnimationFrame(function () { blobTarget(); bl.x = bl.tx; requestAnimationFrame(loop); });
  refreshInfo(true);
  if (CONNECTED) {
    setInterval(function () { if (!document.hidden) refreshInfo(); }, 1500);
    try {
      var csi = window.__adobe_cep__; /* thème sombre/clair d'AE : on garde le thème choisi */
      void csi;
    } catch (e) {}
  }
})(window.ACRT);
