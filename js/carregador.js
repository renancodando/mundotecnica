// RNCWEB · abertura: bola amassada → folha → vincos → lótus → logo, e a tela desdobra pra fora
import * as THREE from 'three';
import { COR, Malha, facetar, materialPapel, semente, faixa, suave, suave5, mistura } from './papel.js';
import { criarLogo } from './modelos.js';

const PI = Math.PI;
const ruido = (x, y, z) =>
  Math.sin(x * 1.7 + y * 2.3 + 0.5) * Math.sin(y * 1.9 + z * 2.9 + 1.3) * Math.sin(z * 2.1 + x * 1.3 + 2.1) +
  0.55 * Math.sin(x * 4.3 - z * 3.7 + 0.7) * Math.sin(y * 3.9 + x * 2.6);
const ETAPAS = [['bola', 0.5], ['abre', 0.62], ['vinco', 0.34], ['lotus', 0.58], ['fecha', 0.3], ['logo', 0.42]];
const INICIO = {};
let TOTAL = 0;
for (const [nome, d] of ETAPAS) { INICIO[nome] = TOTAL; TOTAL += d; }
const etapa = (t, nome) => faixa(t, INICIO[nome], INICIO[nome] + ETAPAS.find(e => e[0] === nome)[1]);

export function executarCarregador({ tela, caixa, legenda, alvo, pronto, aoRevelar }) {
  return new Promise(resolver => {
    const W = innerWidth, H = innerHeight;
    const renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.setClearColor(0x000000, 0);
    const cena = new THREE.Scene();
    const dist = (H / 2) / Math.tan((30 * PI) / 360);
    const camera = new THREE.PerspectiveCamera(30, W / H, 10, dist * 4);
    camera.position.z = dist;
    const sol = new THREE.DirectionalLight('#fff3df', 2.3), contra = new THREE.DirectionalLight('#dbe7ff', 0.5);
    sol.position.set(-0.6, 0.8, 1); contra.position.set(0.85, -0.3, 0.55);
    cena.add(new THREE.HemisphereLight('#fffaf3', '#b6aea3', 1.8), sol, contra);

    const rnd = semente(17), matFundo = materialPapel({ cores: true, cor: '#ffffff', verso: '#ede6da', vinco: 0.06 });
    matFundo.depthTest = false;
    const cantos = [[-W / 2 - 4, -H / 2 - 4], [W / 2 + 4, -H / 2 - 4], [W / 2 + 4, H / 2 + 4], [-W / 2 - 4, H / 2 + 4]];
    const abas = cantos.map((c, i) => {
      const d = cantos[(i + 1) % 4], mx = (c[0] + d[0]) / 2, my = (c[1] + d[1]) / 2;
      const pivo = new THREE.Group();
      pivo.position.set(mx, my, 0);
      pivo.userData.eixo = new THREE.Vector3(d[0] - c[0], d[1] - c[1], 0).normalize();
      const ct = [[c[0] - mx, c[1] - my], [d[0] - mx, d[1] - my], [-mx, -my]], int = [];
      for (let k = 0; k < 5; k++) { const a = rnd(), b = rnd() * (1 - a); int.push([ct[0][0] * a + ct[1][0] * b + ct[2][0] * (1 - a - b), ct[0][1] * a + ct[1][1] * b + ct[2][1] * (1 - a - b)]); }
      const m = new THREE.Mesh(facetar(new Malha(), ct, int, (x, y, k) => (k < 3 ? 0 : rnd() * 10), COR.papel, 0.03, rnd).geometria(), matFundo);
      m.renderOrder = -1;
      pivo.add(m);
      cena.add(pivo);
      return pivo;
    });

    // folha de origami: grade com X em cada célula, assim diagonais e a dobra "blintz" caem em arestas
    const N = 14, S = Math.min(W, H) * 0.19, uv = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u0 = -1 + (2 * i) / N, u1 = u0 + 2 / N, v0 = -1 + (2 * j) / N, v1 = v0 + 2 / N, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
      uv.push([u0, v0], [u1, v0], [uc, vc], [u1, v0], [u1, v1], [uc, vc], [u1, v1], [u0, v1], [uc, vc], [u0, v1], [u0, v0], [uc, vc]);
    }
    const nV = uv.length, pos = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const todos = new Float32Array(nV * 3), vincos = new Float32Array(nV * 3).fill(1);
    const naDobra = ([u, v]) => {
      const e = 1e-6, au = Math.abs(u), av = Math.abs(v);
      return [au < e, av < e, Math.abs(au - av) < e, Math.abs(au + av - 1) < e];
    };
    for (let t = 0; t < nV; t += 3) for (let k = 0; k < 3; k++) {
      todos[(t + k) * 3 + k] = 1;
      vincos[(t + k) * 3 + k] = 1;
      const a = naDobra(uv[t + (k + 1) % 3]), b = naDobra(uv[t + (k + 2) % 3]);
      if (a.some((x, q) => x && b[q])) for (let w = 0; w < 3; w++) vincos[(t + w) * 3 + k] = w === k ? 1 : 0;
    }
    const corpoGeo = (bari) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', pos);
      g.setAttribute('baricentro', new THREE.BufferAttribute(bari, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv.flat().map(x => x * 0.6 + 0.5)), 2));
      return g;
    };
    const matFolha = materialPapel({ cor: COR.creme, verso: COR.azul, vinco: 0.16 });
    const folha = new THREE.Group(), amassada = new THREE.Mesh(corpoGeo(todos), matFolha), lisa = new THREE.Mesh(corpoGeo(vincos), matFolha);
    amassada.frustumCulled = lisa.frustumCulled = false;
    folha.add(amassada, lisa);
    cena.add(folha);

    const logo = criarLogo(S * 1.15);
    logo.grupo.visible = false;
    cena.add(logo.grupo);

    const P = new THREE.Vector3(), Q = new THREE.Vector3(), eixo = new THREE.Vector3();
    const bola = (u, v, o) => {
      let x = u, y = v;
      const z = 1 - Math.abs(u) - Math.abs(v);
      if (z < 0) { x = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); y = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z), nx = x / l, ny = y / l, nz = z / l, r = S * 0.62 * (1 + 0.2 * ruido(nx * 3.2, ny * 3.2, nz * 3.2));
      return o.set(nx * r, ny * r, nz * r);
    };
    const vinco = (u, v, o, h) => o.set(u * S, v * S, h * S * 0.17 * Math.abs(Math.abs(u) - Math.abs(v)));
    const lotus = (u, v, o, fi, sec) => {
      vinco(u, v, o, 1);
      const r1 = Math.abs(u) + Math.abs(v);
      if (r1 <= 1 + 1e-9) {
        const mascara = Math.abs(Math.abs(u) - Math.abs(v)) / Math.max(r1, 1e-4);
        o.z += sec * S * 0.5 * Math.max(0, r1 - 0.4) * mascara;
        return o;
      }
      const su = u >= 0 ? 1 : -1, sv = v >= 0 ? 1 : -1;
      eixo.set(-su, sv, 0).normalize();
      const px = o.x - su * S, py = o.y;
      const lado = eixo.x * py - eixo.y * px >= 0 ? 1 : -1;
      o.x = px; o.applyAxisAngle(eixo, lado * fi);
      o.x += su * S;
      return o;
    };

    let t0 = performance.now(), pular = false, saida = -1, liberado = false;
    pronto.then(() => { liberado = true; });
    const parar = () => { pular = true; };
    addEventListener('pointerdown', parar, { once: true });
    addEventListener('keydown', parar, { once: true });
    addEventListener('wheel', parar, { once: true, passive: true });
    const destino = new THREE.Vector3(), centro = new THREE.Vector3(0, 0, 0);
    let pintou = false, escalaFinal = 0.3;

    function forma(t) {
      const kB = etapa(t, 'abre'), kV = etapa(t, 'vinco'), kL = etapa(t, 'lotus'), kF = etapa(t, 'fecha');
      const a = pos.array;
      for (let i = 0; i < nV; i++) {
        const [u, v] = uv[i];
        if (kB < 1) { bola(u, v, P); Q.set(u * S, v * S, 0); P.lerp(Q, suave5(kB)); }
        else if (kV < 1) vinco(u, v, P, suave(kV));
        else lotus(u, v, P, suave5(kL) * 2.05 + suave(kF) * 0.75, suave(kL) * (1 - kF * 0.4));
        a[i * 3] = P.x; a[i * 3 + 1] = P.y; a[i * 3 + 2] = P.z;
      }
      pos.needsUpdate = true;
      amassada.visible = kB < 0.55;
      lisa.visible = !amassada.visible;
      matFolha.userData.u.uVinco.value = kB < 0.55 ? 0.16 * (1 - kB) : 0.12;
      const entra = suave5(faixa(t, 0, 0.45));
      folha.scale.setScalar((0.2 + 0.8 * entra) * mistura(1, 0.72, suave(kF)));
      folha.rotation.set(mistura(0.5 + t * 1.2, -0.72, suave(kB)), mistura(t * 3.1, 0, suave(kB)) + suave(kF) * PI * 0.5, mistura(t * 0.9, 0.25, suave(kB)) + kL * 0.5);
      folha.visible = t < INICIO.logo;
      const kG = etapa(t, 'logo');
      logo.grupo.visible = t >= INICIO.logo;
      logo.grupo.rotation.set(0.12 * (1 - kG), -PI * 0.5 * (1 - suave5(kG)), 0);
      logo.grupo.scale.set(mistura(0.7, 1, suave5(kG)), mistura(0.7, 1, suave5(kG)), 0.05 + 0.95 * suave(kG));
    }

    function revelar(k) {
      abas.forEach((a, i) => a.quaternion.setFromAxisAngle(a.userData.eixo, suave(faixa(k, 0.05 + i * 0.05, 0.75 + i * 0.05)) * 1.95));
      const v = suave5(faixa(k, 0, 0.8));
      logo.grupo.position.lerpVectors(centro, destino, v);
      const e = mistura(1, escalaFinal, v);
      logo.grupo.scale.set(e, e, e);
      logo.grupo.rotation.set(0, Math.sin(v * PI) * 0.6, Math.sin(v * PI) * -0.15);
      if (legenda) legenda.style.opacity = String(1 - faixa(k, 0, 0.3));
    }

    function quadro(agora) {
      let t = (agora - t0) / 1000;
      if (pular && t < TOTAL) { t0 -= (TOTAL - t) * 1000; t = TOTAL; }
      if (t < TOTAL || saida < 0) {
        forma(Math.min(t, TOTAL));
        if (t >= TOTAL) logo.grupo.position.y = Math.sin((t - TOTAL) * 2) * 4;
        if (legenda) legenda.querySelector('b').textContent = String(Math.round(Math.min(1, t / TOTAL) * 100)).padStart(2, '0') + '%';
        if (t >= TOTAL && liberado) {
          saida = agora;
          aoRevelar?.();
          const r = alvo?.getBoundingClientRect();
          if (r && r.width) {
            destino.set(r.left + r.width / 2 - W / 2, -(r.top + r.height / 2 - H / 2), 0);
            escalaFinal = r.height / logo.altura;
          } else destino.set(0, H * 0.6, 0);
        }
      } else {
        const k = Math.min(1, (agora - saida) / 950);
        revelar(k);
        if (k >= 1) {
          renderer.dispose();
          renderer.forceContextLoss();
          removeEventListener('pointerdown', parar); removeEventListener('keydown', parar); removeEventListener('wheel', parar);
          resolver();
          return;
        }
      }
      renderer.render(cena, camera);
      if (!pintou) { pintou = true; caixa?.classList.add('pintado'); }
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
  });
}
