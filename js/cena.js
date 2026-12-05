// RNCWEB · celular em blocos: uma draw call pra milhares de peças, tudo animado no shader
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const LARGURA = 76, ALTURA = 160, RAIO = 11;
// tela, vidro e moldura na frente; traseira lá atrás. Ordem = índice da camada
const CAMADAS = { traseira: 0, bateria: 1, placa: 2, moldura: 3, tela: 4, vidro: 5 };
const AFASTAMENTO = [-50, -27, -12, 0, 24, 46];

function semente(s) {
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dentro(x, y, m = 0) {
  const hx = LARGURA / 2 - m, hy = ALTURA / 2 - m, r = Math.max(0, RAIO - m);
  const qx = Math.abs(x) - (hx - r), qy = Math.abs(y) - (hy - r);
  if (qx > r || qy > r) return false;
  if (qx > 0 && qy > 0) return qx * qx + qy * qy <= r * r;
  return true;
}

function montarBlocos(passo) {
  const rnd = semente(7);
  const b = { base: [], caos: [], cor: [], tam: [], emis: [], camada: [], rand: [], trilha: [] };
  const C = hex => new THREE.Color(hex);
  const cores = {
    traseira: C('#1b1410'), bateria: C('#2b1b12'), placa: C('#15110e'), chip: C('#0a0807'),
    moldura: C('#4a3729'), tela: C('#0d0908'), vidro: C('#f4efe8'), lente: C('#0c0a09'),
  };
  const add = (x, y, z, camada, cor, tam, emis = 0, trilha = 0) => {
    const r = rnd();
    const ang = rnd() * Math.PI * 2, el = Math.acos(2 * rnd() - 1), raio = 140 + rnd() * 160;
    b.base.push(x, y, z);
    b.caos.push(Math.sin(el) * Math.cos(ang) * raio, Math.cos(el) * raio * 0.8, Math.sin(el) * Math.sin(ang) * raio - 60);
    b.cor.push(cor.r, cor.g, cor.b);
    b.tam.push(tam[0], tam[1], tam[2]);
    b.emis.push(emis); b.camada.push(camada); b.rand.push(r); b.trilha.push(trilha);
  };
  const lado = passo * 0.84;
  const nx = Math.floor(LARGURA / passo), ny = Math.floor(ALTURA / passo);
  const x0 = -((nx - 1) * passo) / 2, y0 = -((ny - 1) * passo) / 2;
  // módulo de câmera no canto superior esquerdo da traseira
  const cam = { x: -LARGURA / 2 + 5, y: ALTURA / 2 - 5, l: 32 };
  const lentes = [[cam.x + 9, cam.y - 9], [cam.x + 9, cam.y - 23], [cam.x + 23, cam.y - 16]];

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x = x0 + i * passo, y = y0 + j * passo;
      if (!dentro(x, y)) continue;
      const borda = !dentro(x, y, passo * 1.05);

      add(x, y, -3.4, CAMADAS.traseira, cores.traseira, [lado, lado, 1.1], borda ? 0.12 : 0);
      const noModulo = x > cam.x && x < cam.x + cam.l && y < cam.y && y > cam.y - cam.l;
      if (noModulo) {
        const lente = lentes.find(([lx, ly]) => Math.hypot(x - lx, y - ly) < 6.2);
        const anel = lente && Math.hypot(x - lente[0], y - lente[1]) > 3.6;
        add(x, y, -5.6, CAMADAS.traseira, lente ? cores.lente : cores.traseira, [lado, lado, 2.4], anel ? 0.9 : lente ? 0.05 : 0.02);
      }

      if (borda) {
        for (const z of [-2.2, 0, 2.2]) add(x, y, z, CAMADAS.moldura, cores.moldura, [lado, lado, 2.1], 0.06 + (z === 0 ? 0.08 : 0));
        continue;
      }

      if (x > -27 && x < 27 && y > -70 && y < 6) {
        const faixa = (Math.abs(y + 32) < passo * 0.6) ? 0.35 : 0.04;
        add(x, y, -1.4, CAMADAS.bateria, cores.bateria, [lado, lado, 2.6], faixa);
      } else if (y > 12 && y < 74 && Math.abs(x) < 33 && !(noModulo && x < cam.x + cam.l - 2)) {
        const chip = (x > -18 && x < 4 && y > 34 && y < 56) || (x > 10 && x < 26 && y > 18 && y < 30);
        const trilha = !chip && ((i % 4 === 0) || (j % 5 === 0)) && rnd() > 0.25 ? 1 : 0;
        add(x, y, -1.6, CAMADAS.placa, chip ? cores.chip : cores.placa, [lado, lado, chip ? 2.4 : 1.1], trilha ? 0.16 : 0.02, trilha);
      }

      // tela: relógio grande, grade de apps e barra de status, tudo em emissão
      let brilho = 0.05;
      const yr = y / (ALTURA / 2);
      if (yr > 0.84 && Math.abs(x) < 26) brilho = 0.25;
      if (yr > 0.38 && yr < 0.64 && Math.abs(x) < 24) brilho = 0.42 + 0.12 * ((i + j) % 2);
      if (yr < 0.26 && yr > -0.7) {
        const ci = Math.floor((x + 30) / 15), cj = Math.floor((y + 112) / 15);
        const cx = -30 + ci * 15 + 7.5, cy = -112 + cj * 15 + 7.5;
        if (Math.abs(x - cx) < 5 && Math.abs(y - cy) < 5) brilho = 0.1 + 0.26 * semente(ci * 13 + cj * 7)();
      }
      if (yr < -0.84 && Math.abs(x) < 14) brilho = 0.3;
      add(x, y, 2.4, CAMADAS.tela, cores.tela, [lado, lado, 1], brilho);
      if ((i * 7 + j * 3) % 11 === 0) add(x, y, 3.9, CAMADAS.vidro, cores.vidro, [lado * 0.26, lado * 0.26, 0.3], 0.02);
    }
  }
  return b;
}

const vertice = /* glsl */`
attribute vec3 aBase; attribute vec3 aCaos; attribute vec3 aCor; attribute vec3 aTam;
attribute float aEmis; attribute float aCamada; attribute float aRand; attribute float aTrilha;
uniform float uTempo, uMontagem, uExplode; uniform float uOff[6];
varying vec3 vCor, vNormal, vLocal; varying float vEmis, vTrilha, vCamada, vRand;
void main() {
  float m = clamp(uMontagem * 1.7 - aRand * 0.7, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);
  vec3 p = mix(aCaos, aBase, m);
  float e = uExplode;
  p.z += uOff[int(aCamada + 0.5)] * e;
  float sopro = e * 1.4 + (1.0 - m) * 8.0;
  p += vec3(sin(uTempo * 0.9 + aRand * 31.0), cos(uTempo * 0.7 + aRand * 17.0), sin(uTempo * 0.6 + aRand * 11.0)) * sopro;
  vec3 local = position * aTam;
  float giro = (1.0 - m) * 6.2831 * aRand;
  float c = cos(giro), s = sin(giro);
  local.xy = mat2(c, -s, s, c) * local.xy;
  vec4 mv = modelViewMatrix * vec4(local + p, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vLocal = aBase; vCor = aCor; vEmis = aEmis; vTrilha = aTrilha; vCamada = aCamada; vRand = aRand;
  gl_Position = projectionMatrix * mv;
}`;

const fragmento = /* glsl */`
uniform float uTempo, uScan, uFoco, uBrilho;
uniform vec3 uBrasa, uBrasaClara;
varying vec3 vCor, vNormal, vLocal; varying float vEmis, vTrilha, vCamada, vRand;
void main() {
  vec3 n = normalize(vNormal);
  float luz = max(dot(n, normalize(vec3(0.35, 0.75, 0.6))), 0.0) * 0.85 + 0.18;
  float aro = pow(1.0 - max(n.z, 0.0), 3.0);
  vec3 cor = vCor * luz + vCor * aro * 0.7;
  float em = vEmis;
  float faixa = exp(-pow((vLocal.y - uScan) / 3.5, 2.0));
  em += faixa * 2.2;
  float pulso = 0.5 + 0.5 * sin(vLocal.y * 0.22 + vLocal.x * 0.08 - uTempo * 5.0 + vRand * 2.0);
  em += vTrilha * uFoco * (0.5 + 2.4 * pow(pulso, 8.0));
  float ePlaca = 1.0 - step(0.5, abs(vCamada - 2.0));
  float apaga = 1.0 - uFoco * 0.82 * (1.0 - ePlaca);
  vec3 corEm = mix(uBrasa, uBrasaClara, clamp(em - 0.9, 0.0, 1.0));
  gl_FragColor = vec4((cor + corEm * em) * apaga * uBrilho, 1.0);
}`;

function criarFaiscas(n) {
  const rnd = semente(21);
  const g = new THREE.BufferGeometry();
  const sem = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) sem.set([rnd(), rnd(), rnd(), rnd() < 0.3 ? 1 : 0], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSem', new THREE.BufferAttribute(sem, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTempo: { value: 0 }, uFoco: { value: 0 }, uEscala: { value: 1 }, uCor: { value: new THREE.Color('#ff7a35') } },
    vertexShader: /* glsl */`
      attribute vec4 aSem; uniform float uTempo, uFoco, uEscala; varying float vA;
      void main() {
        vec3 p;
        if (aSem.w < 0.5) {
          float t = fract(aSem.y + uTempo * (0.02 + aSem.z * 0.03));
          p = vec3((aSem.x - 0.5) * 420.0 + sin(uTempo * 0.4 + aSem.z * 20.0) * 12.0, t * 320.0 - 160.0, (aSem.z - 0.5) * 220.0 - 40.0);
          vA = sin(t * 3.1416) * (0.25 + aSem.x * 0.4);
        } else {
          float t = fract(uTempo * (0.6 + aSem.z) + aSem.x);
          float a = aSem.y * 6.2831;
          p = vec3(-6.0 + cos(a) * t * 60.0, 44.0 + sin(a) * t * 40.0 - t * t * 30.0, -1.6 + (aSem.z - 0.5) * 20.0 * t);
          vA = (1.0 - t) * uFoco * 1.6;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (aSem.w < 0.5 ? 2.2 : 3.2) * uEscala * (300.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCor; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(uCor * (1.0 - d * 2.0) * vA * 2.0, 1.0);
      }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

function criarAneis() {
  const grupo = new THREE.Group();
  [120, 150, 186].forEach((r, i) => {
    const pts = [];
    for (let k = 0; k <= 160; k++) { const a = (k / 160) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color('#ff5b1f'), transparent: true, opacity: 0.18 - i * 0.04 }));
    linha.rotation.x = 1.25 + i * 0.08;
    grupo.add(linha);
  });
  grupo.position.z = -40;
  return grupo;
}

export function criarCena(canvas, { movel }) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: !movel, powerPreference: 'high-performance' });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, movel ? 1.5 : 2));
  renderizador.toneMapping = THREE.ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.05;
  renderizador.setClearColor(0x070605, 1);

  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(0x070605, 260, 520);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 1200);
  camera.position.set(0, 0, 300);

  const b = montarBlocos(movel ? 3 : 2.2);
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = caixa.index;
  geo.setAttribute('position', caixa.getAttribute('position'));
  geo.setAttribute('normal', caixa.getAttribute('normal'));
  const attr = (nome, dados, tam) => geo.setAttribute(nome, new THREE.InstancedBufferAttribute(new Float32Array(dados), tam));
  attr('aBase', b.base, 3); attr('aCaos', b.caos, 3); attr('aCor', b.cor, 3); attr('aTam', b.tam, 3);
  attr('aEmis', b.emis, 1); attr('aCamada', b.camada, 1); attr('aRand', b.rand, 1); attr('aTrilha', b.trilha, 1);
  geo.instanceCount = b.rand.length;

  const uniformes = {
    uTempo: { value: 0 }, uMontagem: { value: 0 }, uExplode: { value: 0 }, uScan: { value: 300 }, uFoco: { value: 0 }, uBrilho: { value: 1 },
    uOff: { value: AFASTAMENTO }, uBrasa: { value: new THREE.Color('#ff5b1f') }, uBrasaClara: { value: new THREE.Color('#ffb36b') },
  };
  const material = new THREE.ShaderMaterial({ uniforms: uniformes, vertexShader: vertice, fragmentShader: fragmento });
  const celular = new THREE.Mesh(geo, material);
  celular.frustumCulled = false;

  const pivo = new THREE.Group();
  pivo.add(celular);
  cena.add(pivo);
  const faiscas = criarFaiscas(movel ? 420 : 1100);
  pivo.add(faiscas);
  const aneis = criarAneis();
  cena.add(aneis);

  const compositor = new EffectComposer(renderizador);
  compositor.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), movel ? 0.7 : 0.85, 0.5, 0.68);
  compositor.addPass(bloom);
  compositor.addPass(new OutputPass());

  // estado suavizado: o scroll manda o alvo, aqui só persegue com amortecimento
  const atual = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, escala: 1, explode: 0, scan: 300, foco: 0, brilho: 1, giro: 1 };
  let anguloLivre = 0, mouseX = 0, mouseY = 0, tempo = 0;

  function redimensionar() {
    const w = window.innerWidth, h = window.innerHeight;
    renderizador.setSize(w, h, false);
    compositor.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    faiscas.material.uniforms.uEscala.value = renderizador.getPixelRatio() * Math.min(1, h / 900);
  }

  function apontar(nx, ny) { mouseX = nx; mouseY = ny; }

  function quadro(dt, alvo, montagem) {
    tempo += dt;
    const k = 1 - Math.pow(0.0015, dt);
    for (const c in atual) if (alvo[c] !== undefined) atual[c] += (alvo[c] - atual[c]) * k;
    anguloLivre += dt * 0.32 * atual.giro;
    // sem giro, volta pro múltiplo de 2π mais próximo pra encarar a câmera
    if (atual.giro < 0.5) anguloLivre += (Math.round(anguloLivre / (Math.PI * 2)) * Math.PI * 2 - anguloLivre) * k * (1 - atual.giro * 2);
    pivo.position.set(atual.x, atual.y, atual.z);
    pivo.rotation.set(atual.rx + mouseY * 0.12, atual.ry + anguloLivre + mouseX * 0.22, atual.rz);
    pivo.scale.setScalar(atual.escala);
    uniformes.uTempo.value = tempo;
    uniformes.uMontagem.value = montagem;
    uniformes.uExplode.value = atual.explode;
    uniformes.uScan.value = atual.scan;
    uniformes.uFoco.value = atual.foco;
    uniformes.uBrilho.value = atual.brilho;
    faiscas.material.uniforms.uTempo.value = tempo;
    faiscas.material.uniforms.uFoco.value = atual.foco;
    aneis.rotation.z = tempo * 0.05;
    aneis.position.x = atual.x * 0.6;
    compositor.render(dt);
  }

  redimensionar();
  return { quadro, redimensionar, apontar, totalBlocos: geo.instanceCount };
}
