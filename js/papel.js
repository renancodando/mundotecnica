// RNCWEB · papel: textura, material e geometria facetada que o resto do origami usa
import * as THREE from 'three';

export const COR = {
  papel: '#f4efe7', papelSombra: '#e9e2d6', lado: '#ece4d6', creme: '#fbf8f2',
  azul: '#2f6fca', azulFundo: '#1f55a6', azulClaro: '#6ea6ea', verso: '#ffffff',
  tinta: '#25314a', ardosia: '#4f5b72', dourado: '#ecdcbd',
};

export const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const faixa = (v, a, b) => limitar((v - a) / (b - a));
export const suave = t => t * t * (3 - 2 * t);
export const suave5 = t => t * t * t * (t * (t * 6 - 15) + 10);
export const mistura = (a, b, t) => a + (b - a) * t;

// mesma cadência pra peça em WebGL e o conteúdo dela no DOM
export function ritmoPeca(m, i, n) {
  const passo = n > 1 ? 0.3 / (n - 1) : 0;
  return faixa(m, 0.42 + i * passo, 0.7 + i * passo);
}

export function semente(s) {
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let textura = null;
export function texturaPapel() {
  if (textura) return textura;
  const T = 256, c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d'), rnd = semente(11);
  const img = g.createImageData(T, T);
  const oitavas = [8, 16, 32, 64].map(n => ({ n, v: Float32Array.from({ length: n * n }, rnd) }));
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    let s = 0, a = 1, tot = 0;
    for (const { n, v } of oitavas) {
      const fx = x / T * n, fy = y / T * n, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => v[(j % n) * n + (i % n)];
      const l0 = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const l1 = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      s += (l0 + (l1 - l0) * sy) * a; tot += a; a *= 0.55;
    }
    const k = (y * T + x) * 4, val = 228 + (s / tot) * 27;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = val; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rnd() * T, y = rnd() * T, ang = rnd() * Math.PI * 2, len = 5 + rnd() * 20;
    g.strokeStyle = rnd() < 0.55 ? `rgba(255,255,255,${0.3 + rnd() * 0.35})` : `rgba(140,128,110,${0.08 + rnd() * 0.1})`;
    g.lineWidth = 0.4 + rnd() * 0.7;
    for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) {
      g.beginPath(); g.moveTo(x + ox, y + oy);
      g.quadraticCurveTo(x + ox + Math.cos(ang + 0.7) * len * 0.5, y + oy + Math.sin(ang + 0.7) * len * 0.5, x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len);
      g.stroke();
    }
  }
  textura = new THREE.CanvasTexture(c);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

// Lambert facetado com verso de outra cor (papel de origami é colorido de um lado só) e vincos nas arestas
export function materialPapel({ cor = COR.papel, verso, vinco = 0.07, cores = false, emissivo, brilho = 0.0, relevo = 0.9 } = {}) {
  const tex = texturaPapel();
  const m = new THREE.MeshLambertMaterial({
    color: cor, flatShading: true, side: THREE.DoubleSide, vertexColors: cores,
    map: tex, bumpMap: tex, bumpScale: relevo,
  });
  if (emissivo) { m.emissive = new THREE.Color(emissivo); m.emissiveIntensity = brilho; }
  const u = { uVerso: { value: new THREE.Color(verso ?? cor) }, uVinco: { value: vinco } };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 baricentro;\nvarying vec3 vBari;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBari = baricentro;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uVerso;\nuniform float uVinco;\nvarying vec3 vBari;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( gl_FrontFacing ? diffuse : uVerso, opacity );')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bMin = min(min(vBari.x, vBari.y), vBari.z);
        float vincoF = 1.0 - smoothstep(0.0, fwidth(bMin) * 1.7, bMin);
        diffuseColor.rgb *= 1.0 - vincoF * uVinco;`);
  };
  m.customProgramCacheKey = () => 'papel-rncweb';
  return m;
}

const corTmp = new THREE.Color();
// acumula triângulos já com cor por face e baricentro (pra desenhar só os vincos de verdade)
export class Malha {
  constructor() { this.p = []; this.c = []; this.b = []; }
  tri(a, b, c, cor, vincos = 7) {
    this.p.push(a[0], a[1], a[2] || 0, b[0], b[1], b[2] || 0, c[0], c[1], c[2] || 0);
    if (cor) { const k = corTmp.set(cor); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b); }
    const off = [!(vincos & 1), !(vincos & 2), !(vincos & 4)];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) this.b.push(i === j || off[j] ? 1 : 0);
    return this;
  }
  quad(a, b, c, d, cor, cor2 = cor) { return this.tri(a, b, c, cor, 5).tri(a, c, d, cor2, 3); }
  geometria(escala = 1 / 420) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(this.p);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('baricentro', new THREE.Float32BufferAttribute(this.b, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const uv = new Float32Array(p.length / 3 * 2);
    for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { uv[j] = p[i] * escala + 0.31; uv[j + 1] = p[i + 1] * escala + 0.17; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// geometria pronta do three (extrude, cilindro...) virando papel: sem índice, com baricentro e uv
export function comoPapel(geo, escala = 1 / 300) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) b[i * 3 + (i % 3)] = 1;
  g.setAttribute('baricentro', new THREE.BufferAttribute(b, 3));
  if (!g.attributes.uv) {
    const p = g.attributes.position.array, uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = p[i * 3] * escala; uv[i * 2 + 1] = p[i * 3 + 1] * escala; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  g.computeVertexNormals();
  return g;
}

export function delaunay(pts) {
  const n = pts.length;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const d = Math.max(x1 - x0, y1 - y0) * 30, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const P = pts.concat([[mx - d, my - d], [mx, my + d], [mx + d, my - d]]);
  const circ = (a, b, c) => {
    const [ax, ay] = P[a], [bx, by] = P[b], [cx, cy] = P[c];
    const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) || 1e-9;
    const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / D;
    const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / D;
    return { a, b, c, x: ux, y: uy, r: (ax - ux) ** 2 + (ay - uy) ** 2 };
  };
  let tris = [circ(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const [x, y] = P[i], borda = new Map(), resto = [];
    for (const t of tris) {
      if ((x - t.x) ** 2 + (y - t.y) ** 2 < t.r) {
        for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
          const k = a < b ? a * 100003 + b : b * 100003 + a;
          borda.has(k) ? borda.delete(k) : borda.set(k, [a, b]);
        }
      } else resto.push(t);
    }
    tris = resto;
    for (const [a, b] of borda.values()) tris.push(circ(a, b, i));
  }
  return tris.filter(t => t.a < n && t.b < n && t.c < n).map(t => {
    const [ax, ay] = P[t.a], [bx, by] = P[t.b], [cx, cy] = P[t.c];
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0 ? [t.a, t.b, t.c] : [t.a, t.c, t.b];
  });
}

export function dentroPoligono(x, y, poly) {
  let dentro = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

// contorno + pontos internos → faces de papel; z() dá o relevo de cada vértice
export function facetar(malha, contorno, internos, z, cor, variacao = 0.035, rnd = Math.random) {
  const pts = contorno.concat(internos), zs = pts.map(([x, y], i) => z(x, y, i));
  const base = new THREE.Color(cor), k = new THREE.Color();
  for (const [a, b, c] of delaunay(pts)) {
    const cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (!dentroPoligono(cx, cy, contorno)) continue;
    k.copy(base).multiplyScalar(1 - variacao + rnd() * variacao * 1.4);
    malha.tri([...pts[a], zs[a]], [...pts[b], zs[b]], [...pts[c], zs[c]], k);
  }
  return malha;
}

export function retanguloArredondado(l, a, r, seg = 2) {
  const pts = [], cantos = [[l / 2 - r, -a / 2 + r, -90], [l / 2 - r, a / 2 - r, 0], [-l / 2 + r, a / 2 - r, 90], [-l / 2 + r, -a / 2 + r, 180]];
  for (const [cx, cy, a0] of cantos) for (let i = 0; i <= seg; i++) {
    const ang = (a0 + (90 * i) / seg) * Math.PI / 180;
    pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
  }
  return pts;
}

let texturaBrilho = null;
export function brilho(cor = '#ffd59a', tamanho = 400, opacidade = 0.5) {
  if (!texturaBrilho) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    texturaBrilho = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaBrilho, color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(tamanho);
  return s;
}
