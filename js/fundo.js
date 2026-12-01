// Fundo psicodélico em WebGL: caleidoscópio de plasma que pulsa com o grave do mix.
const VS = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `
precision mediump float;
uniform vec2 res; uniform float t, grave, agudo, inten, transe;
vec3 pal(float x){ return .5 + .5*cos(6.2831*(x + vec3(0., .33, .67))); }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*res) / res.y;
  uv.y += .12;
  float r = length(uv), a = atan(uv.y, uv.x);
  float lados = 6. + floor(inten*4.)*2.;
  a = mod(a, 6.2831/lados); a = abs(a - 3.1415/lados);
  vec2 k = r * vec2(cos(a), sin(a));
  float vel = .15 + inten*.35 + transe*.6;
  float v = sin(k.x*9. - t*vel*4. + grave*3.) + sin(k.y*13. + t*vel*3.)
          + sin((k.x+k.y)*7. + t*vel*2.) + sin(r*18. - t*(1.5 + inten*3.) - grave*4.);
  vec3 c = pal(v*.12 + t*.03 + r*.4 + transe*t*.1);
  float tunel = smoothstep(1.4, .0, r);
  c = pow(c, vec3(1.6));
  c *= .10 + .16*inten + .10*tunel + grave*.18 + transe*.08;
  c += vec3(1., .3, .9) * pow(max(0., 1. - r*2.2), 3.) * grave * .35;
  c += agudo * .12 * pal(r*3. - t);
  float an = abs(sin(r*30. - t*2. - grave*6.)); c += pal(t*.1 + r) * smoothstep(.97, 1., an) * (.08 + inten*.2);
  c = mix(c, c.bgr, transe*.5*(.5+.5*sin(t*4.)));
  c = mix(vec3(.06, .0, .1), c, .75);
  c = min(c, vec3(.55));
  float vinheta = smoothstep(1.25, .3, length((gl_FragCoord.xy/res - .5)*vec2(1.3,1.)));
  gl_FragColor = vec4(c * vinheta, 1.);
}`;

export function criarFundo(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n);
  const U = { res: u('res'), t: u('t'), grave: u('grave'), agudo: u('agudo'), inten: u('inten'), transe: u('transe') };
  return {
    desenhar(t, grave, agudo, inten, transe) {
      const esc = Math.min(1, 900 / Math.max(innerWidth, innerHeight)); // fundo em resolução menor: leve no celular
      const w = Math.round(innerWidth * esc), h = Math.round(innerHeight * esc);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.res, w, h); gl.uniform1f(U.t, t); gl.uniform1f(U.grave, grave);
      gl.uniform1f(U.agudo, agudo); gl.uniform1f(U.inten, inten); gl.uniform1f(U.transe, transe);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
