// Animação das criaturas em WebGL: cada arte vira uma malha fina que se deforma por "ossos" marcados
// em rigs.json (olhos, bocas e partes). Olhos piscam e saltam, bocas abrem com o som, tentáculos
// ondulam, braços giram, asas batem, e de vez em quando a criatura faz uma loucura no compasso.
const MAX_OLHOS = 8, MAX_PARTES = 10, GRADE = 72;
const TIPO_PARTE = { onda: 0, gira: 1, pulsa: 2, bate: 3 };

const VS = `
precision highp float;
attribute vec2 a;
uniform vec2 tela, pe, tamI, desl;
uniform vec3 corpo;              // sx, sy, rot
uniform float t, derrete, wob, asp;
uniform vec4 olhos[${MAX_OLHOS}]; uniform vec2 olhoP[${MAX_OLHOS}]; uniform float nOlhos;
uniform vec4 bocas[2]; uniform float bocaA[2]; uniform float nBocas;
uniform vec4 partes[${MAX_PARTES}]; uniform vec4 parteP[${MAX_PARTES}]; uniform float nPartes;
varying vec2 vuv;
vec2 girar(vec2 v, float an){ float c = cos(an), s = sin(an); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
void main(){
  vuv = a;
  vec2 p = a;
  // partes (antes dos olhos e da boca, que ficam por cima)
  for (int i = 0; i < ${MAX_PARTES}; i++) {
    if (float(i) >= nPartes) break;
    vec4 e = partes[i], q = parteP[i];
    vec2 d = (p - e.xy) / e.zw; float r = length(d);
    if (q.x < .5) {                       // onda: mais forte na ponta de baixo
      float w = 1. - smoothstep(.85, 1.5, r);
      float f = clamp((p.y - (e.y - e.w)) / (2.*e.w), 0., 1.);
      p.x += sin(p.y*16. - t*4.2 + q.w*6.) * q.y * f * w;
      p.y += cos(p.x*11. + t*3.1) * q.y * .35 * f * w;
    } else if (q.x < 1.5) {               // gira em volta do ponto de encaixe
      float w = 1. - smoothstep(.7, 1.45, r);
      vec2 v = p - q.zw; v.x *= asp; v = girar(v, q.y * w); v.x /= asp; p = q.zw + v;
    } else if (q.x < 2.5) {               // pulsa
      float w = 1. - smoothstep(.6, 1.35, r);
      p = mix(p, e.xy + (p - e.xy) * (1. + q.y), w);
    } else {                              // bate (asa): encolhe na direção do corpo
      float w = 1. - smoothstep(.75, 1.4, r);
      p.x = mix(p.x, q.z + (p.x - q.z) * (1. - q.y), w);
      p.y -= q.y * .06 * w * abs(p.x - q.z) / e.z;
    }
  }
  // olhos: x = fechar (0..1), y = escala (pulo)
  for (int i = 0; i < ${MAX_OLHOS}; i++) {
    if (float(i) >= nOlhos) break;
    vec4 o = olhos[i]; vec2 k = olhoP[i];
    float r = length((p - o.xy) / o.zw);
    float w = 1. - smoothstep(.95, 1.9, r);
    p = mix(p, o.xy + (p - o.xy) * k.y, w);
    p.y = mix(p.y, o.y + (p.y - o.y) * (1. - .93*k.x), w);
  }
  // bocas: abrem para cima e para baixo
  for (int i = 0; i < 2; i++) {
    if (float(i) >= nBocas) break;
    vec4 b = bocas[i]; float A = bocaA[i];
    float r = length((p - b.xy) / b.zw);
    float w = 1. - smoothstep(.7, 2.3, r);
    p = mix(p, b.xy + (p - b.xy) * vec2(1. + .25*A, 1. + .95*A), w);
  }
  // derreter e bambolear o corpo todo
  p.y = 1. - (1. - p.y) * (1. - .42*derrete);
  p.x = .5 + (p.x - .5) * (1. + .55*derrete*p.y*p.y) + sin(p.y*9. + t*6.) * .03 * derrete;
  p.x += sin(p.y*7. + t*5.) * wob * p.y;
  vec2 px = vec2((p.x - .5) * tamI.x, (p.y - 1.) * tamI.y);
  px *= corpo.xy; px = girar(px, corpo.z);
  px += pe + desl;
  gl_Position = vec4(px.x / tela.x * 2. - 1., 1. - px.y / tela.y * 2., 0., 1.);
}`;

const FS = `
precision mediump float;
uniform sampler2D tx;
uniform float alfa, cinza, matiz, flash, glitch;
varying vec2 vuv;
vec3 girarMatiz(vec3 c, float a){
  const mat3 toY = mat3(.299,.596,.211, .587,-.274,-.523, .114,-.322,.312);
  const mat3 toR = mat3(1.,1.,1., .956,-.272,-1.106, .621,-.647,1.703);
  vec3 y = toY * c; float h = atan(y.z, y.y) + a, ch = length(y.yz);
  return toR * vec3(y.x, ch*cos(h), ch*sin(h));
}
void main(){
  vec4 c = texture2D(tx, vuv);
  if (glitch > 0.) {
    vec2 o = vec2(glitch * .02, 0.);
    vec4 r = texture2D(tx, vuv + o), b = texture2D(tx, vuv - o);
    c = vec4(r.r, c.g, b.b, max(c.a, max(r.a, b.a)));
  }
  if (c.a < .003) discard;
  vec3 rgb = c.rgb;
  if (matiz != 0.) rgb = max(girarMatiz(rgb, matiz), 0.) ;
  rgb = mix(rgb, vec3(dot(rgb, vec3(.3,.59,.11))), cinza);
  rgb += flash * c.a;
  gl_FragColor = vec4(rgb, c.a) * alfa;
}`;

const LOUCURAS = ['pirueta', 'salto', 'treme', 'derrete', 'grito', 'espelho', 'gigante', 'cabecada', 'glitch'];
const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const sino = x => Math.sin(Math.PI * Math.min(1, Math.max(0, x)));

export async function criarBichos() {
  const rigs = await fetch('js/rigs.json?v=3').then(r => r.json()).catch(() => ({}));
  // bonecos: arte sem braços e sem rosto; olhos, boca e braços são desenhados por boneco.js, aqui só o corpo
  const bonecos = await fetch('js/bonecos.json?v=1').then(r => r.json()).catch(() => ({}));
  for (const [k, r] of Object.entries(bonecos)) rigs['b:' + k] = { olhos: [], bocas: [], partes: r.partes || [] };
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);

  // malha GRADE x GRADE cobrindo a arte (u, v de 0 a 1, v para baixo)
  const vert = new Float32Array(GRADE * GRADE * 2);
  for (let j = 0; j < GRADE; j++) for (let i = 0; i < GRADE; i++) { const k = (j * GRADE + i) * 2; vert[k] = i / (GRADE - 1); vert[k + 1] = j / (GRADE - 1); }
  const idx = new Uint16Array((GRADE - 1) * (GRADE - 1) * 6); let n = 0;
  for (let j = 0; j < GRADE - 1; j++) for (let i = 0; i < GRADE - 1; i++) {
    const a = j * GRADE + i, b = a + 1, c = a + GRADE, d = c + 1;
    idx.set([a, b, c, b, d, c], n); n += 6;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, vert, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const nome of ['tela', 'pe', 'tamI', 'desl', 'corpo', 't', 'derrete', 'wob', 'asp', 'olhos', 'olhoP', 'nOlhos', 'bocas', 'bocaA', 'nBocas',
    'partes', 'parteP', 'nPartes', 'tx', 'alfa', 'cinza', 'matiz', 'flash', 'glitch']) U[nome] = gl.getUniformLocation(pr, nome);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.tx, 0);

  // texturas: a arte vai para um quadrado 512 (potência de 2) para ter mipmaps e ficar lisa em qualquer tamanho
  const texturas = new Map();
  function textura(chave, im) {
    chave = im.src;
    if (texturas.has(chave)) return texturas.get(chave);
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    cv.getContext('2d').drawImage(im, 0, 0, 512, 512);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texturas.set(chave, tex); return tex;
  }

  // estado de animação de cada criatura (piscadas, loucura em curso)
  const estados = new WeakMap();
  function estado(c, rig) {
    let s = estados.get(c);
    if (!s || s.forma !== c.forma) {
      const agora = performance.now() / 1000;
      s = { forma: c.forma, olhos: rig.olhos.map(() => ({ prox: agora + 0.5 + Math.random() * 3, ini: -9, dup: false })),
        loucura: null, compasso: -1, fase0: Math.random() * 6, ...(s ? { loucura: s.loucura, compasso: s.compasso } : {}) };
      estados.set(c, s);
    }
    return s;
  }

  // calcula os parâmetros do quadro a partir do som e do relógio do loop
  function animar(c, rig, t, fase, nivel) {
    const s = estado(c, rig);
    const n = Math.min(1.2, nivel), forma = c.forma;
    const batida = Math.pow(1 - (fase % 1), 3);
    const contra = Math.pow(1 - ((fase + 0.5) % 1), 3);
    const meia = Math.pow(1 - ((fase / 2) % 1), 2);
    const p = { sx: 1, sy: 1, rot: 0, dx: 0, dy: 0, derrete: 0, glitch: 0, wob: 0.004 + n * 0.012, olhos: [], bocas: [], partes: [], gritar: 0, pulo: 0, loucura: null, lq: 0 };
    const tam = c.tamPx;
    // corpo: cada tipo de som dança de um jeito
    const respira = Math.sin(t * 2.2 + s.fase0) * 0.015;
    switch (c.tipo) {
      case 'ritmo': p.dy = -batida * tam * 0.07 * (n + 0.3); p.sy = 1 + batida * 0.09 * (n + 0.4); p.sx = 1 - batida * 0.05; p.rot = Math.sin(fase * Math.PI) * 0.04 * n; break;
      case 'grave': p.sx = 1 + meia * 0.12 * (n + 0.4); p.sy = 1 - meia * 0.08 * (n + 0.4); p.dy = meia * tam * 0.02; break;
      case 'melodia': p.rot = Math.sin(fase * Math.PI / 2) * 0.09; p.dy = (Math.sin(fase * Math.PI / 2) * 0.04 - 0.03) * tam; p.sy = 1 + Math.sin(fase * Math.PI) * 0.03; break;
      case 'vozes': p.sy = 1 + n * 0.16; p.sx = 1 - n * 0.05; p.rot = Math.sin(t * 2) * 0.05; break;
      case 'efeitos': p.dx = (Math.random() - 0.5) * n * tam * 0.05; p.rot = Math.sin(t * 17) * n * 0.05; p.sy = 1 + contra * 0.06; break;
      case 'lenda': p.dy = (Math.sin(t * 1.5) * 0.05 - 0.05) * tam; p.rot = Math.sin(t) * 0.05; p.sx = p.sy = 1 + n * 0.07 + batida * 0.03; break;
    }
    p.sy += respira; p.sx -= respira * 0.5;
    if (c.mudo) { p.sx = 1 + Math.sin(t * 1.2) * 0.02; p.sy = 1 - Math.sin(t * 1.2) * 0.02; p.rot = 0; p.dx = p.dy = 0; }

    // loucuras: sorteadas no começo de cada compasso, mais frequentes nas formas evoluídas e com som forte
    const compasso = Math.floor(fase / 4);
    if (compasso !== s.compasso) {
      s.compasso = compasso;
      const chance = [0.14, 0.3, 0.5][forma - 1] * (0.5 + n);
      if (!c.mudo && !s.loucura && Math.random() < chance) {
        const opc = forma === 1 ? LOUCURAS.slice(0, 6) : LOUCURAS;
        s.loucura = { tipo: opc[Math.floor(Math.random() * opc.length)], ini: compasso * 4, dur: Math.random() < 0.5 ? 2 : 4 };
      }
    }
    if (s.loucura) {
      const L = s.loucura, q = (fase - L.ini) / L.dur;
      if (q >= 1 || q < 0 || c.mudo) s.loucura = null;
      else { p.loucura = L.tipo; p.lq = q; }
      if (s.loucura) switch (L.tipo) {
        case 'pirueta': p.rot += ease(q) * Math.PI * 2 * (L.ini % 8 ? 1 : -1); p.dy -= sino(q) * tam * 0.12; break;
        case 'salto': { const h = sino(q); p.dy -= h * tam * 0.55; p.sy *= 1 + 0.22 * Math.cos(q * Math.PI * 2) * (1 - h * 0.5); p.sx *= 1 - 0.12 * Math.cos(q * Math.PI * 2); p.gritar = h * 0.6; break; }
        case 'treme': p.dx += Math.sin(t * 70) * tam * 0.035 * sino(q); p.rot += Math.sin(t * 53) * 0.08 * sino(q); p.pulo = sino(q) * 0.45; p.gritar = sino(q) * 0.8; break;
        case 'derrete': p.derrete = sino(q); p.gritar = sino(q) * 0.3; break;
        case 'grito': p.gritar = sino(q * 1.2); p.pulo = sino(q) * 0.5; p.sy *= 1 + sino(q) * 0.2; p.sx *= 1 - sino(q) * 0.06; break;
        case 'espelho': p.sx *= Math.cos(ease(q) * Math.PI * 2); break;
        case 'gigante': { const g = 1 + sino(q) * 0.35 + batida * 0.05 * sino(q); p.sx *= g; p.sy *= g; break; }
        case 'cabecada': p.rot += Math.sin(fase * Math.PI * 2) * 0.22 * sino(q); p.dy += batida * tam * 0.04; break;
        case 'glitch': p.glitch = sino(q) * (0.5 + Math.random()); if (Math.random() < 0.15) p.dx += (Math.random() - 0.5) * tam * 0.12; break;
      }
    }

    // olhos: piscam sozinhos (às vezes duas vezes), dormem no mudo, saltam no tempo nas formas cósmicas
    const agora = performance.now() / 1000;
    const muitos = rig.olhos.length > 3;
    rig.olhos.forEach((o, i) => {
      const e = s.olhos[i];
      const mestre = muitos ? e : s.olhos[0];
      if (agora > mestre.prox) {
        mestre.ini = agora; mestre.dup = Math.random() < 0.25;
        mestre.prox = agora + (c.tipo === 'efeitos' ? 0.8 : 1.6) + Math.random() * 3.5;
      }
      const dt = agora - mestre.ini;
      let fecha = dt < 0.16 ? Math.sin(dt / 0.16 * Math.PI) : 0;
      if (mestre.dup && dt > 0.22 && dt < 0.38) fecha = Math.sin((dt - 0.22) / 0.16 * Math.PI);
      if (c.mudo) fecha = 0.82 + Math.sin(t * 1.2) * 0.08;
      let esc = 1;
      if (!c.mudo) {
        if (forma === 3) esc += batida * 0.18 * (0.5 + n) * (muitos ? 0.5 + 0.5 * Math.sin(i * 2.3 + fase * Math.PI) : 1);
        else if (forma === 2) esc += batida * 0.07 * n;
        esc += p.pulo;
        if (p.gritar > 0.5) fecha = Math.min(fecha, 0);
      }
      p.olhos.push([Math.min(1, fecha), esc]);
    });

    // bocas: vozes cantam com o volume; ritmo abre no tempo; grave no meio-compasso; efeitos tagarelam
    rig.bocas.forEach((b, i) => {
      let A;
      switch (c.tipo) {
        case 'vozes': A = Math.min(1, n * 1.5) * (0.75 + 0.25 * Math.sin(t * 22 + i)); break;
        case 'ritmo': A = batida * (0.25 + n * 0.8); break;
        case 'grave': A = meia * (0.3 + n * 0.7); break;
        case 'melodia': A = Math.min(1, n * 1.1) * (0.5 + 0.5 * Math.abs(Math.sin(fase * Math.PI * 0.5))); break;
        case 'efeitos': A = Math.max(0, Math.sin(t * 19 + i * 2)) * n * 0.9 + contra * 0.2; break;
        default: A = Math.min(1, n * 1.2) * (0.6 + 0.4 * Math.sin(t * 9 + i));
      }
      if (rig.bocas.length === 2) A *= 0.25 + 0.75 * Math.max(0, Math.sin(fase * Math.PI / 2 + i * Math.PI)); // dueto alternado
      A = Math.max(A, p.gritar);
      if (c.mudo) A = 0;
      p.bocas.push(Math.min(1, A));
    });

    // partes do corpo
    (rig.partes || []).forEach((e, i) => {
      const forca = (e.a ?? 1) * (c.mudo ? 0.15 : 1);
      let v = 0;
      const tipo = TIPO_PARTE[e.t] ?? 0;
      if (tipo === 0) v = forca * (0.025 + 0.045 * n + 0.015 * forma) * (1 + p.derrete);
      else if (tipo === 1) {
        const lado = e.x < 0.5 ? -1 : 1;
        v = c.tipo === 'ritmo'
          ? forca * lado * (0.12 + 0.45 * n) * (batida * 1.2 - 0.3) * (i % 2 ? 1 : -1)
          : forca * lado * (0.1 + 0.3 * n) * Math.sin(fase * Math.PI * (forma === 3 ? 1 : 0.5) + i * 1.7);
      } else if (tipo === 2) v = forca * (0.04 + 0.16 * n) * (c.tipo === 'grave' ? meia : batida);
      else v = forca * (0.12 + 0.3 * n) * (0.5 + 0.5 * Math.sin(fase * Math.PI * 2 + i));
      // ponto de encaixe: a borda da região que fica mais perto do centro da arte
      let px = e.x, py = e.y;
      if (tipo === 1 || tipo === 3) {
        const vx = 0.5 - e.x, vy = 0.55 - e.y, d = Math.hypot(vx / e.rx, vy / e.ry) || 1;
        px = e.x + vx / d * 0.85; py = e.y + vy / d * 0.85;
      }
      p.partes.push([e.x, e.y, e.rx, e.ry, tipo, v, px, py]);
    });
    return p;
  }

  const bufO = new Float32Array(MAX_OLHOS * 4), bufOP = new Float32Array(MAX_OLHOS * 2);
  const bufP = new Float32Array(MAX_PARTES * 4), bufPP = new Float32Array(MAX_PARTES * 4);
  const bufB = new Float32Array(8), bufBA = new Float32Array(2);

  return {
    canvas,
    // lista: [{c, im, chave, x, y, w, h, nivel, alfa, cinza, matiz, flash, sx, sy, dx, dy}]
    // depois(it, T): chamado logo após cada corpo, com a transformação usada (para o boneco desenhar por cima)
    desenhar(lista, W, H, DPR, t, fase, depois) {
      const cw = Math.round(W * DPR), ch = Math.round(H * DPR);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);
      gl.uniform2f(U.tela, W, H); gl.uniform1f(U.t, t);
      for (const it of lista) {
        const c = it.c;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        const rig = rigs[it.boneco ? 'b:' + it.chave : it.chave] || { olhos: [], bocas: [], partes: [] };
        c.tamPx = it.h;
        const a = animar(c, rig, t, fase, it.nivel);
        gl.bindTexture(gl.TEXTURE_2D, textura(it.chave, it.im));
        gl.uniform2f(U.pe, it.x, it.y); gl.uniform2f(U.tamI, it.w, it.h); gl.uniform1f(U.asp, it.w / it.h);
        gl.uniform2f(U.desl, a.dx + it.dx, a.dy + it.dy);
        gl.uniform3f(U.corpo, a.sx * it.sx, a.sy * it.sy, a.rot);
        gl.uniform1f(U.derrete, a.derrete); gl.uniform1f(U.wob, a.wob + it.wob);
        const no = Math.min(MAX_OLHOS, rig.olhos.length);
        for (let i = 0; i < no; i++) { bufO.set(rig.olhos[i], i * 4); bufOP.set(a.olhos[i], i * 2); }
        gl.uniform4fv(U.olhos, bufO); gl.uniform2fv(U.olhoP, bufOP); gl.uniform1f(U.nOlhos, no);
        const nb = Math.min(2, rig.bocas.length);
        for (let i = 0; i < nb; i++) { bufB.set(rig.bocas[i], i * 4); bufBA[i] = a.bocas[i]; }
        gl.uniform4fv(U.bocas, bufB); gl.uniform1fv(U.bocaA, bufBA); gl.uniform1f(U.nBocas, nb);
        const np = Math.min(MAX_PARTES, a.partes.length);
        for (let i = 0; i < np; i++) { const q = a.partes[i]; bufP.set(q.slice(0, 4), i * 4); bufPP.set([q[4], q[5], q[6], q[7]], i * 4); }
        gl.uniform4fv(U.partes, bufP); gl.uniform4fv(U.parteP, bufPP); gl.uniform1f(U.nPartes, np);
        gl.uniform1f(U.alfa, it.alfa); gl.uniform1f(U.cinza, it.cinza); gl.uniform1f(U.matiz, it.matiz);
        gl.uniform1f(U.flash, it.flash); gl.uniform1f(U.glitch, a.glitch);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        depois?.(it, { sx: a.sx * it.sx, sy: a.sy * it.sy, rot: a.rot, dx: a.dx + it.dx, dy: a.dy + it.dy, derrete: a.derrete, wob: a.wob + it.wob, loucura: a.loucura, lq: a.lq });
      }
    },
  };
}
