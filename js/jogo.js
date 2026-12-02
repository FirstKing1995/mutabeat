import { ELENCO, TIPOS, FORMAS, SEG_LOOP, lerConfig, lerMutadex, salvarMutadex, mapaDeSom } from './dados.js';
import { Motor } from './audio.js';
import { criarFundo } from './fundo.js?v=6';
import { criarBichos } from './bichos.js?v=6';

const $ = s => document.querySelector(s);
const cfg = lerConfig();
const mdx = Object.assign({ visto: {}, desbloq: [] }, lerMutadex());
const elenco = ELENCO.filter(c => !cfg.desligados.includes(c.id));
const porId = Object.fromEntries(ELENCO.map(c => [c.id, c]));
const N_CAPSULAS = 7;

let motor = null, fundo = null, bichos = null;
const fila = []; // criaturas do quadro, desenhadas juntas no WebGL
const palco = $('#palco'), g = palco.getContext('2d');
const imgs = {};
const criaturas = [];            // no palco
let proxSlot = 1, decidida = -1, pausado = false, tremor = 0, transe = 0;
const particulas = [];
let capsulas = [];
let W = 0, H = 0, DPR = 1;

// ---------- imagens ----------
function carregarImagens() {
  const lista = [];
  for (const c of ELENCO) for (let f = 1; f <= 3; f++) {
    const im = new Image(); im.src = `img/p/${c.id}-${f}.webp`;
    imgs[`${c.id}-${f}`] = im;
    lista.push(im.decode().catch(() => {}));
  }
  return Promise.all(lista);
}

// ---------- layout ----------
function medir() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  palco.width = W * DPR; palco.height = H * DPR;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bandeja = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bandeja')) || 112;
  const util = H - bandeja - 70;
  const retrato = W / util < 1.1;
  const linhas = retrato ? [4, 3] : [7];
  const tam = Math.min(retrato ? W / 4.2 : W / 7.6, util / (linhas.length * 1.25), 230);
  capsulas = [];
  linhas.forEach((n, li) => {
    const fundoFila = 70 + util - 66; // espaço para nome e forma embaixo da cápsula
    const y = linhas.length === 1 ? Math.min(70 + util * 0.78, fundoFila) : li === 0 ? fundoFila - tam * 1.4 : fundoFila;
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * (W / (n + (retrato ? 0.3 : 0.6)));
      capsulas.push({ x, y, tam });
    }
  });
}

// ---------- bandeja ----------
function montarBandeja() {
  const b = $('#bandeja'); b.innerHTML = '';
  const tipos = Object.keys(TIPOS);
  for (const t of tipos) {
    const membros = elenco.filter(c => c.tipo === t && (t !== 'lenda' || mdx.desbloq.includes(c.id)));
    if (!membros.length) continue;
    const grp = document.createElement('div'); grp.className = 'grupo';
    grp.innerHTML = `<div class="grupo-nome" style="color:${TIPOS[t].cor}">${TIPOS[t].nome}</div><div class="grupo-itens"></div>`;
    for (const c of membros) {
      const e = document.createElement('div');
      e.className = 'esporo'; e.dataset.id = c.id; e.title = `${c.nome} — ${c.desc}`;
      e.style.setProperty('--c', TIPOS[t].cor); e.style.setProperty('--c2', TIPOS[t].cor + '33');
      const melhor = mdx.visto[c.id] || 1;
      e.innerHTML = `<img src="img/p/${c.id}-1.webp" alt="${c.nome}">${melhor > 1 ? `<span class="forma">${FORMAS[melhor - 1]}</span>` : ''}`;
      e.addEventListener('pointerdown', ev => arrastarEsporo(ev, c));
      grp.querySelector('.grupo-itens').appendChild(e);
    }
    b.appendChild(grp);
  }
  atualizarBandeja();
}
function atualizarBandeja() {
  document.querySelectorAll('.esporo').forEach(e => e.classList.toggle('usado', criaturas.some(c => c.id === e.dataset.id)));
}

function arrastarEsporo(ev, c) {
  if (criaturas.some(x => x.id === c.id)) return;
  ev.preventDefault();
  const x0 = ev.clientX, y0 = ev.clientY;
  let fant = null, moveu = false;
  const mover = e => {
    if (!moveu && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) {
      moveu = true;
      fant = document.createElement('div'); fant.className = 'fantasma';
      fant.innerHTML = `<img src="img/p/${c.id}-1.webp" alt="">`; document.body.appendChild(fant);
    }
    if (fant) { fant.style.left = e.clientX + 'px'; fant.style.top = e.clientY + 'px'; alvo = capsulaPerto(e.clientX, e.clientY); }
  };
  let alvo = null;
  const soltar = e => {
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
    fant?.remove(); alvo = null;
    if (!moveu) { colocar(c, capsulaLivre()); return; }
    const cap = capsulaPerto(e.clientX, e.clientY, true);
    if (cap != null) colocar(c, cap);
  };
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
}

function capsulaLivre() {
  for (let i = 0; i < capsulas.length; i++) if (!criaturas.some(c => c.cap === i)) return i;
  return null;
}
function capsulaPerto(x, y, soLivre = false) {
  let melhor = null, d0 = Infinity;
  capsulas.forEach((k, i) => {
    if (soLivre && criaturas.some(c => c.cap === i)) return;
    const d = Math.hypot(x - k.x, y - (k.y - k.tam * 0.5));
    if (d < k.tam * 1.1 && d < d0) { d0 = d; melhor = i; }
  });
  return melhor;
}

// ---------- jogo ----------
async function colocar(c, cap) {
  if (cap == null) { aviso('O palco está cheio. Tire alguém para entrar outro.'); return; }
  if (criaturas.some(x => x.id === c.id)) return;
  const cr = { slot: proxSlot++, id: c.id, tipo: c.tipo, nome: c.nome, cap, forma: 1, energia: 0, mudo: false,
    entra: Infinity, nascer: performance.now(), mutaEm: 0, nivel: 0 };
  criaturas.push(cr);
  atualizarBandeja(); esconderDica();
  registrar(c.id, 1);
  cr.entra = await motor.tocar(cr.slot, c.id, 1, c.tipo, volumeDe(c.id));
  // adianta a síntese das próximas formas
  motor.buffer(c.id, 2, c.tipo); setTimeout(() => motor.buffer(c.id, 3, c.tipo), 1500);
}
function volumeDe(id) { return cfg.volumes[id] ?? 1; }
function tirar(cr) {
  motor.parar(cr.slot);
  criaturas.splice(criaturas.indexOf(cr), 1);
  estouro(capsulas[cr.cap].x, capsulas[cr.cap].y - capsulas[cr.cap].tam * 0.4, TIPOS[cr.tipo].cor, 20);
  atualizarBandeja();
}
function limiar(forma) { return forma === 1 ? cfg.loopsParaMutante : cfg.loopsParaCosmico; }
function sinergia() {
  const tipos = new Set(criaturas.filter(c => !c.mudo && c.tipo !== 'lenda').map(c => c.tipo));
  return tipos.size >= 5;
}

// Perto do fim de cada volta: soma energia e decide quem muta exatamente na virada.
function cuidarDasVoltas() {
  const v = motor.voltaAtual();
  const virada = motor.proximaVolta();
  if (virada - motor.agora() > 0.4 || decidida === v) return;
  decidida = v;
  const mult = sinergia() ? cfg.bonusSinergia : 1;
  const inicio = virada - SEG_LOOP;
  for (const c of criaturas) {
    if (c.mudo || c.forma >= 3 || c.entra === Infinity) continue;
    const tocou = Math.max(0, Math.min(1, (virada - Math.max(c.entra, inicio)) / SEG_LOOP));
    c.energia += tocou * mult;
    if (c.energia >= limiar(c.forma) - 0.01) {
      c.energia = 0; c.forma++; c.mutaEm = virada;
      motor.mutar(c.slot, c.forma, c.tipo, virada);
      const f = c.forma;
      setTimeout(() => celebrar(c, f), Math.max(0, (virada - motor.agora()) * 1000));
    }
  }
}
function progresso(c) {
  if (c.forma >= 3) return 1;
  const mult = sinergia() ? cfg.bonusSinergia : 1;
  const virada = motor.proximaVolta(), inicio = virada - SEG_LOOP;
  const parcial = c.mudo || c.entra === Infinity ? 0 : Math.max(0, (motor.agora() - Math.max(c.entra, inicio)) / SEG_LOOP) * mult;
  return Math.min(1, (c.energia + parcial) / limiar(c.forma));
}

function celebrar(c, forma) {
  if (!criaturas.includes(c)) return;
  const k = capsulas[c.cap];
  tremor = forma === 3 ? 14 : 8;
  estouro(k.x, k.y - k.tam * 0.6, TIPOS[c.tipo].cor, forma === 3 ? 90 : 50, true);
  aviso(`${c.nome} mutou: ${FORMAS[forma - 1]}!`, forma === 3);
  registrar(c.id, forma);
  verificarLendas();
}
function registrar(id, forma) {
  if ((mdx.visto[id] || 0) < forma) {
    mdx.visto[id] = forma; salvarMutadex(mdx);
    const e = document.querySelector(`.esporo[data-id="${id}"]`);
    if (e && forma > 1) { e.querySelector('.forma')?.remove(); e.insertAdjacentHTML('beforeend', `<span class="forma">${FORMAS[forma - 1]}</span>`); }
  }
}
function verificarLendas() {
  const cosm = criaturas.filter(c => c.forma === 3);
  const destravar = id => {
    if (mdx.desbloq.includes(id) || cfg.desligados.includes(id)) return;
    mdx.desbloq.push(id); salvarMutadex(mdx); montarBandeja();
    aviso(`Lendária destravada: ${porId[id].nome}`, true);
    document.querySelector(`.esporo[data-id="${id}"]`)?.classList.add('novo');
  };
  if (cosm.length >= 3) destravar('olhozao');
  const tipos = new Set(cosm.filter(c => c.tipo !== 'lenda').map(c => c.tipo));
  if (tipos.size >= 5) destravar('nebula');
}

// ---------- efeitos visuais ----------
function estouro(x, y, cor, n, anel = false) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 7;
    particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, vida: 1, cor: Math.random() < 0.3 ? '#fff' : cor, r: 2 + Math.random() * 5 });
  }
  if (anel) particulas.push({ anel: true, x, y, vida: 1, cor });
}
function aviso(txt, ouro = false) {
  const d = document.createElement('div'); d.className = 'aviso' + (ouro ? ' ouro' : ''); d.textContent = txt;
  $('#avisos').appendChild(d); setTimeout(() => d.remove(), 3100);
}
let dicaTimer;
function mostrarDica(txt) { const d = $('#dica'); d.textContent = txt; d.hidden = false; }
function esconderDica() {
  $('#dica').hidden = true; clearTimeout(dicaTimer);
  if (!localStorage.getItem('mutabeat-dica2')) {
    dicaTimer = setTimeout(() => { mostrarDica('Toque numa criatura no palco para silenciar. Deixe tocando para ela mutar.'); localStorage.setItem('mutabeat-dica2', '1'); setTimeout(() => $('#dica').hidden = true, 7000); }, 2500);
  }
}

// ---------- desenho ----------
function desenharImagem(im, x, y, w, h, onda, t) {
  // fatias horizontais com deslocamento senoidal: o corpo "derrete" no ritmo
  const fat = 14, sh = im.naturalHeight / fat, dh = h / fat;
  for (let i = 0; i < fat; i++) {
    const dx = Math.sin(i * 0.7 + t * 5) * onda * (i / fat);
    g.drawImage(im, 0, i * sh, im.naturalWidth, sh + 1, x + dx, y + i * dh, w, dh + 1);
  }
}

function desenharCriatura(c, t, fase) {
  const k = capsulas[c.cap]; if (!k) return;
  const im = imgs[`${c.id}-${c.forma}`]; if (!im || !im.naturalWidth) return;
  const cor = TIPOS[c.tipo].cor;
  c.nivel += (motor.nivel(c.slot) - c.nivel) * 0.35;
  const n = c.nivel;
  const batida = Math.pow(1 - (fase % 1), 3);
  const meia = Math.pow(1 - ((fase / 2) % 1), 2);
  const altura = k.tam * [0.74, 0.95, 1.15][c.forma - 1];
  const esc = Math.min(altura / im.naturalHeight, k.tam * 1.25 / im.naturalWidth);
  let w = im.naturalWidth * esc, h = im.naturalHeight * esc;
  let sx = 1, sy = 1, dy = 0, dx = 0, rot = 0;
  switch (c.tipo) {
    case 'ritmo': dy = -batida * 14 * (n + 0.3); sy = 1 + batida * 0.08; sx = 1 - batida * 0.05; break;
    case 'grave': sx = 1 + meia * 0.1 * (n + 0.4); sy = 1 - meia * 0.07 * (n + 0.4); break;
    case 'melodia': rot = Math.sin(fase * Math.PI / 2) * 0.08; dy = Math.sin(fase * Math.PI / 2) * 8 - 6; break;
    case 'vozes': sy = 1 + n * 0.2; sx = 1 - n * 0.06; rot = Math.sin(t * 2) * 0.04; break;
    case 'efeitos': dx = (Math.random() - 0.5) * n * 10; rot = (Math.random() - 0.5) * n * 0.08; break;
    case 'lenda': dy = Math.sin(t * 1.5) * 10 - 10; rot = Math.sin(t) * 0.05; sx = sy = 1 + n * 0.08; break;
  }
  // nascimento e mutação: pulo e brilho
  const idade = (performance.now() - c.nascer) / 1000;
  const surge = Math.min(1, idade * 3);
  const desdeMuta = motor.agora() - c.mutaEm;
  const muta = desdeMuta >= 0 && desdeMuta < 0.9 ? 1 - desdeMuta / 0.9 : 0;
  const prog = progresso(c);
  const prestes = c.forma < 3 && prog > 0.88 && !c.mudo ? (prog - 0.88) / 0.12 : 0;
  dx += (Math.random() - 0.5) * prestes * 6;
  sx *= surge * (1 + muta * 0.25); sy *= surge * (1 + muta * 0.25);

  const base = k.y;
  const hue = c.mudo ? 0 : (c.forma === 3 || transe > 0.5) ? (Math.sin(t * 0.8) * 40 + transe * t * 60) * Math.PI / 180 : 0;
  if (bichos) {
    const raio = k.tam * (0.55 + n * 0.35 + (c.forma - 1) * 0.12 + muta * 0.6);
    const au = g.createRadialGradient(k.x, base - h * 0.5, 0, k.x, base - h * 0.5, raio);
    au.addColorStop(0, cor + (c.mudo ? '22' : 'aa')); au.addColorStop(1, cor + '00');
    g.fillStyle = au; g.beginPath(); g.arc(k.x, base - h * 0.5, raio, 0, Math.PI * 2); g.fill();
    const nasce = surge * (1 + muta * 0.25);
    fila.push({ c, im, chave: `${c.id}-${c.forma}`, x: k.x, y: base, w, h, nivel: c.mudo ? 0 : n,
      alfa: c.mudo ? 0.45 : 1, cinza: c.mudo ? 1 : 0, matiz: hue, flash: muta * 0.7,
      sx: nasce, sy: nasce, dx: (Math.random() - 0.5) * prestes * 6, dy: 0, wob: muta * 0.03 + prestes * 0.01 });
    return;
  }
  g.save();
  g.globalAlpha = c.mudo ? 0.35 : 1;
  // aura
  const raio = k.tam * (0.55 + n * 0.35 + (c.forma - 1) * 0.12 + muta * 0.6);
  const au = g.createRadialGradient(k.x, base - h * 0.5, 0, k.x, base - h * 0.5, raio);
  au.addColorStop(0, cor + (c.mudo ? '22' : 'aa')); au.addColorStop(1, cor + '00');
  g.fillStyle = au; g.beginPath(); g.arc(k.x, base - h * 0.5, raio, 0, Math.PI * 2); g.fill();
  g.translate(k.x + dx, base + dy);
  g.rotate(rot); g.scale(sx, sy);
  if (c.mudo) g.filter = 'grayscale(1)';
  else if (c.forma === 3 || transe > 0.5) g.filter = `hue-rotate(${Math.sin(t * 0.8) * 40 + transe * t * 60}deg) saturate(1.3)`;
  desenharImagem(im, -w / 2, -h, w, h, 1.5 + n * 6 + (c.forma - 1) * 1.5 + muta * 14, t);
  g.filter = 'none';
  if (muta > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = muta * 0.8; g.drawImage(im, -w / 2, -h, w, h); }
  g.restore();
  if (c.mudo) desenharMudo(k.x, base - h - 14);
}

function desenharMudo(x, y) {
  g.save(); g.translate(x, y); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.fillStyle = 'rgba(20,0,35,.8)';
  g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(-7, -3); g.lineTo(-3, -3); g.lineTo(2, -8); g.lineTo(2, 8); g.lineTo(-3, 3); g.lineTo(-7, 3); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(5, -4); g.lineTo(11, 4); g.moveTo(11, -4); g.lineTo(5, 4); g.stroke();
  g.restore();
}

function desenharCapsula(i, t, fase) {
  const k = capsulas[i];
  const c = criaturas.find(x => x.cap === i);
  const cor = c ? TIPOS[c.tipo].cor : '#ffffff';
  const pulso = Math.pow(1 - (fase % 1), 4);
  g.save();
  g.translate(k.x, k.y);
  // disco
  const rx = k.tam * 0.48, ry = k.tam * 0.13;
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, cor + (c ? '99' : '33')); gr.addColorStop(1, cor + '00');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx * (1 + pulso * 0.1), ry * 1.6, 0, 0, Math.PI * 2); g.fill();
  g.lineWidth = 3; g.strokeStyle = cor + (c ? 'ee' : '55');
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  if (!c) {
    g.setLineDash([6, 8]); g.lineDashOffset = -t * 20; g.strokeStyle = 'rgba(255,255,255,.35)';
    g.beginPath(); g.ellipse(0, -k.tam * 0.45, k.tam * 0.3, k.tam * 0.38, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = `600 ${Math.round(k.tam * 0.2)}px Fredoka`; g.textAlign = 'center';
    g.fillText('+', 0, -k.tam * 0.38);
  } else {
    // anel de energia até a próxima mutação
    const p = progresso(c);
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.5)';
    g.beginPath(); g.ellipse(0, 0, rx + 8, ry + 5, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = c.forma === 3 ? '#ffd84a' : cor; g.shadowColor = g.strokeStyle; g.shadowBlur = 12;
    g.beginPath(); g.ellipse(0, 0, rx + 8, ry + 5, 0, Math.PI / 2, Math.PI / 2 + Math.PI * 2 * p); g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = `700 ${Math.max(12, Math.round(k.tam * 0.1))}px Fredoka`;
    g.fillText(c.nome, 0, ry + 26);
    g.fillStyle = c.forma === 3 ? '#ffd84a' : cor;
    g.font = `600 ${Math.max(10, Math.round(k.tam * 0.075))}px Fredoka`;
    g.fillText(FORMAS[c.forma - 1].toUpperCase() + (c.forma < 3 ? ` ${Math.floor(p * 100)}%` : ''), 0, ry + 42);
  }
  g.restore();
}

function desenharParticulas() {
  for (let i = particulas.length - 1; i >= 0; i--) {
    const p = particulas[i];
    p.vida -= p.anel ? 0.025 : 0.018;
    if (p.vida <= 0) { particulas.splice(i, 1); continue; }
    g.globalAlpha = p.vida;
    if (p.anel) {
      g.strokeStyle = p.cor; g.lineWidth = 8 * p.vida;
      g.beginPath(); g.arc(p.x, p.y, (1 - p.vida) * 260, 0, Math.PI * 2); g.stroke();
    } else {
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vx *= 0.98;
      g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, p.r * p.vida, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
}

const pontos = document.querySelectorAll('#relogio i');
function quadro() {
  requestAnimationFrame(quadro);
  const t = performance.now() / 1000;
  const fase = motor ? motor.fase() : t * 2;
  if (motor && !pausado) cuidarDasVoltas();
  const bandas = motor ? motor.bandas() : { grave: 0, agudo: 0 };
  const inten = Math.min(1, criaturas.reduce((s, c) => s + c.forma, 0) / 16);
  const cosm = criaturas.filter(c => c.forma === 3).length;
  const alvoTranse = cosm >= 5 || criaturas.some(c => c.id === 'nebula' && c.forma === 3) ? 1 : 0;
  transe += (alvoTranse - transe) * 0.02;
  fundo?.desenhar(t, bandas.grave, bandas.agudo, inten, transe, criaturas.length ? Math.pow(1 - (fase % 1), 4) * Math.min(1, bandas.grave * 2) : 0);

  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  if (tremor > 0.2) { g.translate((Math.random() - 0.5) * tremor, (Math.random() - 0.5) * tremor); tremor *= 0.9; }
  capsulas.forEach((_, i) => desenharCapsula(i, t, fase));
  fila.length = 0;
  const ordem = [...criaturas].sort((a, b) => capsulas[a.cap].y - capsulas[b.cap].y);
  ordem.forEach(c => desenharCriatura(c, t, fase));
  if (bichos && fila.length) {
    bichos.desenhar(fila, W, H, DPR, t, fase);
    g.drawImage(bichos.canvas, 0, 0, W, H);
  }
  if (bichos) ordem.forEach(c => { if (c.mudo) { const k = capsulas[c.cap]; desenharMudo(k.x, k.y - k.tam * [0.74, 0.95, 1.15][c.forma - 1] - 14); } });
  desenharParticulas();
  const tempo = Math.floor(fase) % 4;
  pontos.forEach((p, i) => p.classList.toggle('on', i === tempo && criaturas.length > 0));
}

// ---------- toque no palco ----------
function criaturaEm(x, y) {
  let achou = null;
  for (const c of criaturas) {
    const k = capsulas[c.cap];
    const h = k.tam * [0.74, 0.95, 1.15][c.forma - 1];
    if (Math.abs(x - k.x) < k.tam * 0.5 && y < k.y + 20 && y > k.y - h - 10) achou = c;
  }
  return achou;
}
palco.addEventListener('pointerdown', ev => {
  if (!motor) return;
  const c = criaturaEm(ev.clientX, ev.clientY); if (!c) return;
  const x0 = ev.clientX, y0 = ev.clientY; let moveu = false, fant = null;
  const mover = e => {
    if (!moveu && Math.hypot(e.clientX - x0, e.clientY - y0) > 14) {
      moveu = true;
      fant = document.createElement('div'); fant.className = 'fantasma';
      fant.innerHTML = `<img src="img/p/${c.id}-${c.forma}.webp" alt="">`; document.body.appendChild(fant);
    }
    if (fant) { fant.style.left = e.clientX + 'px'; fant.style.top = e.clientY + 'px'; }
  };
  const soltar = e => {
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
    fant?.remove();
    if (!moveu) { c.mudo = !c.mudo; motor.silenciar(c.slot, c.mudo); return; }
    const cap = capsulaPerto(e.clientX, e.clientY, true);
    if (cap != null) { c.cap = cap; return; }
    if (criaturaEm(e.clientX, e.clientY) === c) return;
    tirar(c);
  };
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
});

// ---------- botões ----------
const NOMES_CENARIO = ['Auto', 'Pântano', 'Templo', 'Portal'];
$('#b-cenario').onclick = () => {
  if (!fundo) return;
  const n = (fundo.escolha + 1) % 4; fundo.escolher(n);
  $('#b-cenario span').textContent = NOMES_CENARIO[n];
  aviso(n ? `Cenário: ${NOMES_CENARIO[n]}` : 'Cenário automático: muda conforme o palco esquenta.');
};
$('#b-limpar').onclick = () => { [...criaturas].forEach(tirar); };
$('#b-pausa').onclick = async () => {
  pausado = !pausado; await motor.pausar(pausado);
  $('#b-pausa').classList.toggle('ativo', pausado);
  $('#b-pausa span').textContent = pausado ? 'Tocar' : 'Pausar';
};
let gravador = null, pedacos = [];
$('#b-gravar').onclick = () => {
  const b = $('#b-gravar');
  if (gravador) { gravador.stop(); return; }
  if (!window.MediaRecorder) { aviso('Este navegador não grava áudio.'); return; }
  pedacos = [];
  const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  gravador = new MediaRecorder(motor.gravacao.stream, tipo ? { mimeType: tipo } : undefined);
  gravador.ondataavailable = e => e.data.size && pedacos.push(e.data);
  gravador.onstop = () => {
    const blob = new Blob(pedacos, { type: gravador.mimeType });
    const a = $('#baixar-mix'); a.href = URL.createObjectURL(blob);
    a.download = `mutabeat-mix.${gravador.mimeType.includes('mp4') ? 'm4a' : 'webm'}`; a.click();
    gravador = null; b.classList.remove('ativo'); b.querySelector('span').textContent = 'Gravar';
    aviso('Mix salvo.');
  };
  gravador.start(); b.classList.add('ativo'); b.querySelector('span').textContent = 'Parar';
  setTimeout(() => gravador?.stop(), 180000);
};
$('#b-mutadex').onclick = () => {
  const grade = $('#mdx-grade'); grade.innerHTML = '';
  let total = 0, achadas = 0;
  for (const c of elenco) {
    const lenda = c.tipo === 'lenda', livre = !lenda || mdx.desbloq.includes(c.id);
    const melhor = mdx.visto[c.id] || 0; total += 3; achadas += melhor;
    const d = document.createElement('div'); d.className = 'ficha'; d.style.setProperty('--c', TIPOS[c.tipo].cor);
    d.innerHTML = `<h3>${livre ? c.nome : '???'}</h3><p>${livre ? c.desc : c.segredo}</p><div class="formas">${[1, 2, 3].map(f =>
      `<div class="${f > melhor ? 'oculto' : ''}"><img src="img/p/${c.id}-${f}.webp" alt=""><small>${f <= melhor ? FORMAS[f - 1] : '?'}</small></div>`).join('')}</div>`;
    grade.appendChild(d);
  }
  $('#mdx-resumo').textContent = `${achadas} de ${total} formas descobertas. Deixe as criaturas tocando para revelar as outras.`;
  $('#mutadex').showModal();
};
$('#mutadex .fechar').onclick = () => $('#mutadex').close();
$('#mutadex').addEventListener('click', e => { if (e.target.id === 'mutadex') e.target.close(); });

addEventListener('keydown', e => {
  if (e.code === 'Space' && motor && !$('#mutadex').open) { e.preventDefault(); $('#b-pausa').click(); }
});

// ---------- início ----------
window.__mutabeat = { motor: () => motor, criaturas, bichos: () => bichos, fundo: () => fundo }; // inspeção nos testes
addEventListener('resize', medir);
medir();
fundo = criarFundo($('#fundo'));
criarBichos().then(b => { bichos = b; }).catch(e => console.warn('bichos', e));
requestAnimationFrame(quadro);
const pronto = carregarImagens();

$('#b-entrar').onclick = async () => {
  const b = $('#b-entrar'); b.disabled = true; $('#carregando').textContent = 'Acordando as criaturas...';
  motor = new Motor();
  motor.arquivos = await mapaDeSom(cfg);
  motor.volumeGeral(cfg.volumeGeral);
  await motor.iniciar();
  await pronto;
  // pré-sintetiza as larvas para o primeiro toque soar na hora
  await Promise.all(elenco.filter(c => c.tipo !== 'lenda').map(c => motor.buffer(c.id, 1, c.tipo)));
  $('#abertura').remove();
  $('#topo').hidden = false; $('#bandeja').hidden = false;
  montarBandeja(); medir();
  mostrarDica('Arraste uma criatura para uma cápsula do palco (ou só toque nela).');
};
