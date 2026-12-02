// Criaturas em que o instrumento é parte do corpo (o jeito do Grumbo com a caixa de som nas costas):
// Tumbaloo é uma bateria viva, Klikka toca os bongôs do próprio peito, Lirilu tem antenas de teremim
// e Prismo tem um sintetizador na barriga. As coordenadas são de forma 1 e crescem com F.z nas outras.
import { TINTA, TAU, lerp, clamp, Mola, Corda, traco, bola, bater } from './vetor-base.js?v=2';

const hsl = (h, s = 90, l = 65) => `hsl(${h},${s}%,${l}%)`;

// ---------------------------------------------------------------- peças comuns
// tambor visto de cima-frente: casco que afina, pele elíptica que afunda no golpe
function tambor(g, x, y, r, alt, casco, pele, mola, o, brilho) {
  const d = mola.x * r * 0.1;
  g.save(); if (brilho) { g.shadowColor = brilho; g.shadowBlur = r * 0.6; }
  g.fillStyle = casco; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.8, y + alt); g.quadraticCurveTo(x, y + alt + r * 0.18, x + r * 0.8, y + alt); g.lineTo(x + r, y); g.closePath(); g.fill(); g.restore();
  g.lineWidth = o; g.strokeStyle = TINTA; g.stroke();
  g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x - r * 0.75, y, r * 0.25, alt + r); g.fillStyle = 'rgba(27,13,38,0.22)'; g.fillRect(x + r * 0.45, y, r * 0.6, alt + r); g.restore();
  bola(g, x, y + d * 0.4, r, r * 0.32, '#d9d2c3', o);
  bola(g, x, y + d * 0.4, r * 0.86, r * 0.26 * (1 - mola.x * 0.25), pele, o * 0.6);
  if (mola.x > 0.12) { g.save(); g.globalAlpha = clamp(mola.x); bola(g, x, y + d * 0.4, r * 0.45, r * 0.12, '#fff', 0); g.restore(); }
}
function prato(g, x, y, r, inc, mola, o, cosmo) {
  g.save(); g.translate(x, y); g.rotate(inc + mola.x * 0.45);
  if (cosmo) { g.shadowColor = '#ffe98a'; g.shadowBlur = r * 0.5; }
  const gr = g.createLinearGradient(-r, 0, r, 0); gr.addColorStop(0, '#c9902a'); gr.addColorStop(0.45, '#fff2b0'); gr.addColorStop(1, '#e8b840');
  bola(g, 0, 0, r, r * 0.2, gr, o); g.shadowBlur = 0;
  g.strokeStyle = 'rgba(120,80,10,0.45)'; g.lineWidth = Math.max(1, o * 0.5); g.beginPath(); g.ellipse(0, 0, r * 0.6, r * 0.12, 0, 0, TAU); g.stroke();
  bola(g, 0, -r * 0.05, r * 0.16, r * 0.08, '#c9a030', o * 0.6);
  g.restore();
}
// baqueta na mão, com rastro quando desce rápido
export function baqueta(g, H, ang, ctx, i) {
  const comp = ctx.h * 0.17 * (ctx.F.z || 1), cosmo = ctx.forma === 3;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const A = [H[0] - ux * comp * 0.15, H[1] - uy * comp * 0.15], B = [H[0] + ux * comp, H[1] + uy * comp];
  const r = ctx.s.i['rb' + i] || (ctx.s.i['rb' + i] = []);
  g.save();
  for (let k = 0; k < r.length; k++) { g.globalAlpha = 0.14 * (k + 1) / r.length; g.strokeStyle = cosmo ? '#9fe8ff' : '#fff1d6'; g.lineWidth = comp * 0.09; g.lineCap = 'round'; g.beginPath(); g.moveTo(...r[k][0]); g.lineTo(...r[k][1]); g.stroke(); }
  g.restore();
  r.push([A, B]); if (r.length > 4) r.shift();
  traco(g, [A, B], comp * 0.085, comp * 0.06, cosmo ? '#c9f6ff' : '#f3d29b', ctx.o * 0.7);
  bola(g, B[0], B[1], comp * 0.05, comp * 0.05, cosmo ? '#fff' : '#fff1d6', ctx.o * 0.7);
}
// alvo de mão que bate numa peça: a mão fica ao lado (l = -1 esquerda), sobe com "up" e a baqueta chicoteia
function golpe(p, b, l, ctx, dist = 0.11, sobe = 0.17, baixo = 0) {
  const { h } = ctx, z = ctx.F.z || 1, up = b.up;
  const hx = p[0] + l * h * dist * z + l * h * 0.03 * up, hy = p[1] + h * (baixo - 0.045) * z - h * sobe * up * z;
  return { x: hx, y: hy, ang: Math.atan2(p[1] - hy, p[0] - hx) + l * 0.6 * up, item: baqueta, abre: 0.2, k: 560, d: 26 };
}

// ---------------------------------------------------------------- instrumentos do corpo
export const INST_CORPO = {
  // Tumbaloo: a barriga é o bumbo, o chapéu é o chimbal, as orelhas são pratos e os tambores vão presos no quadril
  bateriaCorpo: {
    plano(ctx) {
      const { an, tl, s, h, F } = ctx, z = F.z, lg = ctx.lag;
      const Pz = (u, v) => ctx.L(u * z, v * z), PH = (u, v) => ctx.L(u * z + lg[0], v * z + lg[1]);
      const B = s.i.bat || (s.i.bat = { hh: new Mola(0, 420, 16), sn: new Mola(0, 420, 16), tom: new Mola(0, 420, 16), kick: new Mola(0, 300, 12), crR: new Mola(0, 110, 4), crL: new Mola(0, 110, 4), crA: 0 });
      const P = { hh: PH(0, -0.97), sn: Pz(0.3, -0.33), tom: Pz(-0.3, -0.36), crR: PH(0.44, -0.82), crL: PH(-0.44, -0.82), kick: Pz(0, -0.27) };
      const hh = bater(an, tl, e => e.banda === 2), sn = bater(an, tl, e => e.banda === 1), kk = bater(an, tl, e => e.banda === 0, 0.06, 0.12);
      const cr = bater(an, tl, e => e.banda === 2 && e.f > 0.85), tm = bater(an, tl, e => e.banda === 1 && e.b > 0.55);
      let k;
      if ((k = ctx.novo('kk', kk))) { B.kick.chute(10 * k); s.sy.chute(-1.5 * k); s.sx.chute(1.1 * k); s.dy.chute(h * 0.35 * k); ctx.fx.anel(P.kick[0], P.kick[1], ctx.cor2, h * 0.17 * z, h, 1); s.pulso = 1; }
      if ((k = ctx.novo('sn', sn))) { B.sn.chute(14 * k); s.rot.chute(0.7 * k); if (k > 0.8) ctx.fx.faisca(P.sn[0], P.sn[1], '#fff3c0', 3, k * 0.8, h); }
      if ((k = ctx.novo('hh', hh))) B.hh.chute(10 * k);
      if ((k = ctx.novo('cr', cr))) { B.crR.chute(6 * k); B.crL.chute(-5 * k); ctx.fx.faisca(P.crR[0], P.crR[1], '#ffe98a', 4, k * 0.8, h); s.uau = 1; s.ergue.chute(6); }
      if (ctx.forma >= 2 && (k = ctx.novo('tm', tm))) B.tom.chute(12 * k);
      for (const m of Object.values(B)) if (m instanceof Mola) m.passo(ctx.dt);
      const nB = ctx.ombros.length, usaPrato = cr.ts < 0.22 || cr.tn < 0.1;
      const papel = [
        [P.hh, hh, -1, 0.1, 0.1, 0.17], [usaPrato && nB < 4 ? P.crR : P.sn, usaPrato && nB < 4 ? cr : sn, 1, 0.11, 0.17, usaPrato && nB < 4 ? 0.15 : 0],
        [P.tom, tm, -1, 0.11, 0.17], [P.crR, cr, 1, 0.05, 0.09, 0.16],
        [P.crL, bater(an, tl, e => e.banda === 2 && e.b > 0.6), -1, 0.05, 0.09, 0.16], [P.kick, kk, 1, 0.13, 0.12],
      ];
      ctx.alvos = [];
      for (let i = 0; i < nB; i++) { const [p, b, l, d, su, bx] = papel[i]; ctx.alvos.push(golpe(p, b, l, ctx, d, su, bx)); }
      ctx.olharPara = sn.tn < hh.tn ? P.sn : P.hh;
      ctx.inst = { P, B };
    },
    // tambores presos no quadril (na frente do corpo, atrás dos braços)
    desenhar(ctx) {
      const { g, h, o, F, forma } = ctx, { P, B } = ctx.inst, z = F.z, cosmo = forma === 3;
      const casco = cosmo ? 'rgba(120,60,220,0.7)' : F.casco, pele = cosmo ? 'rgba(210,245,255,0.92)' : '#fff6e6';
      tambor(g, P.sn[0], P.sn[1], h * 0.095 * z, h * 0.07 * z, casco, pele, B.sn, o, cosmo ? ctx.cor2 : null);
      if (forma >= 2) tambor(g, P.tom[0], P.tom[1], h * 0.085 * z, h * 0.08 * z, casco, pele, B.tom, o, cosmo ? ctx.cor2 : null);
    },
  },

  // Klikka: o peito são dois bongôs, a barriga é uma conga (forma 2+), as antenas são maracas e as mandíbulas são claves
  bongosCorpo: {
    plano(ctx) {
      const { an, tl, s, h, F } = ctx, z = F.z;
      const Pz = (u, v) => ctx.L(u * z, v * z);
      const I = s.i.bg || (s.i.bg = { a: new Mola(0, 420, 16), b: new Mola(0, 420, 16), c: new Mola(0, 380, 14), mar: new Mola(0, 260, 7), mand: new Mola(0, 500, 18), lado: 1 });
      const P = { a: Pz(-0.095, -0.43), b: Pz(0.095, -0.445), c: Pz(0, -0.17) };
      const bA = bater(an, tl, e => e.banda === 1), bB = bater(an, tl, e => e.banda === 2), bC = bater(an, tl, e => e.banda === 0, 0.06, 0.12);
      let k;
      if ((k = ctx.novo('a', bA))) { I.a.chute(12 * k); s.rot.chute(-0.45 * k); I.mand.chute(9 * k); }
      if ((k = ctx.novo('b', bB))) { I.b.chute(12 * k); s.rot.chute(0.45 * k); }
      if ((k = ctx.novo('m', bater(an, tl, e => e.banda === 2, 0.03, 0.05)))) { I.lado *= -1; I.mar.chute(I.lado * 8 * k); if (k > 0.75) { const p = s.i.maraca; if (p) ctx.fx.faisca(p[0], p[1], '#ffe9a8', 2, 0.35, h); } }
      if ((k = ctx.novo('c', bC))) { I.c.chute(10 * k); s.sy.chute(-1.1 * k); s.sx.chute(0.8 * k); s.pulso = 1; if (F.brilho) ctx.fx.anel(P.c[0], P.c[1], ctx.cor2, h * 0.08 * z, h, 1); }
      for (const m of Object.values(I)) if (m instanceof Mola) m.passo(ctx.dt);
      const tapa = (p, b, l, w = 0.12) => ({ x: p[0] + l * h * 0.012 * z, y: p[1] - h * 0.035 * z - h * w * b.up * z, ang: Math.PI / 2 - l * 0.35 * b.up, abre: 0.15 + b.up * 0.6, k: 600, d: 28 });
      ctx.alvos = [tapa(P.a, bA, -1), tapa(P.b, bB, 1)];
      if (ctx.ombros.length >= 4) ctx.alvos.push({ ...tapa(P.c, bC, -1, 0.06), x: P.c[0] - h * 0.07 * z }, { ...tapa(P.c, bC, 1, 0.06), x: P.c[0] + h * 0.07 * z });
      ctx.olharPara = bA.tn < bB.tn ? P.a : P.b;
      ctx.inst = { P, I };
    },
    desenhar() {},
  },

  // Lirilu: a antena direita é a vareta do teremim (altura) e a esquerda faz o laço (volume)
  teremimCorpo: {
    plano(ctx) {
      const { an, tl, s, h, F, som, t } = ctx, z = F.z, lg = ctx.lag;
      const PH = (u, v) => ctx.L(u * z + lg[0], v * z + lg[1]);
      const I = s.i.ter || (s.i.ter = { alt: new Mola(0.5, 50, 9), vol: new Mola(0.5, 60, 10), nota: 0 });
      I.alt.alvo = clamp(som.br * 1.3 - 0.15); I.vol.alvo = clamp(som.md * 1.15);
      const alt = I.alt.passo(ctx.dt), vol = I.vol.passo(ctx.dt);
      const base = PH(0.08, -0.6), topo = PH(0.22, -0.98), laco = PH(-0.36, -0.62);
      const b1 = bater(an, tl, e => e.banda >= 1);
      let k; if ((k = ctx.novo('n', b1))) { I.nota = 1; s.rot.chute(0.2 * k); ctx.fx.anel(topo[0], topo[1], hsl(280 - alt * 220), h * 0.035, h, 1); if (Math.random() < 0.35) ctx.fx.nota(topo[0] + h * 0.05, topo[1], ctx.cor2, h); }
      I.nota *= Math.exp(-ctx.dt * 5);
      const q = 0.45, R = [lerp(base[0], topo[0], q), lerp(base[1], topo[1], q)];
      const vib = Math.sin(t * 34) * h * 0.007 * vol;
      ctx.alvos = [
        { x: laco[0], y: laco[1] - h * (0.04 + vol * 0.1) * z, ang: Math.PI / 2 + Math.sin(t * 2) * 0.15, abre: 0.7 },
        { x: R[0] + h * (0.05 + (1 - alt) * 0.15) * z + vib, y: R[1] + h * 0.02, ang: Math.PI + Math.sin(t * 34) * 0.12 * vol, abre: 0.7 },
      ];
      if (ctx.ombros.length >= 4) { const w = Math.sin(ctx.fase * Math.PI / 2); for (const l of [-1, 1]) { const S0 = ctx.L(...ctx.ombros[l < 0 ? 2 : 3]); ctx.alvos.push({ x: S0[0] + l * h * (0.15 + 0.03 * w * l), y: S0[1] + h * (0.06 - l * w * 0.04), ang: l * 0.4, abre: 0.9 }); } }
      // o corpo se inclina para a vareta nas notas agudas
      s.rot.alvo += (alt - 0.5) * 0.08;
      ctx.olharPara = topo;
      ctx.inst = { base, topo, laco, alt, vol, I };
    },
    desenhar(ctx) {
      const { g, h, o, t, F, forma } = ctx, { topo, alt, vol } = ctx.inst, z = F.z;
      g.save(); g.strokeStyle = forma === 3 ? F.brilho : hsl(280 - alt * 220, 95, 70); g.lineWidth = o * 1.1; g.globalAlpha = 0.35 + vol * 0.6; g.shadowColor = g.strokeStyle; g.shadowBlur = h * 0.03;
      g.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40, px = topo[0] + h * 0.04 + q * h * 0.42 * z, py = topo[1] + h * 0.06 + Math.sin(q * (8 + alt * 24) - t * 12) * h * 0.035 * vol * (1 - q * 0.6); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.restore();
    },
  },

  // Prismo: a barriga é um sintetizador; a cabeça de cristal solta feixes nas notas
  tecladoCorpo: {
    plano(ctx) {
      const { an, tl, s, h, F } = ctx, z = F.z;
      const NT = 12, I = s.i.tec || (s.i.tec = { luz: new Float32Array(NT), pad: new Float32Array(4), ult: [2, 9], feixes: [], inc: new Mola(0, 80, 10) });
      const kx0 = -0.215, kw = 0.43 / NT, ky = -0.33;
      const tecla = i => ctx.L((kx0 + (i + 0.5) * kw) * z, ky * z);
      const bE = bater(an, tl, e => e.banda === 1), bD = bater(an, tl, e => e.banda === 2), bG = bater(an, tl, e => e.banda === 0);
      const nota = (lado, b) => { const i = lado ? 6 + clamp(Math.round(b.antes.b * 5), 0, 5) : clamp(Math.round(b.antes.b * 5), 0, 5); I.ult[lado] = i; I.luz[i] = 1; I.feixes.push({ a: -Math.PI / 2 + (i - 5.5) * 0.2, cor: (i * 30) % 360, v: 1 }); I.inc.chute((lado ? 1 : -1) * 1.2); };
      let k;
      if ((k = ctx.novo('e', bE))) nota(0, bE);
      if ((k = ctx.novo('d', bD))) nota(1, bD);
      if ((k = ctx.novo('g', bG))) { s.pulso = 1; s.sy.chute(-0.7 * k); s.sx.chute(0.5 * k); const p = Math.floor(Math.random() * 4); I.pad[p] = 1; }
      for (let i = 0; i < NT; i++) I.luz[i] *= Math.exp(-ctx.dt * 5);
      for (let i = 0; i < 4; i++) I.pad[i] *= Math.exp(-ctx.dt * 4);
      I.feixes.forEach(f => f.v -= ctx.dt * 2.2); I.feixes = I.feixes.filter(f => f.v > 0);
      I.inc.passo(ctx.dt);
      const aperta = (i, b, l) => { const p = tecla(i); return { x: p[0], y: p[1] - h * 0.03 * z - h * 0.1 * b.up * z, ang: Math.PI / 2 - l * 0.35, abre: 0.15, k: 620, d: 28 }; };
      ctx.alvos = [aperta(I.ult[0], bE, -1), aperta(I.ult[1], bD, 1)];
      if (ctx.ombros.length >= 4) for (let j = 0; j < 2; j++) { const p = ctx.L((0.07 + j * 0.09) * z, -0.19 * z); ctx.alvos.push({ x: p[0], y: p[1] - h * 0.03 * z - h * 0.07 * bG.up * z, ang: Math.PI / 2 + 0.3, abre: 0.15 }); }
      ctx.olharPara = tecla(I.ult[bE.tn < bD.tn ? 0 : 1]);
      ctx.inst = { I, NT, kx0, kw, ky };
    },
    desenhar() {},
  },
};

// ---------------------------------------------------------------- espécies
const C3 = c => ({ cosmo: c });
export function especiesCorpo(H) { // H = ajudantes de criaturas.js (oval, formaL, pintar, antena, pe, asa, reflexo, estrelas, curva)
  const { oval, formaL, pintar, antena, pe, asa, reflexo, estrelas } = H;
  return {
    tumbaloo: {
      tipo: 'ritmo', inst: 'bateriaCorpo', mao: 'tentaculo',
      formas: {
        1: { z: 1, alt: 0.95, cor: '#ff9a4d', pele: '#ff9a4d', sombra: '#ef6a3a', casco: '#e2553a', aro: '#ffd23f', tent: ['#ff8a5c'], nPernas: 4, corBraco: '#ff8a5c', bracoComp: 0.44, bracoLarg: 0.05,
          olhos: [[-0.1, -0.68, 0.07], [0.1, -0.68, 0.07]], boca: [0, -0.565, 0.13], bracos: [[-0.25, -0.54], [0.25, -0.54]] },
        2: { z: 1.1, alt: 1.05, cor: { lin: ['#9ef0e8', '#ffc8a8', '#f5a3e0'] }, pele: '#ffc8a8', sombra: '#c98bd8', casco: '#c86bff', aro: '#9ef0e8', tent: ['#9ef0e8', '#f5a3e0', '#ffc28a', '#b8a3ff'], nPernas: 6, corBraco: '#b8a3ff', bracoComp: 0.44, bracoLarg: 0.048, antenas: true,
          olhos: [[-0.1, -0.68, 0.068], [0.1, -0.68, 0.068], [0, -0.8, 0.045]], boca: [0, -0.565, 0.13], bracos: [[-0.26, -0.56], [0.26, -0.56], [-0.22, -0.51], [0.22, -0.51]] },
        3: { z: 1.2, alt: 1.15, cor: C3(['#ff9ae6', '#7a33c8', '#120d40']), pele: '#3a2a8a', sombra: '#2a1a6e', casco: 'rgba(120,60,220,0.7)', aro: '#7df9ff', tent: ['#2a1a6e', '#4a2290'], nPernas: 6, corBraco: '#4a2290', bracoComp: 0.44, bracoLarg: 0.048, halo: true, brilho: '#7df9ff',
          olhos: [[-0.1, -0.69, 0.07], [0.1, -0.69, 0.07], [0, -0.81, 0.048]], boca: [0, -0.57, 0.13], bracos: [[-0.26, -0.57], [0.26, -0.57], [-0.23, -0.52], [0.23, -0.52], [-0.27, -0.62], [0.27, -0.62]] },
      },
      atras(ctx) {
        const { F, s, h, g, t, o } = ctx, z = F.z, lg = ctx.lag, B = ctx.inst.B;
        const PH = (u, v) => ctx.L(u * z + lg[0], v * z + lg[1]);
        // pernas-tentáculo saindo de baixo do bumbo
        if (!s.pernas) s.pernas = [];
        for (let i = 0; i < F.nPernas; i++) {
          if (!s.pernas[i]) s.pernas[i] = new Corda(7);
          const u = (i / (F.nPernas - 1) - 0.5) * 0.3, raiz = ctx.L(u * z, -0.13 * z), dir = [u * 1.6, 1]; const dd = Math.hypot(...dir);
          s.pernas[i].passo(ctx.dt, raiz, [dir[0] / dd, dir[1] / dd], h * 0.022 * z, 0.25, h * 5, 0.35, t, i * 1.7);
          traco(g, s.pernas[i].p, h * 0.06 * z, h * 0.025 * z, F.tent[i % F.tent.length], o);
        }
        // orelhas-prato em hastes
        for (const l of [-1, 1]) {
          if (l < 0 && ctx.forma < 2) continue;
          const a = PH(l * 0.24, -0.7), b = PH(l * 0.44, -0.82);
          traco(g, [a, [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5) - h * 0.02], b], h * 0.03 * z, h * 0.02 * z, F.corBraco, o * 0.8);
          prato(g, b[0], b[1], h * 0.1 * z, l * 0.25 + ctx.rot, l > 0 ? B.crR : B.crL, o, ctx.forma === 3);
        }
      },
      corpo(ctx) {
        const { F, s, h, g, t, o, forma } = ctx, z = F.z, lg = ctx.lag, B = ctx.inst.B;
        const Pz = (u, v) => [u * z, v * z], PH = (u, v) => [u * z + lg[0], v * z + lg[1]];
        // bumbo-barriga
        const kb = 1 + B.kick.x * 0.06, [kx, ky] = ctx.L(...Pz(0, -0.27)), R = h * 0.2 * z * ctx.sx;
        g.save(); if (F.brilho) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.06; }
        bola(g, kx, ky, R * kb, R * 0.97 * kb, F.casco, o * 1.6); g.restore();
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3; g.save(); g.translate(kx + Math.cos(a) * R * 0.93 * kb, ky + Math.sin(a) * R * 0.9 * kb); g.rotate(a); g.fillStyle = '#e8e2f0'; g.fillRect(-R * 0.06, -R * 0.035, R * 0.12, R * 0.07); g.lineWidth = o * 0.6; g.strokeStyle = TINTA; g.strokeRect(-R * 0.06, -R * 0.035, R * 0.12, R * 0.07); g.restore(); }
        bola(g, kx, ky, R * 0.84 * kb, R * 0.82 * kb, F.aro, o);
        const pele = forma === 3 ? 'rgba(220,240,255,0.9)' : '#fff6e6';
        bola(g, kx, ky, R * 0.74 * kb * (1 + B.kick.x * 0.04), R * 0.72 * kb, pele, o * 0.8);
        if (forma === 3) { g.save(); g.beginPath(); g.arc(kx, ky, R * 0.72 * kb, 0, TAU); g.clip(); estrelas(g, kx, ky, R * 0.7, t, h, 14); g.restore(); }
        g.fillStyle = forma === 3 ? '#7a33c8' : ctx.cor; g.font = `900 ${R * 0.42 * kb}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MB', kx, ky + R * 0.03);
        if (B.kick.x > 0.2) { g.save(); g.globalAlpha = clamp(B.kick.x) * 0.5; bola(g, kx, ky, R * 0.6, R * 0.58, '#fff', 0); g.restore(); }
        // cabeça de água-viva por cima do bumbo (com atraso)
        const Lr = 0.29, topo = -0.86, saia = -0.47;
        const P = [[-Lr, saia], [-Lr * 1.05, -0.66], [-Lr * 0.55, topo + 0.01], [0, topo], [Lr * 0.55, topo + 0.01], [Lr * 1.05, -0.66], [Lr, saia]].map(p => ctx.L(...PH(...p)));
        const fill = F.cor;
        pintar(ctx, () => {
          g.beginPath(); g.moveTo(...P[0]);
          g.bezierCurveTo(...P[1], ...P[2], ...P[3]); g.bezierCurveTo(...P[4], ...P[5], ...P[6]);
          const nb = 5; for (let k = nb; k >= 1; k--) { const x1 = -Lr + k * (2 * Lr / nb), x0 = x1 - 2 * Lr / nb; g.quadraticCurveTo(...ctx.L(...PH((x0 + x1) / 2, saia + 0.07 + Math.sin(t * 3 + k) * 0.008)), ...ctx.L(...PH(x0, saia))); }
          g.closePath();
        }, fill, { brilho: F.brilho, centro: ctx.L(...PH(0, -0.68)), raio: h * 0.3 * z });
        reflexo(ctx, -0.14 * z + lg[0], -0.79 * z + lg[1], 0.06, 0.025, 0.55);
        if (F.antenas) for (const l of [-1, 1]) antena(ctx, l * 0.12 * z + lg[0], -0.82 * z + lg[1], l * 0.08, -0.14, '#b8a3ff', '#ffd23f', 0.02);
        // chapéu-chimbal
        const hp = ctx.L(...PH(0, -0.97)), hb = ctx.L(...PH(0, -0.85));
        g.strokeStyle = TINTA; g.lineWidth = o * 1.4; g.beginPath(); g.moveTo(...hb); g.lineTo(hp[0], hp[1] - h * 0.03 * z); g.stroke();
        const ab = B.hh.x * h * 0.012;
        prato(g, hp[0], hp[1] + h * 0.008 * z + ab, h * 0.11 * z, ctx.rot, { x: 0 }, o, forma === 3);
        prato(g, hp[0], hp[1] - h * 0.008 * z - ab, h * 0.11 * z, ctx.rot - B.hh.x * 0.1, { x: 0 }, o, forma === 3);
        if (F.halo) { g.save(); g.strokeStyle = '#ffe98a'; g.lineWidth = o * 2; g.shadowColor = '#ffe98a'; g.shadowBlur = h * 0.06; const [hx, hy] = ctx.L(...PH(0, -1.06)); g.beginPath(); g.ellipse(hx, hy + Math.sin(t * 2) * h * 0.01, h * 0.16 * z, h * 0.035 * z, ctx.rot, 0, TAU); g.stroke(); g.restore(); }
      },
    },

    klikka: {
      tipo: 'ritmo', inst: 'bongosCorpo', mao: 'garra',
      formas: {
        1: { z: 1, alt: 0.95, cor: '#8be04e', pele: '#8be04e', sombra: '#5bb03a', casco: '#4f9a2e', listra: '#c8f070', corBraco: '#7fd148', bracoComp: 0.3, bracoLarg: 0.042, cabeca: 'redonda',
          olhos: [[-0.075, -0.69, 0.062], [0.075, -0.69, 0.062]], boca: [0, -0.585, 0.085], bracos: [[-0.15, -0.47], [0.15, -0.47]] },
        2: { z: 1.12, alt: 1.0, cor: '#3fd68e', pele: '#3fd68e', sombra: '#2a9e68', casco: '#24845a', listra: '#9ff0c8', corBraco: '#35c682', bracoComp: 0.3, bracoLarg: 0.04, cabeca: 'triangulo', asas: 'pandeiro',
          olhos: [[-0.12, -0.74, 0.06], [0.12, -0.74, 0.06]], boca: [0, -0.61, 0.075], bracos: [[-0.15, -0.48], [0.15, -0.48], [-0.12, -0.3], [0.12, -0.3]] },
        3: { z: 1.22, alt: 1.05, cor: C3(['#c8fff4', '#2a8cff', '#1a0d52']), pele: '#2a6ad0', sombra: '#1a3a90', casco: 'rgba(60,140,255,0.75)', listra: '#9fe8ff', corBraco: '#3d7be0', bracoComp: 0.3, bracoLarg: 0.04, cabeca: 'triangulo', asas: 'cosmo', brilho: '#7dff9a',
          olhos: [[-0.12, -0.74, 0.062], [0.12, -0.74, 0.062]], boca: [0, -0.61, 0.075], bracos: [[-0.15, -0.48], [0.15, -0.48], [-0.12, -0.3], [0.12, -0.3]] },
      },
      atras(ctx) {
        const { F, h, g, t, s, forma } = ctx, z = F.z, I = ctx.inst.I;
        if (F.asas === 'cosmo') { const ab = 0.2 + Math.sin(t * 2.4) * 0.12 + s.pulso * 0.15; for (const l of [-1, 1]) { asa(ctx, l, l * 0.04 * z, -0.55 * z, 0.42 * z, 0.36 * z, C3(['#ffffff', '#9fe8ff', '#7a33c8']), ab, { alfa: 0.72, brilho: F.brilho }); asa(ctx, l, l * 0.04 * z, -0.4 * z, 0.3 * z, 0.2 * z, C3(['#ffd6f8', '#c86bff', '#3a1a8a']), ab * 0.6 - 0.6, { alfa: 0.62 }); } }
        if (F.asas === 'pandeiro') for (const l of [-1, 1]) {
          // asas de pandeiro: platinelas na borda que tremem no agudo
          const [ax, ay] = ctx.L(l * 0.2 * z, -0.5 * z), R = h * 0.15 * z, sh = I.mar.x * 0.08;
          g.save(); g.translate(ax, ay); g.rotate(l * (0.5 + sh) + ctx.rot);
          bola(g, 0, 0, R, R * 0.75, 'rgba(200,255,230,0.55)', ctx.o);
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 0.5; bola(g, Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.72, R * 0.12, R * 0.07, '#ffe08a', ctx.o * 0.6, a); }
          g.restore();
        }
      },
      corpo(ctx) {
        const { F, h, g, t, s, o, forma, fase } = ctx, z = F.z, lg = ctx.lag, I = ctx.inst.I;
        const Lz = (u, v) => ctx.L(u * z, v * z), PH = (u, v) => [u * z + lg[0], v * z + lg[1]];
        // pernas
        if (forma === 1) for (const u of [-0.11, -0.04, 0.04, 0.11]) pe(ctx, u * z, F.sombra, u, 0.03 * z);
        else for (const l of [-1, 1]) { const b = (fase + (l > 0 ? 1 : 0)) % 2, lev = b < 0.5 ? Math.sin(b / 0.5 * Math.PI) * 0.03 : 0; traco(g, [Lz(l * 0.06, -0.12), Lz(l * 0.17, -0.07 - lev), Lz(l * 0.15, -0.005 - lev)], h * 0.03 * z, h * 0.022 * z, F.corBraco, o); oval(ctx, l * 0.16 * z, -0.01 - lev, 0.045 * z, 0.02 * z, F.sombra, { traco: 1 }); }
        // barriga (conga de frente nas formas 2 e 3)
        oval(ctx, 0, -0.17 * z, 0.13 * z, 0.12 * z, F.cor, { brilho: F.brilho, dentro: () => { g.strokeStyle = 'rgba(27,13,38,0.28)'; g.lineWidth = o; for (let i = 0; i < 3; i++) { const [a, b] = Lz(-0.12, -0.24 + i * 0.06), [c2, d] = Lz(0.12, -0.24 + i * 0.06); g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c2) / 2, b + h * 0.025, c2, d); g.stroke(); } } });
        if (forma >= 2) { const [cx, cy] = Lz(0, -0.17), r = h * 0.075 * z * (1 + I.c.x * 0.05); bola(g, cx, cy, r * 1.15, r * 1.12, '#d9d2c3', o); bola(g, cx, cy, r, r * 0.97, '#fff1d0', o * 0.7); if (I.c.x > 0.15) { g.save(); g.globalAlpha = clamp(I.c.x) * 0.6; bola(g, cx, cy, r * 0.5, r * 0.5, '#fff', 0); g.restore(); } }
        // peito: dois bongôs que formam o tórax
        const casco = F.casco, pele = forma === 3 ? 'rgba(220,255,250,0.92)' : '#fff1d0';
        g.fillStyle = forma === 3 ? 'rgba(40,90,200,0.85)' : F.sombra; const [jx, jy] = Lz(0, -0.36); g.fillRect(jx - h * 0.05 * z, jy, h * 0.1 * z, h * 0.06 * z);
        tambor(g, ...Lz(-0.095, -0.43), h * 0.09 * z, h * 0.15 * z, casco, pele, I.a, o, F.brilho);
        tambor(g, ...Lz(0.095, -0.445), h * 0.08 * z, h * 0.16 * z, casco, pele, I.b, o, F.brilho);
        for (const [u, v, w] of [[-0.095, -0.36, 0.08], [0.095, -0.37, 0.07]]) { const [a, b] = Lz(u, v); g.strokeStyle = F.listra; g.lineWidth = o * 1.2; g.beginPath(); g.moveTo(a - h * w * z * 0.8, b); g.lineTo(a + h * w * z * 0.8, b); g.stroke(); }
        // cabeça (com atraso) e antenas-maraca
        const mx = I.mar.x * 0.035;
        for (const l of [-1, 1]) {
          const ponta = antena(ctx, l * 0.06 * z + lg[0], -0.8 * z + lg[1], l * 0.1 * z + mx, -0.15 * z, F.corBraco, null, 0.016);
          g.save(); g.translate(...ponta); g.rotate(l * 0.4 + mx * 6);
          bola(g, 0, -h * 0.02 * z, h * 0.04 * z, h * 0.05 * z, l < 0 ? '#ff6fa8' : '#ffd23f', o);
          g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = o * 0.7; g.beginPath(); g.ellipse(0, -h * 0.02 * z, h * 0.03 * z, h * 0.012 * z, 0, 0, TAU); g.stroke();
          g.restore();
          if (l > 0) s.i.maraca = ponta;
        }
        if (F.cabeca === 'redonda') { oval(ctx, ...PH(0, -0.66), 0.155 * z, 0.145 * z, F.cor, { brilho: F.brilho }); }
        else formaL(ctx, [[-0.19, -0.75], [0, -0.84], [0.19, -0.75], [0.065, -0.55], [0, -0.53], [-0.065, -0.55]].map(p => PH(...p)), F.cor, { brilho: F.brilho, centro: ctx.L(...PH(0, -0.7)), raio: h * 0.18 * z });
        reflexo(ctx, ...PH(-0.08, -0.76), 0.04, 0.016, 0.55);
      },
      // mandíbulas-clave que estalam no golpe
      rostoDepois(ctx) {
        const { F, h, o, g } = ctx, I = ctx.inst.I, [bx, by] = ctx.L(ctx.bocaPos[0], ctx.bocaPos[1] + 0.045 * F.z), ab = clamp(0.35 - I.mand.x * 0.06, 0, 0.6);
        for (const l of [-1, 1]) { g.save(); g.translate(bx + l * h * 0.045 * F.z, by); g.rotate(l * (0.55 + ab)); traco(g, [[0, 0], [-l * h * 0.045 * F.z, h * 0.02]], h * 0.018, h * 0.014, '#ffe9a8', o * 0.7); g.restore(); }
      },
    },

    lirilu: {
      tipo: 'melodia', inst: 'teremimCorpo', mao: 'luva', flutua: 0.04,
      formas: {
        1: { z: 1, alt: 0.9, cor: '#ffd84a', pele: '#ffd84a', sombra: '#f2b02e', barriga: '#fff3b0', corBraco: '#ffc93a', bracoComp: 0.46, bracoLarg: 0.04,
          olhos: [[0, -0.4, 0.12]], boca: [0, -0.215, 0.09], bracos: [[-0.25, -0.4], [0.25, -0.4]] },
        2: { z: 1.1, alt: 0.95, cor: '#fff0c2', pele: '#fff0c2', sombra: '#f2c46e', barriga: '#ffffff', asa: '#ffb8e8', corBraco: '#ffe08a', bracoComp: 0.46, bracoLarg: 0.04,
          olhos: [[0, -0.4, 0.12]], boca: [0, -0.215, 0.09], bracos: [[-0.25, -0.4], [0.25, -0.4]] },
        3: { z: 1.2, alt: 1.0, cor: C3(['#ffffff', '#9fe8ff', '#5a2aa8']), pele: '#7ab8ff', sombra: '#4a6ad0', barriga: 'rgba(255,255,255,0.35)', asa: 'cristal', corBraco: '#9fd0ff', bracoComp: 0.44, bracoLarg: 0.042, brilho: '#19e3ff',
          olhos: [[0, -0.4, 0.12]], boca: [0, -0.215, 0.09], bracos: [[-0.25, -0.4], [0.25, -0.4], [-0.22, -0.28], [0.22, -0.28]] },
      },
      atras(ctx) {
        const { forma: f, F, t, som, h, g } = ctx, z = F.z, alt = ctx.inst.alt, nota = ctx.inst.I.nota;
        const bate = Math.sin(t * (f === 1 ? 9 : 3 + som.md * 3)) * (f === 1 ? 0.22 : 0.16) + som.md * 0.1;
        if (f === 1) { for (const l of [-1, 1]) asa(ctx, l, l * 0.14 * z, -0.42 * z, 0.13 * z, 0.11 * z, '#fff6d0', 0.3 + bate, { alfa: 0.92 }); return; }
        // asas que "tocam como sinos": a mancha acende na cor da nota
        const tom = 280 - alt * 220;
        const pinta = (gg, w, hh) => { gg.globalAlpha = 0.9; gg.shadowColor = hsl(tom); gg.shadowBlur = w * 0.2 * nota; bola(gg, w * 0.55, -hh * 0.45, w * 0.14, w * 0.14, f === 3 ? '#fff' : '#7a33c8', 0); bola(gg, w * 0.55, -hh * 0.45, w * 0.07 * (1 + nota * 0.5), w * 0.07 * (1 + nota * 0.5), hsl(tom, 95, 70), 0); gg.shadowBlur = 0; gg.globalAlpha = 1; if (f === 3) { gg.strokeStyle = 'rgba(255,255,255,0.6)'; gg.lineWidth = 1.2; for (let i = 0; i < 4; i++) { gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(w * (0.4 + i * 0.2), -hh * (0.9 - i * 0.25)); gg.stroke(); } } };
        const c1 = f === 3 ? { lin: ['rgba(220,255,255,0.75)', 'rgba(150,120,255,0.7)', 'rgba(255,170,240,0.7)'] } : F.asa;
        for (const l of [-1, 1]) {
          asa(ctx, l, l * 0.1 * z, -0.5 * z, 0.4 * z, 0.4 * z, c1, 0.15 + bate, { brilho: F.brilho, dentro: pinta, alfa: f === 3 ? 0.85 : 1 });
          asa(ctx, l, l * 0.1 * z, -0.34 * z, 0.25 * z, 0.19 * z, f === 3 ? c1 : '#ffd84a', -0.7 + bate * 0.6, { alfa: f === 3 ? 0.8 : 1 });
        }
        if (f === 3 && Math.random() < 0.15) { const [x, y] = ctx.L((Math.random() - 0.5) * 0.9 * z, -(0.3 + Math.random() * 0.5) * z); ctx.fx.estrela(x, y, '#cfefff', h); }
      },
      corpo(ctx) {
        const { F, h, g, forma: f, o, t, s } = ctx, z = F.z, lg = ctx.lag, { base, topo, laco, alt, vol } = ctx.inst;
        // perninhas penduradas (ela flutua)
        for (const l of [-1, 1]) { const sw = Math.sin(t * 3 + l) * 0.02; traco(g, [ctx.L(l * 0.08 * z, -0.12 * z), ctx.L((l * 0.09 + sw) * z, -0.03 * z)], h * 0.03 * z, h * 0.026 * z, F.sombra, o); oval(ctx, (l * 0.09 + sw) * z, -0.025 * z, 0.04 * z, 0.022 * z, F.sombra, { traco: 1 }); }
        // antena-laço (volume) e antena-vareta (altura)
        const b0 = ctx.L(-0.08 * z + lg[0], -0.58 * z + lg[1]);
        traco(g, [b0, [lerp(b0[0], laco[0], 0.5), lerp(b0[1], laco[1], 0.5) - h * 0.06 * z], laco], h * 0.02 * z, h * 0.016 * z, f === 3 ? '#c9f6ff' : '#e8e2f0', o * 0.8);
        g.save(); if (f === 3) { g.shadowColor = F.brilho; g.shadowBlur = h * 0.04; }
        g.strokeStyle = TINTA; g.lineWidth = o * 2.6; g.beginPath(); g.ellipse(laco[0], laco[1], h * 0.07 * z, h * 0.025 * z, ctx.rot, 0, TAU); g.stroke();
        g.strokeStyle = f === 3 ? '#c9f6ff' : '#e8e2f0'; g.lineWidth = o * 1.2; g.stroke();
        g.strokeStyle = TINTA; g.lineWidth = o * 2.6; g.beginPath(); g.moveTo(...base); g.lineTo(...topo); g.stroke();
        g.strokeStyle = f === 3 ? '#c9f6ff' : '#e8e2f0'; g.lineWidth = o * 1.2; g.stroke(); g.restore();
        g.save(); g.shadowColor = hsl(280 - alt * 220); g.shadowBlur = h * (0.03 + vol * 0.06); bola(g, topo[0], topo[1], h * 0.026 * z, h * 0.026 * z, hsl(280 - alt * 220, 95, 75), o * 0.8); g.restore();
        // corpo peludo (a cabeça e o corpo são uma bola só)
        const P = []; const N = 20; for (let i = 0; i < N; i++) { const a = i / N * TAU, r = (i % 2 ? 0.25 : 0.275) * z; P.push([Math.cos(a) * r + lg[0] * 0.5, -0.37 * z + Math.sin(a) * r * 1.02 + lg[1] * 0.5]); }
        formaL(ctx, P, F.cor, { brilho: F.brilho, centro: ctx.L(0, -0.4 * z), raio: h * 0.28 * z, dentro: () => { bola(g, ...ctx.L(0, -0.2 * z), h * 0.15 * z, h * 0.09 * z, F.barriga, 0); } });
        // botões de teremim nas bochechas (giram com altura e volume)
        for (const [u, k] of [[-0.17, vol], [0.17, alt]]) { const [cx, cy] = ctx.L(u * z + lg[0] * 0.5, -0.27 * z); bola(g, cx, cy, h * 0.028 * z, h * 0.028 * z, '#f7e6c4', o * 0.8); g.strokeStyle = TINTA; g.lineWidth = o; const a = -2.4 + k * 4.8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * h * 0.022 * z, cy + Math.sin(a) * h * 0.022 * z); g.stroke(); }
        reflexo(ctx, -0.14 * z, -0.56 * z, 0.045, 0.02, 0.6);
      },
    },

    prismo: {
      tipo: 'melodia', inst: 'tecladoCorpo', mao: 'luva',
      formas: {
        1: { z: 1, alt: 0.85, cor: '#7df9ff', pele: '#7df9ff', corpo2: '#4b3a9e', corpo3: '#2b1f66', corBraco: '#5b6fd8', bracoComp: 0.34, bracoLarg: 0.05, gema: 0.19, lados: 6,
          olhos: [[-0.07, -0.64, 0.048], [0.07, -0.64, 0.048]], boca: [0, -0.55, 0.07], bracos: [[-0.29, -0.4], [0.29, -0.4]] },
        2: { z: 1.1, alt: 0.9, cor: { lin: ['#c8fff8', '#c8a0ff', '#ffb0e0'] }, pele: '#d6c4ff', corpo2: '#5a3fb0', corpo3: '#33227a', corBraco: '#6a4fd8', bracoComp: 0.34, bracoLarg: 0.05, gema: 0.21, lados: 8, coroa: true,
          olhos: [[-0.075, -0.65, 0.05], [0.075, -0.65, 0.05]], boca: [0, -0.555, 0.07], bracos: [[-0.29, -0.4], [0.29, -0.4]] },
        3: { z: 1.2, alt: 0.95, cor: C3(['#ffffff', '#ff9ae6', '#3a1a9a']), pele: '#9a6ae0', corpo2: 'rgba(80,50,180,0.85)', corpo3: '#1a0d52', corBraco: '#5a3ac8', bracoComp: 0.34, bracoLarg: 0.05, gema: 0.22, lados: 8, coroa: true, cacos: true, brilho: '#7dff9a',
          olhos: [[-0.08, -0.66, 0.052], [0.08, -0.66, 0.052], [0, -0.76, 0.04]], boca: [0, -0.56, 0.072], bracos: [[-0.29, -0.4], [0.29, -0.4], [-0.3, -0.26], [0.3, -0.26]] },
      },
      atras(ctx) {
        const { F, t, h, g, s } = ctx, z = F.z, lg = ctx.lag, I = ctx.inst.I, inc = I.inc.x * 0.02;
        const [cx, cy] = ctx.L(0 * z + lg[0] + inc, -0.62 * z + lg[1]);
        // feixes de luz que saem do cristal em cada nota
        g.save(); g.globalCompositeOperation = 'lighter';
        for (const f of I.feixes) { const Lf = h * (0.25 + (1 - f.v) * 0.2); g.globalAlpha = f.v * f.v * 0.35; g.fillStyle = hsl(f.cor + t * 30, 95, 65); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(f.a - 0.04) * Lf, cy + Math.sin(f.a - 0.04) * Lf); g.lineTo(cx + Math.cos(f.a + 0.04) * Lf, cy + Math.sin(f.a + 0.04) * Lf); g.closePath(); g.fill(); }
        g.restore();
        if (F.cacos) for (let i = 0; i < 5; i++) { const a = t * 0.9 + i * TAU / 5, x = cx + Math.cos(a) * h * 0.4 * z, y = cy + Math.sin(a) * h * 0.14; g.save(); g.translate(x, y); g.rotate(t * 2 + i); g.shadowColor = F.brilho; g.shadowBlur = h * 0.03; g.fillStyle = hsl(i * 70 + t * 40, 90, 75); g.beginPath(); g.moveTo(0, -h * 0.035); g.lineTo(h * 0.022, 0); g.lineTo(0, h * 0.035); g.lineTo(-h * 0.022, 0); g.closePath(); g.fill(); g.shadowBlur = 0; g.lineWidth = ctx.o * 0.7; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      },
      corpo(ctx) {
        const { F, h, g, t, o, s, forma } = ctx, z = F.z, lg = ctx.lag, { I, NT, kx0, kw, ky } = ctx.inst;
        const Lz = (u, v) => ctx.L(u * z, v * z);
        pe(ctx, -0.12 * z, F.corpo3, -1, 0.06 * z); pe(ctx, 0.12 * z, F.corpo3, 1, 0.06 * z);
        // pescoço
        traco(g, [Lz(0, -0.36), ctx.L(lg[0] * 0.5, -0.46 * z + lg[1] * 0.5)], h * 0.06 * z, h * 0.05 * z, F.corpo3, o);
        // corpo-sintetizador
        const C = Lz(0, -0.245), w = h * 0.56 * z * ctx.sx, hh = h * 0.25 * z;
        pintar(ctx, () => { g.beginPath(); g.save(); g.translate(...C); g.rotate(ctx.rot); g.roundRect(-w / 2, -hh / 2, w, hh, h * 0.06 * z); g.restore(); }, { lin: [F.corpo2, F.corpo3] }, { brilho: F.brilho, centro: C, raio: w * 0.55 });
        g.save(); g.translate(...C); g.rotate(ctx.rot);
        // teclas
        const kx = kx0 * h * z, ky2 = (ky + 0.245) * h * z - h * 0.03 * z, tw = kw * h * z, th = h * 0.085 * z;
        for (let i = 0; i < NT; i++) {
          const l = I.luz[i], px = kx + i * tw, d = l * h * 0.006;
          g.fillStyle = l > 0.05 ? `hsl(${(i * 30 + t * 30) % 360},95%,${90 - l * 28}%)` : '#fbf7ff';
          g.fillRect(px + 0.5, ky2 + d, tw - 1, th - d); g.lineWidth = o * 0.6; g.strokeStyle = TINTA; g.strokeRect(px + 0.5, ky2 + d, tw - 1, th - d);
        }
        g.fillStyle = TINTA; for (let i = 0; i < NT - 1; i++) if (i % 7 !== 2 && i % 7 !== 6) g.fillRect(kx + (i + 0.66) * tw, ky2, tw * 0.68, th * 0.55);
        // visor com onda e botões / pads
        const vy = ky2 + th + h * 0.02 * z;
        g.fillStyle = '#0b1a2a'; g.fillRect(kx, vy, h * 0.17 * z, h * 0.05 * z); g.lineWidth = o * 0.8; g.strokeRect(kx, vy, h * 0.17 * z, h * 0.05 * z);
        g.strokeStyle = forma === 3 ? F.brilho : '#7df9ff'; g.lineWidth = Math.max(1, o * 0.7); g.beginPath(); for (let i = 0; i <= 20; i++) { const q = i / 20, yy = vy + h * 0.025 * z + Math.sin(q * 14 + t * 8) * h * 0.016 * z * (0.3 + s.pulso); i ? g.lineTo(kx + q * h * 0.17 * z, yy) : g.moveTo(kx, yy); } g.stroke();
        for (let i = 0; i < 4; i++) { const l = I.pad[i], px = h * (0.03 + i * 0.05) * z; g.save(); if (l > 0.2) { g.shadowColor = hsl(i * 80 + 160); g.shadowBlur = h * 0.03 * l; } g.fillStyle = l > 0.1 ? hsl(i * 80 + 160, 95, 70) : '#3a2f66'; g.beginPath(); g.roundRect(px, vy, h * 0.04 * z, h * 0.045 * z, h * 0.008); g.fill(); g.lineWidth = o * 0.7; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
        g.restore();
        // cabeça de cristal (com atraso e inclinando para o lado da nota)
        const inc = I.inc.x * 0.02, n = F.lados, R = F.gema * z, cy = -0.62 * z + lg[1], cx = lg[0] + inc;
        const pts = []; for (let i = 0; i < n; i++) { const a = Math.PI / n + i * TAU / n - Math.PI / 2; pts.push(ctx.L(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R)); }
        const brilhoNota = Math.max(...I.luz);
        pintar(ctx, () => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); }, F.cor, {
          brilho: F.brilho || (brilhoNota > 0.3 ? '#ffffff' : null), centro: ctx.L(cx, cy), raio: h * R,
          dentro: () => {
            const Cc = ctx.L(cx, cy - R * 0.1);
            for (let i = 0; i < n; i++) { g.fillStyle = hsl((i * 360 / n + t * 25) % 360, 90, 80); g.globalAlpha = 0.25 + brilhoNota * 0.25; g.beginPath(); g.moveTo(...Cc); g.lineTo(...pts[i]); g.lineTo(...pts[(i + 1) % n]); g.closePath(); g.fill(); }
            g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = o * 0.7; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(...Cc); g.lineTo(...pts[i]); g.stroke(); }
            g.globalAlpha = 1;
          },
        });
        if (F.coroa) for (let i = -2; i <= 2; i++) { const [x, y] = ctx.L(cx + i * 0.055 * z, cy - R - 0.025 + Math.abs(i) * 0.015); g.save(); g.translate(x, y); g.rotate(ctx.rot); g.fillStyle = hsl(i * 50 + 180 + t * 30, 90, 75); g.beginPath(); g.moveTo(0, -h * 0.045); g.lineTo(h * 0.018, 0); g.lineTo(-h * 0.018, 0); g.closePath(); g.fill(); g.lineWidth = o * 0.7; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
        reflexo(ctx, cx - R * 0.45, cy - R * 0.5, 0.04, 0.02, 0.7);
        // os olhos e a boca acompanham a inclinação da cabeça
        ctx.olhos = ctx.olhos.map(e => [e[0] + inc, e[1], e[2]]);
        ctx.bocaPos = [ctx.bocaPos[0] + inc, ctx.bocaPos[1], ctx.bocaPos[2]];
      },
    },
  };
}
