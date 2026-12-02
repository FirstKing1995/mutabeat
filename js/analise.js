// Lê um loop de áudio (AudioBuffer de 8 s) e tira dele o que a animação precisa para "tocar de verdade":
// envelopes por faixa de frequência (100 quadros por segundo), golpes (ataques) com a faixa em que
// caíram, e um "brilho" que faz as vezes de altura da nota (agudo = alto, grave = baixo).
export const QPS = 100; // quadros de análise por segundo

export function analisar(buf) {
  const sr = buf.sampleRate, N = buf.length;
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const passo = Math.floor(sr / QPS), nq = Math.floor(N / passo);
  const env = new Float32Array(nq), baixo = new Float32Array(nq), medio = new Float32Array(nq), alto = new Float32Array(nq), brilho = new Float32Array(nq);
  // filtros de um polo: graves < ~180 Hz, agudos > ~2,5 kHz, o resto é médio
  const aB = 1 - Math.exp(-2 * Math.PI * 180 / sr), aA = 1 - Math.exp(-2 * Math.PI * 2500 / sr);
  let lb = 0, la = 0, ant = 0;
  for (let q = 0; q < nq; q++) {
    let sT = 0, sB = 0, sM = 0, sA = 0, cruz = 0;
    for (let i = q * passo, f = i + passo; i < f; i++) {
      const x = (L[i] + R[i]) * 0.5;
      lb += aB * (x - lb); la += aA * (x - la);
      const hi = x - la, mid = la - lb;
      sT += x * x; sB += lb * lb; sM += mid * mid; sA += hi * hi;
      if ((x >= 0) !== (ant >= 0)) cruz++;
      ant = x;
    }
    env[q] = Math.sqrt(sT / passo); baixo[q] = Math.sqrt(sB / passo); medio[q] = Math.sqrt(sM / passo); alto[q] = Math.sqrt(sA / passo);
    brilho[q] = cruz / passo;
  }
  for (const a of [env, baixo, medio, alto]) normalizar(a);
  normalizar(brilho);
  suavizar(brilho, 6);
  // golpes: subida forte do envelope de cada faixa, com limiar que se adapta e um intervalo mínimo
  const golpes = [];
  [baixo, medio, alto].forEach((a, banda) => {
    let ultimo = -99;
    for (let q = 2; q < nq; q++) {
      const sobe = a[q] - Math.max(a[q - 1], a[q - 2] * 0.98);
      let media = 0; for (let k = Math.max(0, q - 30); k < q; k++) media += a[k]; media /= Math.min(30, q);
      if (sobe > 0.07 && a[q] > media * 1.15 + 0.05 && q - ultimo > 7) {
        // força = pico logo depois do ataque
        let pico = a[q]; for (let k = q; k < Math.min(nq, q + 5); k++) pico = Math.max(pico, a[k]);
        golpes.push({ t: q / QPS, banda, f: Math.min(1, pico), b: brilho[q] });
        ultimo = q;
      }
    }
  });
  golpes.sort((a, b) => a.t - b.t);
  return { nq, dur: nq / QPS, env, baixo, medio, alto, brilho, golpes };
}

function normalizar(a) {
  // usa o percentil 97 como "cheio", para um pico solto não achatar o resto
  const ord = Float32Array.from(a).sort();
  const topo = ord[Math.floor(ord.length * 0.97)] || 1e-6;
  for (let i = 0; i < a.length; i++) a[i] = Math.min(1.2, a[i] / topo);
}
function suavizar(a, n) {
  const c = Float32Array.from(a);
  for (let i = 0; i < a.length; i++) { let s = 0, k = 0; for (let j = i - n; j <= i + n; j++) if (j >= 0 && j < a.length) { s += c[j]; k++; } a[i] = s / k; }
}

// valor de um envelope no instante t (s) do loop, com interpolação
export function valor(arr, t) {
  const n = arr.length; let x = ((t * QPS) % n + n) % n;
  const i = Math.floor(x), f = x - i;
  return arr[i] * (1 - f) + arr[(i + 1) % n] * f;
}

// último golpe antes de t e o próximo depois de t (com volta no fim do loop), filtrando por banda
export function vizinhos(an, t, filtro) {
  const g = an.golpes, d = an.dur;
  let antes = null, depois = null;
  for (let i = 0; i < g.length; i++) {
    const e = g[i]; if (filtro && !filtro(e)) continue;
    if (e.t <= t) antes = e; else if (!depois) depois = e;
  }
  if (!antes) for (let i = g.length - 1; i >= 0; i--) { if (!filtro || filtro(g[i])) { antes = { ...g[i], t: g[i].t - d }; break; } }
  if (!depois) for (let i = 0; i < g.length; i++) { if (!filtro || filtro(g[i])) { depois = { ...g[i], t: g[i].t + d }; break; } }
  return { antes, depois };
}
