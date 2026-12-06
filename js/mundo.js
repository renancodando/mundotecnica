// mundo: um papel do tamanho da página, com a câmera presa na rolagem
import * as THREE from 'three';
import { COR, brilho, semente, faixa, suave, suave5, mistura, ritmoPeca, limitar, texturaPapel } from './papel.js';
import { criarChao, criarRelevo, criarFaixa, criarGema, criarCartao, criarCelular, criarFita, criarSelo, criarGarca, criarPassaro, criarProduto, criarEnvelope, criarJoinha } from './modelos.js';

const FOV = 24;
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const PADRAO = { e: 1, s: 1 };
const secaoDe = el => el.closest('[data-secao]')?._m ?? PADRAO;
const PI = Math.PI;

function cortesDe(r, rects, eixo) {
  const L = eixo === 'x' ? r.l : r.a;
  if (!rects.length) {
    const n = Math.max(1, Math.round(L / 250));
    return Array.from({ length: n - 1 }, (_, i) => (L * (i + 1)) / n);
  }
  const faixas = eixo === 'x'
    ? rects.map(p => [p.x - p.l / 2 - (r.x - r.l / 2), p.x + p.l / 2 - (r.x - r.l / 2)])
    : rects.map(p => [(r.y + r.a / 2) - (p.y + p.a / 2), (r.y + r.a / 2) - (p.y - p.a / 2)]);
  faixas.sort((a, b) => a[0] - b[0]);
  const c = [faixas[0][0] - 8];
  for (let i = 1; i < faixas.length; i++) if (faixas[i][0] > faixas[i - 1][1] - 2) c.push((faixas[i - 1][1] + faixas[i][0]) / 2);
  return c;
}

export function criarMundo(canvas, { movel = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, movel ? 1.75 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(COR.papel);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 10000);
  const ceu = new THREE.HemisphereLight('#fffaf3', '#b9b2a7', 1.75);
  const sol = new THREE.DirectionalLight('#fff3df', 2.35);
  const contra = new THREE.DirectionalLight('#dbe7ff', 0.5);
  sol.castShadow = true;
  const res = movel ? 1024 : 2048;
  sol.shadow.mapSize.set(res, res);
  sol.shadow.radius = movel ? 7 : 11;
  sol.shadow.blurSamples = 16;
  sol.shadow.bias = -0.0006;
  sol.shadow.intensity = 0.56;
  cena.add(ceu, sol, sol.target, contra, contra.target);
  const DIR_SOL = new THREE.Vector3(-0.42, 0.55, 1.25).normalize(), DIR_CONTRA = new THREE.Vector3(0.85, -0.25, 0.55).normalize();

  let raiz = null, itens = [], W = 1, V = 1, dist = 1;

  function redimensionar(w, h) {
    W = w; V = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    dist = (h / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.near = dist * 0.05; camera.far = dist * 3;
    camera.updateProjectionMatrix();
    const sc = sol.shadow.camera;
    // pegada do viewport no espaço da luz (+ folga pro que está erguido); menor área = sombra mais nítida
    const sx = w * 0.48 + 80, sy = w * 0.07 + h * 0.47 + 90;
    sc.left = -sx; sc.right = sx; sc.top = sy; sc.bottom = -sy; sc.near = 100; sc.far = 6000;
    sc.updateProjectionMatrix();
  }

  function limpar() {
    if (!raiz) return;
    cena.remove(raiz);
    const tex = texturaPapel();
    raiz.traverse(o => {
      if (!o.isMesh && !o.isSprite) return;
      o.geometry?.dispose();
      for (const m of [].concat(o.material)) { if (m.map && m.map !== tex && !o.isSprite) m.map.dispose(); m.dispose(); }
    });
    raiz = null; itens = [];
  }

  const ret = el => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - W / 2, y: -(r.top + scrollY + r.height / 2), l: r.width, a: r.height, base: -(r.bottom + scrollY) };
  };

  function construir() {
    limpar();
    raiz = new THREE.Group();
    cena.add(raiz);
    const rnd = semente(42), num = () => Math.floor(rnd() * 1e5);

    const chao = criarChao(W, document.documentElement.scrollHeight, movel ? 125 : 165);
    raiz.add(chao);
    let respira = 1;
    itens.push({ atualizar: q => { respira = mistura(respira, 1 + Math.min(1.1, Math.abs(q.vel) / 1500), 0.08); chao.scale.z = respira; } });

    for (const el of $$('[data-relevo]')) {
      const r = ret(el), sec = secaoDe(el);
      const rel = criarRelevo({ largura: r.l, altura: r.a, azul: parseFloat(el.dataset.relevo) || 0.5, semente: num() });
      rel.grupo.position.set(r.x, r.base, 0);
      raiz.add(rel.grupo);
      itens.push({ atualizar: q => rel.atualizar(Math.min(sec.e, faixa(-r.base - q.y, 0, V * 0.5))) });
    }

    for (const el of $$('[data-papel="faixa"]')) {
      const r = ret(el), sec = secaoDe(el);
      const pecas = $$('[data-peca]', el), vitrine = $$('[data-produto]', el), envEl = el.querySelector('[data-papel="envelope"]');
      const eixo = r.l >= r.a * 1.3 ? 'x' : 'y';
      const rp = pecas.map(ret);
      const f = criarFaixa({ largura: r.l, altura: r.a, cortes: cortesDe(r, rp, eixo), eixo, semente: num() });
      f.posicionar(r.x, r.y, 5);
      raiz.add(f.grupo);
      const gemas = pecas.map((p, i) => {
        const g = criarGema(rp[i].l * 0.98, rp[i].a * 0.98, rnd);
        f.acoplar(g.grupo, rp[i].x - r.x, rp[i].y - r.y, 2);
        return { g, estado: (p._papel ??= { hover: 0, aberto: 0 }) };
      });
      const produtos = vitrine.map(p => {
        const q = ret(p), prod = criarProduto(p.dataset.produto, q.l, q.a, rnd);
        f.acoplar(prod.grupo, q.x - r.x, q.y - r.y, parseFloat(p.dataset.z || '6'));
        prod.grupo.rotation.z += parseFloat(p.dataset.giro || '0');
        return prod;
      });
      let env = null;
      if (envEl) {
        const q = ret(envEl);
        env = criarEnvelope(q.l, q.a);
        f.acoplar(env.grupo, q.x - r.x, q.y - r.y, 8);
        envEl._papel = env.estado;
      }
      itens.push({
        atualizar: q => {
          const m = f.atualizar(sec.e, sec.s);
          if (m <= 0.003) return;
          gemas.forEach(({ g, estado }, i) => g.atualizar(ritmoPeca(m, i, gemas.length), estado, q.dt));
          produtos.forEach((p, i) => p.atualizar(ritmoPeca(m, i, produtos.length)));
          env?.atualizar(faixa(m, 0.28, 1), q.dt);
        },
      });
    }

    const cartoes = $$('[data-papel="cartao"]');
    if (cartoes.length) {
      const rs = cartoes.map(ret);
      const cx = rs.reduce((s, r) => s + r.x, 0) / rs.length, cy = rs.reduce((s, r) => s + r.y, 0) / rs.length;
      cartoes.forEach((el, i) => {
        const r = rs[i], sec = secaoDe(el), c = criarCartao(r.l, r.a, rnd), grupo = new THREE.Group();
        grupo.add(c.grupo);
        raiz.add(grupo);
        const jEl = el.querySelector('[data-papel="joinha"]');
        let jo = null;
        if (jEl) {
          const rj = ret(jEl);
          jo = criarJoinha(Math.min(rj.l, rj.a));
          jo.grupo.position.set(rj.x - r.x, rj.y - r.y, 26);
          grupo.add(jo.grupo);
        }
        itens.push({
          atualizar: q => {
            const m = Math.min(sec.e, sec.s);
            grupo.visible = m > 0.003;
            if (!grupo.visible) return;
            const d = 1 - suave5(faixa(m, 0, 0.45)), ue = 1 - sec.e, us = 1 - sec.s;
            grupo.position.set(r.x + (cx - r.x) * d, r.y + (cy - r.y) * d - ue * ue * 160 + us * us * 160, 5 + i * 2 + d * (14 + i * 12));
            grupo.rotation.set(-ue * 0.4 + us * 0.4, 0, d * (i - (rs.length - 1) / 2) * 0.09);
            c.dobrar(faixa(m, 0.3, 0.72));
            jo?.atualizar(faixa(m, 0.62, 1), q.t);
          },
        });
      });
    }

    const palco = document.querySelector('[data-papel="celular"]');
    if (palco) {
      const r = ret(palco), sec = secaoDe(palco), secao = palco.closest('section');
      const cel = criarCelular({ altura: r.a * 0.86, logo: true, semente: 9, corFrente: '#ffffff' });
      const suporte = new THREE.Group(), fitaG = new THREE.Group();
      suporte.add(cel.grupo);
      raiz.add(suporte);
      const fita = criarFita({ raioX: cel.W * 1.02, raioZ: cel.W * 0.78, largura: cel.W * 0.22, voltas: 1.15, subida: cel.H * 0.14 });
      fitaG.add(fita.grupo);
      fitaG.position.set(0, -cel.H * 0.2, -cel.D / 2);
      fitaG.rotation.set(0.34, 0, -0.2);
      suporte.add(fitaG);
      const luz = new THREE.PointLight('#ffc57a', 1.6, cel.H * 2.4, 1.1);
      luz.position.set(cel.W * 0.7, -cel.H * 0.28, cel.W * 0.9);
      const aura = brilho('#ffd7a0', cel.H * 1.45, 0.3);
      aura.position.set(cel.W * 0.25, -cel.H * 0.08, -60);
      suporte.add(luz, aura);
      itens.push({
        atualizar: q => {
          const e = sec.e, s = sec.s, m = Math.min(e, s);
          suporte.visible = m > 0.003;
          if (!suporte.visible) return;
          const p = Math.min(1.4, q.y / V);
          cel.dobrar(suave(faixa(m, 0.04, 0.86)));
          suporte.position.set(r.x + (1 - s) * 60, r.y - (1 - s) * (1 - s) * 140 + Math.sin(q.t * 0.8) * 4, 70 + (1 - m) * 90);
          suporte.rotation.set(0.07 + p * 0.22 + (1 - m) * 0.45, -0.44 + p * 0.85 - (1 - e) * 1.1 + Math.sin(q.t * 0.45) * 0.035, -0.17 + (1 - m) * 0.35);
          fita.atualizar(suave(faixa(m, 0.22, 1)), 2.1 + q.t * 0.1 + p * 1.8);
          aura.material.opacity = 0.3 * m;
          luz.intensity = 1.6 * m;
        },
      });

      $$('[data-selo]', secao).forEach((el, i) => {
        const rs = ret(el), selo = criarSelo(rs.l / 2, el.dataset.selo, rnd), fase = rnd() * 6;
        raiz.add(selo.grupo);
        itens.push({
          atualizar: q => {
            const k = suave5(faixa(Math.min(sec.e, sec.s), 0.3 + i * 0.08, 0.72 + i * 0.08)), us = 1 - sec.s;
            selo.grupo.visible = k > 0.003;
            if (!selo.grupo.visible) return;
            selo.grupo.position.set(mistura(r.x, rs.x, 0.35 + 0.65 * k) + us * (rs.x - r.x) * 0.8, mistura(r.y, rs.y, 0.35 + 0.65 * k) + Math.sin(q.t * 0.9 + fase) * 5 + us * 90, 95 + (1 - k) * 70);
            selo.grupo.rotation.set(Math.sin(fase) * 0.22 + (1 - k) * 1.3, (1 - k) * PI * 0.9 + Math.sin(q.t * 0.6 + fase) * 0.13, Math.sin(fase * 2) * 0.16);
            selo.grupo.scale.setScalar(0.35 + 0.65 * k);
          },
        });
      });
    }

    for (const el of $$('[data-garca]')) {
      const rs = ret(el), sec = secaoDe(el), ga = criarGarca(rs.l * 0.62), g = new THREE.Group();
      const aura = brilho('#ffd49a', rs.l * 1.7, 0.4);
      aura.position.z = -40;
      g.add(ga.grupo, aura);
      ga.grupo.rotation.set(0.42, -0.78, 0.12);
      raiz.add(g);
      itens.push({
        atualizar: q => {
          const e = sec.e, s = sec.s, m = Math.min(e, s);
          g.visible = m > 0.003;
          if (!g.visible) return;
          const voo = 1 - s, chega = 1 - e;
          g.position.set(rs.x + voo * 300 + chega * 220, rs.y + voo * 240 + chega * 160 + Math.sin(q.t * 1.1) * 8, 130 + voo * 60);
          const bate = Math.sin(q.t * 2.4 + q.y * 0.012) * (0.22 + Math.min(0.45, Math.abs(q.vel) / 2200));
          ga.asas(mistura(1.42, 0.5 + bate, suave(faixa(m, 0.2, 0.85))));
          aura.material.opacity = 0.38 * m;
        },
      });
    }

    for (const el of $$('[data-passaro]')) {
      const rs = ret(el), sec = secaoDe(el), pa = criarPassaro(rs.l, el.dataset.passaro !== 'papel'), g = new THREE.Group();
      const dir = parseFloat(el.dataset.dir || '1'), z0 = parseFloat(el.dataset.z || '90'), fase = rnd() * 6;
      pa.grupo.rotation.order = 'ZXY';
      pa.grupo.rotation.x = parseFloat(el.dataset.inclina || '1.05');
      pa.grupo.rotation.z = (dir < 0 ? PI : 0) + parseFloat(el.dataset.giro || '0') * dir;
      g.add(pa.grupo);
      raiz.add(g);
      itens.push({
        atualizar: q => {
          const e = sec.e, s = sec.s, m = Math.min(e, s);
          g.visible = m > 0.003;
          if (!g.visible) return;
          const ue = 1 - e, us = 1 - s;
          g.position.set(rs.x - dir * ue * 340 + dir * us * 380, rs.y - ue * 120 + us * 220 + Math.sin(q.t * 1.3 + fase) * 6, z0);
          const bate = Math.sin(q.t * 3 + fase + q.y * 0.015) * (0.3 + Math.min(0.4, Math.abs(q.vel) / 2000));
          pa.asas(mistura(1.45, 0.25 + bate, suave(faixa(m, 0.15, 0.8))));
        },
      });
    }
  }

  function quadro(q) {
    const cy = -(q.y + V / 2);
    camera.position.set(0, cy, dist);
    camera.lookAt(0, cy, 0);
    sol.target.position.set(0, cy, 0);
    sol.position.copy(DIR_SOL).multiplyScalar(2600).add(sol.target.position);
    contra.target.position.set(0, cy, 0);
    contra.position.copy(DIR_CONTRA).multiplyScalar(2000).add(contra.target.position);
    for (const it of itens) it.atualizar(q);
    renderer.render(cena, camera);
  }

  const compilar = () => (renderer.compileAsync ? renderer.compileAsync(cena, camera) : Promise.resolve(renderer.compile(cena, camera)));

  return { renderer, redimensionar, construir, quadro, compilar };
}
// RNCWEB
