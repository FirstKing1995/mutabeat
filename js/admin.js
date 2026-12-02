import { ELENCO, TIPOS, PADRAO, lerConfig, salvarConfig, lerMutadex, salvarMutadex, mapaDeSom } from './dados.js';
import { renderizar } from './sintese.js';

const cfg = lerConfig();
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const msg = t => { $('#msg').textContent = t; setTimeout(() => $('#msg').textContent = '', 2500); };

const fonte = $('#fonteSom'); fonte.value = cfg.fonteSom; fonte.onchange = () => { cfg.fonteSom = fonte.value; salvarConfig(cfg); };

for (const k of ['loopsParaMutante', 'loopsParaCosmico', 'bonusSinergia', 'volumeGeral']) {
  const el = $('#' + k), out = el.nextElementSibling;
  el.value = cfg[k]; out.textContent = cfg[k];
  el.oninput = () => { cfg[k] = +el.value; out.textContent = el.value; salvarConfig(cfg); };
}

let ctx = null, tocando = null;
async function ouvir(c, forma) {
  ctx ||= new AudioContext();
  tocando?.stop();
  const caminho = (await mapaDeSom(cfg))[`${c.id}-${forma}`];
  let buf;
  try { buf = caminho ? await fetch(caminho).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)) : null; } catch { buf = null; }
  buf ||= await renderizar(c.id, forma, c.tipo);
  const f = ctx.createBufferSource(); f.buffer = buf; f.loop = true;
  const g = ctx.createGain(); g.gain.value = cfg.volumes[c.id] ?? 1; f.connect(g); g.connect(ctx.destination);
  f.start(); tocando = f; setTimeout(() => { if (tocando === f) f.stop(); }, 8000);
}

const corpo = $('#tabela tbody');
for (const c of ELENCO) {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><img src="img/v/${c.id}-2.webp" alt=""></td>
    <td><b style="color:${TIPOS[c.tipo].cor}">${c.nome}</b><br><span class="mini">${TIPOS[c.tipo].nome}</span></td>
    <td><input type="checkbox" ${cfg.desligados.includes(c.id) ? '' : 'checked'}></td>
    <td><input type="range" min="0" max="1.5" step="0.05" value="${+(cfg.volumes[c.id] ?? 1)}"></td>
    <td><button data-f="1">1</button> <button data-f="2">2</button> <button data-f="3">3</button></td>
    <td>${[1, 2, 3].map(f => `<input type="text" data-f="${f}" placeholder="som/${c.id}-${f}.mp3" value="${esc(cfg.audio[`${c.id}-${f}`] || '')}">`).join('<br>')}</td>`;
  tr.querySelector('input[type=checkbox]').onchange = e => {
    cfg.desligados = cfg.desligados.filter(x => x !== c.id);
    if (!e.target.checked) cfg.desligados.push(c.id);
    salvarConfig(cfg);
  };
  tr.querySelector('input[type=range]').oninput = e => { cfg.volumes[c.id] = +e.target.value; salvarConfig(cfg); };
  tr.querySelectorAll('button').forEach(b => b.onclick = () => ouvir(c, +b.dataset.f));
  tr.querySelectorAll('input[type=text]').forEach(i => i.onchange = () => {
    const k = `${c.id}-${i.dataset.f}`;
    const v = i.value.trim();
    // só caminhos relativos do próprio site ou https
    if (v && !/^(som\/[\w.-]+\.(mp3|ogg|wav|m4a)|https:\/\/\S+)$/i.test(v)) { i.value = ''; msg('Caminho inválido'); return; }
    if (v) cfg.audio[k] = v; else delete cfg.audio[k];
    salvarConfig(cfg);
  });
  corpo.appendChild(tr);
}

function mostrarProgresso() {
  const m = Object.assign({ visto: {}, desbloq: [] }, lerMutadex());
  const formas = Object.values(m.visto).reduce((a, b) => a + b, 0);
  $('#progresso').textContent = `${formas} de ${ELENCO.length * 3} formas descobertas. Lendárias destravadas: ${m.desbloq.length ? m.desbloq.join(', ') : 'nenhuma'}.`;
}
mostrarProgresso();
$('#destravar').onclick = () => { const m = Object.assign({ visto: {}, desbloq: [] }, lerMutadex()); m.desbloq = ['olhozao', 'nebula']; salvarMutadex(m); mostrarProgresso(); };
$('#zerar').onclick = () => { if (confirm('Apagar todo o progresso da Mutadex neste navegador?')) { salvarMutadex({ visto: {}, desbloq: [] }); mostrarProgresso(); } };
$('#padrao').onclick = () => { if (confirm('Voltar todos os ajustes ao padrão?')) { localStorage.removeItem('mutabeat-config'); location.reload(); } };
$('#exportar').onclick = () => { $('#json').value = JSON.stringify(cfg, null, 2); msg('Copie o texto acima.'); };
$('#importar').onclick = () => {
  try {
    const novo = JSON.parse($('#json').value);
    const limpo = {};
    for (const k of Object.keys(PADRAO)) if (k in novo) limpo[k] = novo[k];
    salvarConfig({ ...PADRAO, ...limpo }); location.reload();
  } catch { msg('JSON inválido'); }
};
