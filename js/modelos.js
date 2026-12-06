// modelos: cada peça do site é papel dobrado que monta e desmonta com a rolagem
import * as THREE from 'three';
import { COR, Malha, comoPapel, facetar, materialPapel, retanguloArredondado, semente, faixa, suave, suave5, mistura } from './papel.js';

const PI = Math.PI;
const EIXO_X = new THREE.Vector3(1, 0, 0);
const qx = new THREE.Quaternion();
const tom = (cor, rnd, v = 0.05) => new THREE.Color(cor).multiplyScalar(1 - v + rnd() * v * 1.4);

function malhaDe(geo, mat, lanca = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = lanca; m.receiveShadow = true;
  return m;
}

// ---------- chão: a folha inteira da página ----------
export function criarChao(largura, alturaDoc, celula) {
  const rnd = semente(5), m = new Malha();
  const x0 = -largura / 2 - 320, x1 = largura / 2 + 320, y0 = 500, y1 = -alturaDoc - 500;
  const nx = Math.ceil((x1 - x0) / celula), ny = Math.ceil((y0 - y1) / celula);
  const dx = (x1 - x0) / nx, dy = (y0 - y1) / ny, P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const borda = i === 0 || j === 0 || i === nx || j === ny;
    const x = x0 + i * dx + (borda ? 0 : (rnd() - 0.5) * dx * 0.75);
    const y = y0 - j * dy + (borda ? 0 : (rnd() - 0.5) * dy * 0.75);
    P.push([x, y, -20 + rnd() * 8 + Math.sin(x * 0.0043 + y * 0.0021) * 5 + Math.sin(y * 0.0057 - x * 0.0031) * 4]);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c = P[(j + 1) * (nx + 1) + i + 1], d = P[(j + 1) * (nx + 1) + i];
    const k1 = tom(COR.papel, rnd, 0.03), k2 = tom(COR.papel, rnd, 0.03);
    if (rnd() < 0.5) m.tri(a, d, c, k1).tri(a, c, b, k2); else m.tri(a, d, b, k1).tri(b, d, c, k2);
  }
  const malha = new THREE.Mesh(m.geometria(), materialPapel({ cores: true, cor: '#ffffff', vinco: 0.05 }));
  malha.receiveShadow = true;
  return malha;
}

// ---------- cordilheira azul: os picos sobem conforme a seção monta ----------
export function criarRelevo({ largura, altura, azul = 0.55, semente: s = 1 }) {
  const rnd = semente(s), prof = Math.max(26, altura * 0.3);
  const picos = [], vales = [];
  let x = -largura / 2 - 30;
  vales.push({ x, h: 0 });
  while (x < largura / 2 + 30) {
    const passo = 46 + rnd() * 84;
    picos.push({ x: x + passo * (0.3 + rnd() * 0.4), h: altura * (0.3 + rnd() * 0.7), fx: (rnd() - 0.5) * 24, azul: rnd() < azul });
    x += passo;
    vales.push({ x, h: altura * rnd() * 0.18 });
  }
  const cores = [], creme = COR.creme;
  for (const p of picos) {
    const c = p.azul
      ? [COR.azulClaro, COR.azulFundo, '#4d8ddc', '#2a63b8', '#3772c8']
      : ['#ffffff', '#e9eef6', '#f8f4ee', '#efebe4', '#e2e8f1'];
    for (const cor of c) cores.push(tom(cor, rnd, 0.06));
  }
  const n = picos.length * 5 * 3, pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), bar = new Float32Array(n * 3);
  for (let t = 0; t < picos.length * 5; t++) for (let v = 0; v < 3; v++) {
    const k = (t * 3 + v) * 3, c = cores[t];
    cor[k] = c.r; cor[k + 1] = c.g; cor[k + 2] = c.b; bar[k + v] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.setAttribute('baricentro', new THREE.BufferAttribute(bar, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, altura / 2, 0), largura * 0.6 + altura);
  const malha = new THREE.Mesh(geo, materialPapel({ cores: true, cor: '#ffffff', verso: '#ffffff', vinco: 0.04 }));
  malha.castShadow = true; malha.receiveShadow = true;
  malha.frustumCulled = true;
  let ultimo = -1;
  function atualizar(m) {
    if (Math.abs(m - ultimo) < 0.0008) return;
    ultimo = m;
    malha.visible = m > 0.004;
    let o = 0;
    const put = (x, y, z) => { pos[o++] = x; pos[o++] = y; pos[o++] = z; };
    picos.forEach((p, i) => {
      const r = suave(faixa(m, 0.38 * ((p.x + largura / 2) / largura), 0.38 * ((p.x + largura / 2) / largura) + 0.6));
      const vl = vales[i], vr = vales[i + 1];
      const Vl = [vl.x, vl.h * r, 1.5], Vr = [vr.x, vr.h * r, 1.5];
      const P = [p.x, p.h * r, p.h * 0.42 * r + 1], F = [p.x + p.fx, -prof * mistura(0.7, 0.3, r) * r, p.h * 0.28 * r + 1];
      const Bl = [vl.x, -prof * r, 0], Br = [vr.x, -prof * r, 0];
      put(...Vl); put(...F); put(...P);
      put(...P); put(...F); put(...Vr);
      put(...Vl); put(...Bl); put(...F);
      put(...Bl); put(...Br); put(...F);
      put(...F); put(...Br); put(...Vr);
    });
    geo.attributes.position.needsUpdate = true;
  }
  return { grupo: malha, atualizar };
}

// ---------- peça facetada (gema): metade de cima dobra sobre a de baixo e depois ergue ----------
export function criarGema(l, a, rnd, { azulada = false } = {}) {
  const alt = 5 + Math.min(l, a) * 0.07, ap = 2 + Math.min(l, a) * 0.03;
  const dx = Math.min(l * 0.24, a * 0.42), j = v => (rnd() - 0.5) * v;
  const ext = [
    [l / 2, 0], [l / 2 - dx + j(l * 0.05), a / 2 + j(a * 0.05)], [-l / 2 + dx + j(l * 0.05), a / 2 + j(a * 0.05)],
    [-l / 2, 0], [-l / 2 + dx + j(l * 0.05), -a / 2 + j(a * 0.05)], [l / 2 - dx + j(l * 0.05), -a / 2 + j(a * 0.05)],
  ];
  const b = Math.min(l, a) * 0.1;
  const int = ext.map(([x, y]) => [x * (1 - b / (l / 2)), y * (1 - b / (a / 2))]);
  const apice = [j(l * 0.16), 0, alt + ap];
  const sup = new Malha(), inf = new Malha();
  for (let i = 0; i < 6; i++) {
    const k = (i + 1) % 6, alvo = i < 3 ? sup : inf;
    alvo.quad([...ext[i], 0], [...ext[k], 0], [...int[k], alt], [...int[i], alt], tom(COR.lado, rnd, 0.05));
    alvo.tri([...int[i], alt], [...int[k], alt], apice, tom(azulada ? '#eef3fb' : COR.creme, rnd, 0.035));
  }
  const mat = materialPapel({ cores: true, cor: '#ffffff', verso: '#e4dccf' });
  const grupo = new THREE.Group(), pivo = new THREE.Group();
  const mInf = malhaDe(inf.geometria(), mat), mSup = malhaDe(sup.geometria(), mat);
  pivo.add(mSup); grupo.add(mInf, pivo);
  const branco = new THREE.Color('#ffffff'), azul = new THREE.Color('#3c7dd8');
  const mola = { h: 0, a: 0 };
  return {
    grupo,
    atualizar(k, estado, dt) {
      grupo.visible = k > 0.002;
      if (!grupo.visible) return;
      const f = 1 - Math.exp(-dt * 11);
      mola.h += ((estado?.hover || 0) - mola.h) * f;
      mola.a += ((estado?.aberto || 0) - mola.a) * f;
      pivo.rotation.x = PI * 0.94 * (1 - suave5(faixa(k, 0.04, 0.6)));
      mSup.scale.z = mInf.scale.z = 0.04 + 0.96 * suave(faixa(k, 0.42, 1)) * (1 + mola.h * 0.35);
      const esc = 0.45 + 0.55 * suave(faixa(k, 0, 0.32));
      grupo.scale.set(esc, esc, 1);
      grupo.position.z = grupo.userData.z0 + mola.h * 9 + mola.a * 4;
      grupo.rotation.x = -mola.h * 0.05;
      mat.color.copy(branco).lerp(azul, mola.a);
      mat.userData.u.uVerso.value.set('#e4dccf').lerp(azul, mola.a);
    },
  };
}

// RNCWEB · sanfona é o coração da página: tudo que é faixa passa por aqui
// ---------- faixa em sanfona: chega fechada, abre as pregas e carrega as peças ----------
const PREGA = 0.075;
export function criarFaixa({ largura, altura, cortes = [], eixo = 'x', semente: s = 1, orelha = true }) {
  const rnd = semente(s);
  const L = eixo === 'x' ? largura : altura, A = eixo === 'x' ? altura : largura;
  const lim = [0];
  for (const c of [...cortes].sort((p, q) => p - q)) if (c - lim[lim.length - 1] > 60 && L - c > 60) lim.push(c);
  lim.push(L);
  const n = lim.length - 1, cosR = Math.cos(PREGA);
  const jt = lim.map(() => (rnd() - 0.5) * 10), jb = lim.map(() => (rnd() - 0.5) * 10);
  const mat = materialPapel({ cores: true, cor: '#ffffff', verso: '#ece5d9' });
  const grupo = new THREE.Group(), orientacao = new THREE.Group(), cadeia = new THREE.Group();
  if (eixo === 'y') orientacao.rotation.z = -PI / 2;
  grupo.add(orientacao); orientacao.add(cadeia);
  const paineis = [];
  let pai = cadeia;
  for (let i = 0; i < n; i++) {
    const u0 = lim[i], u1 = lim[i + 1], seg = u1 - u0, wl = seg / cosR;
    const pivo = new THREE.Group();
    if (i > 0) pivo.position.x = paineis[i - 1].wl;
    pai.add(pivo); pai = pivo;
    const X = u => (u - u0) / cosR, ct = [], meio = 1 + Math.floor(seg / 150);
    ct.push([0, -A / 2 + jb[i]]);
    for (let k = 1; k <= meio; k++) ct.push([X(u0 + (seg * k) / (meio + 1)), -A / 2 + (rnd() - 0.5) * 12]);
    ct.push([wl, -A / 2 + jb[i + 1]]);
    let flap = null;
    if (i === n - 1) {
      ct.push([wl + 5 + rnd() * 10, -A * 0.16]);
      if (orelha) {
        const o = Math.min(30, A * 0.22);
        ct.push([wl + 3 + rnd() * 6, A * 0.12], [wl, A / 2 - o], [wl - o, A / 2]);
        flap = [[wl, A / 2 - o, 0.9], [wl - o, A / 2, 0.9], [wl - o, A / 2 - o, 0.9]];
      } else ct.push([wl + 2 + rnd() * 8, A * 0.2], [wl, A / 2 + jt[i + 1]]);
    } else ct.push([wl, A / 2 + jt[i + 1]]);
    for (let k = meio; k >= 1; k--) ct.push([X(u0 + (seg * k) / (meio + 1)), A / 2 + (rnd() - 0.5) * 12]);
    ct.push([0, A / 2 + jt[i]]);
    if (i === 0) ct.push([-6 - rnd() * 10, A * 0.2], [-3 - rnd() * 8, -A * 0.18]);
    const internos = [];
    for (let k = 0, q = 2 + Math.floor(seg / 120); k < q; k++) internos.push([wl * (0.1 + rnd() * 0.8), (rnd() - 0.5) * A * 0.72]);
    const malha = facetar(new Malha(), ct, internos, (x, y, idx) => (idx < ct.length ? 0 : 0.6 + rnd() * 2.4), COR.papel, 0.045, rnd);
    if (flap) malha.tri(flap[0], flap[1], flap[2], COR.azul);
    pivo.add(malhaDe(malha.geometria(), mat));
    paineis.push({ u0, u1, wl, pivo });
  }
  const base = new THREE.Vector3();
  return {
    grupo, paineis,
    posicionar(x, y, z) { base.set(x, y, z); grupo.position.copy(base); },
    acoplar(obj, cx, cy, z = 2) {
      const u = eixo === 'x' ? cx + largura / 2 : altura / 2 - cy, v = eixo === 'x' ? cy : cx;
      const p = paineis.find(q => u >= q.u0 && u <= q.u1) ?? (u < 0 ? paineis[0] : paineis[n - 1]);
      obj.position.set((u - p.u0) / cosR, v, z);
      if (eixo === 'y') obj.rotation.z = PI / 2;
      obj.userData.z0 = z;
      p.pivo.add(obj);
    },
    atualizar(e, s) {
      const m = Math.min(e, s);
      grupo.visible = m > 0.003;
      if (!grupo.visible) return m;
      const th = PREGA + (1.47 - PREGA) * (1 - suave5(faixa(m, 0.02, 0.5)));
      let total = 0;
      paineis.forEach((p, i) => { p.pivo.rotation.y = i === 0 ? -th : (i % 2 ? 2 : -2) * th; total += p.wl * Math.cos(th); });
      cadeia.position.x = -total / 2;
      const ue = 1 - e, us = 1 - s;
      grupo.position.set(base.x, base.y - ue * ue * 230 + us * us * 230, base.z + ue * 70 + us * 24);
      grupo.rotation.set(-ue * 0.55 + us * 0.5, (ue - us) * 0.5, (ue - us) * 0.12);
      return m;
    },
  };
}

// ---------- cartão em janela: abas laterais dobradas por cima do centro ----------
export function criarCartao(l, a, rnd) {
  const lc = l * 0.5, la = l * 0.25;
  const mat = materialPapel({ cores: true, cor: '#ffffff', verso: '#ece5d9' });
  const painel = (x0, x1, ponta) => {
    const ct = [[x0, -a / 2 + (rnd() - 0.5) * 6], [x1, -a / 2 + (rnd() - 0.5) * 6]];
    if (ponta > 0) ct.push([x1 + 4 + rnd() * 8, 0]);
    ct.push([x1, a / 2 + (rnd() - 0.5) * 6], [x0, a / 2 + (rnd() - 0.5) * 6]);
    if (ponta < 0) ct.push([x0 - 4 - rnd() * 8, 0]);
    const int = [];
    for (let k = 0; k < 3; k++) int.push([mistura(x0, x1, 0.15 + rnd() * 0.7), (rnd() - 0.5) * a * 0.7]);
    return malhaDe(facetar(new Malha(), ct, int, (x, y, i) => (i < ct.length ? 0 : 0.5 + rnd() * 2), COR.papel, 0.04, rnd).geometria(), mat);
  };
  const grupo = new THREE.Group(), centro = painel(-lc / 2, lc / 2, 0);
  const pe = new THREE.Group(), pd = new THREE.Group();
  pe.position.set(-lc / 2, 0, 0.6); pd.position.set(lc / 2, 0, 1.2);
  pe.add(painel(-la, 0, -1)); pd.add(painel(0, la, 1));
  grupo.add(centro, pe, pd);
  return {
    grupo,
    dobrar(k) {
      const f = PI * 0.97 * (1 - suave5(k));
      pe.rotation.y = f; pd.rotation.y = -f;
    },
  };
}

// ---------- logo: "R" de origami com bojo de avião de papel ----------
export function criarLogo(tam) {
  const k = tam / 100, P = (x, y, z) => [x * k, y * k, z * k];
  const v = {
    A: P(-34, 44, 3), B: P(-34, -46, 0), C: P(-16, -34, 6), D: P(-16, 32, 7), E: P(48, 48, 18),
    F: P(-16, 15, -4), G: P(-16, -2, 6), H: P(40, -46, 12), I: P(16, -46, 0), J: P(6, 6, 4),
  };
  const m = new Malha();
  m.tri(v.A, v.B, v.C, '#2b384f').tri(v.A, v.C, v.D, '#4a5770')
    .tri(v.D, v.F, v.E, '#74abef').tri(v.F, v.G, v.E, '#2f6fca')
    .tri(v.G, v.I, v.H, '#1f55a6').tri(v.G, v.H, v.J, '#3a7bd5');
  const malha = malhaDe(m.geometria(), materialPapel({ cores: true, cor: '#ffffff', verso: '#eef3fb', vinco: 0.12 }));
  const grupo = new THREE.Group();
  grupo.add(malha);
  return { grupo, malha, altura: 94 * k };
}

// ---------- celular de papel: caixa que se monta a partir da planificação ----------
export function criarCelular({ altura, tela = true, camera = false, logo = false, corFrente = COR.creme, corLados = COR.lado, corBisel = COR.dourado, semente: s = 3 }) {
  const rnd = semente(s), H = altura, W = H * 0.49, D = Math.max(5, H * 0.05), r = W * 0.18;
  const cont = retanguloArredondado(W, H, r, 2), n = cont.length;
  const mat = materialPapel({ cores: true, cor: '#ffffff', verso: '#e7dfd1' });
  const grupo = new THREE.Group(), fm = new Malha();
  if (tela) {
    const b = W * 0.055, int = retanguloArredondado(W - 2 * b, H - 2 * b, Math.max(3, r - b), 2);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      fm.quad([...cont[i], 0], [...cont[j], 0], [...int[j], 1.6], [...int[i], 1.6], tom(corBisel, rnd, 0.06));
    }
    const pts = [];
    for (let k = 0; k < 10; k++) pts.push([(rnd() - 0.5) * (W - 2 * b) * 0.82, (rnd() - 0.5) * (H - 2 * b) * 0.86]);
    facetar(fm, int, pts, (x, y, i) => (i < int.length ? 1.6 : 1.6 + rnd() * 3.2), corFrente, 0.05, rnd);
    const iy = H / 2 - b - H * 0.045, ilha = retanguloArredondado(W * 0.3, H * 0.034, H * 0.017, 2).map(([x, y]) => [x, y + iy]);
    for (let i = 0; i < ilha.length; i++) fm.tri([...ilha[i], 3.4], [...ilha[(i + 1) % ilha.length], 3.4], [0, iy, 3.4], '#343c4b', 4);
  } else {
    const pts = [];
    for (let k = 0; k < 7; k++) pts.push([(rnd() - 0.5) * W * 0.8, (rnd() - 0.5) * H * 0.85]);
    facetar(fm, cont, pts, (x, y, i) => (i < n ? 0 : 0.4 + rnd() * 1.2), corFrente, 0.05, rnd);
  }
  if (camera) {
    const cx = -W * 0.2, cy = H * 0.31, t = W * 0.44;
    const anel = retanguloArredondado(t, t, t * 0.28, 2).map(([x, y]) => [x + cx, y + cy]);
    const topo = anel.map(([x, y]) => [cx + (x - cx) * 0.86, cy + (y - cy) * 0.86]);
    for (let i = 0; i < anel.length; i++) {
      const j = (i + 1) % anel.length;
      fm.quad([...anel[i], 1.4], [...anel[j], 1.4], [...topo[j], 5], [...topo[i], 5], tom(corLados, rnd, 0.06));
      fm.tri([...topo[i], 5], [...topo[j], 5], [cx, cy, 5], tom(corFrente, rnd, 0.03), 4);
    }
    for (const [lx, ly] of [[-0.2, 0.2], [-0.2, -0.2], [0.2, 0]]) {
      const ox = cx + lx * t, oy = cy + ly * t, rl = t * 0.17;
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * PI * 2, a1 = ((i + 1) / 8) * PI * 2;
        fm.tri([ox + Math.cos(a0) * rl, oy + Math.sin(a0) * rl, 6], [ox + Math.cos(a1) * rl, oy + Math.sin(a1) * rl, 6], [ox, oy, 6.6], i % 2 ? '#2b3240' : '#3d4657', 4);
      }
    }
  }
  grupo.add(malhaDe(fm.geometria(), mat));
  const pivos = [];
  let pivoTras = null;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = cont[i], [x1, y1] = cont[(i + 1) % n];
    const L = Math.hypot(x1 - x0, y1 - y0), ex = (x1 - x0) / L, ey = (y1 - y0) / L;
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(ex, ey, 0), new THREE.Vector3(ey, -ex, 0), new THREE.Vector3(0, 0, -1)));
    const pivo = new THREE.Group();
    pivo.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    pivo.userData.q = q;
    pivo.add(malhaDe(new Malha().quad([-L / 2, D, 0], [L / 2, D, 0], [L / 2, 0, 0], [-L / 2, 0, 0], tom(corLados, rnd, 0.05)).geometria(), mat));
    grupo.add(pivo); pivos.push(pivo);
    if (i === 2) {
      pivoTras = new THREE.Group();
      pivoTras.position.set(0, D, 0);
      const tras = new Malha(), pts = cont.map(([X, Y]) => [Y, W / 2 - X]);
      for (let k = 1; k < n - 1; k++) tras.tri([...pts[0], 0], [...pts[k + 1], 0], [...pts[k], 0], tom(corLados, rnd, 0.04));
      pivoTras.add(malhaDe(tras.geometria(), mat));
      pivo.add(pivoTras);
    }
  }
  let lg = null;
  if (logo) {
    lg = criarLogo(W * 0.6);
    lg.grupo.position.set(-W * 0.02, H * 0.03, 4);
    grupo.add(lg.grupo);
  }
  return {
    grupo, W, H, D,
    dobrar(k) {
      const a = PI / 2 * suave(faixa(k, 0, 0.62)), b = PI / 2 * suave(faixa(k, 0.4, 1));
      for (const p of pivos) p.quaternion.copy(p.userData.q).multiply(qx.setFromAxisAngle(EIXO_X, a));
      pivoTras.quaternion.setFromAxisAngle(EIXO_X, b);
      if (lg) { const t = suave(faixa(k, 0.55, 1)); lg.grupo.scale.set(0.3 + 0.7 * t, 0.3 + 0.7 * t, t + 0.01); lg.grupo.visible = t > 0.01; }
    },
  };
}

// ---------- fita de papel que abraça o celular ----------
export function criarFita({ raioX, raioZ, largura, voltas = 1.2, subida = 0, segmentos = 96 }) {
  const N = segmentos, pos = new Float32Array(N * 18), bar = new Float32Array(N * 18).fill(1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('baricentro', new THREE.BufferAttribute(bar, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 12), 2));
  const mat = materialPapel({ cor: '#fffaf1', verso: '#f6dfb8', vinco: 0, emissivo: '#ffc77d', brilho: 0.16 });
  const malha = new THREE.Mesh(geo, mat);
  malha.castShadow = true; malha.receiveShadow = true; malha.frustumCulled = false;
  const A = [], B = [];
  return {
    grupo: malha,
    atualizar(k, fase) {
      malha.visible = k > 0.01;
      if (!malha.visible) return;
      for (let i = 0; i <= N; i++) {
        const u = i / N, sv = u * k, t = fase + sv * voltas * PI * 2, encolhe = 1 - sv * 0.1;
        const cx = Math.cos(t) * raioX * encolhe, cz = Math.sin(t) * raioZ * encolhe, cy = subida * (sv - 0.5);
        const tw = sv * 4.6 + fase * 0.6, ux = Math.cos(t) * Math.sin(tw) * 0.55, uz = Math.sin(t) * Math.sin(tw) * 0.55, uy = Math.cos(tw);
        const w = largura * Math.pow(Math.sin(u * PI), 0.42) / 2;
        A[i] = [cx + ux * w, cy + uy * w, cz + uz * w]; B[i] = [cx - ux * w, cy - uy * w, cz - uz * w];
      }
      let o = 0;
      const put = p => { pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = p[2]; };
      for (let i = 0; i < N; i++) { put(A[i]); put(B[i]); put(B[i + 1]); put(A[i]); put(B[i + 1]); put(A[i + 1]); }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- selos hexagonais com ícone impresso ----------
const ICONES = {
  ferramentas: [{ d: 'M29 8.5a8 8 0 0 0-6.6 11.2L8.6 33.5a3.2 3.2 0 0 0 4.5 4.5l13.8-13.8A8 8 0 0 0 38.1 17.6l-5 1.6-3.7-3.7 1.6-5z' }, { d: 'M30.5 30.5l8 8M34.6 26.4l8 8-4 4-8-8z' }, { d: 'M10 10l12 12', c: '#2f6fca' }],
  bateria: [{ d: 'M16 9h16a3 3 0 0 1 3 3v29a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3zM20 5h8' }, { d: 'M26 16l-6 10h8l-6 10', c: '#2f6fca' }],
  carga: [{ d: 'M15 6h18a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM21 37h6' }, { d: 'M26 13l-6 9h8l-6 9', c: '#2f6fca' }],
  caixa: [{ d: 'M24 5l17 9v20l-17 9-17-9V14zM7 14l17 9 17-9M24 23v20' }, { d: 'M15.5 9.5l17 9', c: '#2f6fca' }],
};
function texturaIcone(nome) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(28, 28); g.scale(200 / 48, 200 / 48);
  g.lineWidth = 2.5; g.lineCap = g.lineJoin = 'round';
  for (const { d, c: cor } of ICONES[nome]) { g.strokeStyle = cor || '#25314a'; g.stroke(new Path2D(d)); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function criarSelo(raio, icone, rnd) {
  const m = new Malha(), alt = raio * 0.26, ext = [], int = [];
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3 + (rnd() - 0.5) * 0.08, r = raio * (0.95 + rnd() * 0.08);
    ext.push([Math.cos(a) * r, Math.sin(a) * r, 0]); int.push([Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, alt]);
  }
  for (let i = 0; i < 6; i++) {
    const k = (i + 1) % 6;
    m.quad(ext[i], ext[k], int[k], int[i], tom(COR.lado, rnd, 0.06));
    m.tri(int[i], int[k], [0, 0, alt], tom(COR.creme, rnd, 0.02), 4);
  }
  const grupo = new THREE.Group(), corpo = malhaDe(m.geometria(), materialPapel({ cores: true, cor: '#ffffff', verso: '#e4dccf' }));
  const tinta = new THREE.Mesh(new THREE.PlaneGeometry(raio * 1.05, raio * 1.05), new THREE.MeshBasicMaterial({ map: texturaIcone(icone), transparent: true, depthWrite: false }));
  tinta.position.z = alt + 0.5;
  grupo.add(corpo, tinta);
  return { grupo };
}

// ---------- garça (tsuru) e pássaros: asas presas em dobradiça ----------
function ave(malhaCorpo, asa, k, mat, raizY) {
  const grupo = new THREE.Group(), pe = new THREE.Group(), pd = new THREE.Group();
  grupo.add(malhaDe(malhaCorpo.geometria(), mat));
  pe.position.y = pd.position.y = raizY * k;
  pd.add(malhaDe(asa(1).geometria(), mat)); pe.add(malhaDe(asa(-1).geometria(), mat));
  grupo.add(pe, pd);
  return {
    grupo,
    asas(abertura) { pd.rotation.x = -abertura; pe.rotation.x = abertura; },
  };
}
export function criarGarca(tam) {
  const k = tam / 120, P = (x, y, z = 0) => [x * k, y * k, z * k], c1 = '#fffaf2', c2 = '#efe4d2';
  const corpo = new Malha()
    .tri(P(24, 0), P(0, 10), P(0, -12, 7), c1).tri(P(0, 10), P(-24, 0), P(0, -12, 7), c2)
    .tri(P(24, 0), P(0, -12, -7), P(0, 10), c2).tri(P(0, 10), P(0, -12, -7), P(-24, 0), c1)
    .tri(P(24, 0, 2), P(14, -5, 2), P(58, 50), c1).tri(P(24, 0, -2), P(58, 50), P(14, -5, -2), c2)
    .tri(P(58, 50), P(71, 40), P(55, 43, 1), c2)
    .tri(P(-24, 0, 2), P(-62, 48), P(-14, -5, 2), c2).tri(P(-24, 0, -2), P(-14, -5, -2), P(-62, 48), c1);
  const asa = lado => new Malha()
    .tri(P(16, 0), P(-14, 0), P(-6, 3, 98 * lado), lado > 0 ? c1 : c2)
    .tri(P(16, 0), P(-6, 3, 98 * lado), P(28, 4, 62 * lado), lado > 0 ? c2 : c1);
  return ave(corpo, asa, k, materialPapel({ cores: true, cor: '#ffffff', verso: '#f7ead6', emissivo: '#ffcf8a', brilho: 0.12 }), 9);
}
export function criarPassaro(tam, azul = true) {
  const k = tam / 100, P = (x, y, z = 0) => [x * k, y * k, z * k];
  const [c1, c2, c3] = azul ? ['#2f6fca', '#1f55a6', '#6ea6ea'] : ['#fffaf2', '#ebe1cf', '#f6efe3'];
  const corpo = new Malha()
    .tri(P(54, 12), P(24, 0, 3), P(-2, 6, -2), c3).tri(P(24, 0, 3), P(4, -10, 5), P(-2, 6, -2), c1)
    .tri(P(4, -10, 5), P(-24, -2, 3), P(-2, 6, -2), c2).tri(P(-24, -2, 3), P(-52, 18), P(-2, 6, -2), c1);
  const asa = lado => new Malha()
    .tri(P(12, 0), P(-16, 0), P(-12, 6, 84 * lado), lado > 0 ? c1 : c2)
    .tri(P(12, 0), P(-12, 6, 84 * lado), P(20, 8, 52 * lado), c3);
  return ave(corpo, asa, k, materialPapel({ cores: true, cor: '#ffffff', verso: azul ? '#e8eef8' : '#f2e8d8' }), 4);
}

// ---------- produtos da loja ----------
function criarFone(tam, rnd) {
  const g = new THREE.Group(), R = tam * 0.4;
  const mat = materialPapel({ cor: '#f8f3ea', verso: '#e7ddcc' });
  const arco = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
    const a = PI * 1.08 - (i / 8) * PI * 1.16;
    return new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R * 0.95, 0);
  }));
  g.add(malhaDe(comoPapel(new THREE.TubeGeometry(arco, 16, tam * 0.045, 4, false)), mat));
  for (const lado of [-1, 1]) {
    const copa = malhaDe(comoPapel(new THREE.CylinderGeometry(tam * 0.17, tam * 0.2, tam * 0.13, 8)), mat);
    copa.rotation.x = PI / 2; copa.rotation.y = lado * 0.25;
    copa.position.set(lado * R * 1.02, -R * 0.12, tam * 0.03);
    const almofada = malhaDe(comoPapel(new THREE.TorusGeometry(tam * 0.13, tam * 0.05, 4, 8)), materialPapel({ cor: '#ece3d4' }));
    almofada.position.set(lado * R * 1.02 - lado * tam * 0.07, -R * 0.12, tam * 0.03);
    almofada.rotation.y = lado * PI / 2;
    g.add(copa, almofada);
  }
  return g;
}
function criarCarregador(tam) {
  const g = new THREE.Group(), mat = materialPapel({ cor: '#faf6ef', verso: '#e9e0d0' });
  const corpo = malhaDe(comoPapel(new THREE.BoxGeometry(tam * 0.62, tam * 0.62, tam * 0.5)), mat);
  g.add(corpo);
  for (const lado of [-1, 1]) {
    const pino = malhaDe(comoPapel(new THREE.BoxGeometry(tam * 0.07, tam * 0.26, tam * 0.08)), materialPapel({ cor: '#d9d2c6' }));
    pino.position.set(lado * tam * 0.14, tam * 0.42, 0);
    g.add(pino);
  }
  const porta = malhaDe(comoPapel(new THREE.BoxGeometry(tam * 0.24, tam * 0.08, tam * 0.02)), materialPapel({ cor: '#39414f' }));
  porta.position.set(0, -tam * 0.12, tam * 0.26);
  g.add(porta);
  return g;
}
function criarEstojo(l, a) {
  const W = Math.min(l, a * 0.52), H = W / 0.52, r = W * 0.22, e = Math.max(3, W * 0.08);
  const v2 = pts => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const fundo = new THREE.Shape(v2(retanguloArredondado(W, H, r, 3)));
  fundo.holes.push(new THREE.Path(v2(retanguloArredondado(W * 0.36, W * 0.36, W * 0.1, 2).map(([x, y]) => [x - W * 0.2, y + H * 0.33]))));
  const aro = new THREE.Shape(v2(retanguloArredondado(W, H, r, 3)));
  aro.holes.push(new THREE.Path(v2(retanguloArredondado(W - e * 1.8, H - e * 1.8, r * 0.78, 3))));
  const mat = materialPapel({ cor: '#8db7ec', verso: '#d6e5f8', vinco: 0.1 });
  const g = new THREE.Group();
  g.add(malhaDe(comoPapel(new THREE.ExtrudeGeometry(fundo, { depth: e, bevelEnabled: false })), mat));
  g.add(malhaDe(comoPapel(new THREE.ExtrudeGeometry(aro, { depth: e * 2.4, bevelEnabled: false })), mat));
  return g;
}
export function criarProduto(tipo, l, a, rnd) {
  const grupo = new THREE.Group(), interno = new THREE.Group();
  grupo.add(interno);
  let cel = null;
  if (tipo.startsWith('celular')) {
    const variantes = {
      'celular-creme': { tela: true, corFrente: COR.creme },
      'celular-azul': { tela: false, camera: true, corFrente: '#3a78d0', corLados: COR.azulFundo },
      'celular-claro': { tela: true, corFrente: '#d7e6f8', corBisel: '#7fb0ee', corLados: '#5d97e0' },
      'celular-branco': { tela: false, camera: true, corFrente: '#fbf9f5' },
    };
    cel = criarCelular({ altura: a, semente: Math.floor(rnd() * 99), ...variantes[tipo] });
    cel.grupo.position.z = cel.D;
    interno.add(cel.grupo);
  } else if (tipo === 'fone') interno.add(criarFone(Math.min(l, a * 1.15), rnd));
  else if (tipo === 'carregador') interno.add(criarCarregador(Math.min(l, a)));
  else interno.add(criarEstojo(l, a));
  const dir = rnd() < 0.5 ? -1 : 1;
  return {
    grupo,
    atualizar(k) {
      grupo.visible = k > 0.002;
      if (!grupo.visible) return;
      const p = suave5(faixa(k, 0, 0.85)), pulo = Math.sin(faixa(k, 0.55, 1) * PI) * 0.07;
      if (cel) cel.dobrar(faixa(k, 0.15, 1));
      else interno.scale.z = mistura(0.03, 1, p);
      const esc = mistura(0.55, 1, p) + pulo;
      interno.scale.x = interno.scale.y = esc;
      interno.rotation.set((1 - p) * -1.05, (1 - p) * 0.9 * dir, 0);
      interno.position.z = (1 - p) * 20;
    },
  };
}

// ---------- envelope: planificação em losango que dobra as abas ----------
export function criarEnvelope(W, H) {
  const mat = materialPapel({ cores: true, cor: '#ffffff', verso: '#f6f1e8', vinco: 0.09 });
  const tri = (a, b, c, cor) => malhaDe(new Malha().tri(a, b, c, cor).geometria(), mat);
  const grupo = new THREE.Group(), corpo = new THREE.Group();
  grupo.add(corpo);
  corpo.add(malhaDe(new Malha().quad([-W / 2, -H / 2, 0], [W / 2, -H / 2, 0], [W / 2, H / 2, 0], [-W / 2, H / 2, 0], '#2f6fca').geometria(), mat));
  const carta = malhaDe(new Malha().quad([-W * 0.42, -H * 0.44, 0], [W * 0.42, -H * 0.44, 0], [W * 0.42, H * 0.44, 0], [-W * 0.42, H * 0.44, 0], '#fffdf8').geometria(), materialPapel({ cores: true, cor: '#ffffff', verso: '#fffdf8' }));
  carta.position.z = 0.35;
  corpo.add(carta);
  const aba = (px, py, pz, pts, cor) => { const p = new THREE.Group(); p.position.set(px, py, pz); p.add(tri(...pts, cor)); corpo.add(p); return p; };
  const esq = aba(-W / 2, 0, 0.7, [[0, -H / 2, 0], [0, H / 2, 0], [-W * 0.54, -H * 0.04, 0]], '#2a66c0');
  const dir = aba(W / 2, 0, 1.0, [[0, -H / 2, 0], [W * 0.54, -H * 0.04, 0], [0, H / 2, 0]], '#2a66c0');
  const baixo = aba(0, -H / 2, 1.4, [[-W / 2, 0, 0], [0, -H * 0.64, 0], [W / 2, 0, 0]], '#3474cc');
  const cima = aba(0, H / 2, 0.1, [[-W / 2, 0, 0], [W / 2, 0, 0], [0, H * 0.6, 0]], '#4c88d8');
  const estado = { carta: 0, fechar: 0 };
  return {
    grupo, estado,
    atualizar(m, dt) {
      grupo.visible = m > 0.003;
      if (!grupo.visible) return;
      const f = 1 - Math.exp(-dt * 6);
      estado.c = (estado.c ?? 0) + (estado.carta - (estado.c ?? 0)) * f;
      estado.f = (estado.f ?? 0) + (estado.fechar - (estado.f ?? 0)) * f;
      esq.rotation.y = PI * 0.985 * suave5(faixa(m, 0.12, 0.45));
      dir.rotation.y = -PI * 0.98 * suave5(faixa(m, 0.2, 0.52));
      baixo.rotation.x = -PI * 0.975 * suave5(faixa(m, 0.34, 0.68));
      const fc = mistura(0.14, PI * 0.97, estado.f);
      cima.rotation.x = fc;
      cima.position.z = mistura(0.1, 2.2, estado.f);
      carta.position.y = H * (mistura(0, 0.3, suave(faixa(m, 0.62, 0.95))) + estado.c * 0.35) * (1 - estado.f);
      const p = suave5(faixa(m, 0, 0.3));
      corpo.scale.setScalar(mistura(0.6, 1, p));
      corpo.rotation.set((1 - p) * -0.8, (1 - p) * 0.6, (1 - p) * 0.25);
    },
  };
}

// ---------- joinha de papel (avaliações) ----------
export function criarJoinha(tam) {
  const k = tam / 100, mao = new THREE.Shape(), punho = new THREE.Shape();
  mao.moveTo(30 * k, 4 * k); mao.lineTo(30 * k, 50 * k); mao.lineTo(42 * k, 54 * k); mao.lineTo(52 * k, 86 * k);
  mao.quadraticCurveTo(56 * k, 98 * k, 66 * k, 96 * k); mao.quadraticCurveTo(74 * k, 92 * k, 70 * k, 76 * k);
  mao.lineTo(66 * k, 62 * k); mao.lineTo(88 * k, 62 * k); mao.quadraticCurveTo(98 * k, 60 * k, 96 * k, 50 * k);
  mao.lineTo(92 * k, 12 * k); mao.quadraticCurveTo(90 * k, 4 * k, 80 * k, 4 * k); mao.lineTo(30 * k, 4 * k);
  punho.moveTo(8 * k, 2 * k); punho.lineTo(25 * k, 2 * k); punho.lineTo(25 * k, 56 * k); punho.lineTo(8 * k, 56 * k); punho.lineTo(8 * k, 2 * k);
  const geo = new THREE.ExtrudeGeometry([mao, punho], { depth: tam * 0.14, bevelEnabled: true, bevelThickness: tam * 0.04, bevelSize: tam * 0.03, bevelSegments: 1, curveSegments: 3 });
  geo.center();
  const malha = malhaDe(comoPapel(geo), materialPapel({ cor: '#fbf6ee', verso: '#efe6d8' }));
  const grupo = new THREE.Group();
  grupo.add(malha);
  return {
    grupo,
    atualizar(k2, t) {
      grupo.visible = k2 > 0.002;
      const p = suave5(k2);
      malha.scale.set(mistura(0.5, 1, p), mistura(0.5, 1, p), mistura(0.03, 1, p));
      malha.rotation.set(0.15, mistura(-1.3, -0.35, p) + Math.sin(t * 1.3) * 0.05, -0.12 + Math.sin(t * 0.9) * 0.03);
    },
  };
}
