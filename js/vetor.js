// Criaturas 100% em vetor: o Tumbaloo (bateria) mora aqui; as outras espécies estão em criaturas.js.
import { SILENCIO, TINTA, TAU, lerp, clamp, suave, Mola, Mola2, Corda, traco, bola, olho, boca, braco, mao, particulas, bater } from './vetor-base.js?v=1';
import { criarCriaturas } from './criaturas.js?v=1';
export { Mola, SILENCIO } from './vetor-base.js?v=1';

// ---------------------------------------------------------------- espécies
// Coordenadas locais: x em unidades de altura (0 = centro), y de -1 (topo) a 0 (pés).
const ESPECIES = {
  tumbaloo: {
    inst: 'bateria', mao: 'tentaculo',
    formas: {
      1: { alt: 0.78, larg: 0.62, cor: '#ff9a4d', sombra: '#ef6a3a', tent: ['#ff8a5c'], nTent: 4, olhos: [[-0.13, -0.6, 0.085], [0.13, -0.6, 0.085]], boca: [0, -0.46, 0.15],
        bracos: [[-0.27, -0.4], [0.27, -0.4]] },
      2: { alt: 0.92, larg: 0.66, cor: 'iris', sombra: '#c98bd8', tent: ['#9ef0e8', '#f5a3e0', '#ffc28a', '#b8a3ff'], nTent: 6, olhos: [[-0.13, -0.62, 0.08], [0.13, -0.62, 0.08], [0, -0.8, 0.055]], boca: [0, -0.48, 0.15],
        bracos: [[-0.3, -0.42], [0.3, -0.42], [-0.24, -0.37], [0.24, -0.37]], antenas: true },
      3: { alt: 1.0, larg: 0.7, cor: 'galaxia', sombra: '#2a1a6e', tent: ['#2a1a6e', '#4a2290'], nTent: 6, olhos: [[-0.14, -0.66, 0.085], [0.14, -0.66, 0.085], [0, -0.84, 0.06]], boca: [0, -0.5, 0.16],
        bracos: [[-0.33, -0.44], [0.33, -0.44], [-0.26, -0.38], [0.26, -0.38], [-0.35, -0.5], [0.35, -0.5]], halo: true, brilho: '#7df9ff' },
    },
  },
};

// corpo de água-viva: domo com saia ondulada
function corpoAguaViva(g, L, F, st, t, h, o) {
  const Lr = F.larg / 2, topo = -F.alt, saia = -F.alt * 0.42;
  g.beginPath();
  g.moveTo(...L(-Lr, saia));
  g.bezierCurveTo(...L(-Lr * 1.08, topo * 0.95), ...L(-Lr * 0.5, topo * 1.04), ...L(0, topo));
  g.bezierCurveTo(...L(Lr * 0.5, topo * 1.04), ...L(Lr * 1.08, topo * 0.95), ...L(Lr, saia));
  const nb = 5;
  for (let k = nb; k >= 1; k--) {
    const x1 = -Lr + k * (2 * Lr / nb), x0 = x1 - 2 * Lr / nb;
    g.quadraticCurveTo(...L((x0 + x1) / 2, saia + F.alt * 0.09 + Math.sin(t * 3 + k) * 0.008), ...L(x0, saia));
  }
  g.closePath();
  let fill = F.cor;
  const [cx, cy] = L(0, topo * 0.6);
  if (F.cor === 'iris') { fill = g.createLinearGradient(...L(-Lr, topo), ...L(Lr, saia)); fill.addColorStop(0, '#9ef0e8'); fill.addColorStop(0.5, '#ffc8a8'); fill.addColorStop(1, '#f5a3e0'); }
  if (F.cor === 'galaxia') { fill = g.createRadialGradient(cx, cy, 0, cx, cy, h * 0.42); fill.addColorStop(0, '#ff9ae6'); fill.addColorStop(0.3, '#7a33c8'); fill.addColorStop(1, '#120d40'); }
  g.save(); if (F.brilho) { g.shadowColor = F.brilho; g.shadowBlur = h * (0.08 + st.pulso * 0.08); }
  g.fillStyle = fill; g.fill(); g.restore();
  g.lineWidth = o * 1.7; g.strokeStyle = TINTA; g.lineJoin = 'round'; g.stroke();
  g.save(); g.clip();
  // faixa de sombra na saia
  g.globalAlpha = 0.4; bola(g, ...L(0, saia + F.alt * 0.04), h * Lr * 1.15, h * 0.07, F.sombra, 0);
  if (F.cor === 'iris') { g.globalAlpha = 0.45; for (let k = 0; k < 7; k++) { g.strokeStyle = ['#fff', '#ffd23f', '#19e3ff', '#ff6fd8'][k % 4]; g.lineWidth = o * 1.2; const [a, b] = L(-0.22 + k * 0.075, topo * (0.72 - (k % 3) * 0.1)); g.beginPath(); g.arc(a, b, h * 0.025, t * 1.5 + k, t * 1.5 + k + 3.5); g.stroke(); } }
  if (F.cor === 'galaxia') {
    // galáxia girando dentro do domo
    g.globalAlpha = 0.9; g.translate(cx, cy); g.rotate(t * 0.6); g.scale(1, 0.55);
    for (let br = 0; br < 2; br++) for (let i = 0; i < 60; i++) {
      const k = i / 60, a = k * 5 + br * Math.PI, r = k * h * 0.28;
      g.fillStyle = i % 3 ? '#ffd6f8' : '#9fe8ff'; g.globalAlpha = 0.85 * (1 - k * 0.7);
      g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, h * (0.012 - k * 0.008), 0, TAU); g.fill();
    }
    g.setTransform(g.getTransform());
  }
  g.restore();
  g.save(); g.globalAlpha = 0.55; bola(g, ...L(-Lr * 0.45, topo * 0.82), h * 0.08, h * 0.04, '#fff', 0, -0.5 + st.rot); g.restore();
}

// ---------------------------------------------------------------- bateria
function criarBateria() {
  const m = () => new Mola(0, 420, 16);
  return { caixa: m(), surdo: m(), tom: m(), bumbo: m(), prato: new Mola(0, 120, 4), chimbal: m(), crash2: new Mola(0, 120, 4), ultimo: {} };
}
function pecasBateria(f, x, y, s) {
  const P = {
    bumbo: [x, y - s * 0.21], caixa: [x + s * 0.33, y - s * 0.34], chimbal: [x - s * 0.52, y - s * 0.46], prato: [x + s * 0.62, y - s * 0.6],
    surdo: [x - s * 0.32, y - s * 0.3], tom: [x + s * 0.5, y - s * 0.44], crash2: [x - s * 0.68, y - s * 0.66],
  };
  return P;
}
function desenharBateria(g, B, f, x, y, s, o, cor, cor2, t, fx) {
  const P = pecasBateria(f, x, y, s);
  const cosmo = f === 3;
  const casco = cosmo ? 'rgba(120,60,220,0.55)' : cor, pele = cosmo ? 'rgba(200,240,255,0.85)' : '#fff6e6';
  const pe = (px, topo) => { g.strokeStyle = TINTA; g.lineWidth = o * 1.2; g.beginPath(); g.moveTo(px, topo); g.lineTo(px, y); g.moveTo(px - s * 0.07, y); g.lineTo(px, y - s * 0.08); g.lineTo(px + s * 0.07, y); g.stroke(); };
  const prato = (p, mola, r, c1) => {
    if (!cosmo) pe(p[0], p[1]);
    g.save(); g.translate(p[0], p[1] + (cosmo ? Math.sin(t * 1.7 + p[0]) * s * 0.02 : 0)); g.rotate(-0.22 + mola.x * 0.5);
    if (cosmo) { g.shadowColor = '#ffe98a'; g.shadowBlur = s * 0.06 * (1 + Math.abs(mola.v) * 0.2); }
    bola(g, 0, 0, s * r, s * 0.032, c1, o); g.shadowBlur = 0;
    bola(g, 0, -s * 0.01, s * 0.03, s * 0.012, '#c9a030', o * 0.6);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = o * 0.6; g.beginPath(); g.ellipse(0, 0, s * r * 0.6, s * 0.016, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
    g.restore();
  };
  const tambor = (p, mola, r, alt) => {
    const d = mola.x * s * 0.03;
    g.save(); if (cosmo) { g.shadowColor = cor2; g.shadowBlur = s * 0.05; }
    g.fillStyle = casco; g.beginPath(); g.rect(p[0] - s * r, p[1], s * r * 2, s * alt); g.fill(); g.restore();
    g.lineWidth = o; g.strokeStyle = TINTA; g.beginPath(); g.moveTo(p[0] - s * r, p[1]); g.lineTo(p[0] - s * r, p[1] + s * alt); g.moveTo(p[0] + s * r, p[1]); g.lineTo(p[0] + s * r, p[1] + s * alt); g.stroke();
    bola(g, p[0], p[1] + s * alt, s * r, s * 0.035, casco, o);
    g.fillStyle = casco; g.fillRect(p[0] - s * r + o / 2, p[1], s * r * 2 - o, s * alt);
    // aros
    g.strokeStyle = cosmo ? '#9fe8ff' : '#e8e2f0'; g.lineWidth = o * 0.8;
    for (let i = 1; i < 4; i++) { const xx = p[0] - s * r + i * s * r / 2; g.beginPath(); g.moveTo(xx, p[1]); g.lineTo(xx, p[1] + s * alt); g.stroke(); }
    bola(g, p[0], p[1] + d * 0.4, s * r, s * 0.036 * (1 - mola.x * 0.3), pele, o);
    if (mola.x > 0.15) { g.save(); g.globalAlpha = clamp(mola.x); bola(g, p[0], p[1] + d * 0.4, s * r * 0.5, s * 0.016, cosmo ? '#fff' : cor2, 0); g.restore(); }
  };
  // fundo: pratos e chimbal
  prato(P.prato, B.prato, 0.17, '#f7d774');
  if (f >= 2) prato(P.crash2, B.crash2, 0.14, '#f2c14e');
  if (!cosmo) pe(P.chimbal[0], P.chimbal[1]);
  const ab = B.chimbal.x * s * 0.02;
  bola(g, P.chimbal[0], P.chimbal[1] + s * 0.012 + ab, s * 0.14, s * 0.026, '#f2c14e', o);
  bola(g, P.chimbal[0], P.chimbal[1] - s * 0.014 - ab, s * 0.14, s * 0.026, '#f7d774', o);
  if (f >= 2) tambor(P.tom, B.tom, 0.1, 0.09);
  tambor(P.surdo, B.surdo, 0.13, 0.16);
  tambor(P.caixa, B.caixa, 0.12, 0.08);
  // bumbo de frente
  const kb = 1 + B.bumbo.x * 0.08;
  g.save(); if (cosmo) { g.shadowColor = cor2; g.shadowBlur = s * 0.1 * (1 + B.bumbo.x); }
  bola(g, P.bumbo[0], P.bumbo[1], s * 0.23 * kb, s * 0.21 * kb, casco, o * 1.3); g.restore();
  bola(g, P.bumbo[0], P.bumbo[1], s * 0.18 * kb, s * 0.165 * kb, pele, o);
  g.fillStyle = cosmo ? '#7a33c8' : cor; g.font = `900 ${s * 0.075 * kb}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('MB', P.bumbo[0], P.bumbo[1]);
  return P;
}

// baqueta com rastro (smear) quando desce rápido
function baqueta(g, H, ang, comp, o, rastro, cosmo) {
  const x2 = H[0] + Math.cos(ang) * comp, y2 = H[1] + Math.sin(ang) * comp;
  if (rastro && rastro.length > 1) {
    g.save();
    for (let i = 0; i < rastro.length - 1; i++) {
      g.globalAlpha = 0.12 * (i + 1) / rastro.length; g.strokeStyle = cosmo ? '#9fe8ff' : '#fff1d6'; g.lineWidth = comp * 0.08;
      g.beginPath(); g.moveTo(...rastro[i][0]); g.lineTo(...rastro[i][1]); g.stroke();
    }
    g.restore();
  }
  const x0 = H[0] - Math.cos(ang) * comp * 0.15, y0 = H[1] - Math.sin(ang) * comp * 0.15;
  traco(g, [[x0, y0], [x2, y2]], comp * 0.085, comp * 0.06, cosmo ? '#c9f6ff' : '#f3d29b', o * 0.7);
  bola(g, x2, y2, comp * 0.05, comp * 0.05, cosmo ? '#fff' : '#fff1d6', o * 0.7);
  return [[x0, y0], [x2, y2]];
}

// ---------------------------------------------------------------- criatura
export function criarVetor() {
  const outras = criarCriaturas();
  const estados = new WeakMap();

  function estado(c, F) {
    let s = estados.get(c);
    if (!s || s.forma !== c.forma) {
      const novo = {
        forma: c.forma, sy: new Mola(1, 260, 11), sx: new Mola(1, 260, 11), rot: new Mola(0, 90, 8), dy: new Mola(0, 200, 13), dx: new Mola(0, 120, 10),
        olhar: new Mola2(0, 0, 60, 10), sobr: new Mola(0.1, 140, 9), ergue: new Mola(0, 140, 9), boca: new Mola(0, 300, 18),
        tent: [], maos: [], cot: [], ang: [], rastro: [], bat: criarBateria(), ult: {}, fx: s?.fx || particulas(),
        pisca: 0, prox: 0.8, dup: false, trocaOlhar: 0, alvoOlhar: [0, 0], pulso: 0, mutou: 0, louca: null, comp: -1,
      };
      if (s) { novo.mutou = 1; novo.sy.x = 0.6; novo.sx.x = 1.35; } // pulo de mutação: começa amassado e estoura
      s = novo; estados.set(c, s);
    }
    return s;
  }

  // ex = {an, tl, fase, t, dt, cor, cor2, nivel}
  function desenhar(g, c, x, y, h, ex) {
    const E = ESPECIES[c.id]; if (!E) return outras.desenhar(g, c, x, y, h, ex);
    const F = E.formas[c.forma], s = estado(c, F);
    const { tl, t, fase } = ex, an = ex.an || SILENCIO, dt = Math.min(1 / 30, ex.dt || 1 / 60);
    const o = Math.max(1.5, h * 0.012);
    const S = h * 0.8 * (ex.inst || 1); // tamanho do instrumento

    // ----- golpes desta volta (detecta golpe novo para disparar o impacto)
    const hh = bater(an, tl, e => e.banda === 2), sn = bater(an, tl, e => e.banda === 1), kk = bater(an, tl, e => e.banda === 0, 0.06, 0.12);
    const cr = bater(an, tl, e => e.banda === 2 && e.f > 0.85);
    const tm = bater(an, tl, e => e.banda === 1 && e.b > 0.55);
    const novo = (nome, b) => { if (b.antes && b.ts < 0.05 && s.ult[nome] !== b.antes.t) { s.ult[nome] = b.antes.t; return b.antes.f || 0.6; } return 0; };
    const P = pecasBateria(c.forma, x, y, S);
    let k;
    if ((k = novo('kk', kk))) { s.bat.bumbo.chute(9 * k); s.sy.chute(-1.6 * k); s.sx.chute(1.1 * k); s.dy.chute(h * 0.4 * k); s.fx.anel(P.bumbo[0], P.bumbo[1], ex.cor2, S * 0.2, h, 0.95); s.pulso = 1; }
    if ((k = novo('sn', sn))) { s.bat.caixa.chute(14 * k); s.rot.chute(0.8 * k); if (k > 0.8) s.fx.faisca(P.caixa[0], P.caixa[1], '#fff3c0', 3, k, h); }
    if ((k = novo('hh', hh))) { s.bat.chimbal.chute(10 * k); s.rot.chute(-0.35 * k); }
    if ((k = novo('cr', cr))) { s.bat.prato.chute(5 * k); s.bat.crash2.chute(-4 * k); s.fx.faisca(P.prato[0], P.prato[1], '#ffe98a', 5, k, h); s.ergue.chute(6); if (c.forma === 3) s.fx.anel(P.prato[0], P.prato[1], '#ffe98a', S * 0.12, h, 0.3); }
    if (c.forma >= 2 && (k = novo('tm', tm))) { s.bat.tom.chute(12 * k); }
    for (const m of Object.values(s.bat)) if (m instanceof Mola) m.passo(dt);
    s.pulso *= Math.exp(-dt * 6);

    // ----- corpo: balanço no tempo, antecipação antes do bumbo, molas
    const batida = fase % 1;
    s.dy.alvo = -Math.sin(Math.min(1, batida) * Math.PI) * h * 0.025 + (kk.tn < 0.08 ? -h * 0.02 * (1 - kk.tn / 0.08) : 0);
    s.rot.alvo = Math.sin(fase * Math.PI / 2) * 0.05;
    s.sy.alvo = 1 + (kk.tn < 0.1 ? 0.04 * (1 - kk.tn / 0.1) : 0); s.sx.alvo = 1;
    // loucuras por compasso
    const comp = Math.floor(fase / 4);
    if (comp !== s.comp) {
      s.comp = comp;
      if (!s.louca && Math.random() < [0.15, 0.3, 0.45][c.forma - 1]) s.louca = { tipo: ['salto', 'pirueta', 'grito', 'virada', 'giro-baqueta'][Math.floor(Math.random() * 5)], ini: comp * 4, dur: 2 };
    }
    let festa = 0, giro = 0;
    if (s.louca) {
      const q = (fase - s.louca.ini) / s.louca.dur;
      if (q < 0 || q >= 1) s.louca = null;
      else {
        const sn2 = Math.sin(Math.PI * q);
        switch (s.louca.tipo) {
          case 'salto': s.dy.alvo -= sn2 * h * 0.3; festa = sn2; break;
          case 'pirueta': s.rot.alvo += suave(q) * TAU; break;
          case 'grito': s.sy.alvo += sn2 * 0.12; s.sx.alvo -= sn2 * 0.05; break;
          case 'virada': s.rot.alvo += Math.sin(q * TAU * 2) * 0.12; break;
          case 'giro-baqueta': giro = q; break;
        }
      }
    }
    const sx = s.sx.passo(dt), sy = s.sy.passo(dt), rot = s.rot.passo(dt), dy = s.dy.passo(dt), dx = s.dx.passo(dt);
    const cr0 = Math.cos(rot), sr0 = Math.sin(rot);
    const L = (u, v) => { const X = u * h * sx, Y = v * h * sy; return [X * cr0 - Y * sr0 + x + dx, X * sr0 + Y * cr0 + y + dy]; };

    // ----- tentáculos (cordas) atrás do corpo
    const nT = F.nTent, saiaY = -F.alt * 0.4;
    for (let i = 0; i < nT; i++) {
      if (!s.tent[i]) s.tent[i] = new Corda(9);
      const u = (i / (nT - 1) - 0.5) * F.larg * 0.75;
      const raiz = L(u, saiaY);
      const dir = [Math.sin(rot) * -1 + u * 0.8, Math.cos(rot)]; const dd = Math.hypot(...dir); dir[0] /= dd; dir[1] /= dd;
      const comp0 = (F.alt * 0.42 - Math.abs(u) * 0.12) * h;
      s.tent[i].passo(dt, raiz, dir, comp0 / 8, 0.22, h * 6, 0.35, t, i * 1.7);
      const pts = s.tent[i].p;
      traco(g, pts, h * 0.085, h * 0.03, F.tent[i % F.tent.length], o);
      if (c.forma === 3 && Math.random() < 0.06) s.fx.estrela(...pts[8], '#cfefff', h);
    }

    // ----- bateria (na frente do corpo? atrás dos braços): corpo primeiro, depois bateria, depois braços
    if (F.halo) {
      g.save(); g.strokeStyle = '#ffe98a'; g.lineWidth = o * 2; g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.06;
      const [hx, hy] = L(0, -F.alt - 0.08); g.beginPath(); g.ellipse(hx, hy + Math.sin(t * 2) * h * 0.01, h * 0.22, h * 0.05, rot, 0, TAU); g.stroke(); g.restore();
    }
    corpoAguaViva(g, L, F, { pulso: s.pulso, rot }, t, h, o);
    if (F.antenas) for (const l of [-1, 1]) {
      const b0 = L(l * 0.12, -F.alt * 0.97), pts = [b0];
      for (let i = 1; i <= 5; i++) { const k2 = i / 5; pts.push(L(l * (0.12 + k2 * 0.08) + Math.sin(t * 3 + i + l) * 0.015 * k2, -F.alt - k2 * 0.16)); }
      traco(g, pts, h * 0.025, h * 0.018, '#b8a3ff', o * 0.8);
      bola(g, ...pts[5], h * 0.035, h * 0.035, '#ffd23f', o);
    }

    // ----- rosto
    if (t > s.prox || t < s.pisca) { s.pisca = t; s.dup = Math.random() < 0.25; s.prox = t + 1.3 + Math.random() * 3; }
    const dtp = t - s.pisca;
    let fecha = dtp >= 0 && dtp < 0.14 ? Math.sin(dtp / 0.14 * Math.PI) : 0;
    if (s.dup && dtp > 0.19 && dtp < 0.33) fecha = Math.sin((dtp - 0.19) / 0.14 * Math.PI);
    // olha para a peça que vai bater em seguida (ou para a plateia de vez em quando)
    const proxPeca = sn.tn < hh.tn ? P.caixa : P.chimbal;
    const [ox, oy] = L(0, -F.alt * 0.62);
    if (t > s.trocaOlhar) { s.trocaOlhar = t + 1.2 + Math.random() * 2.5; s.plateia = Math.random() < 0.3; }
    const alvo = s.plateia ? [0, -0.1] : [clamp((proxPeca[0] - ox) / (h * 0.4), -1, 1), clamp((proxPeca[1] - oy) / (h * 0.4), -1, 1)];
    s.olhar.alvo(...alvo); const ol = s.olhar.passo(dt);
    const denso = 1 - Math.min(hh.up, sn.up);
    s.sobr.alvo = s.louca?.tipo === 'grito' ? -0.5 : denso > 0.6 ? 0.45 : 0.05; s.ergue.alvo = s.louca?.tipo === 'grito' ? 1 : 0;
    const sobr = s.sobr.passo(dt), ergue = clamp(s.ergue.passo(dt), -0.3, 1.5);
    const feliz = festa > 0.3 || s.louca?.tipo === 'pirueta';
    const pele = F.cor === 'iris' ? '#ffc8a8' : F.cor === 'galaxia' ? '#3a2a8a' : F.cor;
    const espanto = s.mutou > 0.3;
    F.olhos.forEach((e, i) => {
      const [ex2, ey2] = L(e[0], e[1]);
      const R = e[2] * h * sx;
      const piscaK = i === 2 ? clamp(fecha + Math.sin(t * 1.3) * 0.1) : fecha;
      olho(g, ex2, ey2, R, { fecha: espanto ? 0 : piscaK, olhar: ol, esc: 1 + (espanto ? 0.3 : 0) + (c.forma === 3 ? s.pulso * 0.12 : 0), feliz: feliz && i < 2 ? 1 : 0, sobr: i < 2 ? sobr : null, ergue, lado: e[0] < 0 ? 1 : -1, brilho: F.brilho, estica: -sy + 1 }, o, pele);
    });
    // boca: sorri; língua de concentração nas viradas; "O" no prato; grito na loucura
    s.boca.alvo = s.louca?.tipo === 'grito' ? 1 : cr.ts < 0.25 ? 0.55 : feliz ? 0.45 : 0;
    const ab = clamp(s.boca.passo(dt));
    const [bx, by] = L(F.boca[0], F.boca[1]);
    boca(g, bx, by, F.boca[2] * h, { abre: ab, largo: cr.ts < 0.25 ? 0.55 : 1, sorriso: feliz ? 0.9 : 0.5, lingua: denso > 0.7 ? 1 : 0 }, o);

    // ----- bateria e braços
    desenharBateria(g, s.bat, c.forma, x, y, S, o, ex.cor, ex.cor2, t, s.fx);
    const nB = F.bracos.length;
    // quem bate onde: 0 chimbal, 1 caixa/prato, 2 surdo, 3 crash2/tom, 4 tom, 5 prato
    const usaPrato = cr.ts < 0.22 || cr.tn < 0.1;
    const papeis = [
      [P.chimbal, hh, -1], [usaPrato && nB < 6 ? P.prato : P.caixa, usaPrato && nB < 6 ? cr : sn, 1],
      [P.surdo, bater(an, tl, e => e.banda === 0 && e.f > 0.5), -1], [P.tom, tm, 1],
      [P.crash2, bater(an, tl, e => e.banda === 2 && e.b > 0.6), -1], [P.prato, cr, 1],
    ];
    for (let i = 0; i < nB; i++) {
      const [alvoP, b, lado] = papeis[i];
      const Sh = L(...F.bracos[i]);
      // mão: perto da peça, levantada conforme o golpe; a baqueta aponta para a pele
      const lift = S * 0.24 * b.up;
      let Hx = alvoP[0] - lado * S * 0.13 + lado * S * 0.04 * b.up, Hy = alvoP[1] - S * 0.05 - lift;
      if (festa > 0) { Hx = lerp(Hx, Sh[0] + lado * h * 0.25, festa); Hy = lerp(Hy, Sh[1] - h * 0.4, festa); }
      if (!s.maos[i]) { s.maos[i] = new Mola2(Hx, Hy, 520, 24); s.cot[i] = new Mola2(Sh[0], Sh[1], 140, 12); s.ang[i] = new Mola(0, 380, 15); s.rastro[i] = []; }
      s.maos[i].alvo(Hx, Hy);
      let H = s.maos[i].passo(dt);
      if (H[1] > alvoP[1] - S * 0.04) H = [H[0], alvoP[1] - S * 0.04]; // não atravessa o tambor
      // cotovelo: fora e abaixo do meio, com atraso de mola (o braço "segue" a mão)
      const dd = Math.hypot(H[0] - Sh[0], H[1] - Sh[1]), comp = h * 0.5;
      const dobra = Math.sqrt(Math.max(0, comp * comp - dd * dd)) * 0.55;
      s.cot[i].alvo((Sh[0] + H[0]) / 2 + lado * dobra, (Sh[1] + H[1]) / 2 + dobra * 0.5);
      const C = s.cot[i].passo(dt);
      // ângulo da baqueta: para a pele quando baixa, para trás quando levanta (chicote)
      const alvoAng = Math.atan2(alvoP[1] - H[1], alvoP[0] - H[0]) - lado * (0.5 * b.up);
      const giroB = giro > 0 && i < 2 ? suave(giro) * TAU * 2 * lado : 0;
      s.ang[i].alvo = alvoAng + giroB;
      const ang = s.ang[i].passo(dt);
      braco(g, Sh, C, H, h * 0.06, pele === '#3a2a8a' ? '#4a2290' : (F.tent[0] || pele), o, E.mao);
      const seg = baqueta(g, H, ang, S * 0.2, o, s.rastro[i], c.forma === 3);
      s.rastro[i].push(seg); if (s.rastro[i].length > 4) s.rastro[i].shift();
      mao(g, H, ang, h * 0.06, F.tent[0] || pele, o, E.mao);
    }
    s.mutou = Math.max(0, s.mutou - dt * 1.5);
    s.fx.passo(dt); s.fx.desenhar(g);
    return true;
  }
  return { desenhar, tem: id => !!ESPECIES[id] || outras.tem(id) };
}
