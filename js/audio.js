// Motor de áudio: um relógio único, todos os loops presos à mesma grade de 8 s.
import { SEG_LOOP, SEG_TEMPO } from './dados.js';
import { renderizar, vinhetaMutacao } from './sintese.js';
import { analisar } from './analise.js?v=1';

const SEG_COMPASSO = SEG_TEMPO * 4;

export class Motor {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.mestre = this.ctx.createGain();
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.attack.value = 0.005; this.comp.release.value = 0.2;
    this.mestre.connect(this.comp); this.comp.connect(this.ctx.destination);
    this.analisador = this.ctx.createAnalyser(); this.analisador.fftSize = 512; this.analisador.smoothingTimeConstant = 0.6;
    this.comp.connect(this.analisador);
    this.gravacao = this.ctx.createMediaStreamDestination();
    this.comp.connect(this.gravacao);
    this.cache = new Map();        // 'id-forma' -> Promise<AudioBuffer>
    this.analises = new Map();     // 'id-forma' -> análise do loop (golpes e envelopes), pronta para a animação
    this.faixas = new Map();       // slot -> { fonte, ganho, anal, id, forma }
    this.t0 = null;
    this.arquivos = {};            // 'id-forma' -> caminho, vindo do admin
    this.vinhetas = {};
    this._freq = new Uint8Array(this.analisador.frequencyBinCount);
  }
  async iniciar() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
    if (this.t0 == null) this.t0 = this.ctx.currentTime + 0.15;
  }
  agora() { return this.ctx.currentTime; }
  fase() { return this.t0 == null ? 0 : (this.agora() - this.t0) / SEG_TEMPO; }       // em tempos
  voltaAtual() { return this.t0 == null ? 0 : Math.floor((this.agora() - this.t0) / SEG_LOOP); }
  proximaVolta() { return this.t0 + (this.voltaAtual() + 1) * SEG_LOOP; }
  proximoCompasso(folga = 0.06) {
    const t = this.agora() + folga;
    return this.t0 + Math.ceil((t - this.t0) / SEG_COMPASSO) * SEG_COMPASSO;
  }

  buffer(id, forma, tipo) {
    const k = `${id}-${forma}`;
    if (!this.cache.has(k)) {
      const arq = this.arquivos[k];
      const p = arq
        ? fetch(arq).then(r => { if (!r.ok) throw new Error(arq); return r.arrayBuffer(); })
            .then(b => this.ctx.decodeAudioData(b))
            .catch(() => renderizar(id, forma, tipo))
        : renderizar(id, forma, tipo);
      this.cache.set(k, p);
      p.then(b => { try { this.analises.set(k, analisar(b)); } catch (e) { console.warn('analise', k, e); } });
    }
    return this.cache.get(k);
  }
  analise(id, forma) { return this.analises.get(id + '-' + forma) || null; }
  // onde o loop está agora (s), contando o atraso da saída de som para a imagem casar com o que se ouve
  posLoop() {
    if (this.t0 == null) return 0;
    const atraso = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    const x = this.agora() - atraso - this.t0;
    return ((x % SEG_LOOP) + SEG_LOOP) % SEG_LOOP;
  }

  _fonte(buf, quando, ganhoAlvo, destino) {
    const f = this.ctx.createBufferSource();
    f.buffer = buf; f.loop = true; f.loopStart = 0; f.loopEnd = Math.min(buf.duration, SEG_LOOP);
    f.connect(destino);
    const offset = ((quando - this.t0) % SEG_LOOP + SEG_LOOP) % SEG_LOOP;
    f.start(quando, offset);
    return f;
  }

  // Coloca uma criatura para tocar a partir do próximo compasso.
  async tocar(slot, id, forma, tipo, volume = 1, mudo = false) {
    await this.iniciar();
    const buf = await this.buffer(id, forma, tipo);
    this.parar(slot, 0.02);
    const ganho = this.ctx.createGain(); ganho.gain.value = 0;
    const anal = this.ctx.createAnalyser(); anal.fftSize = 256; anal.smoothingTimeConstant = 0.5;
    ganho.connect(this.mestre); ganho.connect(anal);
    const quando = this.proximoCompasso();
    const fonte = this._fonte(buf, quando, volume, ganho);
    ganho.gain.setValueAtTime(0, quando);
    ganho.gain.linearRampToValueAtTime(mudo ? 0 : volume, quando + 0.03);
    const faixa = { fonte, ganho, anal, id, forma, volume, mudo, entra: quando, dados: new Float32Array(anal.fftSize) };
    this.faixas.set(slot, faixa);
    return quando;
  }

  // Troca a forma exatamente no começo da próxima volta, sem perder o passo.
  async mutar(slot, forma, tipo, quando) {
    const fx = this.faixas.get(slot); if (!fx) return;
    const buf = await this.buffer(fx.id, forma, tipo);
    if (this.faixas.get(slot) !== fx) return;
    if (quando < this.agora() + 0.03) quando = this.proximoCompasso();
    const novo = this._fonte(buf, quando, fx.volume, fx.ganho);
    fx.fonte.stop(quando + 0.005);
    fx.fonte = novo; fx.forma = forma;
    this.vinheta(forma, quando);
  }

  async vinheta(forma, quando) {
    if (!this.vinhetas[forma]) this.vinhetas[forma] = vinhetaMutacao(forma);
    const buf = await this.vinhetas[forma];
    const f = this.ctx.createBufferSource(); f.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = 0.45; f.connect(g); g.connect(this.comp);
    f.start(Math.max(quando - 0.5, this.agora()));
  }

  silenciar(slot, mudo) {
    const fx = this.faixas.get(slot); if (!fx) return;
    fx.mudo = mudo;
    const t = this.agora();
    fx.ganho.gain.cancelScheduledValues(t);
    fx.ganho.gain.setValueAtTime(fx.ganho.gain.value, t);
    fx.ganho.gain.linearRampToValueAtTime(mudo ? 0 : fx.volume, t + 0.06);
  }
  ajustarVolume(slot, v) { const fx = this.faixas.get(slot); if (fx) { fx.volume = v; if (!fx.mudo) fx.ganho.gain.setTargetAtTime(v, this.agora(), 0.05); } }

  parar(slot, rampa = 0.08) {
    const fx = this.faixas.get(slot); if (!fx) return;
    const t = this.agora();
    fx.ganho.gain.cancelScheduledValues(t);
    fx.ganho.gain.setValueAtTime(fx.ganho.gain.value, t);
    fx.ganho.gain.linearRampToValueAtTime(0, t + rampa);
    try { fx.fonte.stop(t + rampa + 0.02); } catch {}
    this.faixas.delete(slot);
  }
  pararTudo() { for (const s of [...this.faixas.keys()]) this.parar(s); }

  nivel(slot) {
    const fx = this.faixas.get(slot); if (!fx || fx.mudo) return 0;
    fx.anal.getFloatTimeDomainData(fx.dados);
    let s = 0; for (const v of fx.dados) s += v * v;
    return Math.min(1, Math.sqrt(s / fx.dados.length) * 4);
  }
  // graves e agudos do mix, para o fundo dançar
  bandas() {
    this.analisador.getByteFrequencyData(this._freq);
    const f = this._freq; let g = 0, m = 0, a = 0;
    for (let i = 1; i < 6; i++) g += f[i];
    for (let i = 6; i < 40; i++) m += f[i];
    for (let i = 40; i < 160; i++) a += f[i];
    return { grave: g / (5 * 255), medio: m / (34 * 255), agudo: a / (120 * 255) };
  }
  volumeGeral(v) { this.mestre.gain.setTargetAtTime(v, this.agora(), 0.05); }
  async pausar(p) { if (p) await this.ctx.suspend(); else await this.ctx.resume(); }
}
