// Elenco do MUTABEAT: 5 tipos de som, 2 criaturas por tipo, 3 formas cada (larva, mutante, cósmico).
// "audio": caminho de um loop pronto (ex.: faixas do Suno). Sem ele, o som é sintetizado no navegador.
export const BPM = 120;
export const COMPASSOS = 4;                       // cada loop tem 4 compassos de 4 tempos
export const SEG_TEMPO = 60 / BPM;
export const SEG_LOOP = SEG_TEMPO * 4 * COMPASSOS; // 8 s

export const TIPOS = {
  ritmo:   { nome: 'Ritmo',   cor: '#ff7a1a', cor2: '#ffd23f', icone: 'drum' },
  grave:   { nome: 'Grave',   cor: '#a24bff', cor2: '#ff4fd8', icone: 'waves' },
  melodia: { nome: 'Melodia', cor: '#19e3ff', cor2: '#7dff9a', icone: 'music' },
  vozes:   { nome: 'Vozes',   cor: '#ff3d8b', cor2: '#ffc4f0', icone: 'mic' },
  efeitos: { nome: 'Efeitos', cor: '#9dff2e', cor2: '#e8ff7a', icone: 'zap' },
  lenda:   { nome: 'Lendária', cor: '#ffd84a', cor2: '#ff8af0', icone: 'sparkles' },
};

export const FORMAS = ['Larva', 'Mutante', 'Cósmico'];

export const ELENCO = [
  { id: 'tumbaloo', nome: 'Tumbaloo', tipo: 'ritmo',   desc: 'Água-viva que batuca com os tentáculos.' },
  { id: 'klikka',   nome: 'Klikka',   tipo: 'ritmo',   desc: 'Inseto que estala as mandíbulas no contratempo.' },
  { id: 'grumbo',   nome: 'Grumbo',   tipo: 'grave',   desc: 'Lesma com um alto-falante no lugar da barriga.' },
  { id: 'vorvo',    nome: 'Vorvo',    tipo: 'grave',   desc: 'Sapo-baleia de três olhos e papo que vibra.' },
  { id: 'lirilu',   nome: 'Lirilu',   tipo: 'melodia', desc: 'Mariposa ciclope de asas que tocam como sinos.' },
  { id: 'prismo',   nome: 'Prismo',   tipo: 'melodia', desc: 'Cabeça de cristal que solta arco-íris.' },
  { id: 'uivara',   nome: 'Uivara',   tipo: 'vozes',   desc: 'Flor carnívora com uma boca cantora.' },
  { id: 'duoda',    nome: 'Duodá',    tipo: 'vozes',   desc: 'Gêmeos de duas cabeças que cantam em dueto.' },
  { id: 'zzapt',    nome: 'Zzapt',    tipo: 'efeitos', desc: 'Robô-água-viva feito de faíscas.' },
  { id: 'bolhon',   nome: 'Bolhon',   tipo: 'efeitos', desc: 'Caldeirão de gosma que borbulha no ritmo.' },
  // lendárias: aparecem na bandeja só depois de destravadas
  { id: 'olhozao',  nome: 'Olhozão',  tipo: 'lenda', desc: 'Dezenas de olhos que cantam em coro.',
    segredo: 'Leve 3 criaturas à forma Cósmica ao mesmo tempo.' },
  { id: 'nebula',   nome: 'Nébula',   tipo: 'lenda', desc: 'Divindade de seis braços que rege o palco.',
    segredo: 'Tenha os 5 tipos de som no palco, todos na forma Cósmica.' },
];

// Quantos loops seguidos (sem mudo) para mutar. Ajustável no painel admin.
export const PADRAO = {
  loopsParaMutante: 3,   // 24 s
  loopsParaCosmico: 5,   // +40 s
  bonusSinergia: 1.5,    // com os 5 tipos no palco, a energia sobe 50% mais rápido
  volumeGeral: 0.9,
  volumes: {},           // id -> 0..1.5
  desligados: [],        // ids escondidos da bandeja
  fonteSom: 'suno',      // 'suno' = loops recortados das faixas do Suno (som/loops.json); 'sintese' = sintetizador
  audio: {},             // 'id-n' -> caminho de arquivo que substitui o padrão (ex.: som/tumbaloo-1.mp3)
};

export function lerConfig() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem('mutabeat-config') || '{}') }; }
  catch { return { ...PADRAO }; }
}
export function salvarConfig(c) { localStorage.setItem('mutabeat-config', JSON.stringify(c)); }

export function lerMutadex() {
  try { return JSON.parse(localStorage.getItem('mutabeat-mutadex') || '{}'); } catch { return {}; }
}
export function salvarMutadex(m) { localStorage.setItem('mutabeat-mutadex', JSON.stringify(m)); }

export async function mapaDeSom(cfg) {
  let base = {};
  if (cfg.fonteSom !== 'sintese') {
    try { base = await fetch('som/loops.json').then(r => r.json()); } catch { base = {}; }
  }
  return { ...base, ...(cfg.audio || {}) };
}
