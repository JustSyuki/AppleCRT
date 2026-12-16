/* AppleCRT — moteur d'aperçu WebGL temps réel (60 fps).
   Passe 1 : chaîne du rig After Effects (signal -> masque -> balayage -> barre -> écran -> cadre).
   Passe 2 : objectif (zoom macro, perspective, bulge, profondeur de champ), seulement si actif. */
(function (A) {
  'use strict';

  var VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*0.5+0.5;gl_Position=vec4(a,0.,1.);}';

  var FS = [
    'precision highp float;',
    'varying vec2 v;',
    'uniform sampler2D T;uniform vec2 R;uniform float t,split;',
    'uniform float curv,zoom,radius,bezel,bsoft,vig,soft,bleed,noise,flick,wob,roll,rspd,mtype,msize,mstr,scan,ssize,glow,grad,bri,con,sat,tamt;',
    'uniform vec3 tint;',
    'const float L=0.35,D=0.16;',
    'float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}',
    'vec3 tri(float f){float i=floor(f*3.);return i<1.?vec3(1.,L,L):i<2.?vec3(L,1.,L):vec3(L,L,1.);}',
    'vec3 mask(vec2 q,float s){',
    '  if(mtype<0.5)return tri(fract(q.x/s));',
    '  if(mtype<1.5){float rh=s*.5,row=floor(q.y/rh),fx=fract((q.x+mod(row,2.)*s*.5)/s);vec3 c=tri(fx);',
    '    vec2 d=vec2((fract(fx*3.)-.5)*s/3.,(fract(q.y/rh)-.5)*rh);float rr=min(s/3.,rh)*.5;',
    '    return mix(vec3(D),c,1.-smoothstep(.75,1.2,length(d)/rr));}',
    '  if(mtype<2.5){float ci=floor(q.x/s),h=max(2.,2.*floor(s*.75+.5)),y=q.y+mod(ci,2.)*h*.5;',
    '    return fract(y/h)*h>h-1.?vec3(D):tri(fract(q.x/s));}',
    '  if(mtype<3.5){vec2 g=fract(q/s);if(g.x*s>s-1.||g.y*s>s-1.)return vec3(D*.8);return tri(g.x);}',
    '  return vec3(1.);}',
    'vec3 hb(vec2 s,float r){if(r<.3)return texture2D(T,s).rgb;vec3 a=vec3(0.);float w=0.;',
    '  for(int i=-3;i<=3;i++){float f=float(i)/3.,k=1.-abs(f)*.6;a+=texture2D(T,s+vec2(f*r/R.x,0.)).rgb*k;w+=k;}return a/w;}',
    'vec3 sig(vec2 s,float k){float r=soft*.06*k,rb=max(r,bleed*.12*k);',
    '  vec3 a=hb(s,r),b=hb(s,rb);return vec3(b.r,a.g,b.b);}',
    'vec3 bloom(vec2 s,float r){vec3 a=vec3(0.);for(int i=0;i<16;i++){float fi=float(i),ang=fi*2.39996,rr=sqrt((fi+.5)/16.)*r;',
    '  a+=texture2D(T,s+vec2(cos(ang),sin(ang))*rr/R).rgb;}return a/16.;}',
    'float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}',
    'void main(){',
    '  float k=R.y/1080.;vec2 uv=v,p=uv-.5;',
    '  if(uv.x<split){gl_FragColor=vec4(texture2D(T,uv).rgb,1.);return;}',
    '  vec2 pa=p*vec2(R.x/R.y,1.);float d=curv/100.*.32;',
    '  vec2 q=p*(1.+d*dot(pa,pa))/(zoom/100.);vec2 s=q+.5;',
    '  float yy=(1.-s.y)*R.y;',
    '  s.x+=sin(yy/(140.*k)*6.2832-t*2.5*6.2832)*wob*.08*k/R.x;',
    '  vec3 col=vec3(0.);',
    '  if(s.x>=0.&&s.x<=1.&&s.y>=0.&&s.y<=1.){',
    '    col=sig(s,k);',
    '    vec2 px=vec2(s.x*R.x,(1.-s.y)*R.y);',
    '    float ms=max(3.,floor(msize*k*1.6+.5));',
    '    col*=mix(vec3(1.),mask(px,ms),mstr/100.);',
    '    float S=max(2.,floor(ssize*k*1.6+.5));',
    '    float sl=.25+.75*(.5+.5*cos(6.2832*(fract(px.y/S)-.5)));',
    '    col*=mix(1.,sl,scan/100.);',
    '    float rs=.03+rspd/100.*.5,cy=fract(t*rs)*1.4-.2,dy=(1.-s.y)-cy;',
    '    col+=roll/100.*.22*exp(-dy*dy/.0045);',
    '    col+=max(bloom(s,(6.+grad*.9)*k)-(1.-glow*.0045),0.)*glow*.022*.6;',
    '    float fl=(h1(vec2(floor(t*24.),3.))-.5)*flick*.006;',
    '    float b=(bri+mstr*.35+scan*.22)/100.+fl;',
    '    col=col*(1.+b*.9);',
    '    col=(col-.5)*(1.+con/100.)+.5;',
    '    float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.+sat/100.);',
    '    l=dot(col,vec3(.299,.587,.114));col=mix(col,tint*l,tamt/100.);',
    '    col+=(h1(uv*R+fract(t*7.13)*91.)-.5)*noise*.004;',
    '  }',
    '  col*=1.-vig/100.*.85*smoothstep(.35,1.05,length(pa*vec2(.82,1.))*1.45);',
    '  vec2 P=(uv-.5)*R;float in2=bezel/100.*.12*R.y,rr=min(radius/100.*.18*R.y,(min(R.x,R.y)-2.*in2)*.5);',
    '  float sd=rbox(P,R*.5-in2,rr),f=max(.75,bsoft*.12*k);',
    '  col*=1.-smoothstep(-f,f,sd);',
    '  col+=vec3(.012)*smoothstep(-f,f,sd);',
    '  gl_FragColor=vec4(clamp(col,0.,1.),1.);',
    '}'
  ].join('\n');

  /* ---------- Passe 2 : objectif (zoom macro, perspective, bulge, profondeur de champ) ----------
     Ordre identique au calque « AppleCRT Lens » d'After Effects :
     Transform (zoom autour du point focal) -> Corner Pin (perspective) -> Bulge -> flou (mise au point).
     Le shader applique les inverses dans l'ordre contraire. Toutes les coordonnées sont en pixels écran (y vers le bas). */
  var FS2 = [
    'precision highp float;',
    'varying vec2 v;',
    'uniform sampler2D F,T;uniform vec2 R,fp,bc,er;uniform float split,zm,bul,brad,ax,ay,dof;',
    'vec2 inv(vec2 P){',
    '  vec2 d=P-bc;float r=length(d)/max(brad,1.);',
    '  if(r<1.&&abs(bul)>.001){float g=1.-r*r;g*=g;float f=bul>=0.?1./(1.+bul*.6*g):1.-bul*.6*g;P=bc+d*f;}',
    '  vec2 q=P-fp;float sa=sin(ax),ca=cos(ax),sb=sin(ay),cb=cos(ay),s=1.+(abs(sa)+abs(sb))*1.2,f=4.*max(R.x,R.y);',
    '  float a11=ca*f-q.x*sa,a12=-q.x*sb,a21=-q.y*sa,a22=cb*f-q.y*sb,det=a11*a22-a12*a21;',
    '  vec2 uw=vec2(q.x*f*a22-a12*q.y*f,a11*q.y*f-a21*q.x*f)/det;',
    '  P=fp+uw/s;',
    '  return fp+(P-fp)/zm;',
    '}',
    'vec3 samp(vec2 P){vec2 uv=vec2(P.x/R.x,1.-P.y/R.y);if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return vec3(0.);return texture2D(F,uv).rgb;}',
    'void main(){',
    '  if(v.x<split){gl_FragColor=vec4(texture2D(T,v).rgb,1.);return;}',
    '  vec2 P=vec2(v.x*R.x,(1.-v.y)*R.y);',
    '  float m=smoothstep(.5,1.5,length((P-fp)/er)),br=dof*m;',
    '  vec3 c=samp(inv(P));',
    '  if(br>.5){vec3 a=c;for(int i=0;i<16;i++){float fi=float(i),an=fi*2.39996,rr=sqrt((fi+.5)/16.)*br;a+=samp(inv(P+vec2(cos(an),sin(an))*rr));}c=a/17.;}',
    '  gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  /* état de l'objectif en pixels, partagé par l'aperçu, la cible à l'écran et les presets.
     Mêmes formules que les expressions du rig After Effects (host.jsx). */
  A.lensState = function (p, t, W, H) {
    var d = (p.drift || 0) / 100 * 0.06 * H;
    var fx = (p.fx == null ? 50 : p.fx) / 100 * W + d * Math.sin(t * 0.9) + d * 0.5 * Math.sin(t * 2.3 + 1);
    var fy = (p.fy == null ? 50 : p.fy) / 100 * H + d * Math.cos(t * 0.7) + d * 0.4 * Math.sin(t * 1.7);
    var link = p.link !== false;
    var ax = (p.tiltX || 0) * Math.PI / 180, ay = (p.tiltY || 0) * Math.PI / 180;
    var sa = Math.abs(Math.sin(ax)), sb = Math.abs(Math.sin(ay));
    var base = (p.focusSize == null ? 35 : p.focusSize) / 100 * 0.6 * H + 1;
    var st = {
      fx: fx, fy: fy,
      bx: link ? fx : (p.bx == null ? 50 : p.bx) / 100 * W, by: link ? fy : (p.by == null ? 50 : p.by) / 100 * H,
      zoom: Math.max(1, (p.macro || 100) / 100), bul: (p.bulge || 0) / 100 * 2,
      brad: (p.bulgeRadius == null ? 40 : p.bulgeRadius) / 100 * 0.6 * H,
      ax: ax, ay: ay, dof: (p.dof || 0) * 0.3 * H / 1080 * 1.2,
      rx: base * (1 + 1.5 * sb) / (1 + sa), ry: base * (1 + 1.5 * sa) / (1 + sb)
    };
    st.on = st.zoom > 1.005 || Math.abs(st.bul) > 0.01 || Math.abs(p.tiltX || 0) > 0.2 || Math.abs(p.tiltY || 0) > 0.2 || st.dof > 0.5;
    return st;
  };

  var MT = { aperture: 0, shadow: 1, slot: 2, lcd: 3, none: 4 };
  var U = ['T', 'R', 't', 'split', 'curv', 'zoom', 'radius', 'bezel', 'bsoft', 'vig', 'soft', 'bleed', 'noise', 'flick', 'wob', 'roll', 'rspd', 'mtype', 'msize', 'mstr', 'scan', 'ssize', 'glow', 'grad', 'bri', 'con', 'sat', 'tamt', 'tint'];
  var U2 = ['F', 'T', 'R', 'fp', 'bc', 'er', 'split', 'zm', 'bul', 'brad', 'ax', 'ay', 'dof'];

  function compile(gl, fs) {
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    return pr;
  }
  function locs(gl, pr, names) { var o = {}; names.forEach(function (n) { o[n] = gl.getUniformLocation(pr, n); }); o.a = gl.getAttribLocation(pr, 'a'); return o; }
  function texParams(gl) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  function Renderer(canvas) {
    var gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL indisponible');
    this.gl = gl; this.canvas = canvas;
    this.p1 = compile(gl, FS); this.p2 = compile(gl, FS2);
    this.u = locs(gl, this.p1, U); this.u2 = locs(gl, this.p2, U2);
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.activeTexture(gl.TEXTURE0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); texParams(gl);
    this.fbo = null; this.ftex = null; this.fw = 0; this.fh = 0;
  }
  Renderer.prototype.source = function (img) {
    var gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); } catch (e) {}
  };
  Renderer.prototype._target = function () {
    var gl = this.gl, c = this.canvas;
    if (this.fbo && this.fw === c.width && this.fh === c.height) return;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.ftex); }
    gl.activeTexture(gl.TEXTURE1);
    this.ftex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ftex); texParams(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, c.width, c.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ftex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    this.fw = c.width; this.fh = c.height;
  };
  function attrib(gl, u, buf) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(u.a); gl.vertexAttribPointer(u.a, 2, gl.FLOAT, false, 0, 0); }

  Renderer.prototype.draw = function (p, time, split) {
    var gl = this.gl, u = this.u, c = this.canvas;
    var L = A.lensState(p, time, c.width, c.height);
    if (L.on) this._target();
    /* passe 1 : écran CRT (vers la texture intermédiaire si l'objectif est actif) */
    gl.useProgram(this.p1); attrib(gl, u, this.buf);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.on ? this.fbo : null);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform1i(u.T, 0); gl.uniform2f(u.R, c.width, c.height);
    gl.uniform1f(u.t, time); gl.uniform1f(u.split, L.on ? 0 : (split || 0));
    var f = function (n, val) { gl.uniform1f(u[n], +val); };
    f('curv', p.curvature); f('zoom', p.zoom); f('radius', p.radius); f('bezel', p.bezel); f('bsoft', p.bezelSoft);
    f('vig', p.vignette); f('soft', p.softness); f('bleed', p.bleed); f('noise', p.noise); f('flick', p.flicker);
    f('wob', p.wobble); f('roll', p.roll); f('rspd', p.rollSpeed); f('mtype', MT[p.maskType] || 0);
    f('msize', p.maskSize); f('mstr', p.maskType === 'none' ? 0 : p.maskStrength); f('scan', p.scanlines); f('ssize', p.scanSize);
    f('glow', p.glow); f('grad', p.glowRadius); f('bri', p.brightness); f('con', p.contrast); f('sat', p.saturation); f('tamt', p.tintAmount);
    var h = String(p.tint || '#ffffff').replace('#', '');
    gl.uniform3f(u.tint, parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!L.on) return L;

    /* passe 2 : objectif */
    var v = this.u2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.p2); attrib(gl, v, this.buf);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ftex);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(v.F, 1); gl.uniform1i(v.T, 0);
    gl.uniform2f(v.R, c.width, c.height); gl.uniform2f(v.fp, L.fx, L.fy); gl.uniform2f(v.bc, L.bx, L.by); gl.uniform2f(v.er, L.rx, L.ry);
    gl.uniform1f(v.split, split || 0); gl.uniform1f(v.zm, L.zoom); gl.uniform1f(v.bul, L.bul); gl.uniform1f(v.brad, L.brad);
    gl.uniform1f(v.ax, L.ax); gl.uniform1f(v.ay, L.ay); gl.uniform1f(v.dof, L.dof);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return L;
  };

  /* ---------- image de démonstration animée ---------- */
  function Demo(w, h) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.x = this.c.getContext('2d');
  }
  Demo.prototype.paint = function (t) {
    var x = this.x, w = this.c.width, h = this.c.height;
    var g = x.createLinearGradient(0, 0, w, h);
    var a = (Math.sin(t * 0.4) + 1) * 0.5;
    g.addColorStop(0, 'hsl(' + (250 + a * 40) + ',85%,22%)');
    g.addColorStop(0.55, 'hsl(' + (300 + a * 30) + ',80%,38%)');
    g.addColorStop(1, 'hsl(' + (190 + a * 20) + ',95%,45%)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    /* soleil rétro */
    var cx = w * 0.72, cy = h * 0.46, r = h * 0.26;
    var sg = x.createLinearGradient(0, cy - r, 0, cy + r);
    sg.addColorStop(0, '#ffe46b'); sg.addColorStop(1, '#ff3d8b');
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); x.fillStyle = sg; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    x.fillStyle = 'rgba(30,8,60,0.9)';
    for (var i = 0; i < 6; i++) { var yy = cy + r * 0.1 + i * r * 0.16 + ((t * 18) % (r * 0.16)); x.fillRect(cx - r, yy, r * 2, 2 + i * 1.6); }
    x.restore();
    /* grille perspective */
    x.strokeStyle = 'rgba(0,240,255,0.65)'; x.lineWidth = 1.5;
    var hz = h * 0.66;
    x.fillStyle = '#12052a'; x.fillRect(0, hz, w, h - hz);
    for (var j = 0; j < 12; j++) { var z = ((j + (t * 1.2) % 1) / 12), yl = hz + Math.pow(z, 2.2) * (h - hz); x.beginPath(); x.moveTo(0, yl); x.lineTo(w, yl); x.stroke(); }
    for (var k = -10; k <= 10; k++) { x.beginPath(); x.moveTo(w / 2 + k * 18, hz); x.lineTo(w / 2 + k * w * 0.18, h); x.stroke(); }
    /* titre */
    x.font = '800 ' + Math.round(h * 0.16) + 'px -apple-system,"SF Pro Display","Neue Haas Grotesk Display Pro",Helvetica,Arial,sans-serif';
    x.textBaseline = 'middle';
    x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(255,80,200,0.9)'; x.shadowBlur = 18;
    x.fillText('AppleCRT', w * 0.07, h * 0.36);
    x.shadowBlur = 0;
    x.font = '600 ' + Math.round(h * 0.05) + 'px -apple-system,"SF Pro Text",Helvetica,Arial,sans-serif';
    x.fillStyle = 'rgba(255,255,255,0.85)';
    var tc = new Date(t * 1000); x.fillText('CH 03 · PLAY ▶ ' + ('0' + tc.getUTCMinutes()).slice(-2) + ':' + ('0' + tc.getUTCSeconds()).slice(-2), w * 0.075, h * 0.5);
    /* mire couleur */
    var bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'], bw = w * 0.3 / bars.length;
    for (var b = 0; b < bars.length; b++) { x.fillStyle = bars[b]; x.fillRect(w * 0.075 + b * bw, h * 0.58, bw, h * 0.05); }
    return this.c;
  };

  A.Renderer = Renderer;
  A.Demo = Demo;
})(window.ACRT);
