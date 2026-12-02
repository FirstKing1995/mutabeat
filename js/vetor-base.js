// Base do motor em vetor (física, traços, olhos, bocas, partículas). Criaturas 100% em vetor, animadas por física leve para ficarem fluidas:
// - molas (passam um pouco do ponto e voltam) no corpo, olhos, sobrancelhas, mãos e baquetas;
// - cordas (verlet) nos tentáculos e pernas, que seguem o corpo com atraso (follow-through);
// - antecipação: a análise do loop diz quando vem o próximo golpe, então a mão sobe antes e desce no tempo;
// - impacto em camadas: pele do tambor afunda, prato balança, faíscas, anel no bumbo, corpo amassa.
import { vizinhos } from './analise.js?v=1';

// loop mudo: nenhum golpe e volume zero (a criatura fica parada, só respirando)
const Z = new Float32Array(800);
export const SILENCIO = { nq: 800, dur: 8, env: Z, baixo: Z, medio: Z, alto: Z, brilho: Z, golpes: [] };
export const TINTA = '#1b0d26';
export const TAU = Math.PI * 2;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const suave = x => { x = clamp(x); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- física
export class Mola {
  constructor(x = 0, k = 170, d = 13) { this.x = x; this.v = 0; this.alvo = x; this.k = k; this.d = d; }
  passo(dt) { this.v += (this.k * (this.alvo - this.x) - this.d * this.v) * dt; this.x += this.v * dt; return this.x; }
  chute(v) { this.v += v; }
}
export class Mola2 {
  constructor(x, y, k, d) { this.a = new Mola(x, k, d); this.b = new Mola(y, k, d); }
  alvo(x, y) { this.a.alvo = x; this.b.alvo = y; }
  passo(dt) { return [this.a.passo(dt), this.b.passo(dt)]; }
  get p() { return [this.a.x, this.b.x]; }
  pular(x, y) { this.a.x = this.a.alvo = x; this.b.x = this.b.alvo = y; this.a.v = this.b.v = 0; }
}
// corda de n pontos: a raiz segue a âncora, o resto balança com gravidade e "memória" da forma de repouso
export class Corda {
  constructor(n) { this.n = n; this.p = null; this.q = null; }
  passo(dt, raiz, dir, seg, rigidez, grav, onda, t, fase) {
    const n = this.n;
    if (!this.p) { this.p = []; this.q = []; for (let i = 0; i < n; i++) { const x = raiz[0] + dir[0] * seg * i, y = raiz[1] + dir[1] * seg * i; this.p.push([x, y]); this.q.push([x, y]); } }
    const p = this.p, q = this.q, amort = 0.9;
    for (let i = 1; i < n; i++) {
      const vx = (p[i][0] - q[i][0]) * amort, vy = (p[i][1] - q[i][1]) * amort;
      q[i][0] = p[i][0]; q[i][1] = p[i][1];
      p[i][0] += vx; p[i][1] += vy + grav * dt * dt;
    }
    p[0][0] = raiz[0]; p[0][1] = raiz[1];
    // forma de repouso: cada ponto puxado para a direção da raiz, com uma onda que corre pela corda
    for (let i = 1; i < n; i++) {
      const k = i / (n - 1);
      const a = Math.atan2(dir[1], dir[0]) + Math.sin(t * 2.6 - i * 0.7 + fase) * onda * k;
      const rx = p[i - 1][0] + Math.cos(a) * seg, ry = p[i - 1][1] + Math.sin(a) * seg;
      p[i][0] = lerp(p[i][0], rx, rigidez * (1 - k * 0.55)); p[i][1] = lerp(p[i][1], ry, rigidez * (1 - k * 0.55));
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
      const a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, f = (d - seg) / d;
      b[0] -= dx * f; b[1] -= dy * f;
    }
  }
}

// ---------------------------------------------------------------- desenho
export function traco(g, pts, larg0, larg1, cor, o) {
  // linha grossa que afina, desenhada como polígono liso (contorno + recheio)
  const esq = [], dir = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
    const w = lerp(larg0, larg1, i / (pts.length - 1)) / 2;
    esq.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); dir.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  const caminho = () => {
    g.beginPath(); g.moveTo(...esq[0]);
    for (let i = 1; i < esq.length - 1; i++) g.quadraticCurveTo(esq[i][0], esq[i][1], (esq[i][0] + esq[i + 1][0]) / 2, (esq[i][1] + esq[i + 1][1]) / 2);
    g.lineTo(...esq[esq.length - 1]);
    const u = pts[pts.length - 1], w1 = larg1 / 2;
    g.arc(u[0], u[1], w1, Math.atan2(esq.at(-1)[1] - u[1], esq.at(-1)[0] - u[0]), Math.atan2(dir.at(-1)[1] - u[1], dir.at(-1)[0] - u[0]));
    for (let i = dir.length - 2; i > 0; i--) g.quadraticCurveTo(dir[i][0], dir[i][1], (dir[i][0] + dir[i - 1][0]) / 2, (dir[i][1] + dir[i - 1][1]) / 2);
    g.lineTo(...dir[0]); g.closePath();
  };
  caminho(); g.lineJoin = 'round'; g.lineWidth = o * 2; g.strokeStyle = TINTA; g.stroke();
  g.fillStyle = cor; g.fill();
}
export function bola(g, x, y, rx, ry, cor, o, rot = 0) {
  g.beginPath(); g.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot, 0, TAU);
  if (cor) { g.fillStyle = cor; g.fill(); }
  if (o) { g.lineWidth = o; g.strokeStyle = TINTA; g.stroke(); }
}
export function brilhoBola(g, x, y, r) { g.save(); g.globalAlpha = 0.55; bola(g, x - r * 0.35, y - r * 0.4, r * 0.32, r * 0.18, '#fff', 0, -0.6); g.restore(); }

// olho com pálpebra, pupila e sobrancelha. e = {fecha, olhar:[x,y], esc, feliz, sobr, ergue, brilho}
export function olho(g, x, y, R, e, o, pele) {
  if (e.feliz > 0.5) {
    g.strokeStyle = TINTA; g.lineWidth = R * 0.34; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y + R * 0.4, R * 0.78, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); return;
  }
  const rx = R * e.esc, ry = R * 1.12 * e.esc * (1 + (e.estica || 0));
  g.save(); if (e.brilho) { g.shadowColor = e.brilho; g.shadowBlur = R * 1.4; }
  bola(g, x, y, rx, ry, '#fff', 0); g.restore();
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.clip();
  const pr = rx * (e.pupila || 0.5), px = x + e.olhar[0] * rx * 0.45, py = y + e.olhar[1] * ry * 0.42;
  g.fillStyle = e.brilho ? '#2a0f4a' : TINTA; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
  if (e.brilho) { g.fillStyle = e.brilho; g.globalAlpha = 0.75; g.beginPath(); g.arc(px, py, pr * 0.5, 0, TAU); g.fill(); g.globalAlpha = 1; }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.34, 0, TAU); g.fill();
  const f = clamp(e.fecha);
  if (f > 0.02) {
    const yb = y - ry + ry * 2.15 * f;
    g.fillStyle = pele; g.fillRect(x - rx - 2, y - ry - 2, rx * 2 + 4, yb - y + ry + 2);
    g.strokeStyle = TINTA; g.lineWidth = o * 1.1; g.beginPath(); g.moveTo(x - rx, yb); g.quadraticCurveTo(x, yb + ry * 0.3 * (1 - f), x + rx, yb); g.stroke();
  }
  g.restore();
  bola(g, x, y, rx, ry, null, o);
  if (e.sobr != null) {
    const by = y - ry * (1.32 + e.ergue * 0.5), l = e.lado;
    g.strokeStyle = TINTA; g.lineWidth = R * 0.27; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - rx * 0.85, by - e.sobr * R * 0.4 * l); g.quadraticCurveTo(x, by - R * 0.28, x + rx * 0.85, by + e.sobr * R * 0.4 * l); g.stroke();
  }
}
// boca: b = {abre 0..1, forma 0..1 (0 = "O/U" redondo, 1 = "E/I" largo), largo, sorriso -1..1, lingua 0..1}
// fechada vira sorriso (ou bico, quando a forma é bem redonda); aberta tem lábio em arco, dentes de cima e língua
export function boca(g, x, y, MW, b, o) {
  const abre = clamp(b.abre), fo = b.forma ?? 0.5, sor = b.sorriso ?? 0.5, L0 = MW * (b.largo ?? 1);
  if (abre < 0.06) {
    if (fo < 0.12) { bola(g, x, y, L0 * 0.14, L0 * 0.12, '#4a0b26', o * 1.2); bola(g, x, y + L0 * 0.03, L0 * 0.07, L0 * 0.04, '#ff9ac0', 0); return; }
    const w = L0 * (0.7 + fo * 0.3);
    g.strokeStyle = TINTA; g.lineWidth = Math.max(o * 1.3, MW * 0.09); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - w / 2, y - sor * MW * 0.12); g.quadraticCurveTo(x, y + sor * MW * 0.42, x + w / 2, y - sor * MW * 0.12); g.stroke();
    if (sor > 0.6) { g.lineWidth = Math.max(1, o * 0.8); for (const l of [-1, 1]) { g.beginPath(); g.arc(x + l * w / 2, y - sor * MW * 0.12, MW * 0.06, l < 0 ? 0.6 * Math.PI : -0.4 * Math.PI, l < 0 ? 1.4 * Math.PI : 0.4 * Math.PI); g.stroke(); } }
    if (b.lingua > 0.3) bola(g, x + w * 0.18, y + MW * 0.13 + sor * MW * 0.1, MW * 0.13, MW * 0.16 * b.lingua, '#ff6f9a', o * 0.9);
    return;
  }
  const w = L0 * (0.5 + fo * 0.55) * (1 - abre * 0.1 * (1 - fo));
  const a = MW * abre * (1.15 - fo * 0.5);
  const cy = y - sor * MW * 0.04, canto = cy - sor * MW * 0.12;
  const cam = () => {
    g.beginPath(); g.moveTo(x - w / 2, canto);
    g.bezierCurveTo(x - w * 0.36, cy - a * 0.44, x - w * 0.12, cy - a * 0.48, x, cy - a * 0.37);
    g.bezierCurveTo(x + w * 0.12, cy - a * 0.48, x + w * 0.36, cy - a * 0.44, x + w / 2, canto);
    g.bezierCurveTo(x + w * 0.47, cy + a * 1.0, x - w * 0.47, cy + a * 1.0, x - w / 2, canto); g.closePath();
  };
  cam(); const gr = g.createLinearGradient(x, cy - a * 0.4, x, cy + a * 0.8); gr.addColorStop(0, '#2a0418'); gr.addColorStop(1, '#6e1440');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  bola(g, x + w * 0.04, cy + a * (0.8 - abre * 0.12), w * 0.3, a * 0.4, '#ff6f9a', 0);
  g.strokeStyle = 'rgba(140,20,70,0.55)'; g.lineWidth = Math.max(1, o * 0.6); g.beginPath(); g.moveTo(x + w * 0.04, cy + a * 0.5); g.lineTo(x + w * 0.04, cy + a * 0.78); g.stroke();
  if (abre > 0.16 && !b.semDentes) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - w * 0.42, cy - a * 0.6); g.lineTo(x + w * 0.42, cy - a * 0.6); g.lineTo(x + w * 0.36, cy - a * 0.2); g.quadraticCurveTo(x, cy - a * 0.1, x - w * 0.36, cy - a * 0.2); g.closePath(); g.fill(); }
  g.restore();
  cam(); g.lineWidth = o * 1.3; g.strokeStyle = TINTA; g.lineJoin = 'round'; g.stroke();
  g.save(); g.globalAlpha = 0.3; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, o * 0.7); g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - w * 0.14, cy + a * 0.6); g.quadraticCurveTo(x, cy + a * 0.66, x + w * 0.14, cy + a * 0.6); g.stroke(); g.restore();
}
// canto: abre com o volume da voz, fecha rápido logo antes de cada sílaba (consoante) e muda a vogal pela altura
export function canto(an, tl, env, brilho) {
  const bv = bater(an, tl, e => e.banda >= 1, 0.06, 0.1);
  let a = clamp(env * 1.35 - 0.1);
  if (bv.tn < 0.06) a *= 0.2 + 0.8 * (bv.tn / 0.06);
  return { abre: a, forma: clamp(brilho * 1.4 - 0.2) };
}

// braço de borracha: ombro S, cotovelo C (mola), mão H; tentáculo afina
export function braco(g, S, C, H, larg, cor, o, tipo) {
  const pts = [];
  for (let i = 0; i <= 10; i++) { const k = i / 10, u = 1 - k; pts.push([u * u * S[0] + 2 * u * k * C[0] + k * k * H[0], u * u * S[1] + 2 * u * k * C[1] + k * k * H[1]]); }
  traco(g, pts, larg, tipo === 'tentaculo' ? larg * 0.55 : larg * 0.85, cor, o);
  g.save(); g.globalAlpha = 0.3; g.strokeStyle = '#fff'; g.lineWidth = larg * 0.22; g.lineCap = 'round';
  g.beginPath(); g.moveTo(pts[1][0] - larg * 0.15, pts[1][1] - larg * 0.15);
  for (let i = 2; i < 8; i++) g.lineTo(pts[i][0] - larg * 0.15, pts[i][1] - larg * 0.15); g.stroke(); g.restore();
}
export function mao(g, H, ang, larg, cor, o, tipo) {
  if (tipo === 'tentaculo') {
    // ponta enrolada em volta do cabo
    g.save(); g.translate(H[0], H[1]); g.rotate(ang);
    bola(g, 0, 0, larg * 0.5, larg * 0.42, cor, o);
    g.strokeStyle = TINTA; g.lineWidth = o; g.beginPath(); g.arc(0, 0, larg * 0.28, 0.6, 2.6); g.stroke();
    g.restore(); return;
  }
  g.save(); g.translate(H[0], H[1]); g.rotate(ang);
  bola(g, 0, 0, larg * 0.95, larg * 0.82, '#fbf7ff', o);
  bola(g, -larg * 0.15, -larg * 0.75, larg * 0.36, larg * 0.3, '#fbf7ff', o * 0.8);
  g.restore();
}

// ---------------------------------------------------------------- partículas
export function particulas() {
  const lista = [];
  return {
    faisca(x, y, cor, n, forca, h) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; const v = forca * h * (0.5 + Math.random() * 0.9); lista.push({ tipo: 'f', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 0.18 + Math.random() * 0.1, t: 0, cor, h }); } },
    anel(x, y, cor, r, h, achatado = 1) { lista.push({ tipo: 'a', x, y, r, cor, vida: 0.35, t: 0, h, ach: achatado }); },
    nota(x, y, cor, h) { lista.push({ tipo: 'n', x, y, vx: (Math.random() - 0.5) * h * 0.4, vy: -h * 0.8, vida: 0.9, t: 0, cor, h, s: Math.random() < 0.5 ? '♪' : '♫' }); },
    bolha(x, y, r, h) { lista.push({ tipo: 'b', x, y, r, vx: 0, vy: -h * (0.18 + Math.random() * 0.15), vida: 0.9 + Math.random() * 0.6, t: 0, h, fase: Math.random() * 6 }); },
    raio(a, b, cor, h) { lista.push({ tipo: 'r', a, b, cor, vida: 0.14, t: 0, h }); },
    estrela(x, y, cor, h) { lista.push({ tipo: 'e', x, y, vx: (Math.random() - 0.5) * h * 0.3, vy: -h * (0.1 + Math.random() * 0.3), vida: 0.6 + Math.random() * 0.5, t: 0, cor, h }); },
    passo(dt) { for (let i = lista.length - 1; i >= 0; i--) { const p = lista[i]; p.t += dt; if (p.t > p.vida) { lista.splice(i, 1); continue; } if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.h * 1.2 * dt * (p.tipo === 'f' ? 1 : 0); if (p.tipo === 'b') p.x += Math.sin(p.t * 7 + p.fase) * p.h * 0.1 * dt; } } },
    get n() { return lista.length; },
    desenhar(g) {
      for (const p of lista) {
        const k = p.t / p.vida; g.globalAlpha = 1 - k;
        if (p.tipo === 'f') { g.strokeStyle = p.cor; g.lineWidth = p.h * 0.012; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); }
        else if (p.tipo === 'a') { g.strokeStyle = p.cor; g.lineWidth = p.h * 0.02 * (1 - k); g.beginPath(); g.ellipse(p.x, p.y, p.r * (1 + k * 1.2), p.r * (1 + k * 1.2) * p.ach, 0, 0, TAU); g.stroke(); }
        else if (p.tipo === 'b') { const r = p.r * (1 + k * 0.4); g.globalAlpha = k > 0.85 ? (1 - k) * 6 : 0.85; g.strokeStyle = '#fff'; g.lineWidth = p.h * 0.008; g.fillStyle = 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.22, 0, TAU); g.fill(); }
        else if (p.tipo === 'r') { g.strokeStyle = p.cor; g.lineWidth = p.h * 0.012; g.lineJoin = 'round'; g.shadowColor = p.cor; g.shadowBlur = p.h * 0.05; g.beginPath(); g.moveTo(...p.a); for (let i = 1; i < 7; i++) { const q = i / 7; g.lineTo(lerp(p.a[0], p.b[0], q) + (Math.random() - 0.5) * p.h * 0.06, lerp(p.a[1], p.b[1], q) + (Math.random() - 0.5) * p.h * 0.06); } g.lineTo(...p.b); g.stroke(); g.shadowBlur = 0; }
        else if (p.tipo === 'n') { g.fillStyle = p.cor; g.font = `900 ${p.h * 0.14}px system-ui`; g.textAlign = 'center'; g.fillText(p.s, p.x + Math.sin(p.t * 8) * p.h * 0.03, p.y); }
        else { g.fillStyle = p.cor; const r = p.h * 0.018 * (1 - k * 0.5); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + p.t * 3, rr = i % 2 ? r * 0.4 : r; g.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); } g.fill(); }
      }
      g.globalAlpha = 1;
    },
  };
}

// mão que bate: 0 = no alvo (instante do golpe), 1 = levantada; antecipa o próximo
export function bater(an, tl, filtro, ataque = 0.09, volta = 0.16) {
  const { antes, depois } = vizinhos(an, tl, filtro);
  if (!antes || !depois) return { up: 1, ts: 9, tn: 9, antes: null, depois: null };
  const tn = depois.t - tl, ts = tl - antes.t, vao = depois.t - antes.t;
  const amp = clamp(vao / 0.3, 0.35, 1);
  let up;
  if (tn < ataque) up = Math.pow(tn / ataque, 1.4) * amp;
  else if (ts < volta) up = suave(ts / volta) * amp;
  else up = amp;
  return { up, ts, tn, antes, depois, amp };
}
