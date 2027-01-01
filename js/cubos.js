// CUBOS: dibujador mínimo para la portada (WebGL2, sin librerías). Todos los bloques van en una sola llamada. El mismo archivo está en Sports Roulette y en Cubilete.
const VS = `#version 300 es
in vec3 p,n; in vec3 iP,iS,iC; in vec4 iQ; in float iK; uniform mat4 M; out vec3 vC,vN,vL,vW; out float vK; flat out vec3 vS;
vec3 r(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 w=iP+r(iQ,p*iS);gl_Position=M*vec4(w,1.);vC=iC;vN=r(iQ,n);vL=p;vW=n;vK=iK;vS=iS;}`;
const FS = `#version 300 es
precision highp float; in vec3 vC,vN,vL,vW; in float vK; flat in vec3 vS; out vec4 o;
float pip(vec2 u,vec2 c){vec2 d=abs(u-c);return step(max(d.x,d.y),.085);}
void main(){vec3 n=normalize(vN);float l=.66+.34*max(n.y,0.)+.12*max(n.z,0.)+.1*abs(n.x);vec3 c=vC*l;
 vec3 a=abs(vW);vec2 u=a.y>.5?vL.xz:a.x>.5?vL.zy:vL.xy;vec2 s=a.y>.5?vS.xz:a.x>.5?vS.zy:vS.xy;
 vec2 e=(.5-abs(u))*s;float b=min(e.x,e.y),w=fwidth(b);
 c=mix(c*(vK>.5?1.13:1.05)+.012,c,smoothstep(.025,.025+w,b));
 if(vK>.5&&vK<1.5){float f=vW.y>.5?6.:vW.y<-.5?1.:vW.x>.5?3.:vW.x<-.5?4.:vW.z>.5?5.:2.;float q=.27,k=0.;
  if(mod(f,2.)>.5)k+=pip(u,vec2(0.));if(f>1.5)k+=pip(u,vec2(-q,-q))+pip(u,vec2(q,q));if(f>3.5)k+=pip(u,vec2(-q,q))+pip(u,vec2(q,-q));if(f>5.5)k+=pip(u,vec2(-q,0.))+pip(u,vec2(q,0.));
  c=mix(c,vC.b>.8?vec3(.24,.16,.15)*l:vC*.68*l,min(k,1.));}
 o=vec4(c,1.);}`;
export function cubos(cv, max = 4000) {
  const g = cv.getContext('webgl2', { antialias: true }); if (!g) throw new Error('Sin WebGL2');
  const D = new Float32Array(max * 14), Q0 = [0, 0, 0, 1]; let n = 0, P, uM;
  function monta() {
  P = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); g.attachShader(P, h); }
  g.linkProgram(P); g.useProgram(P);
  const V = []; for (const ax of [0, 1, 2]) for (const s of [1, -1]) { const q = (a, b) => { const v = [0, 0, 0], n = [0, 0, 0]; v[ax] = s / 2; n[ax] = s; v[(ax + 1) % 3] = a * s / 2; v[(ax + 2) % 3] = b / 2; V.push(...v, ...n); }; q(-1, -1); q(1, -1); q(1, 1); q(-1, -1); q(1, 1); q(-1, 1); }
  const at = (n, size, stride, off, div) => { const l = g.getAttribLocation(P, n); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, stride * 4, off * 4); g.vertexAttribDivisor(l, div); };
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(V), g.STATIC_DRAW); at('p', 3, 6, 0, 0); at('n', 3, 6, 3, 0);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, D.byteLength, g.DYNAMIC_DRAW); at('iP', 3, 14, 0, 1); at('iS', 3, 14, 3, 1); at('iC', 3, 14, 6, 1); at('iQ', 4, 14, 9, 1); at('iK', 1, 14, 13, 1);
  uM = g.getUniformLocation(P, 'M'); g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE);
  }
  monta(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', monta);   // el móvil suelta la gráfica a veces al cambiar de app
  // vista(ojo, px, cx, cy): cámara que mira al (0, 0, 0), con px píxeles por bloque y ese punto en (cx, cy) de la pantalla
  let X, Y, Z, L, px = 1, cx = 0, cy = 0, ojo;
  const u = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  return { vista(o, p, x, y) { ojo = o; px = p; cx = x; cy = y; L = Math.hypot(...o); Z = u(o); X = u([Z[2], 0, -Z[0]]); Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]]; },
    // punto del suelo que cae en ese píxel: [x, z]
    suelo(x, y) { const a = (x - cx) / px / L, b = (cy - y) / px / L, d = [0, 1, 2].map(i => X[i] * a + Y[i] * b - Z[i]), k = ojo[1] / -d[1]; return [ojo[0] + d[0] * k, ojo[2] + d[2] * k]; },
    // medio ancho de suelo que se ve en la fila z (y: a qué altura)
    ancho(z, y = 0) { return cx / px * ((ojo[1] - y) * Z[1] + (ojo[2] - z) * Z[2]) / L; },
    limpia() { n = 0; }, pon(x, y, z, sx, sy, sz, c, q = Q0, k = 0) { if (n < max) D.set([x, y, z, sx, sy, sz, c[0], c[1], c[2], q[0], q[1], q[2], q[3], k], n++ * 14); },
    dibuja(fondo) {
      if (g.isContextLost()) return; const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1), W = w * d | 0, H = h * d | 0; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      g.viewport(0, 0, W, H); g.clearColor(...fondo, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      const N = 1, F = 200, a = (F + N) / (N - F), b = 2 * F * N / (N - F), R = [X, Y, Z].map(v => [...v, -(v[0] * ojo[0] + v[1] * ojo[1] + v[2] * ojo[2])]), W4 = R[2].map(v => -v), fx = 2 * L * px / w, fy = 2 * L * px / h, ox = 2 * cx / w - 1, oy = 1 - 2 * cy / h;
      const fila = [R[0].map((v, i) => v * fx + W4[i] * ox), R[1].map((v, i) => v * fy + W4[i] * oy), R[2].map((v, i) => v * a + (i === 3 ? b : 0)), W4];
      g.uniformMatrix4fv(uM, false, [0, 1, 2, 3].flatMap(c => fila.map(f => f[c]))); g.bufferSubData(g.ARRAY_BUFFER, 0, D, 0, n * 14); g.drawArraysInstanced(g.TRIANGLES, 0, 36, n); } };
}
export const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255), mez = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const giro = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
export const por = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const azar = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
