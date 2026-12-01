// Sintetizador dos loops: cada criatura em cada forma vira um AudioBuffer de 8 s, sempre em 120 BPM e lá menor,
// então tudo encaixa com tudo. Renderiza duas voltas e guarda a segunda, para que ecos e caudas fechem o laço sem emenda.
import { SEG_LOOP, SEG_TEMPO } from './dados.js';

const TAXA = 44100;
const S16 = SEG_TEMPO / 4;                 // uma semicolcheia
const RAIZES = [45, 45, 41, 43];           // lá, lá, fá, sol (um por compasso)
const PENTA = [0, 3, 5, 7, 10];            // pentatônica menor
const ACORDES = [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]];

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const penta = (grau, base = 57) => {
  const oit = Math.floor(grau / 5), g = ((grau % 5) + 5) % 5;
  return base + oit * 12 + PENTA[g];
};

function semente(n) {
  let s = n >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const VOGAIS = {
  a: [800, 1150, 2900], e: [450, 1700, 2600], i: [280, 2250, 2950],
  o: [450, 800, 2830], u: [330, 700, 2500],
};

class Estudio {
  constructor(ctx, saida) {
    this.ctx = ctx; this.saida = saida;
    const n = ctx.createBuffer(1, TAXA * 2, TAXA), d = n.getChannelData(0);
    const r = semente(7);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    this.ruido = n;
  }
  env(g, t, a, sust, rel, pico = 1) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(pico, t + a);
    g.gain.setValueAtTime(pico, t + a + sust);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + sust + rel);
  }
  ganho(v, destino = this.saida) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(destino); return g; }
  osc(tipo, f, t, fim) { const o = this.ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(fim); return o; }
  barulho(t, dur) { const s = this.ctx.createBufferSource(); s.buffer = this.ruido; s.start(t, Math.random() * 1.5, dur + 0.05); return s; }

  bumbo(t, v = 1) {
    const g = this.ganho(0); this.env(g, t, 0.002, 0.02, 0.35, v);
    const o = this.osc('sine', 160, t, t + 0.5); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); o.connect(g);
    const c = this.ganho(0); this.env(c, t, 0.001, 0, 0.02, v * 0.5);
    this.barulho(t, 0.03).connect(c);
  }
  caixa(t, v = 1, tom = 190) {
    const g = this.ganho(0); this.env(g, t, 0.001, 0.01, 0.18, v * 0.7);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    this.barulho(t, 0.25).connect(f); f.connect(g);
    const g2 = this.ganho(0); this.env(g2, t, 0.001, 0.01, 0.1, v * 0.5);
    const o = this.osc('triangle', tom, t, t + 0.2); o.frequency.exponentialRampToValueAtTime(tom * 0.6, t + 0.1); o.connect(g2);
  }
  chimbal(t, v = 0.4, aberto = false) {
    const g = this.ganho(0); this.env(g, t, 0.001, 0, aberto ? 0.25 : 0.045, v);
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
    this.barulho(t, 0.3).connect(f); f.connect(g);
  }
  tambor(t, f0, v = 0.8) {
    const g = this.ganho(0); this.env(g, t, 0.002, 0.03, 0.3, v);
    const o = this.osc('sine', f0 * 1.6, t, t + 0.4); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08); o.connect(g);
  }
  estalo(t, f0 = 2400, v = 0.5) {
    // estalo metálico: FM curtinho
    const g = this.ganho(0); this.env(g, t, 0.0005, 0, 0.06, v);
    const car = this.osc('square', f0, t, t + 0.1);
    const mod = this.osc('sine', f0 * 1.41, t, t + 0.1); const mg = this.ctx.createGain(); mg.gain.value = f0 * 2;
    mod.connect(mg); mg.connect(car.frequency);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    car.connect(hp); hp.connect(g);
  }
  palma(t, v = 0.5) {
    for (let k = 0; k < 3; k++) {
      const g = this.ganho(0); this.env(g, t + k * 0.012, 0.001, 0, k === 2 ? 0.15 : 0.02, v);
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.5;
      this.barulho(t + k * 0.012, 0.2).connect(f); f.connect(g);
    }
  }
  baixo(t, dur, m, o = {}) {
    const { onda = 'sawtooth', corte = 400, pico = 2200, q = 6, v = 0.7, dest = this.saida } = o;
    const g = this.ganho(0, dest); this.env(g, t, 0.005, Math.max(0, dur - 0.06), 0.06, v);
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q;
    f.frequency.setValueAtTime(pico, t); f.frequency.exponentialRampToValueAtTime(corte, t + Math.min(dur, 0.25));
    const os = this.osc(onda, hz(m), t, t + dur + 0.1); os.connect(f);
    const sub = this.osc('sine', hz(m), t, t + dur + 0.1); const sg = this.ctx.createGain(); sg.gain.value = 0.6; sub.connect(sg); sg.connect(g);
    f.connect(g);
    return f;
  }
  wobble(t, dur, m, taxa, v = 0.7, dest = this.saida) {
    const g = this.ganho(0, dest); this.env(g, t, 0.01, Math.max(0, dur - 0.05), 0.05, v);
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 9; f.frequency.value = 600;
    const lfo = this.osc('sine', taxa, t, t + dur + 0.1); const lg = this.ctx.createGain(); lg.gain.value = 520;
    lfo.connect(lg); lg.connect(f.frequency);
    for (const d of [-7, 7]) { const s = this.osc('sawtooth', hz(m), t, t + dur + 0.1); s.detune.value = d; s.connect(f); }
    const sub = this.osc('sine', hz(m - 12), t, t + dur + 0.1); const sg = this.ctx.createGain(); sg.gain.value = 0.7; sub.connect(sg); sg.connect(g);
    f.connect(g);
  }
  sino(t, m, v = 0.35, dur = 1.2, dest = this.saida) {
    const g = this.ganho(0, dest); this.env(g, t, 0.002, 0, dur, v);
    const car = this.osc('sine', hz(m), t, t + dur + 0.1);
    const mod = this.osc('sine', hz(m) * 3.5, t, t + dur + 0.1); const mg = this.ctx.createGain();
    mg.gain.setValueAtTime(hz(m) * 2.5, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g);
  }
  teremim(t, dur, m, o = {}) {
    const { v = 0.3, de = null, vib = 6, dest = this.saida, onda = 'sine' } = o;
    const g = this.ganho(0, dest); this.env(g, t, 0.06, Math.max(0, dur - 0.16), 0.1, v);
    const os = this.osc(onda, hz(de ?? m), t, t + dur + 0.1);
    if (de != null) os.frequency.exponentialRampToValueAtTime(hz(m), t + Math.min(0.18, dur * 0.5));
    const lfo = this.osc('sine', vib, t, t + dur + 0.1); const lg = this.ctx.createGain(); lg.gain.value = hz(m) * 0.025;
    lfo.connect(lg); lg.connect(os.frequency);
    os.connect(g);
  }
  // Voz alienígena: dente-de-serra passando por três filtros de formante, com vogal que muda no meio
  voz(t, dur, m, v1, v2 = v1, o = {}) {
    const { v = 0.5, cons = 'z', sobe = 3, vib = 5.5, dest = this.saida, robo = false } = o;
    const g = this.ganho(0, dest); this.env(g, t, 0.025, Math.max(0, dur - 0.1), 0.08, v);
    const fonte = this.osc(robo ? 'square' : 'sawtooth', hz(m - sobe), t, t + dur + 0.1);
    fonte.frequency.exponentialRampToValueAtTime(hz(m), t + 0.07);
    const lfo = this.osc('sine', vib, t, t + dur + 0.1); const lg = this.ctx.createGain(); lg.gain.value = hz(m) * 0.02;
    lfo.connect(lg); lg.connect(fonte.frequency);
    const A = VOGAIS[v1], B = VOGAIS[v2];
    [1, 0.5, 0.25].forEach((amp, k) => {
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 9;
      f.frequency.setValueAtTime(A[k], t); f.frequency.linearRampToValueAtTime(B[k], t + dur * 0.8);
      const ag = this.ctx.createGain(); ag.gain.value = amp * 3;
      fonte.connect(f); f.connect(ag); ag.connect(g);
    });
    if (cons) {
      const cg = this.ganho(0, dest); this.env(cg, t, 0.002, 0.01, 0.04, v * (cons === 'b' ? 0.6 : 0.25));
      const cf = this.ctx.createBiquadFilter();
      cf.type = cons === 'b' ? 'lowpass' : 'highpass'; cf.frequency.value = cons === 'b' ? 300 : 4000;
      this.barulho(t, 0.06).connect(cf); cf.connect(cg);
    }
  }
  laser(t, f0 = 2400, f1 = 120, dur = 0.25, v = 0.35, dest = this.saida) {
    const g = this.ganho(0, dest); this.env(g, t, 0.002, 0, dur, v);
    const o = this.osc('sawtooth', f0, t, t + dur + 0.05); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5000; o.connect(f); f.connect(g);
  }
  bolha(t, f0 = 300, v = 0.4, dur = 0.09, dest = this.saida) {
    const g = this.ganho(0, dest); this.env(g, t, 0.003, 0, dur, v);
    const o = this.osc('sine', f0, t, t + dur + 0.05); o.frequency.exponentialRampToValueAtTime(f0 * 3.2, t + dur); o.connect(g);
  }
  chiado(t, dur, v = 0.25, f0 = 300, f1 = 6000, dest = this.saida) {
    const g = this.ganho(0, dest); this.env(g, t, dur * 0.8, 0, dur * 0.2, v);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 4;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const s = this.ctx.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.start(t); s.stop(t + dur + 0.05);
    s.connect(f); f.connect(g);
  }
  glitch(t, v = 0.3, r = Math.random, dest = this.saida) {
    for (let k = 0; k < 4; k++) {
      const tt = t + k * S16 / 4;
      const g = this.ganho(0, dest); this.env(g, tt, 0.001, 0.015, 0.01, v * (0.5 + r() * 0.5));
      const o = this.osc('square', 200 + r() * 3000, tt, tt + 0.05); o.connect(g);
    }
  }
  eco(tempo = SEG_TEMPO * 0.75, fb = 0.4, mix = 0.35) {
    const entrada = this.ctx.createGain();
    const d = this.ctx.createDelay(2); d.delayTime.value = tempo;
    const f = this.ctx.createGain(); f.gain.value = fb;
    const w = this.ctx.createGain(); w.gain.value = mix;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3500;
    entrada.connect(this.saida); entrada.connect(d); d.connect(lp); lp.connect(f); f.connect(d); lp.connect(w); w.connect(this.saida);
    return entrada;
  }
  distorcao(k = 8) {
    const ws = this.ctx.createWaveShaper(); const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    ws.curve = c; ws.connect(this.saida); return ws;
  }
}

// Cada padrão recebe o estúdio, o início da volta e a forma (1, 2 ou 3).
const PADROES = {
  tumbaloo(E, t0, f, r) {
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16;
      E.bumbo(tc, 1); E.bumbo(tc + 8 * S16, 0.9);
      if (f >= 2) { E.bumbo(tc + 11 * S16, 0.6); E.caixa(tc + 4 * S16, 0.8); E.caixa(tc + 12 * S16, 0.8); }
      const toms = f === 1 ? [6, 14] : f === 2 ? [3, 6, 10, 14, 15] : [2, 3, 6, 7, 10, 13, 14, 15];
      toms.forEach((s, i) => E.tambor(tc + s * S16, [110, 147, 196, 165][i % 4], 0.6));
      if (f === 3) {
        for (let s = 0; s < 16; s++) E.chimbal(tc + s * S16, s % 4 === 2 ? 0.35 : 0.15, s % 8 === 6);
        if (c === 3) for (let s = 12; s < 16; s++) E.tambor(tc + s * S16 + S16 / 2, 220 - (s - 12) * 25, 0.5);
      }
    }
  },
  klikka(E, t0, f, r) {
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16;
      [2, 6, 10, 14].forEach(s => E.chimbal(tc + s * S16, 0.35));
      [3, 11].forEach(s => E.estalo(tc + s * S16, 2600, 0.35));
      if (f >= 2) {
        E.palma(tc + 4 * S16, 0.6); E.palma(tc + 12 * S16, 0.6);
        for (let s = 0; s < 16; s++) if (r() < 0.45) E.estalo(tc + s * S16, 1800 + r() * 2400, 0.18);
      }
      if (f === 3) {
        for (let s = 0; s < 16; s++) E.chimbal(tc + s * S16, s % 2 ? 0.12 : 0.22);
        [7, 15].forEach(s => E.estalo(tc + s * S16, 900, 0.4));
        if (c % 2 === 1) for (let s = 13; s < 16; s++) E.palma(tc + s * S16, 0.3);
      }
    }
  },
  grumbo(E, t0, f) {
    const sat = f === 3 ? E.distorcao(4) : E.saida;
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, m = RAIZES[c] - 12;
      if (f === 1) { E.baixo(tc, 7 * S16, m, { onda: 'sine', v: 0.9 }); E.baixo(tc + 8 * S16, 7 * S16, m, { onda: 'sine', v: 0.8 }); }
      if (f === 2) for (let s = 0; s < 16; s += 2) E.baixo(tc + s * S16, S16 * 1.6, m + (s === 14 ? 12 : 0), { corte: 250, pico: 1400, v: 0.6 });
      if (f === 3) for (let s = 0; s < 16; s++) {
        const oit = [0, 0, 12, 0, 0, 12, 0, 7, 0, 0, 12, 0, 3, 0, 12, 10][s];
        E.baixo(tc + s * S16, S16 * 0.9, m + oit, { corte: 180, pico: 900 + (s % 4) * 900, q: 14, v: 0.45, dest: sat });
      }
    }
  },
  vorvo(E, t0, f) {
    const sat = f === 3 ? E.distorcao(3) : E.saida;
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, m = RAIZES[c] - 12;
      if (f === 1) E.wobble(tc, 14 * S16, m, 1 / (SEG_TEMPO * 2), 0.55);
      if (f === 2) { E.wobble(tc, 6 * S16, m, 1 / (SEG_TEMPO / 2), 0.55); E.wobble(tc + 8 * S16, 6 * S16, m + (c % 2 ? 3 : 0), 1 / (SEG_TEMPO / 2), 0.55); }
      if (f === 3) [[0, 3], [4, 2], [7, 3], [10, 2], [12, 4]].forEach(([s, d], i) =>
        E.wobble(tc + s * S16, d * S16, m + [0, 0, 12, 7, 0][i], 1 / (SEG_TEMPO / 3), 0.5, sat));
    }
  },
  lirilu(E, t0, f) {
    const ec = E.eco(SEG_TEMPO * 0.75, f === 3 ? 0.5 : 0.35, f === 1 ? 0.25 : 0.4);
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, ac = ACORDES[c];
      const notas = [ac[0], ac[1], ac[2], ac[1] + 12, ac[2], ac[1]];
      const passo = f === 1 ? 4 : f === 2 ? 2 : 1;
      for (let s = 0, k = 0; s < 16; s += passo, k++) {
        const m = notas[k % notas.length] + (f === 3 && k % 4 === 3 ? 12 : 0);
        E.sino(tc + s * S16, m + 12, f === 3 ? 0.18 : 0.26, f === 1 ? 1.5 : 0.7, ec);
      }
      if (f === 3) E.sino(tc, ac[0] + 24, 0.15, 2.5, ec);
    }
  },
  prismo(E, t0, f) {
    const ec = E.eco(SEG_TEMPO * 1.5, 0.35, 0.35);
    const frase1 = [[0, 6, 4], [8, 6, 3], [16, 12, 2], [32, 6, 4], [40, 6, 5], [48, 14, 3]];
    const frase2 = [[0, 3, 4], [3, 3, 5], [6, 2, 7], [8, 6, 6], [16, 4, 4], [20, 4, 3], [24, 6, 2],
      [32, 3, 4], [35, 3, 5], [38, 2, 7], [40, 6, 8], [48, 4, 7], [52, 4, 5], [56, 6, 4]];
    const fr = f === 1 ? frase1 : frase2;
    let ant = null;
    fr.forEach(([s, d, g]) => {
      const m = penta(g, 57);
      E.teremim(t0 + s * S16, d * S16, m, { v: 0.28, de: f >= 2 ? ant : null, dest: ec });
      if (f === 3) {
        E.teremim(t0 + s * S16, d * S16, penta(g + 2, 57), { v: 0.14, dest: ec, onda: 'triangle' });
        E.teremim(t0 + s * S16, d * S16, m + 12, { v: 0.08, dest: ec, vib: 8 });
      }
      ant = m;
    });
  },
  uivara(E, t0, f) {
    const ec = E.eco(SEG_TEMPO, 0.3, 0.3);
    if (f === 1) [[0, 14, 'o', 'u', 0], [16, 14, 'o', 'a', 2], [32, 14, 'u', 'o', 1], [48, 14, 'o', 'u', -1]]
      .forEach(([s, d, a, b, g]) => E.voz(t0 + s * S16, d * S16, penta(g, 57), a, b, { cons: null, v: 0.45, dest: ec }));
    if (f >= 2) {
      const sil = [[0, 2, 'u', 'a', 4], [2, 2, 'a', 'i', 5], [6, 6, 'i', 'i', 4], [16, 2, 'u', 'a', 3], [18, 2, 'a', 'i', 4], [22, 6, 'o', 'u', 2],
        [32, 2, 'u', 'a', 4], [34, 2, 'a', 'i', 5], [38, 6, 'i', 'a', 7], [48, 4, 'o', 'a', 5], [52, 4, 'a', 'u', 4], [56, 6, 'u', 'u', 2]];
      sil.forEach(([s, d, a, b, g]) => {
        E.voz(t0 + s * S16, d * S16, penta(g, 57), a, b, { cons: s % 4 === 0 ? 'b' : null, v: 0.4, dest: ec });
        if (f === 3) E.voz(t0 + s * S16, d * S16, penta(g + 2, 57), a, b, { cons: null, v: 0.22, dest: ec, vib: 7 });
      });
      if (f === 3) [0, 16, 32, 48].forEach((s, i) => E.voz(t0 + s * S16, 15 * S16, penta(i % 2, 45), 'o', 'o', { cons: null, v: 0.22, dest: ec }));
    }
  },
  duoda(E, t0, f) {
    const ec = E.eco(SEG_TEMPO * 0.5, 0.25, 0.2);
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, raiz = penta(c === 2 ? 3 : 0, 57);
      // pergunta (cabeça grave) e resposta (cabeça aguda)
      E.voz(tc, 2 * S16, raiz - 12, 'u', 'u', { cons: 'z', v: 0.5, dest: ec });
      E.voz(tc + 2 * S16, 2 * S16, raiz - 12, 'a', 'a', { cons: 'b', v: 0.5, dest: ec });
      if (f >= 2) {
        E.voz(tc + 8 * S16, 2 * S16, raiz, 'i', 'i', { cons: 'z', v: 0.4, dest: ec });
        E.voz(tc + 10 * S16, 3 * S16, raiz + 3, 'a', 'o', { cons: 'b', v: 0.4, dest: ec });
        E.voz(tc + 13 * S16, 2 * S16, raiz + 7, 'u', 'i', { cons: null, v: 0.35, dest: ec });
      }
      if (f === 3) {
        [4, 5, 6, 7].forEach((s, i) => E.voz(tc + s * S16, S16 * 0.9, raiz + [0, 3, 5, 7][i], 'a', 'a', { cons: 'z', v: 0.28, robo: true, dest: ec }));
        E.voz(tc + 8 * S16, 2 * S16, raiz + 12, 'i', 'i', { cons: 'z', v: 0.22, dest: ec });
      }
    }
  },
  zzapt(E, t0, f, r) {
    const sat = f === 3 ? E.distorcao(6) : E.saida;
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16;
      E.laser(tc + 4 * S16, 3200, 150, 0.22, 0.3, sat); E.laser(tc + 12 * S16, 2600, 200, 0.22, 0.3, sat);
      if (f >= 2) {
        [6, 7, 14].forEach(s => E.laser(tc + s * S16, 1600 + r() * 3000, 300, 0.08, 0.22, sat));
        if (c % 2 === 1) E.glitch(tc + 15 * S16, 0.3, r, sat);
      }
      if (f === 3) {
        for (let s = 0; s < 16; s += 2) E.laser(tc + s * S16 + S16, 5000, 2000, 0.05, 0.12, sat);
        if (c === 0) E.chiado(t0, 16 * S16 * 4 - S16, 0.1, 200, 8000, sat);
        E.glitch(tc + 10 * S16, 0.25, r, sat);
      }
    }
  },
  bolhon(E, t0, f, r) {
    const ec = E.eco(SEG_TEMPO * 0.375, 0.35, 0.3);
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16;
      const dens = f === 1 ? 0.25 : f === 2 ? 0.45 : 0.7;
      for (let s = 0; s < 16; s++) if (s % 4 === 1 || r() < dens * 0.5)
        E.bolha(tc + s * S16 + (f === 1 ? 0 : r() * S16 * 0.3), 180 + r() * 500, 0.3, 0.07 + r() * 0.06, ec);
      if (f >= 2) { E.bolha(tc + 8 * S16, 90, 0.5, 0.25, ec); E.chiado(tc + 12 * S16, 4 * S16, 0.12, 400, 2500, ec); }
      if (f === 3) { E.chiado(tc, 8 * S16, 0.08, 3000, 300, ec); for (let s = 0; s < 16; s += 4) E.bolha(tc + s * S16 + S16 * 2, 600, 0.25, 0.05, ec); }
    }
  },
  olhozao(E, t0, f) {
    // coro de olhos: acordes longos cantados, cada forma soma vozes
    const ec = E.eco(SEG_TEMPO * 1.5, 0.45, 0.4);
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, ac = ACORDES[c];
      const vog = ['o', 'a', 'u', 'a'][c];
      ac.forEach((m, i) => E.voz(tc, 15 * S16, m, vog, 'o', { cons: null, v: 0.22, vib: 4.5 + i, dest: ec }));
      if (f >= 2) E.voz(tc + 8 * S16, 7 * S16, ac[2] + 12, 'i', 'a', { cons: null, v: 0.18, dest: ec });
      if (f === 3) { E.voz(tc, 15 * S16, ac[0] - 12, 'u', 'u', { cons: null, v: 0.25, dest: ec }); E.sino(tc, ac[1] + 24, 0.12, 3, ec); }
    }
  },
  nebula(E, t0, f) {
    // regente: arpejo largo em três oitavas + colchão de teremim
    const ec = E.eco(SEG_TEMPO * 0.75, 0.45, 0.45);
    for (let c = 0; c < 4; c++) {
      const tc = t0 + c * 16 * S16, ac = ACORDES[c];
      const seq = [0, 1, 2, 3, 4, 5, 4, 3];
      const notas = [ac[0], ac[1], ac[2], ac[0] + 12, ac[1] + 12, ac[2] + 12];
      const passo = f === 1 ? 2 : 1;
      for (let s = 0, k = 0; s < 16; s += passo, k++) E.sino(tc + s * S16, notas[seq[k % 8]] + (f === 3 ? 12 : 0), 0.13, 0.5, ec);
      E.teremim(tc, 15 * S16, ac[0], { v: 0.12, dest: ec, onda: 'triangle', vib: 3 });
      if (f >= 2) E.teremim(tc, 15 * S16, ac[2], { v: 0.08, dest: ec, onda: 'triangle', vib: 4 });
    }
  },
};

const ALVO_RMS = { ritmo: 0.16, grave: 0.17, melodia: 0.1, vozes: 0.11, efeitos: 0.08, lenda: 0.1 };

export async function renderizar(id, forma, tipo) {
  const ctx = new OfflineAudioContext(2, Math.ceil(TAXA * SEG_LOOP * 2), TAXA);
  const saida = ctx.createGain(); saida.connect(ctx.destination);
  const E = new Estudio(ctx, saida);
  const nome = id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
  for (const volta of [0, 1]) PADROES[id](E, volta * SEG_LOOP, forma, semente(nome * 10 + forma));
  const bruto = await ctx.startRendering();
  // guarda só a segunda volta (já com as caudas da primeira) e iguala o volume pelo tipo
  const n = Math.round(TAXA * SEG_LOOP);
  const out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: TAXA });
  let soma = 0, pico = 0;
  for (let ch = 0; ch < 2; ch++) {
    const src = bruto.getChannelData(ch).subarray(n, 2 * n);
    for (let i = 0; i < n; i++) { soma += src[i] * src[i]; pico = Math.max(pico, Math.abs(src[i])); }
  }
  const rms = Math.sqrt(soma / (2 * n)) || 1;
  const k = Math.min((ALVO_RMS[tipo] || 0.12) / rms, 0.95 / (pico || 1));
  for (let ch = 0; ch < 2; ch++) {
    const src = bruto.getChannelData(ch).subarray(n, 2 * n), dst = out.getChannelData(ch);
    for (let i = 0; i < n; i++) dst[i] = src[i] * k;
  }
  return out;
}

// Pequena vinheta de mutação (não entra no laço).
export async function vinhetaMutacao(forma) {
  const ctx = new OfflineAudioContext(2, TAXA * 2, TAXA);
  const saida = ctx.createGain(); saida.gain.value = 0.5; saida.connect(ctx.destination);
  const E = new Estudio(ctx, saida);
  E.chiado(0, 0.6, 0.3, 300, 9000);
  [0, 4, 7, 12, 16].forEach((g, i) => E.sino(0.5 + i * 0.05, 69 + g + (forma === 3 ? 12 : 0), 0.3, 1));
  E.laser(0.5, 200, 3000, 0.3, 0.2);
  return ctx.startRendering();
}
