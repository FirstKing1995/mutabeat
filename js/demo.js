// Galeria de teste do motor em vetor: cada criatura tocando o seu loop de verdade, nas 3 formas.
import { analisar } from './analise.js?v=1';
import { criarVetor } from './vetor.js?v=2';
import { ELENCO, TIPOS } from './dados.js';

const vetor = criarVetor();
const cv = document.getElementById('b'), g = cv.getContext('2d');
let id = new URLSearchParams(location.search).get('c') || 'tumbaloo', forma = 1, ctx = null, fonte = null, inicio = 0;
const buffers = {}, analises = {};
let bicho = { id, tipo: ELENCO.find(c => c.id === id).tipo, forma: 1 };

const nav = document.getElementById('bichos');
for (const c of ELENCO) {
  const b = document.createElement('button'); b.textContent = c.nome; b.dataset.c = c.id; b.classList.toggle('on', c.id === id);
  b.onclick = () => { id = c.id; bicho = { id, tipo: c.tipo, forma }; nav.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); history.replaceState(null, '', '?c=' + id); if (ctx) tocar(); };
  nav.appendChild(b);
}

async function carregar(cid, f) {
  if (!ctx) ctx = new AudioContext();
  const k = cid + '-' + f;
  if (!(k in buffers)) {
    buffers[k] = null;
    try { const b = await fetch(`som/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)); buffers[k] = b; analises[k] = analisar(b); }
    catch { buffers[k] = false; }
  }
  return buffers[k];
}
async function tocar() {
  const buf = await carregar(id, forma);
  if (!inicio) inicio = ctx.currentTime + 0.1;
  if (fonte) { fonte.stop(); fonte = null; }
  if (!buf) return;
  const pos = ((ctx.currentTime - inicio) % 8 + 8) % 8;
  fonte = ctx.createBufferSource(); fonte.buffer = buf; fonte.loop = true; fonte.loopEnd = 8;
  fonte.connect(ctx.destination); fonte.start(ctx.currentTime, pos);
}
document.getElementById('tocar').onclick = e => { e.target.classList.add('on'); e.target.textContent = 'Tocando'; tocar(); };
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
  forma = +b.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b));
  if (ctx) tocar();
});

let gravando = false, antes = performance.now();
function quadro() {
  requestAnimationFrame(quadro);
  if (gravando) return;
  const agora = performance.now(), dt = (agora - antes) / 1000; antes = agora;
  const d = Math.min(2, devicePixelRatio || 1), r = cv.getBoundingClientRect();
  if (cv.width !== Math.round(r.width * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height);
  const t = agora / 1000;
  const tl = ctx && inicio ? (((ctx.currentTime - (ctx.outputLatency || 0) - inicio) % 8) + 8) % 8 : t % 8;
  const k = id + '-' + forma;
  if (!(k in buffers)) carregar(id, forma);
  bicho.forma = forma;
  const T = TIPOS[bicho.tipo];
  vetor.desenhar(g, bicho, r.width / 2, r.height * 0.84, r.height * 0.42, { an: analises[k] || null, tl, t, dt, fase: tl * 2, cor: T.cor, cor2: T.cor2 });
}
quadro();

function fundo(w, hh) {
  g.fillStyle = '#14001f'; g.fillRect(0, 0, w, hh);
  const grad = g.createRadialGradient(w / 2, hh * 0.72, 0, w / 2, hh * 0.72, w * 0.6); grad.addColorStop(0, '#3c1466'); grad.addColorStop(1, 'rgba(20,0,31,0)');
  g.fillStyle = grad; g.fillRect(0, 0, w, hh);
}
const enviar = async (destino, n) => { const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.88)); await fetch(destino + '?n=' + String(n).padStart(4, '0'), { method: 'POST', body: b }); };

// folha de contato: todas as criaturas numa forma, depois de "seg" segundos de animação simulada
window.__folha = async (destino, n, f = 1, seg = 2.3, ids = ELENCO.map(c => c.id)) => {
  gravando = true;
  const cols = 4, cel = 300, linhas = Math.ceil(ids.length / cols);
  cv.style.width = cols * cel / 2 + 'px'; cv.width = cols * cel; cv.height = linhas * cel; g.setTransform(1, 0, 0, 1, 0, 0);
  for (const cid of ids) await carregar(cid, f);
  const bs = ids.map(cid => ({ id: cid, tipo: ELENCO.find(c => c.id === cid).tipo, forma: f }));
  const fps = 30;
  for (let i = 0; i <= seg * fps; i++) {
    fundo(cv.width, cv.height);
    bs.forEach((b, j) => {
      const T = TIPOS[b.tipo], k = b.id + '-' + f, tl = (i / fps) % 8;
      vetor.desenhar(g, b, (j % cols + 0.5) * cel, (Math.floor(j / cols) + 0.86) * cel, cel * 0.5, { an: analises[k] || null, tl, t: i / fps, dt: 1 / fps, fase: tl * 2, cor: T.cor, cor2: T.cor2 });
    });
  }
  g.fillStyle = '#cdb8e8'; g.font = '600 18px system-ui'; g.textAlign = 'left';
  bs.forEach((b, j) => g.fillText(b.id + ' ' + f, (j % cols) * cel + 8, Math.floor(j / cols) * cel + 22));
  await enviar(destino, n);
  gravando = false; cv.style.width = '';
  return 'ok';
};

// vídeo quadro a quadro de uma criatura nas formas pedidas
window.__gravar = async (destino, cid = id, fps = 30, formas = [1, 2, 3], seg = 8, n0 = 0) => {
  gravando = true;
  cv.style.width = '720px'; cv.width = 720; cv.height = 720; g.setTransform(1, 0, 0, 1, 0, 0);
  let n = n0;
  const tipo = ELENCO.find(c => c.id === cid).tipo, T = TIPOS[tipo];
  for (const f of formas) {
    await carregar(cid, f);
    const b = { id: cid, tipo, forma: f };
    for (let i = 0; i < seg * fps; i++) {
      const tl = (i / fps) % 8, t = (n - n0) / fps;
      fundo(720, 720);
      vetor.desenhar(g, b, 360, 620, 330, { an: analises[cid + '-' + f] || null, tl, t, dt: 1 / fps, fase: tl * 2, cor: T.cor, cor2: T.cor2 });
      g.fillStyle = '#cdb8e8'; g.font = '600 24px system-ui'; g.textAlign = 'center'; g.fillText(ELENCO.find(c => c.id === cid).nome + ' · ' + ['Larva', 'Mutante', 'Cósmico'][f - 1], 360, 700);
      await enviar(destino, n++);
    }
  }
  gravando = false;
  return n;
};

// miniaturas (bandeja, Mutadex, admin): pose parada, fundo transparente, sem sorteios
window.__miniaturas = async (destino, n0 = 8000) => {
  gravando = true;
  const { SILENCIO } = await import('./vetor.js?v=2');
  const v2 = criarVetor(), rnd = Math.random; Math.random = () => 0.99;
  cv.style.width = '320px'; cv.width = 320; cv.height = 320; g.setTransform(1, 0, 0, 1, 0, 0);
  const lista = [];
  try {
    for (let i = 0; i < ELENCO.length; i++) for (let f = 1; f <= 3; f++) {
      const c = ELENCO[i], b = { id: c.id, tipo: c.tipo, forma: f }, T = TIPOS[c.tipo];
      for (let q = 0; q <= 24; q++) { g.clearRect(0, 0, 320, 320); v2.desenhar(g, b, 160, 300, 190, { an: SILENCIO, tl: 0.3 + q / 30, t: 0.3 + q / 30, dt: 1 / 30, fase: 0.6, cor: T.cor, cor2: T.cor2, inst: 0.85 }); }
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      const n = n0 + i * 10 + f; lista.push([n, c.id + '-' + f]);
      await fetch(destino + '?n=' + n, { method: 'POST', body: blob });
    }
  } finally { Math.random = rnd; gravando = false; cv.style.width = ''; }
  return lista;
};
