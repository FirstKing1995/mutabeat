// As outras 11 espécies em vetor, no mesmo jeito do Tumbaloo: molas, cordas, antecipação e impacto.
// Cada espécie tem corpo próprio (3 formas que evoluem) e um instrumento que ela toca de verdade:
// a análise do loop diz quando vem cada golpe, a altura da nota (brilho) e o volume (envelope).
import { valor } from './analise.js?v=1';
import { TINTA, TAU, lerp, clamp, suave, Mola, Mola2, Corda, traco, bola, olho, boca, braco, mao, particulas, bater } from './vetor-base.js?v=1';

const perto = (alvo, atual) => atual + Math.atan2(Math.sin(alvo - atual), Math.cos(alvo - atual));
const hsl = (h, s = 90, l = 65) => `hsl(${h},${s}%,${l}%)`;

// ---------------------------------------------------------------- análise de reserva (lendárias sem loop analisado)
let FALSA = null;
function anFalsa() {
  if (FALSA) return FALSA;
  const nq = 800, env = new Float32Array(nq), baixo = new Float32Array(nq), medio = new Float32Array(nq), alto = new Float32Array(nq), brilho = new Float32Array(nq);
  for (let q = 0; q < nq; q++) {
    const t = q / 100, b = (t * 2) % 1;
    env[q] = 0.35 + 0.55 * Math.exp(-b * 4); baixo[q] = Math.exp(-((t * 2) % 2) * 3); medio[q] = 0.4 + 0.4 * Math.sin(t * 3.1) ** 2; alto[q] = Math.exp(-((t * 4) % 1) * 6);
    brilho[q] = 0.5 + 0.4 * Math.sin(t * 0.8 * Math.PI);
  }
  const golpes = [];
  for (let i = 0; i < 16; i++) { golpes.push({ t: i * 0.5, banda: i % 2 ? 1 : 0, f: 0.8, b: brilho[i * 50] }); golpes.push({ t: i * 0.5 + 0.25, banda: 2, f: 0.6, b: brilho[i * 50 + 25] }); }
  return (FALSA = { nq, dur: 8, env, baixo, medio, alto, brilho, golpes });
}

// ---------------------------------------------------------------- formas e pintura
function curva(g, P) { // curva fechada que passa por todos os pontos (Catmull-Rom)
  const n = P.length; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  g.closePath();
}
function estrelas(g, cx, cy, r, t, h, n = 28) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + t * 0.25, d = r * Math.sqrt((i * 0.618) % 1), tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
    g.globalAlpha = 0.35 + tw * 0.65; g.fillStyle = i % 3 ? '#ffe9ff' : '#9fe8ff';
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, h * (0.005 + tw * 0.006), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
}
// preenche o caminho: cor lisa, {lin:[...]} (degradê de cima para baixo) ou {cosmo:[...]} (nebulosa com estrelas)
function pintar(ctx, caminho, cor, op = {}) {
  const { g, h, o, s, t } = ctx;
  const [cx, cy] = op.centro || ctx.L(0, -ctx.F.alt * 0.55), r = op.raio || h * ctx.F.alt * 0.6;
  let fill = cor;
  if (cor && cor.lin) { const a = op.de || [cx, cy - r], b = op.ate || [cx, cy + r]; fill = g.createLinearGradient(a[0], a[1], b[0], b[1]); cor.lin.forEach((c, i) => fill.addColorStop(i / (cor.lin.length - 1), c)); }
  if (cor && cor.cosmo) { fill = g.createRadialGradient(cx, cy - r * 0.25, 0, cx, cy, r * 1.15); cor.cosmo.forEach((c, i) => fill.addColorStop(i / (cor.cosmo.length - 1), c)); }
  caminho();
  g.save();
  if (op.brilho) { g.shadowColor = op.brilho; g.shadowBlur = h * (0.06 + s.pulso * 0.08); }
  if (op.alfa != null) g.globalAlpha = op.alfa;
  g.fillStyle = fill; g.fill(); g.restore();
  if ((cor && cor.cosmo) || op.dentro) {
    g.save(); g.clip();
    if (cor && cor.cosmo) estrelas(g, cx, cy, r, t, h);
    if (op.dentro) op.dentro();
    g.restore(); caminho();
  }
  if (o && op.traco !== 0) { g.lineWidth = o * (op.traco || 1.6); g.strokeStyle = TINTA; g.lineJoin = 'round'; g.stroke(); }
}
function oval(ctx, u, v, ru, rv, cor, op = {}) {
  const { g, h, sx, sy, rot } = ctx; const [x, y] = ctx.L(u, v);
  const rx = Math.max(0.5, ru * h * sx), ry = Math.max(0.5, rv * h * sy);
  pintar(ctx, () => { g.beginPath(); g.ellipse(x, y, rx, ry, rot + (op.rot || 0), 0, TAU); }, cor, { centro: [x, y], raio: Math.max(rx, ry), ...op });
  return [x, y];
}
function formaL(ctx, pts, cor, op = {}) { const P = pts.map(p => ctx.L(p[0], p[1])); pintar(ctx, () => curva(ctx.g, P), cor, op); return P; }
function reflexo(ctx, u, v, ru, rv, a = 0.5) { const { g } = ctx; g.save(); g.globalAlpha = a; const [x, y] = ctx.L(u, v); bola(g, x, y, ru * ctx.h, rv * ctx.h, '#fff', 0, -0.5 + ctx.rot); g.restore(); }
// antena com ponta: enverga para trás quando o corpo mexe (follow-through)
function antena(ctx, u, v, du, dv, cor, ponta, larg = 0.022) {
  const { s, h, o, g, L, t } = ctx;
  const ver = -(s.rot.v * 0.05 + s.dx.v / h * 0.25), vy = s.dy.v / h * 0.12;
  const pts = []; for (let i = 0; i <= 5; i++) { const k = i / 5; pts.push(L(u + du * k + ver * k * k + Math.sin(t * 3 + u * 9) * 0.012 * k, v + dv * k + vy * k * k)); }
  traco(g, pts, h * larg, h * larg * 0.7, cor, o * 0.8);
  if (ponta) { g.save(); if (ctx.F.brilho) { g.shadowColor = ctx.F.brilho; g.shadowBlur = h * 0.04; } bola(g, ...pts[5], h * 0.03, h * 0.03, ponta, o); g.restore(); }
  return pts[5];
}
// pezinho que marca o tempo (um de cada vez)
function pe(ctx, u, cor, lado, r = 0.06) {
  const b = (ctx.fase + (lado > 0 ? 0.5 : 0)) % 2, lev = b < 0.5 ? Math.sin(b / 0.5 * Math.PI) * 0.025 : 0;
  oval(ctx, u, -0.025 - lev, r, r * 0.5, cor, { traco: 1.2 });
}
function asa(ctx, lado, u, v, ru, rv, cor, ang, op = {}) {
  const { g, h, L } = ctx; const [x, y] = L(u, v);
  g.save(); g.translate(x, y); g.rotate(ctx.rot + lado * ang); g.scale(lado, 1);
  const P = [[0, 0], [ru * h * 0.55, -rv * h * 0.95], [ru * h * 1.05, -rv * h * 0.75], [ru * h * 0.95, rv * h * 0.05], [ru * h * 0.4, rv * h * 0.25]];
  pintar({ ...ctx, L: (a, b) => [a, b] }, () => curva(g, P), cor, { centro: [ru * h * 0.5, -rv * h * 0.4], raio: ru * h, alfa: op.alfa, brilho: op.brilho, dentro: op.dentro ? () => op.dentro(g, ru * h, rv * h) : null });
  g.restore();
}

// ---------------------------------------------------------------- mãos
function maoDe(g, H, ang, L, cor, o, tipo, abre = 0.4) {
  if (tipo === 'tentaculo' || !tipo) return mao(g, H, ang, L, cor, o, tipo === 'tentaculo' ? 'tentaculo' : 'luva');
  g.save(); g.translate(H[0], H[1]); g.rotate(ang);
  if (tipo === 'garra') {
    for (const l of [-1, 1]) { g.save(); g.rotate(l * (0.2 + abre * 0.6)); traco(g, [[0, 0], [L * 0.6, l * L * 0.16], [L * 1.05, l * L * 0.02]], L * 0.55, L * 0.12, cor, o * 0.9); g.restore(); }
    bola(g, 0, 0, L * 0.42, L * 0.42, cor, o);
  } else if (tipo === 'folha') {
    g.beginPath(); g.moveTo(-L * 0.2, 0); g.quadraticCurveTo(L * 0.7, -L * 0.85, L * 1.6, 0); g.quadraticCurveTo(L * 0.7, L * 0.85, -L * 0.2, 0);
    g.fillStyle = cor; g.fill(); g.lineWidth = o; g.strokeStyle = TINTA; g.stroke();
    g.lineWidth = o * 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 1.3, 0); g.stroke();
  } else if (tipo === 'gosma') {
    bola(g, L * 0.1, 0, L * 0.62, L * 0.55, cor, o);
    bola(g, L * 0.2, L * 0.55, L * 0.14, L * 0.22, cor, o * 0.8);
    g.globalAlpha = 0.5; bola(g, -L * 0.1, -L * 0.2, L * 0.18, L * 0.1, '#fff', 0); g.globalAlpha = 1;
  } else if (tipo === 'fumaca') {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, L * 1.3); gr.addColorStop(0, 'rgba(255,250,220,0.9)'); gr.addColorStop(1, 'rgba(255,200,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, L * 1.3, 0, TAU); g.fill();
    bola(g, 0, 0, L * 0.62, L * 0.55, '#fff7d6', o * 0.8);
  } else if (tipo === 'pinca') {
    bola(g, 0, 0, L * 0.5, L * 0.5, '#c9d6e6', o);
    for (const l of [-1, 1]) { g.save(); g.rotate(l * (0.3 + abre * 0.5)); g.fillStyle = '#9fb4cc'; g.strokeStyle = TINTA; g.lineWidth = o * 0.8; g.beginPath(); g.rect(L * 0.3, -L * 0.12, L * 0.7, L * 0.24); g.fill(); g.stroke(); g.restore(); }
  }
  g.restore();
}

// ---------------------------------------------------------------- tambor genérico (pele que afunda)
function tamborV(g, x, y, r, alt, casco, pele, mola, o, cosmo, brilho) {
  const d = mola.x * r * 0.08;
  g.save(); if (cosmo) { g.shadowColor = brilho; g.shadowBlur = r * 0.5; }
  g.fillStyle = casco; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.82, y + alt); g.lineTo(x + r * 0.82, y + alt); g.lineTo(x + r, y); g.closePath(); g.fill(); g.restore();
  g.lineWidth = o; g.strokeStyle = TINTA; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.82, y + alt); g.lineTo(x + r * 0.82, y + alt); g.lineTo(x + r, y); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = o * 0.9;
  for (let i = 1; i < 4; i++) { const k = i / 4; g.beginPath(); g.moveTo(x - r + 2 * r * k, y); g.lineTo(x - r * 0.82 + 1.64 * r * k, y + alt); g.stroke(); }
  bola(g, x, y + d, r, r * 0.3 * (1 - mola.x * 0.25), pele, o);
  if (mola.x > 0.15) { g.save(); g.globalAlpha = clamp(mola.x); bola(g, x, y + d, r * 0.5, r * 0.13, '#fff', 0); g.restore(); }
}

// ---------------------------------------------------------------- instrumentos
// plano(ctx): calcula as peças e os alvos das mãos (ctx.alvos); desenhar(ctx): o instrumento (atrás das mãos)
const INST = {
  // bongôs + conga + cowbell: mãos espalmadas batem no tempo; a pele afunda e a garra estala
  bongos: {
    plano(ctx) {
      const { x, y, S, an, tl, s, h, F } = ctx;
      const I = s.i.bongo || (s.i.bongo = { a: new Mola(0, 420, 16), b: new Mola(0, 420, 16), c: new Mola(0, 420, 16), sino: new Mola(0, 160, 5) });
      const P = { a: [x - S * 0.17, y - S * 0.4], b: [x + S * 0.17, y - S * 0.43], c: [x + S * 0.56, y - S * 0.34], sino: [x - S * 0.55, y - S * 0.56] };
      const bA = bater(an, tl, e => e.banda === 1), bB = bater(an, tl, e => e.banda === 2), bC = bater(an, tl, e => e.banda === 0), bS = bater(an, tl, e => e.banda === 2 && e.f > 0.75);
      let k;
      if ((k = ctx.novo('a', bA))) { I.a.chute(12 * k); s.rot.chute(-0.5 * k); s.i.mand = 1; if (k > 0.85) ctx.fx.faisca(P.a[0], P.a[1], '#fff3c0', 2, k * 0.8, h); }
      if ((k = ctx.novo('b', bB))) { I.b.chute(12 * k); s.rot.chute(0.5 * k); s.i.mand = 1; }
      if ((k = ctx.novo('c', bC))) { I.c.chute(10 * k); s.sy.chute(-1.2 * k); s.sx.chute(0.8 * k); s.pulso = 1; if (F.brilho) ctx.fx.anel(P.c[0], P.c[1], ctx.cor2, S * 0.1, h, 0.35); }
      if (ctx.forma >= 2 && (k = ctx.novo('s', bS))) { I.sino.chute(6 * k); ctx.fx.estrela(P.sino[0], P.sino[1], '#ffe98a', h); }
      for (const m of Object.values(I)) m.passo(ctx.dt);
      const bate = (p, b, lado, w) => ({ x: p[0] - lado * S * 0.04, y: p[1] - S * 0.03 - S * w * b.up, ang: Math.PI / 2 - lado * 0.5 * b.up, abre: 0.6 - b.up * 0.4 });
      const nB = F.bracos.length;
      ctx.alvos = nB >= 4
        ? [bate(P.a, bA, -1, 0.2), bate(P.b, bB, 1, 0.2), { ...bate(P.sino, bS, -1, 0.15), item: baquetinha }, bate(P.c, bC, 1, 0.22)]
        : [bate(P.a, bA, -1, 0.22), bate(P.b, bB, 1, 0.22)];
      ctx.olharPara = bA.tn < bB.tn ? P.a : P.b;
      ctx.inst = { P, I };
    },
    desenhar(ctx) {
      const { g, S, o, forma, F } = ctx, { P, I } = ctx.inst, cosmo = forma === 3;
      const casco = cosmo ? 'rgba(60,140,255,0.6)' : '#c8743a', pele = cosmo ? 'rgba(220,255,250,0.9)' : '#f7e6c4';
      // suporte
      g.strokeStyle = TINTA; g.lineWidth = o * 1.3;
      if (!cosmo) { g.beginPath(); g.moveTo(ctx.x, P.a[1] + S * 0.12); g.lineTo(ctx.x, ctx.y); g.moveTo(ctx.x - S * 0.12, ctx.y); g.lineTo(ctx.x, ctx.y - S * 0.1); g.lineTo(ctx.x + S * 0.12, ctx.y); g.stroke(); }
      if (forma >= 2) {
        if (!cosmo) { g.beginPath(); g.moveTo(P.sino[0], P.sino[1]); g.lineTo(P.sino[0], ctx.y); g.stroke(); }
        g.save(); g.translate(P.sino[0], P.sino[1]); g.rotate(I.sino.x * 0.4);
        g.fillStyle = cosmo ? '#ffe98a' : '#d9d2c3'; g.beginPath(); g.moveTo(-S * 0.05, 0); g.lineTo(-S * 0.08, S * 0.11); g.lineTo(S * 0.08, S * 0.11); g.lineTo(S * 0.05, 0); g.closePath(); g.fill(); g.lineWidth = o; g.strokeStyle = TINTA; g.stroke();
        g.restore();
        tamborV(g, P.c[0], P.c[1], S * 0.11, S * 0.34, cosmo ? casco : '#a85a2c', pele, I.c, o, cosmo, F.brilho);
      }
      g.fillStyle = cosmo ? casco : '#7a3f1c'; g.fillRect(P.a[0], P.a[1] + S * 0.04, P.b[0] - P.a[0], S * 0.06); g.lineWidth = o; g.strokeStyle = TINTA; g.strokeRect(P.a[0], P.a[1] + S * 0.04, P.b[0] - P.a[0], S * 0.06);
      tamborV(g, P.a[0], P.a[1], S * 0.12, S * 0.14, casco, pele, I.a, o, cosmo, F.brilho);
      tamborV(g, P.b[0], P.b[1], S * 0.1, S * 0.12, casco, pele, I.b, o, cosmo, F.brilho);
    },
  },

  // contrabaixo pendurado no corpo: a mão do braço desliza pela nota, a outra belisca a corda no tempo do grave
  baixo: {
    plano(ctx) {
      const { an, tl, s, L, h, F } = ctx;
      const I = s.i.baixo || (s.i.baixo = { corda: new Mola(0, 900, 6), nota: new Mola(0.5, 60, 11), pop: new Mola(0, 300, 14) });
      const b0 = bater(an, tl, e => e.banda === 0, 0.07, 0.12), bP = bater(an, tl, e => e.banda === 1 && e.f > 0.7);
      let k;
      if ((k = ctx.novo('b0', b0))) { I.corda.chute(18 * k); I.nota.alvo = clamp(b0.antes.b * 1.4 - 0.15); s.sy.chute(-1 * k); s.sx.chute(0.7 * k); s.pulso = 1; s.i.cone = 1; }
      if (ctx.forma === 3 && (k = ctx.novo('bP', bP))) { I.pop.chute(10 * k); I.corda.chute(8 * k); }
      I.corda.passo(ctx.dt); const nota = I.nota.passo(ctx.dt); I.pop.passo(ctx.dt);
      const cb = F.baixo; // [corpo u, v, ponta u, v]
      const C = L(cb[0], cb[1]), T = L(cb[2], cb[3]);
      const ang = Math.atan2(T[1] - C[1], T[0] - C[0]);
      const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
      const comp = Math.hypot(T[0] - C[0], T[1] - C[1]);
      const pos = 0.42 + (1 - nota) * 0.4; // onde a mão aperta o braço
      const M = [C[0] + ux * comp * pos, C[1] + uy * comp * pos];
      const pl = 1 - b0.up;
      ctx.alvos = [
        { x: M[0] - nx * h * 0.02, y: M[1] - ny * h * 0.02 + Math.sin(ctx.t * 9) * h * 0.003, ang: ang + Math.PI / 2, fixo: true, abre: 0.3 },
        { x: C[0] + ux * h * 0.05 - nx * h * (0.02 + 0.05 * b0.up), y: C[1] + uy * h * 0.05 - ny * h * (0.02 + 0.05 * b0.up), ang: ang + Math.PI * 0.6 - pl * 0.3, fixo: true, abre: 0.2 },
      ];
      if (F.bracos.length >= 4) ctx.alvos.push(null, { x: C[0] + nx * h * 0.1, y: C[1] - h * 0.12 - I.pop.x * h * 0.05, ang: -Math.PI / 2 });
      ctx.olharPara = M;
      ctx.inst = { C, T, ang, ux, uy, nx, ny, comp, I };
    },
    desenhar(ctx) {
      const { g, h, o, forma, F, t } = ctx, { C, T, ang, ux, uy, nx, ny, comp, I } = ctx.inst;
      const cosmo = forma === 3, madeira = cosmo ? '#2a1a6e' : forma === 2 ? '#d43b6e' : '#e2553a';
      // corpo do baixo (duas curvas) girado na direção do braço
      g.save(); g.translate(C[0], C[1]); g.rotate(ang + Math.PI / 2);
      if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.08; }
      const r = h * 0.12; g.beginPath();
      g.moveTo(0, -r * 1.1); g.bezierCurveTo(r * 1.1, -r * 1.3, r * 1.2, -r * 0.1, r * 0.75, r * 0.15); g.bezierCurveTo(r * 1.35, r * 0.5, r * 1.1, r * 1.5, 0, r * 1.25);
      g.bezierCurveTo(-r * 1.1, r * 1.5, -r * 1.35, r * 0.5, -r * 0.75, r * 0.15); g.bezierCurveTo(-r * 1.2, -r * 0.1, -r * 1.1, -r * 1.3, 0, -r * 1.1); g.closePath();
      g.fillStyle = madeira; g.fill(); g.shadowBlur = 0; g.lineWidth = o * 1.4; g.strokeStyle = TINTA; g.stroke();
      g.save(); g.clip(); if (cosmo) estrelas(g, 0, 0, r * 1.2, t, h, 14); g.globalAlpha = 0.25; bola(g, -r * 0.4, -r * 0.5, r * 0.35, r * 0.6, '#fff', 0); g.restore();
      g.fillStyle = '#1b0d26'; g.fillRect(-r * 0.45, r * 0.55, r * 0.9, r * 0.16); g.fillStyle = cosmo ? '#7df9ff' : '#f2c14e'; g.fillRect(-r * 0.35, -r * 0.2, r * 0.7, r * 0.18);
      g.restore();
      // braço e cabeça
      const T2 = [T[0] + ux * h * 0.07, T[1] + uy * h * 0.07];
      traco(g, [[C[0] + ux * h * 0.1, C[1] + uy * h * 0.1], T], h * 0.045, h * 0.04, cosmo ? '#4a2290' : '#7a3f1c', o);
      traco(g, [T, T2], h * 0.06, h * 0.06, madeira, o);
      for (let i = 0; i < 4; i++) { const q = (i % 2) * 0.5 + 0.25, l = i < 2 ? -1 : 1; const px = T[0] + ux * h * 0.07 * q + nx * l * h * 0.045, py = T[1] + uy * h * 0.07 * q + ny * l * h * 0.045; bola(g, px, py, h * 0.012, h * 0.012, '#fff1d6', o * 0.6); }
      // cordas vibrando
      g.strokeStyle = cosmo ? '#c9f6ff' : '#fff6e6'; g.lineWidth = Math.max(1, o * 0.45);
      const A = [C[0] - ux * h * 0.06, C[1] - uy * h * 0.06];
      for (let i = 0; i < 4; i++) {
        const off = (i - 1.5) * h * 0.009, vib = I.corda.x * h * 0.012 * (i === 0 ? 1 : 0.6) * Math.sin(t * 90 + i);
        g.beginPath(); g.moveTo(A[0] + nx * off, A[1] + ny * off);
        g.quadraticCurveTo((A[0] + T[0]) / 2 + nx * (off + vib), (A[1] + T[1]) / 2 + ny * (off + vib), T[0] + nx * off * 0.7, T[1] + ny * off * 0.7); g.stroke();
      }
    },
  },

  // tuba: bochechas enchem com o grave, o sino treme e solta anéis de som; a mão aperta os pistões
  tuba: {
    plano(ctx) {
      const { an, tl, s, L, h, som } = ctx;
      const I = s.i.tuba || (s.i.tuba = { sino: new Mola(0, 300, 9), pist: [new Mola(0, 500, 20), new Mola(0, 500, 20), new Mola(0, 500, 20)], qual: 1 });
      const b0 = bater(an, tl, e => e.banda === 0, 0.07, 0.14), b1 = bater(an, tl, e => e.banda <= 1);
      let k;
      if ((k = ctx.novo('b1', b1))) { I.qual = Math.min(2, Math.floor(b1.antes.b * 3)); I.pist[I.qual].chute(9 * k); }
      if ((k = ctx.novo('b0', b0))) { I.sino.chute(7 * k); s.sy.chute(-0.8 * k); s.sx.chute(0.6 * k); s.pulso = 1; const B = L(0.43, -0.94); if (k > 0.6) ctx.fx.anel(B[0], B[1] - h * 0.02, ctx.cor2, h * 0.12, h, 0.35); if (k > 0.8 && Math.random() < 0.5) ctx.fx.nota(B[0], B[1] - h * 0.05, ctx.cor2, h); }
      I.sino.passo(ctx.dt); I.pist.forEach(m => m.passo(ctx.dt));
      ctx.bochecha = clamp(som.bx * 1.1);
      ctx.bocaAbre = 0; ctx.bocaLargo = 0.45; ctx.sorriso = 0.2;
      const V = [L(0.07, -0.37), L(0.12, -0.375), L(0.17, -0.38)];
      const pv = V[I.qual];
      ctx.alvos = [
        { x: L(0.03, -0.2)[0], y: L(0.03, -0.2)[1], ang: 0, fixo: true },
        { x: pv[0], y: pv[1] - h * 0.035 - h * 0.04 * b1.up, ang: Math.PI / 2, fixo: true },
      ];
      ctx.inst = { V, I };
    },
    desenhar(ctx) {
      const { g, h, o, forma, F, L, rot } = ctx, { V, I } = ctx.inst, cosmo = forma === 3;
      const lat = cosmo ? '#ffe98a' : '#f2c14e', lat2 = cosmo ? '#fff6c8' : '#ffe08a', sombra = '#c9902a';
      g.save(); if (cosmo) { g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.06; }
      // tubo enrolado
      const [cx, cy] = L(0.18, -0.24);
      g.lineCap = 'round'; g.strokeStyle = TINTA; g.lineWidth = h * 0.075 + o * 2; g.beginPath(); g.ellipse(cx, cy, h * 0.13, h * 0.1, rot, 0, TAU); g.stroke();
      g.strokeStyle = lat; g.lineWidth = h * 0.075; g.stroke();
      g.strokeStyle = lat2; g.lineWidth = h * 0.02; g.beginPath(); g.ellipse(cx, cy, h * 0.13, h * 0.1, rot, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
      // bocal até a boca
      traco(g, [L(0.06, -0.33), L(0.05, -0.38), L(0.04, -0.41)], h * 0.03, h * 0.024, lat, o);
      // sino: cone que sobe ao lado da cabeça
      const kb = 1 + I.sino.x * 0.06;
      const base = [L(0.28, -0.3), L(0.33, -0.36)], topo = [L(0.43 - 0.15 * kb, -0.94), L(0.43 + 0.15 * kb, -0.94)];
      g.beginPath(); g.moveTo(...base[0]); g.quadraticCurveTo(...L(0.31, -0.62), ...topo[0]); g.lineTo(...topo[1]); g.quadraticCurveTo(...L(0.38, -0.62), ...base[1]); g.closePath();
      const gr = g.createLinearGradient(...L(0.25, -0.6), ...L(0.6, -0.6)); gr.addColorStop(0, sombra); gr.addColorStop(0.45, lat2); gr.addColorStop(1, lat);
      g.fillStyle = gr; g.fill(); g.restore(); g.lineWidth = o * 1.3; g.strokeStyle = TINTA; g.stroke();
      const [bx, by] = L(0.43, -0.94);
      bola(g, bx, by, h * 0.15 * kb, h * 0.045, lat, o * 1.2, rot);
      bola(g, bx, by + h * 0.005, h * 0.11 * kb, h * 0.028, '#5a3a10', 0, rot);
      // pistões
      V.forEach((p, i) => { const d = I.pist[i].x * h * 0.012; g.fillStyle = lat; g.fillRect(p[0] - h * 0.014, p[1] - h * 0.02 + d, h * 0.028, h * 0.05 - d); g.lineWidth = o * 0.8; g.strokeStyle = TINTA; g.strokeRect(p[0] - h * 0.014, p[1] - h * 0.02 + d, h * 0.028, h * 0.05 - d); bola(g, p[0], p[1] - h * 0.022 + d, h * 0.018, h * 0.009, '#fff6e6', o * 0.8); });
    },
  },

  // teremim: a mão direita chega perto da antena quanto mais aguda a nota (com vibrato); a esquerda sobe e desce o volume
  teremim: {
    plano(ctx) {
      const { x, y, S, an, tl, s, h, som, t } = ctx;
      const I = s.i.ter || (s.i.ter = { altura: new Mola(0.5, 50, 9), vol: new Mola(0.5, 60, 10) });
      I.altura.alvo = clamp(som.br * 1.3 - 0.15); I.vol.alvo = clamp(som.md * 1.1);
      const alt = I.altura.passo(ctx.dt), vol = I.vol.passo(ctx.dt);
      const box = [x + S * 0.44, y - S * 0.36], ant = [x + S * 0.7, y - S * 0.95], laco = [x - S * 0.46, y - S * 0.5];
      const b1 = bater(an, tl, e => e.banda >= 1);
      let k; if ((k = ctx.novo('n', b1))) { if (Math.random() < 0.35 + k * 0.3) ctx.fx.nota(ant[0], ant[1] + S * 0.15, ctx.cor2, h); s.rot.chute(0.25 * k); }
      const vib = Math.sin(t * 34) * h * 0.008 * vol;
      ctx.alvos = [
        { x: laco[0] - S * 0.02, y: laco[1] - S * (0.06 + vol * 0.16), ang: Math.PI / 2 + Math.sin(t * 2) * 0.2, abre: 0.6 },
        { x: ant[0] - S * (0.06 + (1 - alt) * 0.3) + vib, y: ant[1] + S * 0.45 - alt * S * 0.12, ang: 0.15 + Math.sin(t * 34) * 0.12 * vol, abre: 0.7 },
      ];
      if (ctx.F.bracos.length >= 4) { const S2 = ctx.L(...ctx.F.bracos[2]), S3 = ctx.L(...ctx.F.bracos[3]), w = Math.sin(ctx.fase * Math.PI / 2); ctx.alvos.push({ x: S2[0] - h * 0.2, y: S2[1] - h * (0.12 + w * 0.06), ang: -Math.PI / 2 - 0.6, abre: 0.9 }, { x: S3[0] + h * 0.05, y: S3[1] - h * (0.24 - w * 0.05), ang: -Math.PI / 2 + 0.5, abre: 0.9 }); }
      ctx.olharPara = ant;
      ctx.inst = { box, ant, laco, alt, vol };
    },
    desenhar(ctx) {
      const { g, S, o, h, forma, t, y, F } = ctx, { box, ant, laco, alt, vol } = ctx.inst, cosmo = forma === 3;
      g.strokeStyle = TINTA; g.lineWidth = o * 1.3;
      g.beginPath(); for (const l of [-1, 1]) { g.moveTo(box[0] + l * S * 0.12, box[1] + S * 0.06); g.lineTo(box[0] + l * S * 0.18, y); } g.stroke();
      // onda que sai da antena: frequência pela altura, tamanho pelo volume
      g.save(); g.strokeStyle = cosmo ? F.brilho : ctx.cor2; g.lineWidth = o * 1.1; g.globalAlpha = 0.5 + vol * 0.5; if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.04; }
      g.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40, px = ant[0] + S * 0.04 + q * S * 0.5, py = ant[1] + S * 0.22 + Math.sin(q * (8 + alt * 22) - t * 12) * S * 0.04 * vol * (1 - q * 0.6); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.restore();
      // antenas
      g.save(); if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.05; }
      g.strokeStyle = TINTA; g.lineWidth = o * 2.6; g.beginPath(); g.moveTo(box[0] + S * 0.18, box[1]); g.lineTo(ant[0], ant[1]); g.stroke();
      g.strokeStyle = cosmo ? '#c9f6ff' : '#dcd6e8'; g.lineWidth = o * 1.2; g.stroke();
      g.strokeStyle = TINTA; g.lineWidth = o * 2.6; g.beginPath(); g.moveTo(laco[0], y); g.lineTo(laco[0], laco[1] + S * 0.02); g.moveTo(laco[0] + S * 0.07, laco[1]); g.ellipse(laco[0], laco[1], S * 0.07, S * 0.025, 0, 0, TAU); g.stroke();
      g.strokeStyle = cosmo ? '#c9f6ff' : '#dcd6e8'; g.lineWidth = o * 1.2; g.stroke(); g.restore();
      bola(g, ant[0], ant[1], S * 0.018, S * 0.018, cosmo ? '#fff' : ctx.cor2, o * 0.7);
      // caixa
      g.save(); if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.06; }
      g.fillStyle = cosmo ? 'rgba(80,40,180,0.85)' : '#8a4b2a'; g.beginPath(); g.roundRect(box[0] - S * 0.2, box[1] - S * 0.05, S * 0.4, S * 0.12, S * 0.03); g.fill(); g.restore();
      g.lineWidth = o * 1.2; g.strokeStyle = TINTA; g.stroke();
      for (let i = 0; i < 3; i++) bola(g, box[0] - S * 0.1 + i * S * 0.1, box[1] + S * 0.01, S * 0.022, S * 0.022, i === 1 ? ctx.cor2 : '#f7e6c4', o * 0.7);
    },
  },

  // teclado: cada mão cai numa tecla escolhida pela altura da nota; a tecla acende com a cor do arco-íris
  teclado: {
    plano(ctx) {
      const { x, y, S, an, tl, s, h, F } = ctx;
      const NT = 14, I = s.i.tec || (s.i.tec = { luz: new Float32Array(NT), ult: [3, 10, 1, 12] });
      const w = S * 1.0, kx = x - w / 2, ky = y - S * 0.42, tw = w / NT;
      const bE = bater(an, tl, e => e.banda === 1), bD = bater(an, tl, e => e.banda === 2), bG = bater(an, tl, e => e.banda === 0);
      let k;
      if ((k = ctx.novo('e', bE))) { I.ult[0] = clamp(Math.round(bE.antes.b * 6), 0, 6); I.luz[I.ult[0]] = 1; s.rot.chute(-0.3 * k); }
      if ((k = ctx.novo('d', bD))) { I.ult[1] = clamp(7 + Math.round(bD.antes.b * 6), 7, 13); I.luz[I.ult[1]] = 1; s.rot.chute(0.3 * k); if (ctx.forma === 3 && k > 0.7) s.i.raio = 1; }
      if (F.bracos.length >= 4 && (k = ctx.novo('g', bG))) { I.ult[2] = clamp(Math.round(bG.antes.b * 4), 0, 4); I.ult[3] = I.ult[2] + 9; I.luz[I.ult[2]] = I.luz[I.ult[3]] = 1; s.pulso = 1; }
      for (let i = 0; i < NT; i++) I.luz[i] *= Math.exp(-ctx.dt * 5);
      const tecla = (i, b) => ({ x: kx + (i + 0.5) * tw, y: ky - S * 0.035 - S * 0.12 * b.up, ang: Math.PI / 2 - 0.25, abre: 0.2 });
      ctx.alvos = [tecla(I.ult[0], bE), tecla(I.ult[1], bD)];
      if (F.bracos.length >= 4) ctx.alvos.push(tecla(I.ult[2], bG), tecla(I.ult[3], bG));
      ctx.olharPara = ctx.alvos[bE.tn < bD.tn ? 0 : 1] && [ctx.alvos[bE.tn < bD.tn ? 0 : 1].x, ky];
      ctx.inst = { kx, ky, w, tw, NT, I };
    },
    desenhar(ctx) {
      const { g, S, o, h, forma, t, y, F } = ctx, { kx, ky, w, tw, NT, I } = ctx.inst, cosmo = forma === 3;
      g.strokeStyle = TINTA; g.lineWidth = o * 1.4;
      g.beginPath(); g.moveTo(kx + w * 0.2, ky + S * 0.1); g.lineTo(kx + w * 0.8, y); g.moveTo(kx + w * 0.8, ky + S * 0.1); g.lineTo(kx + w * 0.2, y); g.stroke();
      g.save(); if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.07; }
      g.fillStyle = cosmo ? '#2a1a6e' : '#2b2440'; g.beginPath(); g.roundRect(kx - S * 0.04, ky - S * 0.09, w + S * 0.08, S * 0.2, S * 0.03); g.fill(); g.restore();
      g.lineWidth = o * 1.3; g.strokeStyle = TINTA; g.stroke();
      // painel com luzinhas
      for (let i = 0; i < 6; i++) { const on = I.luz[(i * 2) % NT] > 0.3; bola(g, kx + S * 0.05 + i * S * 0.06, ky - S * 0.055, S * 0.012, S * 0.012, on ? hsl(i * 50 + t * 40) : '#4a4060', 0); }
      bola(g, kx + w - S * 0.08, ky - S * 0.055, S * 0.025, S * 0.025, '#d9d2c3', o * 0.7);
      for (let i = 0; i < NT; i++) {
        const l = I.luz[i], px = kx + i * tw, d = l * S * 0.008;
        g.fillStyle = l > 0.05 ? `hsl(${(i * 26 + t * 30) % 360},95%,${92 - l * 30}%)` : '#fbf7ff';
        g.fillRect(px + 1, ky - S * 0.03 + d, tw - 2, S * 0.1 - d); g.lineWidth = o * 0.7; g.strokeStyle = TINTA; g.strokeRect(px + 1, ky - S * 0.03 + d, tw - 2, S * 0.1 - d);
        if (l > 0.4) { g.save(); g.globalAlpha = (l - 0.4); g.fillStyle = hsl(i * 26 + t * 30); g.beginPath(); g.moveTo(px + tw / 2, ky - S * 0.03); g.lineTo(px - tw, ky - S * 0.3); g.lineTo(px + tw * 2, ky - S * 0.3); g.fill(); g.restore(); }
      }
      g.fillStyle = TINTA; for (let i = 0; i < NT - 1; i++) if (i % 7 !== 2 && i % 7 !== 6) g.fillRect(kx + (i + 0.68) * tw, ky - S * 0.03, tw * 0.64, S * 0.055);
    },
  },

  // microfone na mão: a boca abre com o volume da voz; a outra mão faz o gesto do canto
  microfone: {
    plano(ctx) {
      const { an, tl, s, L, h, som, F, fase } = ctx;
      const b1 = bater(an, tl, e => e.banda >= 1);
      let k; if ((k = ctx.novo('v', b1))) { s.sy.chute(0.6 * k); if (Math.random() < 0.3 + k * 0.3) { const [bx, by] = L(F.boca[0] + (ctx.cab?.[0] || 0), F.boca[1] - 0.05); ctx.fx.nota(bx, by, ctx.cor2, h); } }
      ctx.bocaAbre = clamp(som.env * 1.25 - 0.1); ctx.cantando = true;
      const bc = F.boca, cab = ctx.cab || [0, 0];
      const M = L(bc[0] + cab[0] + 0.13, bc[1] + cab[1] + 0.12);
      const B = L(bc[0] + cab[0], bc[1] + cab[1]);
      const am = Math.atan2(B[1] - M[1], B[0] - M[0]);
      const gesto = clamp(som.env * 1.3 - 0.2);
      const S0 = L(...F.bracos[0]);
      ctx.alvos = [
        { x: S0[0] - h * (0.12 + gesto * 0.14), y: S0[1] - h * (0.02 + gesto * 0.25) + Math.sin(fase * Math.PI / 2) * h * 0.03, ang: -Math.PI / 2 - 0.4 * gesto, abre: 0.8 },
        { x: M[0], y: M[1], ang: am, fixo: true, item: microfone },
      ];
      if (F.bracos.length >= 4) ctx.alvos.push(null, null);
    },
    desenhar() {},
  },

  // dueto: cada cabeça tem o seu microfone; quem canta mais é escolhido pela altura (grave = esquerda, agudo = direita)
  dueto: {
    plano(ctx) {
      const { an, tl, s, L, h, som, F } = ctx;
      const I = s.i.duo || (s.i.duo = { a: new Mola(0, 220, 16), b: new Mola(0, 220, 16) });
      const wa = clamp(1.5 - som.br * 1.7), wb = clamp(som.br * 1.7 - 0.2);
      I.a.alvo = clamp(som.env * 1.3 * (0.25 + wa * 0.75) - 0.08); I.b.alvo = clamp(som.env * 1.3 * (0.25 + wb * 0.75) - 0.08);
      const ba = I.a.passo(ctx.dt), bb = I.b.passo(ctx.dt);
      ctx.bocas = [ba, bb];
      const b1 = bater(an, tl, e => e.banda >= 1);
      let k; if ((k = ctx.novo('v', b1))) { const q = wa > wb ? 0 : 1, c = F.cabecas[q]; const [nx, ny] = L(c[0] + ctx.cabs[q][0], c[1] - c[2] - 0.02); if (Math.random() < 0.4) ctx.fx.nota(nx, ny, q ? '#9fd5ff' : '#ffb0d8', h); }
      ctx.alvos = F.cabecas.map((c, q) => {
        const cb = ctx.cabs[q], l = q ? 1 : -1;
        const M = L(c[0] + cb[0] + l * 0.1, c[1] + cb[1] + c[2] * 0.75), B = L(c[0] + cb[0], c[1] + cb[1] + c[2] * 0.4);
        return { x: M[0], y: M[1], ang: Math.atan2(B[1] - M[1], B[0] - M[0]), fixo: true, item: microfone };
      });
      if (F.bracos.length >= 4) { const v = som.env, w = Math.sin(ctx.fase * Math.PI / 2) * 0.03; const A = L(-0.4, -0.36 - v * 0.08 + w), B = L(0.4, -0.36 - v * 0.08 - w); ctx.alvos.push({ x: A[0], y: A[1], ang: -Math.PI / 2 - 0.7, abre: 0.9 }, { x: B[0], y: B[1], ang: -Math.PI / 2 + 0.7, abre: 0.9 }); }
    },
    desenhar() {},
  },

  // painel de botões + bola de plasma: os dedos apertam botões que acendem; no grave sai raio da bola
  painel: {
    plano(ctx) {
      const { x, y, S, an, tl, s, h, F } = ctx;
      const I = s.i.pai || (s.i.pai = { luz: new Float32Array(8), ult: [1, 6], alav: new Mola(0, 120, 10) });
      const px = x - S * 0.06, py = y - S * 0.36, bw = S * 0.11;
      const bot = i => [px - S * 0.27 + (i % 4) * bw * 1.25 + (i >= 4 ? bw * 0.3 : 0), py - S * 0.02 + Math.floor(i / 4) * S * 0.07];
      const bola0 = [x + S * 0.52, y - S * 0.66];
      const bE = bater(an, tl, e => e.banda === 1), bD = bater(an, tl, e => e.banda === 2), bG = bater(an, tl, e => e.banda === 0);
      let k;
      if ((k = ctx.novo('e', bE))) { I.ult[0] = clamp(Math.floor(bE.antes.b * 4), 0, 3) + 4 * (Math.random() < 0.5 ? 1 : 0); I.luz[I.ult[0]] = 1; s.dx.chute((Math.random() - 0.5) * h * 0.6 * k); }
      if ((k = ctx.novo('d', bD))) { I.ult[1] = clamp(Math.floor(bD.antes.b * 4), 0, 3) + 4 * (Math.random() < 0.5 ? 1 : 0); I.luz[I.ult[1]] = 1; s.rot.chute((Math.random() - 0.5) * 0.8 * k); if (k > 0.8) ctx.fx.faisca(...bot(I.ult[1]), '#e8ff7a', 2, k * 0.7, h); }
      if ((k = ctx.novo('g', bG))) { s.pulso = 1; I.alav.chute(6 * k); const a = Math.random() * TAU; ctx.fx.raio(bola0, [bola0[0] + Math.cos(a) * S * 0.1, bola0[1] + Math.sin(a) * S * 0.1], '#e9a0ff', h); if (F.bracos.length >= 3 && s.maos[2]) ctx.fx.raio(bola0, s.maos[2].p, '#e9a0ff', h); }
      for (let i = 0; i < 8; i++) I.luz[i] *= Math.exp(-ctx.dt * 4);
      I.alav.passo(ctx.dt);
      const aperta = (i, b) => { const p = bot(i); return { x: p[0], y: p[1] - S * 0.03 - S * 0.1 * b.up, ang: Math.PI / 2 - 0.3, abre: 0.15 }; };
      ctx.alvos = [aperta(I.ult[0], bE), aperta(I.ult[1], bD)];
      if (F.bracos.length >= 4) ctx.alvos.push({ x: bola0[0] - S * 0.02, y: bola0[1] - S * 0.12 - s.pulso * S * 0.03, ang: Math.PI / 2, abre: 0.9 }, { x: x - S * 0.5, y: y - S * (0.62 + I.alav.x * 0.08), ang: Math.PI / 2 });
      ctx.olharPara = bot(I.ult[bE.tn < bD.tn ? 0 : 1]);
      ctx.inst = { bot, bola0, I, px, py };
    },
    desenhar(ctx) {
      const { g, S, o, h, forma, t, y, x, s, F } = ctx, { bot, bola0, I, px, py } = ctx.inst, cosmo = forma === 3;
      // mesa
      g.save(); if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.06; }
      g.fillStyle = cosmo ? '#1e2a5a' : '#5f7590';
      g.beginPath(); g.moveTo(px - S * 0.36, py - S * 0.08); g.lineTo(px + S * 0.36, py - S * 0.08); g.lineTo(px + S * 0.42, y); g.lineTo(px - S * 0.42, y); g.closePath(); g.fill(); g.restore();
      g.lineWidth = o * 1.4; g.strokeStyle = TINTA; g.stroke();
      g.fillStyle = cosmo ? '#2f3f80' : '#9fb4cc'; g.beginPath(); g.moveTo(px - S * 0.36, py - S * 0.08); g.lineTo(px + S * 0.36, py - S * 0.08); g.lineTo(px + S * 0.38, py + S * 0.12); g.lineTo(px - S * 0.38, py + S * 0.12); g.closePath(); g.fill(); g.stroke();
      // ondinha no visor da mesa
      g.fillStyle = '#0b1a2a'; g.fillRect(px - S * 0.3, py + S * 0.16, S * 0.6, S * 0.1); g.strokeRect(px - S * 0.3, py + S * 0.16, S * 0.6, S * 0.1);
      g.strokeStyle = '#9dff2e'; g.lineWidth = o * 0.8; g.beginPath(); for (let i = 0; i <= 30; i++) { const q = i / 30, yy = py + S * 0.21 + Math.sin(q * 20 + t * 8) * S * 0.035 * (0.3 + s.pulso); i ? g.lineTo(px - S * 0.29 + q * S * 0.58, yy) : g.moveTo(px - S * 0.29, yy); } g.stroke();
      // botões
      for (let i = 0; i < 8; i++) { const [bx, by] = bot(i), l = I.luz[i], c = ['#ff4fd8', '#9dff2e', '#19e3ff', '#ffd23f'][i % 4]; g.save(); if (l > 0.2) { g.shadowColor = c; g.shadowBlur = S * 0.05 * l; } bola(g, bx, by + l * S * 0.005, S * 0.04, S * 0.022, l > 0.15 ? c : '#3b4a66', o * 0.8); g.restore(); }
      // alavanca
      if (F.bracos.length >= 4) { const a = -0.6 + I.alav.x * 0.5, lx = x - S * 0.46, ly = py - S * 0.04; g.strokeStyle = TINTA; g.lineWidth = o * 2; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + Math.sin(a) * S * 0.16, ly - Math.cos(a) * S * 0.16); g.stroke(); bola(g, lx + Math.sin(a) * S * 0.16, ly - Math.cos(a) * S * 0.16, S * 0.03, S * 0.03, '#ff4fd8', o); }
      // bola de plasma no pedestal
      g.strokeStyle = TINTA; g.lineWidth = o * 1.3; g.fillStyle = cosmo ? '#2f3f80' : '#5f7590'; g.beginPath(); g.moveTo(bola0[0] - S * 0.07, y); g.lineTo(bola0[0] - S * 0.04, bola0[1] + S * 0.1); g.lineTo(bola0[0] + S * 0.04, bola0[1] + S * 0.1); g.lineTo(bola0[0] + S * 0.07, y); g.closePath(); g.fill(); g.stroke();
      const r = S * 0.11, gr = g.createRadialGradient(bola0[0], bola0[1], 0, bola0[0], bola0[1], r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, '#ff8af0'); gr.addColorStop(1, 'rgba(60,20,120,0.75)');
      g.save(); g.shadowColor = '#e9a0ff'; g.shadowBlur = S * 0.08 * (0.6 + s.pulso); bola(g, bola0[0], bola0[1], r, r, gr, o); g.restore();
      g.save(); g.beginPath(); g.arc(bola0[0], bola0[1], r, 0, TAU); g.clip(); g.strokeStyle = '#ffd6fb'; g.lineWidth = o * 0.8;
      for (let i = 0; i < 5; i++) { const a = t * 1.3 + i * 1.26 + Math.sin(t * 5 + i) * 0.3; g.beginPath(); g.moveTo(...bola0); g.quadraticCurveTo(bola0[0] + Math.cos(a + 0.4) * r * 0.5, bola0[1] + Math.sin(a + 0.4) * r * 0.5, bola0[0] + Math.cos(a) * r, bola0[1] + Math.sin(a) * r); g.stroke(); }
      g.restore(); brilhoLocal(g, bola0[0], bola0[1], r);
    },
  },

  // toca-discos: uma mão arranha o disco (vai e volta no golpe agudo), a outra corta no crossfader
  discos: {
    plano(ctx) {
      const { x, y, S, an, tl, s, h, F } = ctx;
      const I = s.i.dj || (s.i.dj = { ang: 0, scr: new Mola(0, 260, 12), xf: new Mola(0, 300, 18), lado: 1 });
      const dc = [x + S * 0.2, y - S * 0.34], mx = [x - S * 0.36, y - S * 0.34];
      const bA = bater(an, tl, e => e.banda === 2), bG = bater(an, tl, e => e.banda === 0);
      let k;
      if ((k = ctx.novo('a', bA))) { I.lado *= -1; I.scr.chute(I.lado * 14 * k); I.xf.alvo = I.lado; }
      if ((k = ctx.novo('g', bG))) { s.pulso = 1; s.sy.chute(-1 * k); s.sx.chute(0.7 * k); if (Math.random() < 0.6) { const l = Math.random() < 0.5 ? -1 : 1, [bx, by] = ctx.L(l * (0.2 + Math.random() * 0.1), -0.3); ctx.fx.bolha(bx, by, h * (0.012 + Math.random() * 0.018), h); } }
      I.scr.passo(ctx.dt); I.xf.passo(ctx.dt);
      I.ang += (3.5 + I.scr.v * 0.6) * ctx.dt;
      const ra = S * 0.16, pa = -Math.PI / 2 - 0.5 + I.scr.x * 0.35;
      ctx.alvos = [
        { x: mx[0] + I.xf.x * S * 0.06, y: mx[1] - S * 0.04, ang: Math.PI / 2 - 0.2, abre: 0.2 },
        { x: dc[0] + Math.cos(pa) * ra * 0.8, y: dc[1] + Math.sin(pa) * ra * 0.32 - S * 0.03, ang: Math.PI / 2 + 0.3, abre: 0.5 },
      ];
      if (F.bracos.length >= 4) { const [fx2, fy2] = ctx.L(-0.2, F.alt * -0.78); ctx.alvos.push({ x: fx2 - h * 0.05, y: fy2, ang: -Math.PI / 2, fixo: true, item: fone }, { x: x + S * 0.55, y: y - S * (0.8 + Math.abs(Math.sin(ctx.fase * Math.PI)) * 0.1), ang: -Math.PI / 2 }); }
      ctx.olharPara = dc;
      ctx.inst = { dc, mx, I, ra };
    },
    desenhar(ctx) {
      const { g, S, o, h, forma, t, y, x, F } = ctx, { dc, mx, I, ra } = ctx.inst, cosmo = forma === 3;
      g.save(); if (cosmo) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.06; }
      g.fillStyle = cosmo ? '#1c2f4a' : '#3a2d4f'; g.beginPath(); g.roundRect(x - S * 0.52, dc[1] - S * 0.07, S * 1.0, S * 0.16, S * 0.03); g.fill(); g.restore();
      g.lineWidth = o * 1.3; g.strokeStyle = TINTA; g.stroke();
      g.beginPath(); g.moveTo(x - S * 0.4, dc[1] + S * 0.09); g.lineTo(x - S * 0.44, y); g.moveTo(x + S * 0.4, dc[1] + S * 0.09); g.lineTo(x + S * 0.44, y); g.stroke();
      // disco girando (elipse achatada com rótulo e sulcos)
      bola(g, dc[0], dc[1], ra * 1.05, ra * 0.42, '#d9d2c3', o);
      bola(g, dc[0], dc[1] - S * 0.008, ra, ra * 0.38, '#14101c', o * 0.8);
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.ellipse(dc[0], dc[1] - S * 0.008, ra * i / 4.2, ra * 0.38 * i / 4.2, 0, 0, TAU); g.stroke(); }
      g.save(); g.translate(dc[0], dc[1] - S * 0.008); g.scale(1, 0.38); g.rotate(I.ang);
      g.fillStyle = cosmo ? '#7df9ff' : ctx.cor; g.beginPath(); g.arc(0, 0, ra * 0.32, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.fillRect(-ra * 0.05, -ra * 0.3, ra * 0.1, ra * 0.22); g.globalAlpha = 0.35; g.fillRect(-ra * 0.9, -ra * 0.02, ra * 0.55, ra * 0.04);
      g.restore();
      // braço da agulha
      g.strokeStyle = TINTA; g.lineWidth = o * 1.6; g.beginPath(); g.moveTo(dc[0] + ra * 1.15, dc[1] - S * 0.05); g.lineTo(dc[0] + ra * 0.6, dc[1] + S * 0.01); g.stroke();
      // mixer + crossfader
      g.fillStyle = '#241b33'; g.fillRect(mx[0] - S * 0.12, mx[1] - S * 0.04, S * 0.24, S * 0.07); g.lineWidth = o; g.strokeRect(mx[0] - S * 0.12, mx[1] - S * 0.04, S * 0.24, S * 0.07);
      g.strokeStyle = '#6b5a85'; g.beginPath(); g.moveTo(mx[0] - S * 0.08, mx[1]); g.lineTo(mx[0] + S * 0.08, mx[1]); g.stroke();
      bola(g, mx[0] + I.xf.x * S * 0.06, mx[1], S * 0.02, S * 0.014, ctx.cor2, o * 0.7);
      for (let i = 0; i < 3; i++) bola(g, mx[0] - S * 0.07 + i * S * 0.07, mx[1] - S * 0.07, S * 0.015, S * 0.015, i === 1 ? '#ff4fd8' : '#d9d2c3', o * 0.6);
    },
  },

  // batuta: a mão principal desenha o compasso 4/4 (baixo, esquerda, direita, cima) com o "pique" no tempo
  batuta: {
    plano(ctx) {
      const { s, L, h, som, F, fase, t, an, tl } = ctx;
      const b = fase % 4, i = Math.floor(b), q = b - i;
      const PTS = [[0, 0.2], [-0.17, 0.06], [0.2, 0.08], [0.02, -0.14]];
      const a = PTS[i], c = PTS[(i + 1) % 4], e = Math.pow(q, 0.6);
      const pique = Math.sin(Math.min(1, q * 3) * Math.PI) * 0.035; // quica no tempo
      const base = F.bracos[1];
      const R = L(base[0] + 0.12 + lerp(a[0], c[0], e) * 0.9, base[1] - 0.12 + lerp(a[1], c[1], e) * 0.9 - pique);
      const bG = bater(an, tl, e2 => e2.banda === 0);
      let k; if ((k = ctx.novo('g', bG))) { s.pulso = 1; if (Math.random() < 0.5) ctx.fx.estrela(R[0], R[1], '#ffe98a', h); }
      ctx.alvos = [
        (() => { const S0 = L(...F.bracos[0]), v = clamp(som.env * 1.2); return { x: S0[0] - h * (0.16 + v * 0.06), y: S0[1] - h * (0.05 + v * 0.2) + Math.sin(fase * Math.PI / 2) * h * 0.03, ang: -Math.PI / 2 - 0.5, abre: 0.9 }; })(),
        { x: R[0], y: R[1], ang: -0.9 + (q < 0.3 ? 0.4 : 0), item: batutaItem, k: 700, d: 30 },
      ];
      for (let j = 2; j < F.bracos.length; j++) {
        const S0 = L(...F.bracos[j]), l = F.bracos[j][0] < 0 ? -1 : 1, ph = t * 1.6 + j * 0.9;
        ctx.alvos.push({ x: S0[0] + l * h * (0.2 + Math.sin(ph) * 0.06), y: S0[1] - h * (0.05 + Math.cos(ph * 0.5 + j) * 0.12) - som.env * h * 0.05, ang: -Math.PI / 2 + l * (0.6 + Math.sin(ph) * 0.3), abre: 0.9 });
      }
      ctx.olharPara = R;
    },
    desenhar() {},
  },

  coro: { plano(ctx) { ctx.alvos = []; }, desenhar() {} },
};

function brilhoLocal(g, x, y, r) { g.save(); g.globalAlpha = 0.5; bola(g, x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.17, '#fff', 0, -0.6); g.restore(); }
function baquetinha(g, H, ang, ctx) { const c = ctx.h * 0.16; traco(g, [[H[0], H[1]], [H[0] + Math.cos(ang) * c, H[1] + Math.sin(ang) * c]], c * 0.1, c * 0.07, '#f3d29b', ctx.o * 0.7); }
function microfone(g, H, ang, ctx) {
  const c = ctx.h * 0.13, ux = Math.cos(ang), uy = Math.sin(ang);
  traco(g, [[H[0] - ux * c * 0.35, H[1] - uy * c * 0.35], [H[0] + ux * c * 0.45, H[1] + uy * c * 0.45]], c * 0.16, c * 0.22, '#2b2440', ctx.o * 0.8);
  const gx = H[0] + ux * c * 0.62, gy = H[1] + uy * c * 0.62;
  bola(ctx.g, gx, gy, c * 0.2, c * 0.2, ctx.forma === 3 ? '#ffe98a' : '#c9c4d6', ctx.o);
  g.strokeStyle = 'rgba(27,13,38,0.5)'; g.lineWidth = 1; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(gx - c * 0.16, gy + i * c * 0.07); g.lineTo(gx + c * 0.16, gy + i * c * 0.07); g.stroke(); }
  brilhoLocal(g, gx, gy, c * 0.2);
}
function batutaItem(g, H, ang, ctx) {
  const c = ctx.h * 0.24, x2 = H[0] + Math.cos(ang) * c, y2 = H[1] + Math.sin(ang) * c;
  const s = ctx.s; s.i.rastro = s.i.rastro || []; s.i.rastro.push([x2, y2]); if (s.i.rastro.length > 10) s.i.rastro.shift();
  g.save(); g.strokeStyle = '#ffe98a'; g.lineCap = 'round';
  for (let i = 1; i < s.i.rastro.length; i++) { g.globalAlpha = i / s.i.rastro.length * 0.6; g.lineWidth = ctx.h * 0.012 * i / s.i.rastro.length; g.beginPath(); g.moveTo(...s.i.rastro[i - 1]); g.lineTo(...s.i.rastro[i]); g.stroke(); }
  g.restore();
  traco(g, [[H[0], H[1]], [x2, y2]], c * 0.05, c * 0.02, '#fffaf0', ctx.o * 0.6);
  g.save(); g.shadowColor = '#ffe98a'; g.shadowBlur = ctx.h * 0.05; bola(g, x2, y2, c * 0.03, c * 0.03, '#fff', 0); g.restore();
}
function fone(g, H, ang, ctx) { bola(g, H[0] + ctx.h * 0.03, H[1], ctx.h * 0.05, ctx.h * 0.06, '#241b33', ctx.o); bola(g, H[0] + ctx.h * 0.035, H[1], ctx.h * 0.03, ctx.h * 0.04, ctx.cor2, 0); }

// ---------------------------------------------------------------- espécies
// coordenadas locais: x em alturas (0 = centro), y de -1 (topo) a 0 (chão)
const C3 = c => ({ cosmo: c });
const ESP = {
  klikka: {
    tipo: 'ritmo', inst: 'bongos', mao: 'garra',
    formas: {
      1: { alt: 0.72, cor: '#8be04e', pele: '#8be04e', sombra: '#5bb03a', corBraco: '#7fd148', bracoComp: 0.34, bracoLarg: 0.045,
        olhos: [[-0.075, -0.57, 0.062], [0.075, -0.57, 0.062]], boca: [0, -0.465, 0.08], bracos: [[-0.12, -0.33], [0.12, -0.33]] },
      2: { alt: 0.92, cor: '#3fd68e', pele: '#3fd68e', sombra: '#2a9e68', corBraco: '#35c682', bracoComp: 0.4, bracoLarg: 0.04,
        olhos: [[-0.115, -0.77, 0.06], [0.115, -0.77, 0.06]], boca: [0, -0.665, 0.07], bracos: [[-0.07, -0.55], [0.07, -0.55], [-0.08, -0.43], [0.08, -0.43]] },
      3: { alt: 1.0, cor: C3(['#c8fff4', '#2a8cff', '#1a0d52']), pele: '#2a6ad0', sombra: '#1a3a90', corBraco: '#3d7be0', bracoComp: 0.42, bracoLarg: 0.04, brilho: '#7dff9a',
        olhos: [[-0.115, -0.8, 0.062], [0.115, -0.8, 0.062]], boca: [0, -0.695, 0.07], bracos: [[-0.07, -0.58], [0.07, -0.58], [-0.08, -0.46], [0.08, -0.46]] },
    },
    corpo(ctx) {
      const { forma: f, F, fase, s, h } = ctx;
      s.i.mand = (s.i.mand || 0) * Math.exp(-ctx.dt * 12);
      if (f === 1) {
        const ond = i => Math.sin(fase * Math.PI - i * 0.9) * 0.025;
        ctx.cab = [ond(2), 0];
        for (const u of [-0.1, -0.035, 0.035, 0.1]) pe(ctx, u, F.sombra, u, 0.028);
        oval(ctx, ond(0), -0.13, 0.15, 0.13, F.cor, { dentro: () => { ctx.g.globalAlpha = 0.5; bola(ctx.g, ...ctx.L(ond(0) + 0.05, -0.17), h * 0.03, h * 0.03, '#d8ff8a', 0); bola(ctx.g, ...ctx.L(ond(0) - 0.07, -0.1), h * 0.022, h * 0.022, '#d8ff8a', 0); } });
        oval(ctx, ond(1), -0.31, 0.135, 0.12, F.cor);
        antena(ctx, ond(2) - 0.06, -0.66, -0.08, -0.16, F.cor, '#ffd23f', 0.018);
        antena(ctx, ond(2) + 0.06, -0.66, 0.08, -0.16, F.cor, '#ffd23f', 0.018);
        oval(ctx, ond(2), -0.54, 0.17, 0.155, F.cor); reflexo(ctx, ond(2) - 0.08, -0.62, 0.035, 0.018);
        ctx.olhos = F.olhos.map(e => [e[0] + ond(2), e[1], e[2]]);
      } else {
        const cosmo = f === 3, sobe = cosmo ? -0.03 : 0;
        const bal = Math.sin(fase * Math.PI / 2) * 0.02; ctx.cab = [bal, 0];
        if (cosmo) { const ab = 0.2 + Math.sin(ctx.t * 2.4) * 0.12 + s.pulso * 0.15; for (const l of [-1, 1]) { asa(ctx, l, l * 0.04, -0.6, 0.42, 0.36, C3(['#ffffff', '#9fe8ff', '#7a33c8']), ab, { alfa: 0.7, brilho: F.brilho }); asa(ctx, l, l * 0.04, -0.45, 0.3, 0.2, C3(['#ffd6f8', '#c86bff', '#3a1a8a']), ab * 0.6 - 0.6, { alfa: 0.6 }); } }
        else for (const l of [-1, 1]) asa(ctx, l, l * 0.03, -0.5, 0.14, 0.32, 'rgba(200,255,230,0.55)', -0.25 + Math.sin(ctx.t * 3) * 0.04, { alfa: 0.8 });
        // pernas finas dobradas
        for (const l of [-1, 1]) { const b = (fase + (l > 0 ? 1 : 0)) % 2, lev = b < 0.5 ? Math.sin(b / 0.5 * Math.PI) * 0.03 : 0; traco(ctx.g, [ctx.L(l * 0.05, -0.28), ctx.L(l * 0.17, -0.2 - lev), ctx.L(l * 0.14, -0.01 - lev)], h * 0.03, h * 0.022, F.corBraco, ctx.o); oval(ctx, l * 0.15, -0.012 - lev, 0.045, 0.02, F.sombra, { traco: 1 }); }
        oval(ctx, 0, -0.22 + sobe, 0.1, 0.17, F.cor, { rot: 0, dentro: () => { ctx.g.strokeStyle = 'rgba(27,13,38,0.3)'; ctx.g.lineWidth = ctx.o; for (let i = 0; i < 3; i++) { ctx.g.beginPath(); const [a, b] = ctx.L(-0.09, -0.3 + i * 0.07 + sobe), [c2, d] = ctx.L(0.09, -0.3 + i * 0.07 + sobe); ctx.g.moveTo(a, b); ctx.g.quadraticCurveTo((a + c2) / 2, b + h * 0.03, c2, d); ctx.g.stroke(); } } });
        oval(ctx, bal * 0.5, -0.47 + sobe, 0.075, 0.12, F.cor);
        antena(ctx, bal - 0.06, -0.85 + sobe, -0.12, -0.13, F.corBraco, cosmo ? '#fff' : '#ffd23f', 0.016);
        antena(ctx, bal + 0.06, -0.85 + sobe, 0.12, -0.13, F.corBraco, cosmo ? '#fff' : '#ffd23f', 0.016);
        const P = [[-0.19, -0.82], [0, -0.9], [0.19, -0.82], [0.06, -0.62], [0, -0.6], [-0.06, -0.62]].map(p => [p[0] + bal, p[1] + sobe]);
        formaL(ctx, P, F.cor, { brilho: F.brilho, centro: ctx.L(bal, -0.76 + sobe), raio: h * 0.2 });
        reflexo(ctx, bal - 0.09, -0.83 + sobe, 0.04, 0.015);
        ctx.olhos = F.olhos.map(e => [e[0] + bal, e[1], e[2]]);
      }
    },
    // mandíbulas que estalam em cada golpe
    rostoDepois(ctx) {
      const { F, s, h, o, g } = ctx, [bx, by] = ctx.L(F.boca[0] + ctx.cab[0], F.boca[1] + 0.035), ab = 0.25 + (s.i.mand || 0) * 0.5;
      for (const l of [-1, 1]) { g.save(); g.translate(bx + l * F.boca[2] * h * 0.55, by); g.rotate(l * (0.9 - ab)); traco(g, [[0, 0], [l * h * 0.025, h * 0.03], [-l * h * 0.005, h * 0.05]], h * 0.022, h * 0.008, '#ffe9a8', o * 0.7); g.restore(); }
    },
  },

  grumbo: {
    tipo: 'grave', inst: 'baixo', mao: 'luva',
    formas: {
      1: { alt: 0.78, cor: '#c39bff', pele: '#c39bff', sombra: '#9a6ee8', concha: '#ffb86b', corBraco: '#b48af5', bracoComp: 0.36, bracoLarg: 0.05,
        olhos: [[-0.1, -0.74, 0.058], [0.1, -0.74, 0.058]], boca: [0, -0.33, 0.13], bracos: [[-0.27, -0.22], [0.27, -0.22]], baixo: [0.13, -0.11, -0.5, -0.42], hastes: 2 },
      2: { alt: 0.9, cor: '#a070ff', pele: '#a070ff', sombra: '#7a46e0', concha: '#ff8a5c', corBraco: '#9462f5', bracoComp: 0.4, bracoLarg: 0.055,
        olhos: [[-0.13, -0.82, 0.058], [0.13, -0.82, 0.058], [0, -0.9, 0.05]], boca: [0, -0.36, 0.14], bracos: [[-0.3, -0.24], [0.3, -0.24]], baixo: [0.14, -0.12, -0.54, -0.46], hastes: 3, espinhos: true },
      3: { alt: 1.0, cor: C3(['#ffb0f0', '#7a33c8', '#160b45']), pele: '#5a2aa8', sombra: '#3a1a80', concha: C3(['#fff1a8', '#ff6fd8', '#2a0f6a']), corBraco: '#6a34c0', bracoComp: 0.42, bracoLarg: 0.055, brilho: '#ff4fd8',
        olhos: [[-0.14, -0.88, 0.06], [0.14, -0.88, 0.06], [-0.05, -0.97, 0.05], [0.06, -0.97, 0.05]], boca: [0, -0.38, 0.15], bracos: [[-0.32, -0.26], [0.32, -0.26], [-0.28, -0.4], [0.28, -0.4]], baixo: [0.15, -0.13, -0.56, -0.48], hastes: 4, espinhos: true },
    },
    atras(ctx) {
      // concha nas costas: é um alto-falante que pulsa com o grave
      const { F, s, h, o, g, som, forma } = ctx;
      s.i.cone = (s.i.cone || 0) * Math.exp(-ctx.dt * 8);
      const cone = clamp(som.bx * 0.6 + s.i.cone * 0.6), R = 0.24 + forma * 0.02;
      const [cx, cy] = oval(ctx, 0, -F.alt * 0.62, R, R * 0.95, F.concha, { brilho: F.brilho, dentro: () => { g.strokeStyle = 'rgba(27,13,38,0.25)'; g.lineWidth = o * 1.2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(...ctx.L(0, -F.alt * 0.62), h * R * (0.55 + i * 0.15), Math.PI * 1.05, Math.PI * 1.95); g.stroke(); } } });
      const r0 = h * R * 0.62 * ctx.sx;
      bola(g, cx, cy, r0, r0, '#241b33', o);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r0 * 0.85); gr.addColorStop(0, '#6b5a85'); gr.addColorStop(1, '#2b2440');
      bola(g, cx, cy, r0 * (0.8 + cone * 0.12), r0 * (0.8 + cone * 0.12), gr, o * 0.7);
      bola(g, cx, cy, r0 * (0.28 + cone * 0.08), r0 * (0.28 + cone * 0.08), forma === 3 ? '#ff8af0' : '#9d8ab8', o * 0.7);
      if (cone > 0.75 && Math.random() < 0.15) ctx.fx.anel(cx, cy, forma === 3 ? '#ff8af0' : ctx.cor2, r0, h, 1);
    },
    corpo(ctx) {
      const { F, h, g, t, s, fase } = ctx;
      // hastes dos olhos (molas balançando)
      const ol = ctx.olhos = F.olhos.map((e, i) => { const w = Math.sin(t * 2.2 + i * 1.7) * 0.02 - s.rot.v * 0.04 - s.dx.v / h * 0.1; return [e[0] + w, e[1] - Math.abs(Math.sin(fase * Math.PI / 2 + i)) * 0.015, e[2]]; });
      ol.forEach((e, i) => traco(g, [ctx.L(e[0] * 0.6, -F.alt * 0.45), ctx.L(e[0] * 0.85, (e[1] - F.alt * 0.45) / 2), ctx.L(e[0], e[1] + e[2])], h * 0.04, h * 0.028, F.corBraco, ctx.o));
      const A = F.alt * 0.55, Lg = 0.34 + ctx.forma * 0.02;
      formaL(ctx, [[-Lg, 0], [-Lg - 0.02, -A * 0.4], [-Lg * 0.6, -A * 0.88], [0, -A], [Lg * 0.6, -A * 0.88], [Lg + 0.02, -A * 0.4], [Lg, 0], [0, 0.01]], F.cor, {
        brilho: F.brilho, centro: ctx.L(0, -A * 0.5), raio: h * 0.36,
        dentro: () => { bola(g, ...ctx.L(0, -0.02), h * Lg * 0.9, h * 0.06, F.sombra, 0); if (F.espinhos) { g.globalAlpha = 0.55; for (let i = 0; i < 6; i++) bola(g, ...ctx.L(-0.22 + i * 0.09, -A * (0.55 + (i % 2) * 0.15)), h * 0.025, h * 0.02, '#ffd6f8', 0); g.globalAlpha = 1; } },
      });
      reflexo(ctx, -Lg * 0.5, -A * 0.78, 0.05, 0.02);
    },
  },

  vorvo: {
    tipo: 'grave', inst: 'tuba', mao: 'luva',
    formas: {
      1: { alt: 0.74, cor: '#5ec8ff', pele: '#5ec8ff', barriga: '#c9f1ff', sombra: '#3a9ad8', corBraco: '#55bdf5', bracoComp: 0.36, bracoLarg: 0.055,
        olhos: [[-0.15, -0.62, 0.062], [0.13, -0.62, 0.062], [-0.01, -0.7, 0.048]], boca: [0, -0.43, 0.26], bracos: [[-0.33, -0.36], [0.33, -0.36]] },
      2: { alt: 0.86, cor: '#3d8bff', pele: '#3d8bff', barriga: '#a8e0ff', sombra: '#2563c8', corBraco: '#3a82f5', bracoComp: 0.38, bracoLarg: 0.06, barbatana: true,
        olhos: [[-0.16, -0.7, 0.066], [0.12, -0.7, 0.066], [-0.02, -0.79, 0.052]], boca: [0, -0.48, 0.28], bracos: [[-0.36, -0.4], [0.36, -0.4]] },
      3: { alt: 0.98, cor: C3(['#a8fff8', '#2a6ad0', '#0b1450']), pele: '#2a5ab8', barriga: 'rgba(200,240,255,0.35)', sombra: '#1a3a90', corBraco: '#2f62c8', bracoComp: 0.4, bracoLarg: 0.06, barbatana: true, brilho: '#7df9ff',
        olhos: [[-0.17, -0.78, 0.068], [0.12, -0.78, 0.068], [-0.025, -0.88, 0.055]], boca: [0, -0.53, 0.3], bracos: [[-0.38, -0.44], [0.38, -0.44], [-0.34, -0.26], [0.34, -0.26]] },
    },
    atras(ctx) {
      const { F, s, h, g, t } = ctx;
      // cauda de baleia (corda) que abana para trás
      if (!s.cauda) s.cauda = new Corda(7);
      const raiz = ctx.L(-0.28, -0.12), dir = [-0.8, -0.6];
      s.cauda.passo(ctx.dt, raiz, dir, h * 0.05, 0.25, -h * 2, 0.5, t * 0.8, 0);
      const pts = s.cauda.p; traco(g, pts, h * 0.1, h * 0.04, F.pele, ctx.o);
      const pz = pts[pts.length - 1], a = Math.atan2(pz[1] - pts[pts.length - 2][1], pz[0] - pts[pts.length - 2][0]);
      g.save(); g.translate(...pz); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(h * 0.02, -h * 0.1, h * 0.09, -h * 0.09); g.quadraticCurveTo(h * 0.04, 0, h * 0.09, h * 0.09); g.quadraticCurveTo(h * 0.02, h * 0.1, 0, 0);
      g.fillStyle = F.pele; g.fill(); g.lineWidth = ctx.o * 1.2; g.strokeStyle = TINTA; g.stroke(); g.restore();
      if (F.barbatana) for (const l of [-1, 1]) asa(ctx, l, l * 0.36, -0.3, 0.12, 0.12, F.pele, 0.6 + Math.sin(t * 3 + l) * 0.15);
    },
    corpo(ctx) {
      const { F, h, g, o, som, forma } = ctx, A = F.alt;
      for (const l of [-1, 1]) { const b = (ctx.fase + (l > 0 ? 1 : 0)) % 2, lev = b < 0.5 ? Math.sin(b / 0.5 * Math.PI) * 0.02 : 0; const [px, py] = oval(ctx, l * 0.2, -0.03 - lev, 0.12, 0.045, F.sombra, { traco: 1.2 }); for (let i = -1; i <= 1; i++) bola(g, px + (i * 0.05 + l * 0.06) * h, py - h * 0.005, h * 0.022, h * 0.022, F.barriga, o * 0.8); }
      formaL(ctx, [[-0.36, -0.04], [-0.42, -A * 0.4], [-0.32, -A * 0.82], [-0.1, -A * 0.95], [0.1, -A * 0.95], [0.32, -A * 0.82], [0.42, -A * 0.4], [0.36, -0.04], [0, 0]], F.cor, {
        brilho: F.brilho, centro: ctx.L(0, -A * 0.5), raio: h * A * 0.6,
        dentro: () => { bola(g, ...ctx.L(0, -A * 0.18), h * 0.28, h * A * 0.3, F.barriga, 0); g.strokeStyle = 'rgba(27,13,38,0.18)'; g.lineWidth = o; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(...ctx.L(-0.18, -A * (0.08 + i * 0.07))); g.quadraticCurveTo(...ctx.L(0, -A * (0.05 + i * 0.07)), ...ctx.L(0.18, -A * (0.08 + i * 0.07))); g.stroke(); } if (forma === 3) { for (let i = 0; i < 9; i++) { g.fillStyle = '#7df9ff'; g.globalAlpha = 0.5 + 0.5 * Math.sin(ctx.t * 3 + i); bola(g, ...ctx.L(-0.3 + (i % 5) * 0.15, -A * (0.5 + Math.floor(i / 5) * 0.2)), h * 0.012, h * 0.012, '#7df9ff', 0); } g.globalAlpha = 1; } },
      });
      // calombos dos olhos
      F.olhos.forEach(e => oval(ctx, e[0], e[1] + e[2] * 0.15, e[2] * 1.45, e[2] * 1.3, F.pele, { traco: 1.2, brilho: null }));
      reflexo(ctx, -0.25, -A * 0.75, 0.05, 0.022);
      // papo que enche com o grave
      const p = clamp(som.bx);
      oval(ctx, 0, F.boca[1] + 0.09, 0.09 + p * 0.06, 0.05 + p * 0.04, '#ffb0cf', { traco: 1.1 });
    },
    rostoDepois(ctx) {
      const { F, h, g } = ctx, b = ctx.bochecha || 0;
      for (const l of [-1, 1]) { const [x, y] = ctx.L(F.boca[0] + l * 0.08, F.boca[1] - 0.005); g.save(); g.globalAlpha = 0.85; bola(g, x, y, h * (0.035 + b * 0.04), h * (0.03 + b * 0.035), '#ff9ac0', ctx.o * 0.8); g.restore(); }
    },
  },

  lirilu: {
    tipo: 'melodia', inst: 'teremim', mao: 'luva',
    formas: {
      1: { alt: 0.62, cor: '#ffd84a', pele: '#ffd84a', sombra: '#f2b02e', corBraco: '#ffc93a', bracoComp: 0.32, bracoLarg: 0.045,
        olhos: [[0, -0.42, 0.11]], boca: [0, -0.24, 0.075], bracos: [[-0.2, -0.27], [0.2, -0.27]] },
      2: { alt: 0.78, cor: '#fff0c2', pele: '#fff0c2', sombra: '#f2c46e', asa: '#ffb8e8', corBraco: '#ffe08a', bracoComp: 0.36, bracoLarg: 0.045,
        olhos: [[0, -0.5, 0.12]], boca: [0, -0.31, 0.08], bracos: [[-0.2, -0.33], [0.2, -0.33]] },
      3: { alt: 0.9, cor: C3(['#ffffff', '#9fe8ff', '#5a2aa8']), pele: '#7ab8ff', sombra: '#4a6ad0', corBraco: '#9fd0ff', bracoComp: 0.38, bracoLarg: 0.045, brilho: '#19e3ff',
        olhos: [[0, -0.58, 0.125]], boca: [0, -0.38, 0.08], bracos: [[-0.2, -0.38], [0.2, -0.38], [-0.24, -0.56], [0.24, -0.56]] },
    },
    atras(ctx) {
      const { forma: f, F, t, som, h, g } = ctx;
      const bate = Math.sin(t * (f === 1 ? 7 : 2.2)) * (f === 1 ? 0.2 : 0.14) + som.md * 0.12;
      if (f === 1) { for (const l of [-1, 1]) asa(ctx, l, l * 0.12, -0.38, 0.12, 0.1, '#fff6d0', 0.3 + bate, { alfa: 0.9 }); return; }
      const pinta = (gg, w, hh) => { gg.globalAlpha = 0.85; bola(gg, w * 0.55, -hh * 0.45, w * 0.13, w * 0.13, f === 3 ? '#fff' : '#7a33c8', 0); bola(gg, w * 0.55, -hh * 0.45, w * 0.06, w * 0.06, f === 3 ? '#19e3ff' : '#ffd84a', 0); gg.globalAlpha = 1; if (f === 3) { gg.strokeStyle = 'rgba(255,255,255,0.6)'; gg.lineWidth = 1.2; for (let i = 0; i < 4; i++) { gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(w * (0.4 + i * 0.2), -hh * (0.9 - i * 0.25)); gg.stroke(); } } };
      const c1 = f === 3 ? { lin: ['rgba(220,255,255,0.75)', 'rgba(150,120,255,0.7)', 'rgba(255,170,240,0.7)'] } : F.asa;
      for (const l of [-1, 1]) {
        asa(ctx, l, l * 0.08, -F.alt * 0.62, 0.42, 0.42, c1, 0.15 + bate, { brilho: F.brilho, dentro: pinta, alfa: f === 3 ? 0.85 : 1 });
        asa(ctx, l, l * 0.08, -F.alt * 0.45, 0.26, 0.2, f === 3 ? c1 : '#ffd84a', -0.7 + bate * 0.6, { alfa: f === 3 ? 0.8 : 1 });
      }
      if (f === 3 && Math.random() < 0.15) { const [x, y] = ctx.L((Math.random() - 0.5) * 0.9, -F.alt * (0.4 + Math.random() * 0.5)); ctx.fx.estrela(x, y, '#cfefff', h); }
    },
    corpo(ctx) {
      const { F, h, g, forma: f } = ctx, A = F.alt;
      pe(ctx, -0.09, F.sombra, -1, 0.05); pe(ctx, 0.09, F.sombra, 1, 0.05);
      antena(ctx, -0.07, -A * 0.95, -0.12, -0.18, F.sombra, null, 0.014);
      antena(ctx, 0.07, -A * 0.95, 0.12, -0.18, F.sombra, null, 0.014);
      // penas das antenas
      // corpo peludo: contorno com tufos
      const P = []; const N = 18; for (let i = 0; i < N; i++) { const a = i / N * TAU, r = (i % 2 ? 0.27 : 0.3) * (A / 0.62) * 0.8; P.push([Math.cos(a) * r * 0.95, -A * 0.5 + Math.sin(a) * r * 1.02 + (Math.sin(a) > 0.7 ? 0.02 : 0)]); }
      formaL(ctx, P, F.cor, { brilho: F.brilho, centro: ctx.L(0, -A * 0.55), raio: h * A * 0.55, dentro: () => { bola(g, ...ctx.L(0, -A * 0.12), h * 0.2, h * 0.08, F.sombra, 0); if (f >= 2) { g.globalAlpha = 0.5; bola(g, ...ctx.L(0, -A * 0.22), h * 0.1, h * 0.12, '#fff', 0); g.globalAlpha = 1; } } });
      reflexo(ctx, -0.14, -A * 0.78, 0.04, 0.02);
    },
  },

  prismo: {
    tipo: 'melodia', inst: 'teclado', mao: 'luva',
    formas: {
      1: { alt: 0.76, cor: '#7df9ff', pele: '#7df9ff', sombra: '#3ec9e0', corpo2: '#5b6fd8', corBraco: '#5b6fd8', bracoComp: 0.36, bracoLarg: 0.045, gema: 0.22, lados: 6,
        olhos: [[-0.075, -0.56, 0.05], [0.075, -0.56, 0.05]], boca: [0, -0.465, 0.065], bracos: [[-0.13, -0.28], [0.13, -0.28]] },
      2: { alt: 0.9, cor: { lin: ['#c8fff8', '#c8a0ff', '#ffb0e0'] }, pele: '#d6c4ff', sombra: '#9a7ae0', corpo2: '#6a4fd8', corBraco: '#6a4fd8', bracoComp: 0.38, bracoLarg: 0.045, gema: 0.27, lados: 8, coroa: true,
        olhos: [[-0.09, -0.64, 0.055], [0.09, -0.64, 0.055]], boca: [0, -0.53, 0.07], bracos: [[-0.14, -0.3], [0.14, -0.3]] },
      3: { alt: 1.0, cor: C3(['#ffffff', '#ff9ae6', '#3a1a9a']), pele: '#9a6ae0', sombra: '#5a2aa8', corpo2: '#3a1a9a', corBraco: '#5a3ac8', bracoComp: 0.4, bracoLarg: 0.045, gema: 0.3, lados: 8, coroa: true, cacos: true, brilho: '#7dff9a',
        olhos: [[-0.1, -0.7, 0.058], [0.1, -0.7, 0.058], [0, -0.82, 0.045]], boca: [0, -0.58, 0.075], bracos: [[-0.14, -0.32], [0.14, -0.32], [-0.17, -0.22], [0.17, -0.22]] },
    },
    atras(ctx) {
      const { F, t, h, g, s } = ctx;
      // arco-íris atrás da cabeça
      const [cx, cy] = ctx.L(0, -F.alt * 0.62);
      g.save(); g.globalAlpha = 0.25 + s.pulso * 0.3 + (s.i.raio || 0) * 0.4; s.i.raio = (s.i.raio || 0) * Math.exp(-ctx.dt * 4);
      for (let i = 0; i < 6; i++) { g.strokeStyle = hsl(i * 55 + t * 30, 95, 65); g.lineWidth = h * 0.02; g.beginPath(); g.arc(cx, cy, h * (F.gema * 1.25 + i * 0.022), Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
      g.restore();
      if (F.cacos) for (let i = 0; i < 5; i++) { const a = t * 0.9 + i * TAU / 5, x = cx + Math.cos(a) * h * 0.42, y = cy + Math.sin(a) * h * 0.16; g.save(); g.translate(x, y); g.rotate(t * 2 + i); g.shadowColor = F.brilho; g.shadowBlur = h * 0.03; g.fillStyle = hsl(i * 70 + t * 40, 90, 75); g.beginPath(); g.moveTo(0, -h * 0.035); g.lineTo(h * 0.022, 0); g.lineTo(0, h * 0.035); g.lineTo(-h * 0.022, 0); g.closePath(); g.fill(); g.shadowBlur = 0; g.lineWidth = ctx.o * 0.7; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
    },
    corpo(ctx) {
      const { F, h, g, t, o } = ctx, A = F.alt;
      pe(ctx, -0.08, F.corpo2, -1, 0.05); pe(ctx, 0.08, F.corpo2, 1, 0.05);
      oval(ctx, 0, -0.2, 0.14, 0.17, F.corpo2, { dentro: () => { g.globalAlpha = 0.3; bola(g, ...ctx.L(-0.05, -0.26), h * 0.04, h * 0.06, '#fff', 0); g.globalAlpha = 1; } });
      // gema facetada
      const n = F.lados, R = F.gema, cy = -A * 0.62, rot0 = Math.PI / n;
      const P = []; for (let i = 0; i < n; i++) { const a = rot0 + i * TAU / n - Math.PI / 2; P.push([Math.cos(a) * R * 0.92, cy + Math.sin(a) * R]); }
      const Pp = P.map(p => ctx.L(...p));
      pintar(ctx, () => { g.beginPath(); Pp.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); }, F.cor, {
        brilho: F.brilho, centro: ctx.L(0, cy), raio: h * R,
        dentro: () => {
          const C = ctx.L(0, cy - R * 0.1);
          for (let i = 0; i < n; i++) { g.fillStyle = hsl((i * 360 / n + t * 25) % 360, 90, 80); g.globalAlpha = 0.28; g.beginPath(); g.moveTo(...C); g.lineTo(...Pp[i]); g.lineTo(...Pp[(i + 1) % n]); g.closePath(); g.fill(); }
          g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = o * 0.7; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(...C); g.lineTo(...Pp[i]); g.stroke(); }
          g.globalAlpha = 1;
        },
      });
      if (F.coroa) for (let i = -2; i <= 2; i++) { const [x, y] = ctx.L(i * 0.06, cy - R - 0.03 + Math.abs(i) * 0.015); g.save(); g.translate(x, y); g.rotate(ctx.rot); g.fillStyle = hsl(i * 50 + 180 + t * 30, 90, 75); g.beginPath(); g.moveTo(0, -h * 0.05); g.lineTo(h * 0.02, 0); g.lineTo(-h * 0.02, 0); g.closePath(); g.fill(); g.lineWidth = o * 0.7; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      reflexo(ctx, -R * 0.45, cy - R * 0.5, 0.04, 0.02, 0.7);
    },
  },

  uivara: {
    tipo: 'vozes', inst: 'microfone', mao: 'folha',
    formas: {
      1: { alt: 0.8, cor: '#ff6fa8', pele: '#ffe066', sombra: '#e0457f', centro: '#ffe066', caule: '#4fbf5a', corBraco: '#5fd06a', bracoComp: 0.34, bracoLarg: 0.04, petalas: 6, vaso: '#c8743a',
        olhos: [[-0.065, -0.7, 0.042], [0.065, -0.7, 0.042]], boca: [0, -0.6, 0.11], bracos: [[-0.025, -0.36], [0.025, -0.36]] },
      2: { alt: 0.92, cor: '#ff3d8b', cor2: '#ffc4f0', pele: '#ffe066', sombra: '#c82a6a', centro: '#ffe066', caule: '#3fb04e', corBraco: '#4fc05c', bracoComp: 0.38, bracoLarg: 0.045, petalas: 9, vaso: '#a85a2c',
        olhos: [[-0.075, -0.79, 0.046], [0.075, -0.79, 0.046]], boca: [0, -0.68, 0.12], bracos: [[-0.025, -0.4], [0.025, -0.4]] },
      3: { alt: 1.0, cor: C3(['#fff1fa', '#ff4fd8', '#5a1a8a']), cor2: '#ffe98a', pele: '#ffe98a', sombra: '#8a1a6a', centro: '#ffe98a', caule: '#2aa89a', corBraco: '#36c0b0', bracoComp: 0.4, bracoLarg: 0.045, petalas: 12, vaso: C3(['#9fe8ff', '#5a2aa8', '#1a0d52']), brilho: '#ff8af0',
        olhos: [[-0.08, -0.86, 0.05], [0.08, -0.86, 0.05], [0, -0.94, 0.038]], boca: [0, -0.74, 0.13], bracos: [[-0.025, -0.42], [0.025, -0.42], [-0.025, -0.27], [0.025, -0.27]] },
    },
    corpo(ctx) {
      const { F, h, g, t, s, o, som, forma } = ctx, A = F.alt;
      const sway = Math.sin(ctx.fase * Math.PI / 2) * 0.03 - s.rot.v * 0.02 + som.env * 0.01;
      ctx.cab = [sway, -som.env * 0.015];
      const cy = F.boca[1] - 0.04 + ctx.cab[1];
      // caule
      traco(g, [ctx.L(0, -0.16), ctx.L(sway * 0.3, -0.35), ctx.L(sway * 0.8, -0.5), ctx.L(sway, cy + 0.04)], h * 0.05, h * 0.04, F.caule, o);
      // folhas extras paradas no caule
      for (const l of [-1, 1]) { g.save(); const [x, y] = ctx.L(sway * 0.2, -0.24); g.translate(x, y); g.rotate(l > 0 ? -0.5 : Math.PI + 0.5); g.scale(1, l); maoDe(g, [0, 0], 0, h * 0.06, F.caule, o, 'folha'); g.restore(); }
      // vaso
      formaL(ctx, [[-0.15, 0], [-0.19, -0.15], [0.19, -0.15], [0.15, 0]], F.vaso, { brilho: forma === 3 ? F.brilho : null });
      oval(ctx, 0, -0.16, 0.21, 0.035, typeof F.vaso === 'string' ? '#e08a50' : '#9fe8ff');
      // pétalas: cada uma atrasa um pouco (follow-through)
      const n = F.petalas, R = 0.13 + forma * 0.02;
      s.i.pet = s.i.pet || new Mola(0, 60, 5); s.i.pet.alvo = s.rot.v * 0.4 + som.env * 0.2; const pv = s.i.pet.passo(ctx.dt);
      for (let k = 0; k < (forma >= 2 ? 2 : 1); k++) for (let i = 0; i < n; i++) {
        const a = i / n * TAU + k * Math.PI / n + Math.sin(t * 1.5 + i) * 0.05 + pv * (i % 2 ? 1 : -1) * 0.2;
        const d = R * (k ? 0.78 : 1) * (1 + som.env * 0.08);
        const [px, py] = ctx.L(sway + Math.cos(a) * d, cy + Math.sin(a) * d * 0.95);
        g.save(); g.translate(px, py); g.rotate(a + ctx.rot);
        const cP = k ? (F.cor2 || '#ffc4f0') : F.cor;
        pintar({ ...ctx, L: (u, v) => [u, v] }, () => { g.beginPath(); g.ellipse(0, 0, h * 0.11, h * 0.055, 0, 0, TAU); }, cP, { centro: [0, 0], raio: h * 0.1, brilho: forma === 3 && !k ? F.brilho : null, traco: 1.2 });
        g.restore();
      }
      oval(ctx, sway, cy, R * 0.9, R * 0.88, F.centro, { dentro: () => { g.globalAlpha = 0.35; for (let i = 0; i < 8; i++) bola(g, ...ctx.L(sway + Math.cos(i) * R * 0.6, cy + Math.sin(i * 1.7) * R * 0.5), h * 0.008, h * 0.008, '#a85a2c', 0); g.globalAlpha = 1; } });
      if (forma === 3 && Math.random() < 0.2) { const [x, y] = ctx.L(sway + (Math.random() - 0.5) * 0.3, cy - 0.1); ctx.fx.estrela(x, y, '#ffe98a', h); }
    },
    rostoDepois(ctx) {
      // dentinhos da flor carnívora quando a boca abre
      const { F, h, g, o } = ctx, ab = ctx.abV || 0; if (ab < 0.15) return;
      const [bx, by] = ctx.L(F.boca[0] + ctx.cab[0], F.boca[1] + ctx.cab[1]); const w = F.boca[2] * h;
      g.fillStyle = '#fff'; g.strokeStyle = TINTA; g.lineWidth = o * 0.6;
      for (let i = 0; i < 4; i++) { const xx = bx - w * 0.33 + i * w * 0.22; g.beginPath(); g.moveTo(xx - w * 0.06, by - w * 0.06); g.lineTo(xx, by + w * 0.06 * ab); g.lineTo(xx + w * 0.06, by - w * 0.06); g.closePath(); g.fill(); g.stroke(); }
    },
  },

  duoda: {
    tipo: 'vozes', inst: 'dueto', mao: 'luva', semRosto: true,
    formas: {
      1: { alt: 0.78, cor: { lin: ['#ff8fc7', '#c8a8ff', '#8fc9ff'] }, pele: '#d0a8f0', sombra: '#a07ad0', corBraco: '#c49aee', bracoComp: 0.34, bracoLarg: 0.05,
        cabecas: [[-0.15, -0.62, 0.13, '#ff8fc7'], [0.15, -0.62, 0.13, '#8fc9ff']], bracos: [[-0.24, -0.3], [0.24, -0.3]] },
      2: { alt: 0.9, cor: { lin: ['#ff6fb0', '#b98aff', '#6fb5ff'] }, pele: '#c090f0', sombra: '#8a5ad0', corBraco: '#b07ae8', bracoComp: 0.38, bracoLarg: 0.055, topete: true,
        cabecas: [[-0.17, -0.7, 0.145, '#ff6fb0'], [0.17, -0.7, 0.145, '#6fb5ff']], bracos: [[-0.27, -0.34], [0.27, -0.34], [-0.25, -0.24], [0.25, -0.24]] },
      3: { alt: 1.0, cor: C3(['#ffffff', '#c86bff', '#1a0d52']), pele: '#7a4ac8', sombra: '#4a2a98', corBraco: '#8a5ad8', bracoComp: 0.4, bracoLarg: 0.055, topete: true, halo: true, brilho: '#ffc4f0',
        cabecas: [[-0.18, -0.77, 0.15, C3(['#fff0fa', '#ff6fb0', '#5a1a6a'])], [0.18, -0.77, 0.15, C3(['#f0faff', '#6fb5ff', '#1a2a6a'])]], bracos: [[-0.28, -0.38], [0.28, -0.38], [-0.26, -0.27], [0.26, -0.27]] },
    },
    corpo(ctx) {
      const { F, h, g, t, s, fase } = ctx;
      // as cabeças balançam para lados opostos e às vezes se olham
      const ph = Math.sin(fase * Math.PI / 2);
      ctx.cabs = [[ph * 0.025, Math.max(0, -ph) * -0.012], [ph * 0.025, Math.max(0, ph) * -0.012]];
      pe(ctx, -0.1, F.sombra, -1, 0.06); pe(ctx, 0.1, F.sombra, 1, 0.06);
      F.cabecas.forEach((c, q) => traco(g, [ctx.L(c[0] * 0.5, -0.4), ctx.L(c[0] * 0.85 + ctx.cabs[q][0] * 0.5, (c[1] - 0.4) / 2 - 0.05), ctx.L(c[0] + ctx.cabs[q][0], c[1] + ctx.cabs[q][1] + c[2] * 0.5)], h * 0.09, h * 0.075, F.pele, ctx.o));
      formaL(ctx, [[-0.27, -0.02], [-0.31, -0.24], [-0.2, -0.46], [0, -0.5], [0.2, -0.46], [0.31, -0.24], [0.27, -0.02], [0, 0.005]], F.cor, { brilho: F.brilho, centro: ctx.L(0, -0.26), raio: h * 0.34, de: ctx.L(-0.3, -0.25), ate: ctx.L(0.3, -0.25), dentro: () => { g.globalAlpha = 0.3; bola(g, ...ctx.L(0, -0.12), h * 0.18, h * 0.1, '#fff', 0); g.globalAlpha = 1; } });
      const bocas = s.i.duo ? [clamp(s.i.duo.a.x), clamp(s.i.duo.b.x)] : [0, 0];
      const olharDuo = s.plateia && Math.sin(t * 0.7) > 0.3, ol0 = s.olhar.p, sob = s.sobr.x, erg = clamp(s.ergue.x, -0.3, 1.5);
      F.cabecas.forEach((c, q) => {
        const u = c[0] + ctx.cabs[q][0], v = c[1] + ctx.cabs[q][1], r = c[2], l = q ? 1 : -1;
        if (F.halo) { g.save(); g.strokeStyle = '#ffe98a'; g.lineWidth = ctx.o * 1.6; g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.04; const [hx, hy] = ctx.L(u, v - r - 0.06); g.beginPath(); g.ellipse(hx, hy + Math.sin(t * 2 + q) * h * 0.006, h * 0.09, h * 0.022, ctx.rot, 0, TAU); g.stroke(); g.restore(); }
        if (F.topete) for (let i = -1; i <= 1; i++) antena(ctx, u + i * 0.04, v - r * 0.9, i * 0.05 + l * 0.02, -0.08, typeof c[3] === 'string' ? c[3] : F.pele, null, 0.03);
        oval(ctx, u, v, r, r * 0.95, c[3], { brilho: F.brilho, rot: l * 0.08 });
        reflexo(ctx, u - r * 0.45, v - r * 0.5, 0.03, 0.015);
        // rosto de cada cabeça
        const ol = olharDuo ? [-l * 0.8, 0] : ol0;
        for (const e of [-1, 1]) { const [ex, ey] = ctx.L(u + e * r * 0.38, v - r * 0.15); olho(g, ex, ey, r * 0.32 * h * ctx.sx, { fecha: q ? ctx.fecha : ctx.fecha2, olhar: ol, esc: 1, feliz: ctx.feliz ? 1 : 0, sobr: sob, ergue: erg + bocas[q] * 0.6, lado: e < 0 ? 1 : -1, brilho: F.brilho, estica: 0 }, ctx.o, typeof c[3] === 'string' ? c[3] : F.pele); }
        const [bx, by] = ctx.L(u, v + r * 0.4); boca(g, bx, by, r * 0.62 * h, { abre: bocas[q], largo: 0.85, sorriso: 0.5, lingua: 0 }, ctx.o);
        if (F.brilho == null) { g.save(); g.globalAlpha = 0.4; bola(g, ...ctx.L(u - l * r * 0.62, v + r * 0.2), r * 0.16 * h, r * 0.1 * h, '#ff6f9a', 0); g.restore(); }
      });
    },
  },

  zzapt: {
    tipo: 'efeitos', inst: 'painel', mao: 'pinca', flutua: 0.06,
    formas: {
      1: { alt: 0.76, cor: { lin: ['#ffffff', '#b9c8dc', '#6f84a0'] }, pele: '#b9c8dc', sombra: '#6f84a0', corBraco: '#8a9cb4', bracoComp: 0.36, bracoLarg: 0.04, cabos: 3, visor: true,
        olhos: [[-0.08, -0.6, 0.048], [0.08, -0.6, 0.048]], boca: [0, -0.5, 0.08], bracos: [[-0.27, -0.47], [0.27, -0.47]] },
      2: { alt: 0.88, cor: { lin: ['#f4fff0', '#a8d88a', '#4f7a60'] }, pele: '#a8d88a', sombra: '#4f7a60', corBraco: '#6f9a80', bracoComp: 0.4, bracoLarg: 0.042, cabos: 5, visor: true, antena: true,
        olhos: [[-0.09, -0.67, 0.052], [0.09, -0.67, 0.052]], boca: [0, -0.56, 0.085], bracos: [[-0.28, -0.5], [0.28, -0.5]] },
      3: { alt: 1.0, cor: C3(['#f4ffd0', '#36c3ff', '#0b1a4a']), pele: '#36a3e0', sombra: '#1a3a80', corBraco: '#3a8ad0', bracoComp: 0.42, bracoLarg: 0.042, cabos: 7, visor: true, antena: true, energia: true, brilho: '#9dff2e',
        olhos: [[-0.1, -0.74, 0.055], [0.1, -0.74, 0.055]], boca: [0, -0.62, 0.09], bracos: [[-0.29, -0.55], [0.29, -0.55], [-0.3, -0.48], [0.3, -0.48]] },
    },
    corpo(ctx) {
      const { F, h, g, t, s, o } = ctx, A = F.alt, saia = -A * 0.45;
      // cabos-tentáculo com tomadas na ponta
      for (let i = 0; i < F.cabos; i++) {
        if (!s.tent) s.tent = []; if (!s.tent[i]) s.tent[i] = new Corda(8);
        const u = (i / (F.cabos - 1) - 0.5) * 0.36, raiz = ctx.L(u, saia), dir = [u * 0.6 - Math.sin(ctx.rot), 1]; const dd = Math.hypot(...dir); dir[0] /= dd; dir[1] /= dd;
        s.tent[i].passo(ctx.dt, raiz, dir, h * (A * 0.5) / 7, 0.2, h * 6, 0.3, t, i * 1.3);
        const pts = s.tent[i].p; traco(g, pts, h * 0.03, h * 0.025, i % 2 ? '#2b2440' : '#4a3a66', o * 0.8);
        const pz = pts[pts.length - 1]; g.fillStyle = '#d9d2c3'; g.fillRect(pz[0] - h * 0.015, pz[1] - h * 0.01, h * 0.03, h * 0.03); g.lineWidth = o * 0.7; g.strokeStyle = TINTA; g.strokeRect(pz[0] - h * 0.015, pz[1] - h * 0.01, h * 0.03, h * 0.03);
        if (s.pulso > 0.5 && Math.random() < 0.08) ctx.fx.faisca(pz[0], pz[1] + h * 0.02, '#e8ff7a', 2, 0.4, h);
      }
      if (F.antena) { const p = antena(ctx, 0.05, -A * 0.98, 0.04, -0.14, '#6f84a0', '#ff4fd8', 0.016); if (Math.random() < 0.05 + s.pulso * 0.2) ctx.fx.faisca(...p, '#e8ff7a', 2, 0.5, h); }
      // domo metálico com parafusos
      const L2 = 0.3 + ctx.forma * 0.01;
      const P = [[-L2, saia], [-L2 * 1.05, -A * 0.75], [-L2 * 0.5, -A * 0.98], [0, -A], [L2 * 0.5, -A * 0.98], [L2 * 1.05, -A * 0.75], [L2, saia], [0, saia + 0.05]];
      formaL(ctx, P, F.cor, { brilho: F.brilho, alfa: F.energia ? 0.88 : 1, centro: ctx.L(0, -A * 0.7), raio: h * 0.35, dentro: () => {
        bola(g, ...ctx.L(0, saia + 0.01), h * L2, h * 0.05, F.sombra, 0);
        for (let i = 0; i < 7; i++) bola(g, ...ctx.L(-L2 * 0.85 + i * L2 * 0.283, saia - 0.025), h * 0.01, h * 0.01, '#fff', ctx.o * 0.5);
        if (F.energia) for (let i = 0; i < 2; i++) { g.strokeStyle = '#e8ff7a'; g.lineWidth = o; g.globalAlpha = 0.6; g.beginPath(); let [a, b] = ctx.L(-L2 * 0.8, -A * (0.6 + i * 0.15)); g.moveTo(a, b); for (let j = 1; j <= 6; j++) { const [c2, d] = ctx.L(-L2 * 0.8 + j * L2 * 0.27, -A * (0.6 + i * 0.15) + (Math.random() - 0.5) * 0.05); g.lineTo(c2, d); } g.stroke(); g.globalAlpha = 1; }
      } });
      // visor escuro onde ficam os olhos
      const [vx, vy] = ctx.L(0, F.olhos[0][1] + 0.04);
      g.save(); g.translate(vx, vy); g.rotate(ctx.rot); g.fillStyle = '#0b1a2a'; g.beginPath(); g.roundRect(-h * 0.2 * ctx.sx, -h * 0.11, h * 0.4 * ctx.sx, h * 0.2, h * 0.07); g.fill(); g.lineWidth = o * 1.2; g.strokeStyle = TINTA; g.stroke();
      g.globalAlpha = 0.08; g.fillStyle = '#9dff2e'; for (let i = 0; i < 6; i++) g.fillRect(-h * 0.19, -h * 0.1 + i * h * 0.033, h * 0.38, h * 0.012); g.restore();
      reflexo(ctx, -L2 * 0.55, -A * 0.85, 0.05, 0.02, 0.6);
    },
    olhosCor: '#9dff2e',
  },

  bolhon: {
    tipo: 'efeitos', inst: 'discos', mao: 'gosma',
    formas: {
      1: { alt: 0.72, cor: '#9dff2e', pele: '#9dff2e', sombra: '#5fc01a', corBraco: '#8ef02a', bracoComp: 0.34, bracoLarg: 0.055, caldeirao: '#2b2440',
        olhos: [[-0.08, -0.53, 0.058], [0.085, -0.55, 0.048]], boca: [0, -0.42, 0.1], bracos: [[-0.2, -0.4], [0.2, -0.4]] },
      2: { alt: 0.86, cor: '#c4ff3d', pele: '#c4ff3d', sombra: '#8ac01a', manchas: '#a24bff', corBraco: '#b4f030', bracoComp: 0.38, bracoLarg: 0.06, caldeirao: '#3a2d4f',
        olhos: [[-0.1, -0.64, 0.064], [0.1, -0.66, 0.052], [0.01, -0.76, 0.04]], boca: [0, -0.5, 0.12], bracos: [[-0.23, -0.45], [0.23, -0.45], [-0.2, -0.36], [0.2, -0.36]] },
      3: { alt: 0.98, cor: C3(['#ffffd0', '#3ccf6a', '#0d2a3a']), pele: '#3ccf6a', sombra: '#1a7a4a', corBraco: '#3ccf6a', bracoComp: 0.4, bracoLarg: 0.06, caldeirao: C3(['#9fe8ff', '#3a2d8f', '#120b30']), brilho: '#e8ff7a',
        olhos: [[-0.11, -0.73, 0.068], [0.11, -0.75, 0.056], [0, -0.86, 0.045]], boca: [0, -0.58, 0.13], bracos: [[-0.25, -0.5], [0.25, -0.5], [-0.22, -0.4], [0.22, -0.4]] },
    },
    corpo(ctx) {
      const { F, h, g, t, s, o, som } = ctx, A = F.alt;
      // gosma tremendo (raio do contorno muda com o tempo e com o som)
      const N = 16, P = []; const cy = -A * 0.52, ry = A * 0.48, rx = 0.25 + ctx.forma * 0.015;
      for (let i = 0; i < N; i++) {
        const a = Math.PI + i / (N - 1) * Math.PI, w = 1 + Math.sin(t * 4 + i * 1.9) * 0.04 + som.al * 0.05 * Math.sin(i * 3 + t * 9);
        P.push([Math.cos(a) * rx * w, Math.min(-0.22, cy + Math.sin(a) * ry * w)]);
      }
      P.push([rx * 1.05, -0.22], [0, -0.2], [-rx * 1.05, -0.22]);
      formaL(ctx, P, F.cor, { brilho: F.brilho, centro: ctx.L(0, cy), raio: h * A * 0.5, dentro: () => {
        if (F.manchas) { g.globalAlpha = 0.45; for (let i = 0; i < 5; i++) bola(g, ...ctx.L(-0.15 + i * 0.075, cy + Math.sin(i * 2.1) * 0.12), h * 0.025, h * 0.02, F.manchas, 0); g.globalAlpha = 1; }
        g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { const q = (t * 0.3 + i * 0.25) % 1; bola(g, ...ctx.L(-0.12 + i * 0.08, -0.25 - q * A * 0.6), h * 0.015 * (1 - q * 0.5), h * 0.015 * (1 - q * 0.5), '#fff', o * 0.4); } g.globalAlpha = 1;
      } });
      reflexo(ctx, -rx * 0.5, cy - ry * 0.6, 0.045, 0.022, 0.65);
      // caldeirão na frente da gosma
      for (const l of [-1, 1]) traco(g, [ctx.L(l * 0.2, -0.08), ctx.L(l * 0.24, 0)], h * 0.035, h * 0.03, '#241b33', o);
      formaL(ctx, [[-0.32, -0.25], [-0.34, -0.14], [-0.22, -0.03], [0, -0.01], [0.22, -0.03], [0.34, -0.14], [0.32, -0.25]], F.caldeirao, { brilho: ctx.forma === 3 ? F.brilho : null, centro: ctx.L(0, -0.14), raio: h * 0.32, dentro: () => { g.globalAlpha = 0.25; bola(g, ...ctx.L(-0.16, -0.16), h * 0.05, h * 0.03, '#fff', 0); g.globalAlpha = 1; } });
      oval(ctx, 0, -0.25, 0.34, 0.045, '#4a3a66');
      // pingos escorrendo pela borda
      for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i * 0.37) % 1, u = -0.22 + i * 0.2; oval(ctx, u, -0.22 + q * 0.06, 0.02, 0.025 + q * 0.015, F.cor, { traco: 1 }); }
      if (Math.random() < 0.015 + som.al * 0.02) { const l = Math.random() < 0.5 ? -1 : 1, [x, y] = ctx.L(l * (0.18 + Math.random() * 0.12), -0.28); s.fx.bolha(x, y, h * (0.01 + Math.random() * 0.015), h); }
    },
  },

  nebula: {
    tipo: 'lenda', inst: 'batuta', mao: 'fumaca', flutua: 0.1,
    formas: {
      1: { alt: 0.9, cor: { lin: ['#fff4c2', '#ffb3e6', '#c48aff'] }, pele: '#ffd6ec', sombra: '#c48aff', corBraco: '#ffc4e8', bracoComp: 0.36, bracoLarg: 0.045, brilho: '#ffd84a',
        olhos: [[-0.065, -0.79, 0.045], [0.065, -0.79, 0.045]], boca: [0, -0.7, 0.06], bracos: [[-0.14, -0.6], [0.14, -0.6]] },
      2: { alt: 0.95, cor: { lin: ['#ffe98a', '#ff6fd8', '#8a5bff'] }, pele: '#ffb8e0', sombra: '#8a5bff', corBraco: '#ffaad8', bracoComp: 0.38, bracoLarg: 0.045, brilho: '#ffd84a', coroa: true,
        olhos: [[-0.065, -0.82, 0.047], [0.065, -0.82, 0.047]], boca: [0, -0.73, 0.06], bracos: [[-0.14, -0.62], [0.14, -0.62], [-0.13, -0.52], [0.13, -0.52]] },
      3: { alt: 1.0, cor: C3(['#fffbe0', '#ff8af0', '#3a1a8a']), pele: '#c86bff', sombra: '#3a1a8a', corBraco: '#e0a0ff', bracoComp: 0.4, bracoLarg: 0.045, brilho: '#ffd84a', coroa: true, terceiro: true,
        olhos: [[-0.065, -0.86, 0.048], [0.065, -0.86, 0.048], [0, -0.95, 0.035]], boca: [0, -0.77, 0.062], bracos: [[-0.14, -0.66], [0.14, -0.66], [-0.13, -0.56], [0.13, -0.56], [-0.12, -0.46], [0.12, -0.46]] },
    },
    atras(ctx) {
      const { F, h, g, t } = ctx;
      // aura de raios girando
      const [cx, cy] = ctx.L(0, -F.alt * 0.72);
      g.save(); g.translate(cx, cy); g.rotate(t * 0.2); g.globalAlpha = 0.16 + ctx.s.pulso * 0.12;
      for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.fillStyle = i % 2 ? '#ffe98a' : '#ff8af0'; g.beginPath(); g.moveTo(0, 0); g.lineTo(h * 0.035, -h * 0.36); g.lineTo(-h * 0.035, -h * 0.36); g.closePath(); g.fill(); }
      g.restore();
      // cauda de fumaça
      for (let i = 0; i < 7; i++) { const q = i / 6, u = Math.sin(t * 1.3 + i * 0.9) * 0.05 * q, v = -0.45 + q * 0.42; g.save(); g.globalAlpha = 0.85 - q * 0.45; oval(ctx, u, v, 0.15 - q * 0.1, 0.09 - q * 0.05, F.cor.cosmo ? F.cor : { lin: F.cor.lin.slice().reverse() }, { traco: q > 0.6 ? 0 : 1.2, centro: ctx.L(u, v), raio: h * 0.15 }); g.restore(); }
    },
    corpo(ctx) {
      const { F, h, g, t, o } = ctx;
      formaL(ctx, [[-0.16, -0.42], [-0.2, -0.6], [-0.12, -0.72], [0, -0.75], [0.12, -0.72], [0.2, -0.6], [0.16, -0.42], [0, -0.38]], F.cor, { brilho: F.brilho, centro: ctx.L(0, -0.58), raio: h * 0.22 });
      // cabeça com máscara serena
      oval(ctx, 0, F.olhos[0][1] + 0.02, 0.15, 0.14, F.cor, { brilho: F.brilho, centro: ctx.L(0, F.olhos[0][1]), raio: h * 0.15 });
      g.save(); const [mx, my] = ctx.L(0, F.olhos[0][1] + 0.005); g.translate(mx, my); g.rotate(ctx.rot); g.globalAlpha = 0.55; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, h * 0.12, h * 0.065, 0, 0, TAU); g.fill(); g.restore();
      if (F.coroa) for (let i = -2; i <= 2; i++) { const [x, y] = ctx.L(i * 0.05, F.olhos[0][1] - 0.15 + Math.abs(i) * 0.02); g.save(); g.translate(x, y); g.rotate(ctx.rot + i * 0.2); g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.03; g.fillStyle = '#ffe98a'; g.beginPath(); g.moveTo(0, -h * 0.06); g.lineTo(h * 0.018, 0); g.lineTo(-h * 0.018, 0); g.closePath(); g.fill(); g.shadowBlur = 0; g.lineWidth = o * 0.6; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else { g.save(); g.strokeStyle = '#ffe98a'; g.lineWidth = o * 1.8; g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.05; const [hx, hy] = ctx.L(0, F.olhos[0][1] - 0.17); g.beginPath(); g.ellipse(hx, hy + Math.sin(t * 2) * h * 0.008, h * 0.12, h * 0.03, ctx.rot, 0, TAU); g.stroke(); g.restore(); }
      if (Math.random() < 0.12) { const [x, y] = ctx.L((Math.random() - 0.5) * 0.5, -0.2 - Math.random() * 0.6); ctx.fx.estrela(x, y, '#ffe98a', h); }
    },
  },

  olhozao: {
    tipo: 'lenda', inst: 'coro', mao: 'luva', semRosto: true, flutua: 0.03,
    formas: {
      1: { alt: 0.78, cor: '#c98bff', pele: '#c98bff', sombra: '#9a5ae8', n: 7, raio: 0.3 },
      2: { alt: 0.9, cor: { lin: ['#ffb0e0', '#c86bff', '#7a33c8'] }, pele: '#c86bff', sombra: '#7a33c8', n: 11, raio: 0.36 },
      3: { alt: 1.0, cor: C3(['#ffe0fa', '#a24bff', '#1a0d52']), pele: '#7a3ad0', sombra: '#3a1a8a', n: 16, raio: 0.4, brilho: '#ff8af0' },
    },
    corpo(ctx) {
      const { F, h, g, t, s, o, som } = ctx;
      const R = F.raio, cy = -R - 0.06;
      // perninhas-tentáculo
      for (let i = 0; i < 4; i++) {
        if (!s.tent) s.tent = []; if (!s.tent[i]) s.tent[i] = new Corda(6);
        const u = -0.18 + i * 0.12, raiz = ctx.L(u, cy + R * 0.85), dir = [u * 0.8, 1]; const dd = Math.hypot(...dir);
        s.tent[i].passo(ctx.dt, raiz, [dir[0] / dd, dir[1] / dd], h * 0.022, 0.25, h * 5, 0.4, t, i * 2);
        traco(g, s.tent[i].p, h * 0.05, h * 0.025, F.pele, o);
      }
      // massa de olhos: contorno encaroçado
      const N = 14, P = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, w = 1 + Math.sin(i * 2.7) * 0.06 + Math.sin(t * 2 + i) * 0.015; P.push([Math.cos(a) * R * w, cy + Math.sin(a) * R * 0.92 * w]); }
      formaL(ctx, P, F.cor, { brilho: F.brilho, centro: ctx.L(0, cy), raio: h * R });
      // olhos espalhados em espiral (girassol), cada um com boca que canta numa altura
      if (!s.i.olhos || s.i.olhos.length !== F.n) s.i.olhos = Array.from({ length: F.n }, (_, i) => ({ pisca: 0, prox: Math.random() * 3, olhar: new Mola2(0, 0, 40 + Math.random() * 40, 9), alvo: [0, 0], troca: 0, boca: new Mola(0, 260, 16) }));
      const E = s.i.olhos;
      E.forEach((e, i) => {
        const k = (i + 0.5) / F.n, a = i * 2.399, d = Math.sqrt(k) * R * 0.8, r = R * 0.8 * Math.sqrt(Math.PI / F.n) * (0.36 - k * 0.08);
        const u = Math.cos(a) * d, v = cy + Math.sin(a) * d * 0.88 - 0.015;
        if (t > e.prox || t < e.pisca) { e.pisca = t; e.prox = t + 1 + Math.random() * 4; }
        const dp = t - e.pisca, fecha = dp >= 0 && dp < 0.14 ? Math.sin(dp / 0.14 * Math.PI) : 0;
        if (t > e.troca) { e.troca = t + 0.8 + Math.random() * 2.5; e.alvo = Math.random() < 0.4 ? [0, 0] : [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 1.4]; }
        e.olhar.alvo(...e.alvo); const ol = e.olhar.passo(ctx.dt);
        const altura = (i * 0.618) % 1, canta = clamp(som.env * 1.3 * (0.3 + 0.7 * Math.exp(-((som.br - altura) ** 2) / 0.06)) - 0.12);
        e.boca.alvo = canta; const ab = clamp(e.boca.passo(ctx.dt));
        const [ex, ey] = ctx.L(u, v), Rr = r * h * ctx.sx * (1 + ab * 0.08);
        olho(g, ex, ey, Rr, { fecha: ctx.espanto ? 0 : fecha, olhar: ol, esc: 1, feliz: ctx.feliz && i % 3 === 0 ? 1 : 0, sobr: null, ergue: 0, lado: 1, brilho: F.brilho, estica: 0 }, o * 0.9, F.pele);
        const [bx, by] = ctx.L(u, v + r * 1.3); boca(g, bx, by, r * 0.95 * h, { abre: ab, largo: 0.8, sorriso: 0.3, lingua: 0 }, o * 0.8);
        if (ab > 0.6 && Math.random() < 0.02) s.fx.nota(bx, by - h * 0.05, ctx.cor2, h * 0.7);
      });
    },
  },
};

// ---------------------------------------------------------------- motor genérico
export function criarCriaturas() {
  const estados = new WeakMap();
  function estado(c) {
    let s = estados.get(c);
    if (!s || s.forma !== c.forma) {
      const novo = {
        forma: c.forma, sy: new Mola(1, 260, 11), sx: new Mola(1, 260, 11), rot: new Mola(0, 90, 8), dy: new Mola(0, 200, 13), dx: new Mola(0, 120, 10),
        olhar: new Mola2(0, 0, 60, 10), sobr: new Mola(0.1, 140, 9), ergue: new Mola(0, 140, 9), boca: new Mola(0, 300, 18),
        maos: [], cot: [], ang: [], i: {}, ult: {}, fx: s?.fx || particulas(),
        pisca: 0, prox: 0.8, pisca2: 0, prox2: 1.4, dup: false, trocaOlhar: 0, plateia: false, pulso: 0, mutou: 0, louca: null, comp: -1,
      };
      if (s) { novo.mutou = 1; novo.sy.x = 0.6; novo.sx.x = 1.35; }
      s = novo; estados.set(c, s);
    }
    return s;
  }

  function desenhar(g, c, x, y, h, ex) {
    const E = ESP[c.id]; if (!E) return false;
    const F = E.formas[c.forma], s = estado(c);
    const an = ex.an || anFalsa(), tl = ex.an ? ex.tl : ex.t % 8, t = ex.t, fase = ex.an ? ex.fase : (ex.t * 2) % 16;
    const dt = Math.min(1 / 30, ex.dt || 1 / 60);
    const o = Math.max(1.5, h * 0.012), S = h * 0.8 * (ex.inst || 1);
    const som = { env: valor(an.env, tl), bx: valor(an.baixo, tl), md: valor(an.medio, tl), al: valor(an.alto, tl), br: valor(an.brilho, tl) };
    const novo = (nome, b) => { if (b.antes && b.ts < 0.05 && s.ult[nome] !== b.antes.t) { s.ult[nome] = b.antes.t; return b.antes.f || 0.6; } return 0; };
    const ctx = { g, c, E, F, s, x, y, h, o, S, t, tl, fase, dt, an, som, novo, fx: s.fx, forma: c.forma, cor: ex.cor, cor2: ex.cor2, cab: [0, 0], alvos: [], festa: 0 };

    // ----- corpo: movimento próprio de cada tipo de som
    const b = fase % 1;
    s.dx.alvo = 0; s.sx.alvo = 1; s.sy.alvo = 1;
    const flut = (E.flutua || 0);
    switch (E.tipo) {
      case 'ritmo': s.dy.alvo = -Math.sin(b * Math.PI) * h * 0.03; s.rot.alvo = Math.sin(fase * Math.PI / 2) * 0.06; break;
      case 'grave': s.sx.alvo = 1 + som.bx * 0.06; s.sy.alvo = 1 - som.bx * 0.05; s.rot.alvo = Math.sin(fase * Math.PI / 4) * 0.05; s.dy.alvo = -Math.sin(((fase / 2) % 1) * Math.PI) * h * 0.015; break;
      case 'melodia': s.rot.alvo = Math.sin(fase * Math.PI / 2) * 0.07 + (som.br - 0.5) * 0.06; s.dy.alvo = -Math.sin(fase * Math.PI / 2) * h * 0.02 - h * 0.01; s.dx.alvo = Math.sin(fase * Math.PI / 4) * h * 0.02; break;
      case 'vozes': s.sy.alvo = 1 + som.env * 0.07; s.sx.alvo = 1 - som.env * 0.025; s.rot.alvo = Math.sin(fase * Math.PI / 2) * 0.05 - som.env * 0.03; s.dy.alvo = -Math.sin(b * Math.PI) * h * 0.012; break;
      case 'efeitos': s.rot.alvo = Math.sin(fase * Math.PI) * 0.04; s.dy.alvo = -Math.abs(Math.sin(fase * Math.PI)) * h * 0.02; break;
      default: s.dy.alvo = Math.sin(t * 1.5) * h * 0.02; s.rot.alvo = Math.sin(t * 0.9) * 0.035;
    }
    s.dy.alvo -= flut * h + (flut ? Math.sin(t * 1.7) * h * 0.012 : 0);
    if (E.tipo === 'efeitos') { const bT = bater(an, tl, null); let k; if ((k = novo('jit', bT)) && Math.random() < 0.5) { s.dx.chute((Math.random() - 0.5) * h * 0.8 * k); s.rot.chute((Math.random() - 0.5) * 0.9 * k); } }
    // loucuras por compasso
    const comp = Math.floor(fase / 4);
    if (comp !== s.comp) { s.comp = comp; if (!s.louca && Math.random() < [0.12, 0.25, 0.4][c.forma - 1]) s.louca = { tipo: ['salto', 'pirueta', 'grito', 'virada'][Math.floor(Math.random() * 4)], ini: comp * 4, dur: 2 }; }
    if (s.louca) {
      const q = (fase - s.louca.ini) / s.louca.dur;
      if (q < 0 || q >= 1) s.louca = null;
      else { const sn = Math.sin(Math.PI * q); switch (s.louca.tipo) {
        case 'salto': s.dy.alvo -= sn * h * 0.22; ctx.festa = sn; break;
        case 'pirueta': s.rot.alvo += suave(q) * TAU; break;
        case 'grito': s.sy.alvo += sn * 0.1; s.sx.alvo -= sn * 0.04; break;
        case 'virada': s.rot.alvo += Math.sin(q * TAU * 2) * 0.1; break;
      } }
    }
    s.pulso *= Math.exp(-dt * 6);
    const sx = ctx.sx = s.sx.passo(dt), sy = ctx.sy = s.sy.passo(dt), rot = ctx.rot = s.rot.passo(dt), dy = s.dy.passo(dt), dx = s.dx.passo(dt);
    const cr0 = Math.cos(rot), sr0 = Math.sin(rot);
    ctx.L = (u, v) => { const X = u * h * sx, Y = v * h * sy; return [X * cr0 - Y * sr0 + x + dx, X * sr0 + Y * cr0 + y + dy]; };

    // ----- instrumento: decide onde vão as mãos
    const I = INST[E.inst];
    // as vozes precisam saber onde está a cabeça antes do plano; o corpo calcula, então o plano dos cantores roda depois do corpo
    const cantor = E.inst === 'microfone' || E.inst === 'dueto';
    if (!cantor) I.plano(ctx);

    // ----- rosto: piscar, olhar, sobrancelhas
    if (t > s.prox || t < s.pisca) { s.pisca = t; s.dup = Math.random() < 0.25; s.prox = t + 1.3 + Math.random() * 3; }
    if (t > s.prox2 || t < s.pisca2) { s.pisca2 = t; s.prox2 = t + 1.5 + Math.random() * 3; }
    const pis = (p, d) => { const q = t - p; let f = q >= 0 && q < 0.14 ? Math.sin(q / 0.14 * Math.PI) : 0; if (d && q > 0.19 && q < 0.33) f = Math.sin((q - 0.19) / 0.14 * Math.PI); return f; };
    ctx.fecha = pis(s.pisca, s.dup); ctx.fecha2 = pis(s.pisca2, false);
    ctx.espanto = s.mutou > 0.3;
    ctx.feliz = ctx.festa > 0.3 || s.louca?.tipo === 'pirueta';

    const [ox, oy] = ctx.L(0, -F.alt * 0.6);
    if (t > s.trocaOlhar) { s.trocaOlhar = t + 1.2 + Math.random() * 2.5; s.plateia = Math.random() < 0.3; }
    const mira = (p) => [clamp((p[0] - ox) / (h * 0.4), -1, 1), clamp((p[1] - oy) / (h * 0.4), -1, 1)];

    if (E.atras) E.atras(ctx);
    E.corpo(ctx);
    if (cantor) I.plano(ctx);

    s.olhar.alvo(...(s.plateia || !ctx.olharPara ? [0, -0.1] : mira(ctx.olharPara)));
    ctx.ol = s.olhar.passo(dt);
    const grito = s.louca?.tipo === 'grito';
    s.sobr.alvo = grito ? -0.5 : ctx.cantando ? -0.2 * som.env : (E.tipo === 'ritmo' || E.tipo === 'grave') && som.env > 0.7 ? 0.4 : 0.05;
    s.ergue.alvo = grito ? 1 : ctx.cantando ? som.env * 0.7 : 0;
    ctx.sobrV = s.sobr.passo(dt); ctx.ergueV = clamp(s.ergue.passo(dt), -0.3, 1.5);

    if (!E.semRosto) {
      const olhos = ctx.olhos || F.olhos, pele = F.pele;
      olhos.forEach((e, i) => {
        const [ex2, ey2] = ctx.L(e[0] + (ctx.olhos ? 0 : ctx.cab[0]), e[1] + ctx.cab[1]);
        const R = e[2] * h * sx;
        olho(g, ex2, ey2, R, { fecha: ctx.espanto ? 0 : (i >= 2 ? ctx.fecha2 : ctx.fecha), olhar: ctx.ol, esc: 1 + (ctx.espanto ? 0.3 : 0) + (F.brilho ? s.pulso * 0.1 : 0), feliz: ctx.feliz && i < 2 ? 1 : 0, sobr: olhos.length === 1 || i < 2 ? ctx.sobrV : null, ergue: ctx.ergueV, lado: e[0] < 0 ? 1 : e[0] > 0 ? -1 : 0, brilho: F.brilho || E.olhosCor, estica: 1 - sy, pupila: olhos.length === 1 ? 0.42 : 0.5 }, o, pele);
      });
      s.boca.alvo = grito ? 1 : ctx.bocaAbre != null ? ctx.bocaAbre : ctx.feliz ? 0.45 : 0;
      const ab = ctx.abV = clamp(s.boca.passo(dt));
      const [bx, by] = ctx.L(F.boca[0] + ctx.cab[0], F.boca[1] + ctx.cab[1]);
      boca(g, bx, by, F.boca[2] * h, { abre: ab, largo: ctx.bocaLargo ?? 1, sorriso: ctx.sorriso ?? (ctx.feliz ? 0.9 : 0.5), lingua: !ctx.cantando && som.env > 0.85 && E.tipo !== 'grave' ? 1 : 0 }, o);
      if (E.rostoDepois) E.rostoDepois(ctx);
    }

    // ----- instrumento e braços
    I.desenhar(ctx);
    const nB = F.bracos ? F.bracos.length : 0;
    for (let i = 0; i < nB; i++) {
      const Sh = ctx.L(...F.bracos[i]), lado = F.bracos[i][0] < 0 ? -1 : 1;
      let a = ctx.alvos[i];
      if (!a) { const ph = fase * Math.PI + i; a = { x: Sh[0] + lado * h * (0.17 + Math.sin(ph * 0.5) * 0.03), y: Sh[1] - h * (0.1 + Math.abs(Math.sin(ph)) * 0.12), ang: -Math.PI / 2 + lado * 0.4, abre: 0.7 }; }
      let Hx = a.x, Hy = a.y;
      if (ctx.festa > 0 && !a.fixo) { Hx = lerp(Hx, Sh[0] + lado * h * 0.22, ctx.festa); Hy = lerp(Hy, Sh[1] - h * 0.32, ctx.festa); }
      if (!s.maos[i]) { s.maos[i] = new Mola2(Hx, Hy, a.k || 480, a.d || 24); s.cot[i] = new Mola2(Sh[0], Sh[1], 140, 12); s.ang[i] = new Mola(a.ang || 0, 320, 16); }
      s.maos[i].alvo(Hx, Hy);
      const H = s.maos[i].passo(dt);
      const dd = Math.hypot(H[0] - Sh[0], H[1] - Sh[1]), cmp = h * (F.bracoComp || 0.4);
      const dobra = Math.sqrt(Math.max(0, cmp * cmp - dd * dd)) * 0.5;
      s.cot[i].alvo((Sh[0] + H[0]) / 2 + lado * dobra, (Sh[1] + H[1]) / 2 + dobra * 0.45);
      const C = s.cot[i].passo(dt);
      const alvoAng = a.ang != null ? a.ang : Math.atan2(H[1] - C[1], H[0] - C[0]);
      s.ang[i].alvo = perto(alvoAng, s.ang[i].x);
      const ang = s.ang[i].passo(dt);
      const lg = h * (F.bracoLarg || 0.05), corB = F.corBraco || F.pele;
      braco(g, Sh, C, H, lg, corB, o, E.mao === 'tentaculo' ? 'tentaculo' : 'borracha');
      if (a.item) a.item(g, H, ang, ctx);
      maoDe(g, H, ang, lg, E.mao === 'pinca' ? '#c9d6e6' : corB, o, E.mao, a.abre ?? 0.4);
    }
    if (I.frente) I.frente(ctx);
    s.mutou = Math.max(0, s.mutou - dt * 1.5);
    s.fx.passo(dt); s.fx.desenhar(g);
    return true;
  }
  return { desenhar, tem: id => !!ESP[id] };
}
