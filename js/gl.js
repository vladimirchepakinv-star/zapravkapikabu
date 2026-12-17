'use strict';
// Компактный 3D-движок на WebGL 1: меши из примитивов с цветами вершин,
// мягкий свет, тени через карту теней, цвета-маркеры для перекраски (машины, одежда).

/* ================= матрицы (столбцы, как в WebGL) ================= */
const M4 = {
  I() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b, o) {
    o = o || new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
  },
  ortho(l, r, b, t, n, f) {
    const m = M4.I();
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); return m;
  },
  look(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const m = new Float32Array(16);
    m[0] = xx; m[1] = yx; m[2] = zx; m[4] = xy; m[5] = yy; m[6] = zy; m[8] = xz; m[9] = yz; m[10] = zz;
    m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]); m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]); m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]); m[15] = 1;
    return m;
  },
  // перенос * поворот Y * масштаб — самое частое преобразование
  trs(x, y, z, ry, s, o) {
    o = o || new Float32Array(16); s = s == null ? 1 : s;
    const c = Math.cos(ry || 0) * s, n = Math.sin(ry || 0) * s;
    o.fill(0); o[0] = c; o[2] = -n; o[5] = s; o[8] = n; o[10] = c; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  },
  T(x, y, z) { const m = M4.I(); m[12] = x; m[13] = y; m[14] = z; return m; },
  RX(a) { const m = M4.I(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
  RY(a) { const m = M4.I(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
  RZ(a) { const m = M4.I(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
  S(x, y, z) { const m = M4.I(); m[0] = x; m[5] = y == null ? x : y; m[10] = z == null ? x : z; return m; },
  // применить к точке
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; },
  dir(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]; },
};
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

// Маркеры: такие цвета вершин заменяются цветом из uniform (краска машины, рубашка, брюки, кожа, волосы)
const MK = { paint: '#ff00ff', pants: '#00ffff', skin: '#ffff00', hair: '#0000ff', acc: '#00ff00' };

/* ================= построитель геометрии ================= */
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.st = [M4.I()]; }
  get m() { return this.st[this.st.length - 1]; }
  push(t) { this.st.push(M4.mul(this.m, t)); return this; }
  pop() { this.st.pop(); return this; }
  tri(a, b, c, col) {
    const m = this.m;
    const A = M4.pt(m, ...a), B = M4.pt(m, ...b), C = M4.pt(m, ...c);
    let ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const rgb = typeof col === 'string' ? hexRGB(col) : col;
    for (const P of [A, B, C]) { this.p.push(P[0], P[1], P[2]); this.n.push(nx, ny, nz); this.c.push(rgb[0], rgb[1], rgb[2]); }
  }
  // вершины с собственными нормалями (гладкие поверхности)
  triN(a, b, c, na, nb, nc, col) {
    const m = this.m, rgb = typeof col === 'string' ? hexRGB(col) : col;
    for (const [P, N] of [[a, na], [b, nb], [c, nc]]) {
      const q = M4.pt(m, ...P), d = M4.dir(m, ...N), l = Math.hypot(...d) || 1;
      this.p.push(q[0], q[1], q[2]); this.n.push(d[0] / l, d[1] / l, d[2] / l); this.c.push(rgb[0], rgb[1], rgb[2]);
    }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // коробка: центр по X/Z, низ по Y. cols: один цвет или {top, side, front, ...}
  box(x, y, z, w, h, d, col, opt) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    const C = k => typeof col === 'string' || Array.isArray(col) ? col : (col[k] || col.side);
    const sk = opt && opt.skip || '';
    if (!sk.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], C('top'));
    if (!sk.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], C('bottom'));
    if (!sk.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], C('front'));
    if (!sk.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], C('back'));
    if (!sk.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], C('right'));
    if (!sk.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], C('left'));
    return this;
  }
  // коробка со скошенными рёбрами — выглядит мягче
  bbox(x, y, z, w, h, d, b, col) {
    const C = k => typeof col === 'string' || Array.isArray(col) ? col : (col[k] || col.side);
    this.box(x, y + b, z, w, h - 2 * b, d - 2 * b, C('side'), { skip: 'tb' });
    this.box(x, y + b, z, w - 2 * b, h - 2 * b, d, C('side'), { skip: 'tblr' });
    this.box(x, y, z, w - 2 * b, h, d - 2 * b, C('top'), { skip: 'fklr' });
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y0 = y, y1 = y + h;
    const s = C('side'), t = C('top');
    // фаски верх
    this.quad([x0 + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], t);
    this.quad([x1 - b, y1, z0 + b], [x0 + b, y1, z0 + b], [x0 + b, y1 - b, z0], [x1 - b, y1 - b, z0], t);
    this.quad([x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [x1, y1 - b, z0 + b], [x1, y1 - b, z1 - b], t);
    this.quad([x0 + b, y1, z0 + b], [x0 + b, y1, z1 - b], [x0, y1 - b, z1 - b], [x0, y1 - b, z0 + b], t);
    // вертикальные фаски
    for (const [ax, az, bx, bz] of [[x1 - b, z1, x1, z1 - b], [x1, z0 + b, x1 - b, z0], [x0 + b, z0, x0, z0 + b], [x0, z1 - b, x0 + b, z1]])
      this.quad([ax, y0 + b, az], [bx, y0 + b, bz], [bx, y1 - b, bz], [ax, y1 - b, az], s);
    // уголки верх
    this.tri([x1 - b, y1, z1 - b], [x1 - b, y1 - b, z1], [x1, y1 - b, z1 - b], t);
    this.tri([x1 - b, y1, z0 + b], [x1, y1 - b, z0 + b], [x1 - b, y1 - b, z0], t);
    this.tri([x0 + b, y1, z0 + b], [x0 + b, y1 - b, z0], [x0, y1 - b, z0 + b], t);
    this.tri([x0 + b, y1, z1 - b], [x0, y1 - b, z1 - b], [x0 + b, y1 - b, z1], t);
    return this;
  }
  // цилиндр вдоль Y
  cyl(x, y, z, r, h, seg, col, opt) {
    seg = seg || 12; const r2 = opt && opt.r2 != null ? opt.r2 : r, smooth = !(opt && opt.flat);
    const topC = opt && opt.top || col;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const A = [x + c0 * r, y, z + s0 * r], B = [x + c1 * r, y, z + s1 * r], C = [x + c1 * r2, y + h, z + s1 * r2], D = [x + c0 * r2, y + h, z + s0 * r2];
      if (smooth) { const n0 = [c0, (r - r2) / h, s0], n1 = [c1, (r - r2) / h, s1]; this.triN(A, C, B, n0, n1, n1, col); this.triN(A, D, C, n0, n0, n1, col); }
      else this.quad(A, D, C, B, col);
      if (!(opt && opt.open)) { this.tri([x, y + h, z], C, D, topC); this.tri([x, y, z], A, B, col); }
    }
    return this;
  }
  // сфера (низкополигональная, гладкая)
  sph(x, y, z, r, col, seg, sy) {
    seg = seg || 10; sy = sy || 1; const rings = Math.max(4, seg >> 1);
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const P = (a, b) => { const th = a / rings * Math.PI, ph = b / seg * Math.PI * 2; return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; };
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      const V = q => [x + q[0] * r, y + q[1] * r * sy, z + q[2] * r];
      const N = q => [q[0], q[1] / sy, q[2]];
      if (i > 0) this.triN(V(a), V(d), V(c), N(a), N(d), N(c), col);
      if (i < rings - 1) this.triN(V(a), V(c), V(b), N(a), N(c), N(b), col);
    }
    return this;
  }
  // плоский диск / кольцо на земле
  disc(x, y, z, r, seg, col, r0) {
    seg = seg || 24;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      if (r0) this.quad([x + Math.cos(a0) * r0, y, z + Math.sin(a0) * r0], [x + Math.cos(a1) * r0, y, z + Math.sin(a1) * r0], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], col);
      else this.tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], col);
    }
    return this;
  }
  // прямоугольник на земле (y), со скруглением углов r
  flat(x, z, w, d, y, col, r) {
    if (!r) return this.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], col), this;
    this.flat(x, z, w - 2 * r, d, y, col); this.flat(x - w / 2 + r / 2, z, r, d - 2 * r, y, col); this.flat(x + w / 2 - r / 2, z, r, d - 2 * r, y, col);
    for (const [cx, cz, a] of [[x + w / 2 - r, z + d / 2 - r, 0], [x - w / 2 + r, z + d / 2 - r, Math.PI / 2], [x - w / 2 + r, z - d / 2 + r, Math.PI], [x + w / 2 - r, z - d / 2 + r, Math.PI * 1.5]])
      for (let i = 0; i < 6; i++) { const a0 = a + i / 6 * Math.PI / 2, a1 = a + (i + 1) / 6 * Math.PI / 2; this.tri([cx, y, cz], [cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y, cz + Math.sin(a0) * r], col); }
    return this;
  }
  // добавить чужую геометрию с текущим преобразованием
  add(g) {
    const m = this.m;
    for (let i = 0; i < g.p.length; i += 3) {
      const q = M4.pt(m, g.p[i], g.p[i + 1], g.p[i + 2]), d = M4.dir(m, g.n[i], g.n[i + 1], g.n[i + 2]), l = Math.hypot(d[0], d[1], d[2]) || 1;
      this.p.push(q[0], q[1], q[2]); this.n.push(d[0] / l, d[1] / l, d[2] / l); this.c.push(g.c[i], g.c[i + 1], g.c[i + 2]);
    }
    return this;
  }
}

/* ================= рендерер ================= */
const VS = `
attribute vec3 aP; attribute vec3 aN; attribute vec3 aC;
uniform mat4 uVP, uM, uL; uniform vec3 uPaint, uPants, uSkin, uHair, uAcc;
varying vec3 vC, vN, vW; varying vec4 vL;
vec3 mk(vec3 c, vec3 k, vec3 r) { return distance(c, k) < 0.02 ? r : c; }
void main() {
  vec4 w = uM * vec4(aP, 1.0);
  vec3 c = aC;
  c = mk(c, vec3(1.0, 0.0, 1.0), uPaint); c = mk(c, vec3(0.0, 1.0, 1.0), uPants);
  c = mk(c, vec3(1.0, 1.0, 0.0), uSkin); c = mk(c, vec3(0.0, 0.0, 1.0), uHair); c = mk(c, vec3(0.0, 1.0, 0.0), uAcc);
  vC = c; vN = normalize(mat3(uM[0].xyz, uM[1].xyz, uM[2].xyz) * aN); vW = w.xyz; vL = uL * w;
  gl_Position = uVP * w;
}`;
const FS = `
precision mediump float;
varying vec3 vC, vN, vW; varying vec4 vL;
uniform sampler2D uSh; uniform vec3 uLd, uTint, uAdd, uFogC, uCam, uAmbK, uSunK; uniform float uShOn, uTex, uAlpha, uFog;
float unpack(vec4 v) { return dot(v, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }
void main() {
  vec3 n = normalize(vN);
  float d = max(dot(n, uLd), 0.0);
  float sh = 1.0;
  if (uShOn > 0.5) {
    vec3 p = vL.xyz / vL.w * 0.5 + 0.5;
    if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && p.z < 1.0) {
      float b = 0.0025 + 0.004 * (1.0 - d), s = 0.0;
      s += step(p.z - b, unpack(texture2D(uSh, p.xy + vec2(-uTex, -uTex))));
      s += step(p.z - b, unpack(texture2D(uSh, p.xy + vec2( uTex, -uTex))));
      s += step(p.z - b, unpack(texture2D(uSh, p.xy + vec2(-uTex,  uTex))));
      s += step(p.z - b, unpack(texture2D(uSh, p.xy + vec2( uTex,  uTex))));
      sh = s * 0.25;
    }
  }
  float hemi = 0.5 + 0.5 * n.y;
  vec3 amb = mix(vec3(0.34, 0.33, 0.38), vec3(0.50, 0.53, 0.60), hemi);
  vec3 col = vC * (amb * uAmbK + vec3(1.0, 0.94, 0.84) * uSunK * d * (0.25 + 0.75 * sh) * 0.62);   // uAmbK/uSunK — время суток
  vec3 v = normalize(uCam - vW);
  col += vec3(0.08) * pow(1.0 - max(dot(n, v), 0.0), 3.0);
  // мягкое затенение у земли: предметы «стоят», а не висят
  float ao = vW.y > 0.035 ? mix(0.74, 1.0, clamp(vW.y / 0.5, 0.0, 1.0)) : 1.0;
  col *= ao;
  col = col * uTint + uAdd;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.24) * 1.05;   // сочнее и светлее
  float f = clamp((length(uCam - vW) - uFog) / 60.0, 0.0, 0.6);
  gl_FragColor = vec4(mix(col, uFogC, f), uAlpha);
}`;
const SVS = `attribute vec3 aP; uniform mat4 uL, uM; varying float vz; void main(){ vec4 p = uL * uM * vec4(aP,1.0); vz = p.z / p.w * 0.5 + 0.5; gl_Position = p; }`;
const SFS = `precision highp float; varying float vz;
vec4 pack(float d){ vec4 e = vec4(1.0,255.0,65025.0,16581375.0)*d; e = fract(e); e -= e.yzww*vec4(1.0/255.0,1.0/255.0,1.0/255.0,0.0); return e; }
void main(){ gl_FragColor = pack(vz); }`;

class Mesh {
  constructor(R, geo) {
    const gl = R.gl; this.n = geo.p.length / 3;
    this.bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bp); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.p), gl.STATIC_DRAW);
    this.bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.n), gl.STATIC_DRAW);
    this.bc = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.bc); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.c), gl.STATIC_DRAW);
  }
}

class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    const opt = { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    const gl = this.gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
    if (!gl) throw new Error('WebGL недоступен');
    this.main = this.prog(VS, FS); this.shp = this.prog(SVS, SFS);
    this.list = []; this.alist = [];
    this.vp = M4.I(); this.L = M4.I(); this.cam = [0, 10, 10]; this.ld = [0.4, 0.8, 0.3];
    // Safari/WebKit и часть встроенных WebGL-драйверов могут некорректно
    // обрабатывать карту теней/отсечение граней на больших сценах.
    // Основная геометрия должна отображаться даже при проблемах с FBO.
    this.shSize = 1024; this.shOn = false;
    try { this.initShadow(); } catch (e) { this.shOn = false; }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CCW);
    this.fogC = [0.72, 0.84, 0.92]; this.fog = 40; this.ambK = [1, 1, 1]; this.sunK = [1, 1, 1];
    this.calls = 0;
  }
  prog(vs, fs) {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aP'); if (vs.includes('aN')) gl.bindAttribLocation(p, 1, 'aN'); if (vs.includes('aC')) gl.bindAttribLocation(p, 2, 'aC'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u, aP: gl.getAttribLocation(p, 'aP'), aN: gl.getAttribLocation(p, 'aN'), aC: gl.getAttribLocation(p, 'aC') };
  }
  initShadow() {
    const gl = this.gl, S = this.shSize;
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shTex, 0);
    this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, S, S);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) this.shOn = false;
  }
  setShadowSize(S) {
    if (S === this.shSize) return;
    const gl = this.gl; gl.deleteTexture(this.shTex); gl.deleteFramebuffer(this.fb); gl.deleteRenderbuffer(this.rb);
    this.shSize = S; this.initShadow();
  }
  mesh(geo) { return new Mesh(this, geo); }
  free(m) { for (const b of [m.bp, m.bn, m.bc]) this.gl.deleteBuffer(b); }
  // o: {mesh, m, paint, pants, skin, hair, acc, tint, add, alpha, noShadow}
  draw(o) { (o.alpha != null && o.alpha < 1 ? this.alist : this.list).push(o); }
  camera(eye, tgt, fov, asp) {
    this.cam = eye; this.view = M4.look(eye, tgt, [0, 1, 0]); this.proj = M4.persp(fov, asp, 0.5, 200);
    this.vp = M4.mul(this.proj, this.view);
  }
  light(center, radius) {
    const d = this.ld, c = center;
    const eye = [c[0] + d[0] * 40, c[1] + d[1] * 40, c[2] + d[2] * 40];
    const v = M4.look(eye, c, [0, 1, 0]);
    // привязка к текселю, чтобы тени не дрожали при движении камеры
    const p = M4.pt(v, c[0], c[1], c[2]), ts = radius * 2 / this.shSize;
    const sx = Math.round(p[0] / ts) * ts - p[0], sy = Math.round(p[1] / ts) * ts - p[1];
    this.L = M4.mul(M4.ortho(-radius - sx, radius - sx, -radius - sy, radius - sy, 1, 90), v);
  }
  project(x, y, z) {
    const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * this.cssW, (1 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5 + 0.5)) * this.cssH, w];
  }
  attrs(P, m, withN) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.enableVertexAttribArray(P.aP); gl.vertexAttribPointer(P.aP, 3, gl.FLOAT, false, 0, 0);
    if (withN) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.enableVertexAttribArray(P.aN); gl.vertexAttribPointer(P.aN, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.bc); gl.enableVertexAttribArray(P.aC); gl.vertexAttribPointer(P.aC, 3, gl.FLOAT, false, 0, 0);
    }
  }
  render(bg) {
    const gl = this.gl; this.calls = 0;
    // проход теней
    if (this.shOn && this.fb && this.shTex) {
      const P = this.shp;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.shSize, this.shSize);
      gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uL, false, this.L);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.cullFace(gl.FRONT);
      for (const o of this.list) { if (o.noShadow) continue; gl.uniformMatrix4fv(P.u.uM, false, o.m); this.attrs(P, o.mesh, false); gl.drawArrays(gl.TRIANGLES, 0, o.mesh.n); this.calls++; }
      gl.cullFace(gl.BACK);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const P = this.main, u = P.u;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uL, false, this.L);
    const l = Math.hypot(...this.ld); gl.uniform3f(u.uLd, this.ld[0] / l, this.ld[1] / l, this.ld[2] / l);
    gl.uniform3fv(u.uCam, this.cam); gl.uniform3fv(u.uFogC, this.fogC); gl.uniform3fv(u.uAmbK, this.ambK); gl.uniform3fv(u.uSunK, this.sunK); gl.uniform1f(u.uFog, this.fog);
    gl.uniform1f(u.uShOn, this.shOn ? 1 : 0); gl.uniform1f(u.uTex, 0.75 / this.shSize);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uSh, 0);
    const W = [1, 1, 1], Z = [0, 0, 0], D = { paint: [1, 0, 1], pants: [0, 1, 1], skin: [1, 1, 0], hair: [0, 0, 1], acc: [0, 1, 0] };
    const one = o => {
      gl.uniformMatrix4fv(u.uM, false, o.m);
      gl.uniform3fv(u.uPaint, o.paint || D.paint); gl.uniform3fv(u.uPants, o.pants || D.pants); gl.uniform3fv(u.uSkin, o.skin || D.skin);
      gl.uniform3fv(u.uHair, o.hair || D.hair); gl.uniform3fv(u.uAcc, o.acc || D.acc);
      gl.uniform3fv(u.uTint, o.tint || W); gl.uniform3fv(u.uAdd, o.add || Z); gl.uniform1f(u.uAlpha, o.alpha == null ? 1 : o.alpha);
      this.attrs(P, o.mesh, true); gl.drawArrays(gl.TRIANGLES, 0, o.mesh.n); this.calls++;
    };
    for (const o of this.list) one(o);
    if (this.alist.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for (const o of this.alist) one(o);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    this.list.length = 0; this.alist.length = 0;
  }
}
