// Fundo animado em WebGL: três cenários pintados no Gemini (pântano, templo de cristal, portal cósmico)
// que ondulam, respiram com o grave, mudam de cor no transe e trocam conforme o palco esquenta.
// Sem as imagens carregadas, cai num caleidoscópio de plasma.
const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `
precision mediump float;
uniform vec2 res, tam;
uniform float t, grave, agudo, inten, transe, pronto, batida;
uniform vec3 peso;
uniform sampler2D c1, c2, c3;
vec3 pal(float x){ return .5 + .5*cos(6.2831*(x + vec3(0., .33, .67))); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 matiz(vec3 c, float a){ // gira o matiz (aprox. YIQ)
  const mat3 toY = mat3(.299,.596,.211, .587,-.274,-.523, .114,-.322,.312);
  const mat3 toR = mat3(1.,1.,1., .956,-.272,-1.106, .621,-.647,1.703);
  vec3 y = toY * c; float h = atan(y.z, y.y) + a, ch = length(y.yz);
  return toR * vec3(y.x, ch*cos(h), ch*sin(h));
}
vec3 plasma(vec2 uv){
  float r = length(uv), a = atan(uv.y, uv.x);
  float lados = 6. + floor(inten*4.)*2.;
  a = mod(a, 6.2831/lados); a = abs(a - 3.1415/lados);
  vec2 k = r * vec2(cos(a), sin(a));
  float vel = .15 + inten*.35 + transe*.6;
  float v = sin(k.x*9. - t*vel*4. + grave*3.) + sin(k.y*13. + t*vel*3.)
          + sin((k.x+k.y)*7. + t*vel*2.) + sin(r*18. - t*(1.5 + inten*3.) - grave*4.);
  return pow(pal(v*.12 + t*.03 + r*.4), vec3(1.6));
}
void main(){
  vec2 q = gl_FragCoord.xy / res;                 // 0..1, y para cima
  vec2 uvc = (gl_FragCoord.xy - .5*res) / res.y;
  vec3 pl = plasma(uvc + vec2(0., .12));
  if (pronto < .5) {
    vec3 c = mix(vec3(.06,0.,.1), pl*(.14 + .16*inten + grave*.18), .75);
    gl_FragColor = vec4(min(c, vec3(.55)), 1.); return;
  }
  // "cover": a pintura preenche a tela sem distorcer
  float ar = res.x/res.y, ai = tam.x/tam.y;
  vec2 s = ar > ai ? vec2(1., ai/ar) : vec2(ar/ai, 1.);
  // respira com o grave (zoom a partir do chão)
  float zoom = 1. - grave*.018 - batida*.01 - .015*sin(t*.21);
  vec2 uv = (q - vec2(.5, .3)) * s * zoom + vec2(.5, .3);
  uv.x += .012*sin(t*.07);                         // deriva lenta de câmera
  float ceu = smoothstep(.28, .75, q.y);           // o chão quase não ondula; o céu sim
  float amp = (.003 + .004*inten + .004*transe) * ceu;
  uv += amp * vec2(sin(uv.y*14. + t*1.3) + .35*sin(uv.y*31. - t*2.1), cos(uv.x*17. + t*1.3));
  // ondas de choque saindo do centro do palco a cada batida
  vec2 d = q - vec2(.5, .3); float rr = length(d*vec2(ar, 1.));
  uv += normalize(d + 1e-4) * batida * .012 * sin(rr*40. - t*12.) * smoothstep(.9, .1, rr);
  uv.y = 1. - uv.y;
  uv = clamp(uv, .001, .999);
  // no portal, a galáxia do meio gira de verdade (redemoinho mais rápido no centro)
  vec2 gc = vec2(.5, .34), gd = (uv - gc) * vec2(tam.x/tam.y, 1.);
  float gr = length(gd), ang = (.9*sin(t*.22) + grave*.35 + transe*.6*sin(t*.9)) * smoothstep(.34, .0, gr) * (1. + 2.5*smoothstep(.2, .0, gr));
  vec2 uv3 = gc + mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * gd / vec2(tam.x/tam.y, 1.);
  vec3 c = texture2D(c1, uv).rgb*peso.x + texture2D(c2, uv).rgb*peso.y + texture2D(c3, uv3).rgb*peso.z;
  // brilho e cor vivos, mas o centro mais escuro para as criaturas aparecerem
  float lum = dot(c, vec3(.3,.59,.11));
  float hue = (.25*sin(t*.11) + transe*t*.35 + inten*.6*sin(t*.05)) * ceu;
  c = mix(c, matiz(c, hue), .85);
  c += pl * ceu * (.05 + .12*transe + .06*agudo) * smoothstep(.15, .7, lum);
  // estrelas que piscam no céu
  vec2 g = floor(gl_FragCoord.xy / 9.), fr = fract(gl_FragCoord.xy / 9.) - .5; float h = hash(g);
  float pisca = pow(max(0., sin(t*(1.5 + h*4.) + h*40.)), 12.);
  c += step(.985, h) * smoothstep(.45, .0, length(fr)) * pisca * ceu * (.5 + agudo) * pal(h + t*.1);
  // feixes de luz do alto
  float raio = pow(max(0., sin(atan(q.x - .5, 1.2 - q.y)*9. + t*.4)), 6.) * ceu;
  c += raio * (.03 + .08*grave) * pal(t*.05 + q.x);
  c += vec3(1., .3, .9) * pow(max(0., 1. - rr*1.8), 3.) * grave * .22;
  c = mix(c, c.bgr, transe*.15*(.5 + .5*sin(t*4.)));
  float escurece = .62 + .1*inten - .18*smoothstep(.0, .35, .35 - abs(q.y - .32))*(1. - ceu);
  c *= escurece;
  float vinheta = smoothstep(1.3, .35, length((q - .5)*vec2(1.25, 1.)));
  gl_FragColor = vec4(c * vinheta, 1.);
}`;

const ARQUIVOS = ['img/cenarios/pantano.webp', 'img/cenarios/templo.webp', 'img/cenarios/portal.webp'];

export function criarFundo(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n);
  const U = {};
  for (const n of ['res', 'tam', 't', 'grave', 'agudo', 'inten', 'transe', 'pronto', 'batida', 'peso', 'c1', 'c2', 'c3']) U[n] = u(n);

  let carregadas = 0, tam = [1376, 768];
  ARQUIVOS.forEach((src, i) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 0, 20, 255]));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(U['c' + (i + 1)], i);
    const im = new Image();
    im.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      tam = [im.naturalWidth, im.naturalHeight]; carregadas++;
    };
    im.src = src;
  });

  // qual cenário está no ar: escolhido pelo jogador ou automático pela energia do palco
  const peso = [1, 0, 0];
  let escolha = 0; // 0 = automático
  return {
    escolher(n) { escolha = n; },
    get escolha() { return escolha; },
    desenhar(t, grave, agudo, inten, transe, batida = 0) {
      const esc = Math.min(1, 1100 / Math.max(innerWidth, innerHeight));
      const w = Math.round(innerWidth * esc), h = Math.round(innerHeight * esc);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      const alvo = escolha ? escolha - 1 : (transe > 0.5 || inten >= 1) ? 2 : inten > 0.65 ? 1 : 0;
      for (let i = 0; i < 3; i++) peso[i] += ((i === alvo ? 1 : 0) - peso[i]) * 0.015;
      const soma = peso[0] + peso[1] + peso[2];
      gl.uniform2f(U.res, w, h); gl.uniform2f(U.tam, tam[0], tam[1]);
      gl.uniform1f(U.t, t); gl.uniform1f(U.grave, grave); gl.uniform1f(U.agudo, agudo);
      gl.uniform1f(U.inten, inten); gl.uniform1f(U.transe, transe); gl.uniform1f(U.batida, batida);
      gl.uniform1f(U.pronto, carregadas === 3 ? 1 : 0);
      gl.uniform3f(U.peso, peso[0] / soma, peso[1] / soma, peso[2] / soma);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
