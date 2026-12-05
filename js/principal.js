import { criarCena } from './cena.js';

const CONFIG = {
  whatsapp: '5500000000000',
  saudacao: 'Olá! Vim pelo site da RNCWEB e quero um orçamento.',
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const raiz = document.documentElement;
raiz.classList.add('js');

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ehMovel = () => innerWidth <= 760;
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = t => t * t * (3 - 2 * t);
const mistura = (a, b, t) => a + (b - a) * t;

const linkWhats = texto => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;

// quadros-chave da cena por "pos" contínuo: 0 hero · 1..5 jornada (4 capítulos) · 6 resto
function quadrosChave(movel, meiaLargura) {
  const lado = movel ? 0 : meiaLargura * 0.52;
  // no celular o aparelho sobe e encolhe pra não brigar com os cards de texto
  const y = movel ? 34 : 0;
  const e = movel ? 0.52 : 0.82;
  const brilhoHero = movel ? 0.45 : 1;
  const yPlaca = y - 38 * e * (movel ? 1 : 1.3);
  return [
    { p: 0, x: movel ? 0 : meiaLargura * 0.4, y: movel ? 40 : 0, z: 0, rx: 0.12, ry: -0.35, rz: 0.04, escala: e, explode: 0, scan: 300, foco: 0, brilho: brilhoHero, giro: 1 },
    { p: 1, x: lado * 0.9, y, z: 0, rx: 0.05, ry: 0, rz: 0, escala: e * 1.02, explode: 0, scan: 110, foco: 0, brilho: 1, giro: 0 },
    { p: 1.85, x: lado * 0.9, y, z: 0, rx: 0.05, ry: 0, rz: 0, escala: e * 1.02, explode: 0, scan: -110, foco: 0, brilho: 1, giro: 0 },
    { p: 2.15, x: lado * 0.85, y, z: 0, rx: 0.12, ry: -0.75, rz: 0.02, escala: e * 0.95, explode: 0.3, scan: -300, foco: 0, brilho: 1, giro: 0 },
    { p: 2.85, x: lado * 0.8, y, z: 0, rx: 0.2, ry: -1.05, rz: 0.05, escala: e * 0.9, explode: 1, scan: -300, foco: 0, brilho: 1, giro: 0 },
    { p: 3.2, x: lado * 0.85, y: yPlaca, z: 0, rx: 0.1, ry: -0.3, rz: 0, escala: e * 1.3, explode: 0.75, scan: -300, foco: 1, brilho: 1, giro: 0 },
    { p: 3.85, x: lado * 0.85, y: yPlaca, z: 0, rx: 0.1, ry: -0.18, rz: 0, escala: e * 1.3, explode: 0.75, scan: -300, foco: 1, brilho: 1, giro: 0 },
    { p: 4.3, x: lado * 0.9, y, z: 0, rx: 0.06, ry: 0, rz: 0, escala: e, explode: 0, scan: -300, foco: 0, brilho: 1.35, giro: 0 },
    { p: 5, x: lado * 0.9, y, z: 0, rx: 0.1, ry: 0, rz: 0, escala: e, explode: 0, scan: -300, foco: 0, brilho: 1.15, giro: 0.6 },
    { p: 6, x: movel ? 0 : meiaLargura * 0.55, y: movel ? 10 : -10, z: -60, rx: 0.2, ry: 0.4, rz: 0.08, escala: e * 0.9, explode: 0.12, scan: -300, foco: 0, brilho: 0.32, giro: 1 },
  ];
}

function amostrar(quadros, pos) {
  if (pos <= quadros[0].p) return { ...quadros[0] };
  for (let i = 1; i < quadros.length; i++) {
    const b = quadros[i];
    if (pos <= b.p) {
      const a = quadros[i - 1], t = suave((pos - a.p) / (b.p - a.p));
      const r = {};
      for (const c in b) r[c] = mistura(a[c], b[c], t);
      return r;
    }
  }
  return { ...quadros[quadros.length - 1] };
}

const jornada = $('#jornada');
const capitulos = $$('.capitulo');
const medidas = { inicioJornada: 0, fimJornada: 1 };
function medir() {
  medidas.inicioJornada = jornada.getBoundingClientRect().top + scrollY;
  medidas.fimJornada = medidas.inicioJornada + jornada.offsetHeight - innerHeight;
}

function posicaoScroll() {
  const y = scrollY, { inicioJornada: a, fimJornada: b } = medidas;
  if (y < a) return limitar(y / Math.max(1, a));
  if (y < b) return 1 + 4 * (y - a) / (b - a);
  return 5 + limitar((y - b) / innerHeight);
}

const trilho = $('#trilho'), trilhoNum = $('#trilho-num'), trilhoProg = $('#trilho-progresso');
const hudScan = $('#hud-scan b'), hudCamadas = $('#hud-camadas b');
let capituloAtivo = -1, ultimaPos = -1;

function atualizarCapitulos(pos) {
  if (Math.abs(pos - ultimaPos) < 0.0005) return;
  ultimaPos = pos;
  const local = pos - 1;
  capitulos.forEach((el, i) => {
    const d = local - i - 0.5;
    const a = limitar(1 - (Math.abs(d) - 0.28) / 0.2);
    el.style.opacity = a.toFixed(3);
    el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${(d * -60).toFixed(1)}px, 0)`;
  });
  trilho.classList.toggle('visivel', pos > 0.92 && pos < 5.08);
  const ativo = Math.min(3, Math.max(0, Math.floor(local)));
  if (ativo !== capituloAtivo) { capituloAtivo = ativo; trilhoNum.textContent = String(ativo + 1).padStart(2, '0'); }
  trilhoProg.style.transform = `scaleY(${limitar(local / 4).toFixed(3)})`;
  hudScan.textContent = String(Math.round(limitar((pos - 1) / 0.85) * 100)).padStart(3, '0') + '%';
  hudCamadas.textContent = pos > 1.9 && pos < 4.2 ? `${String(Math.round(1 + limitar((pos - 2) / 0.8) * 5)).padStart(2, '0')}/06` : '06';
}

const topo = $('#topo'), menu = $('#menu'), hamburguer = $('#hamburguer');
const flutuante = $('.flutuante');
const linksMenu = $$('#menu a[href^="#"]');
const secoesMenu = linksMenu.map(a => $(a.getAttribute('href'))).filter(Boolean);

function alternarMenu(abrir = !menu.classList.contains('aberto')) {
  menu.classList.toggle('aberto', abrir);
  hamburguer.setAttribute('aria-expanded', String(abrir));
  topo.classList.toggle('menu-aberto', abrir);
  document.body.style.overflow = abrir ? 'hidden' : '';
}
hamburguer.addEventListener('click', () => alternarMenu());
menu.addEventListener('click', e => { if (e.target.closest('a')) alternarMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('aberto')) alternarMenu(false); });

function atualizarTopo() {
  topo.classList.toggle('rolado', scrollY > 40);
  flutuante?.classList.toggle('visivel', scrollY > innerHeight * 0.8);
  const meio = innerHeight * 0.4;
  let atual = null;
  for (const s of secoesMenu) if (s.getBoundingClientRect().top < meio) atual = s;
  linksMenu.forEach(a => a.classList.toggle('ativo', !!atual && a.getAttribute('href') === '#' + atual.id));
}

$$('[data-whatsapp-rapido]').forEach(a => {
  a.href = linkWhats(CONFIG.saudacao);
  a.target = '_blank';
  a.rel = 'noopener';
});

const form = $('#formulario'), aviso = $('#formulario-aviso');
form?.addEventListener('submit', e => {
  e.preventDefault();
  let primeiroErro = null;
  for (const campo of form.elements) {
    if (!campo.name) continue;
    let ok = campo.value.trim().length > 0;
    if (campo.name === 'whatsapp') ok = campo.value.replace(/\D/g, '').length >= 10;
    campo.closest('.campo')?.classList.toggle('erro', !ok);
    if (!ok && !primeiroErro) primeiroErro = campo;
  }
  if (primeiroErro) {
    aviso.textContent = 'Confere os campos marcados, por favor.';
    primeiroErro.focus();
    return;
  }
  const d = Object.fromEntries(new FormData(form));
  const texto = `${CONFIG.saudacao}\n\n*Nome:* ${d.nome}\n*WhatsApp:* ${d.whatsapp}\n*Aparelho:* ${d.aparelho}\n*Problema:* ${d.problema}`;
  aviso.textContent = 'Abrindo o WhatsApp…';
  window.open(linkWhats(texto), '_blank', 'noopener');
  form.reset();
});
form?.addEventListener('input', e => e.target.closest('.campo')?.classList.remove('erro'));

const campoWhats = form?.elements.whatsapp;
campoWhats?.addEventListener('input', () => {
  const n = campoWhats.value.replace(/\D/g, '').slice(0, 11);
  campoWhats.value = n.length > 6 ? `(${n.slice(0, 2)}) ${n.slice(2, n.length - 4)}-${n.slice(-4)}` : n.length > 2 ? `(${n.slice(0, 2)}) ${n.slice(2)}` : n;
});

$$('.servico').forEach(card => card.addEventListener('pointermove', e => {
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
}));

function animarConteudo() {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || semMovimento) {
    $$('.revelar').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  gsap.from('.hero-titulo .linha > span', { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.09, delay: 0.25 });
  gsap.from(['.hero .rotulo', '.hero-texto', '.hero-acoes', '.hero-selos', '.rolar'], { y: 26, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.55 });

  ScrollTrigger.batch('.revelar', {
    start: 'top 88%',
    once: true,
    onEnter: lote => gsap.to(lote, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08 }),
  });

  $$('.secao:not(.hero) .titulo').forEach(t => gsap.from(t, {
    y: 50, opacity: 0, duration: 1.1, ease: 'expo.out',
    scrollTrigger: { trigger: t, start: 'top 85%' },
  }));

  const linha = $('#etapas-progresso');
  if (linha) gsap.fromTo(linha, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#etapas', start: 'top 75%', end: 'bottom 55%', scrub: true } });

  const faixa = $('#faixa');
  if (faixa) gsap.fromTo(faixa, { xPercent: 0 }, { xPercent: -35, ease: 'none', scrollTrigger: { trigger: faixa, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });

  addEventListener('load', () => ScrollTrigger.refresh());
}

const carregador = $('#carregador'), carregadorNum = $('#carregador-num');
let progressoFalso = 0;
const contador = setInterval(() => {
  progressoFalso = Math.min(92, progressoFalso + (100 - progressoFalso) * 0.08);
  carregadorNum.textContent = String(Math.round(progressoFalso)).padStart(3, '0');
}, 50);

function liberar() {
  clearInterval(contador);
  carregadorNum.textContent = '100';
  setTimeout(() => { carregador.classList.add('saiu'); animarConteudo(); }, 260);
}

function suportaWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

let cena = null;
let quadros = [];
const montagem = { valor: semMovimento ? 1 : 0, inicio: 0 };

function recalcular() {
  medir();
  const alturaVisivel = 2 * 300 * Math.tan(16 * Math.PI / 180);
  quadros = quadrosChave(ehMovel(), (alturaVisivel * innerWidth / innerHeight) / 2);
  cena?.redimensionar();
  ultimaPos = -1;
}

if (suportaWebGL()) {
  try {
    cena = criarCena($('#cena'), { movel: ehMovel() || navigator.hardwareConcurrency <= 4 });
  } catch (erro) {
    console.warn('Cena 3D indisponível:', erro);
  }
}
if (!cena) raiz.classList.add('sem-3d');
recalcular();

let ultimo = performance.now(), visivel = true;
document.addEventListener('visibilitychange', () => { visivel = !document.hidden; ultimo = performance.now(); });

function laco(agora) {
  requestAnimationFrame(laco);
  const dt = Math.min(0.05, (agora - ultimo) / 1000);
  ultimo = agora;
  const pos = posicaoScroll();
  atualizarCapitulos(pos);
  if (!cena || !visivel) return;
  if (!montagem.inicio) montagem.inicio = agora;
  if (!semMovimento) montagem.valor = limitar((agora - montagem.inicio) / 2600);
  cena.quadro(dt, amostrar(quadros, pos), suave(montagem.valor));
}

addEventListener('scroll', atualizarTopo, { passive: true });
addEventListener('resize', () => { recalcular(); atualizarTopo(); });
if (!semMovimento) addEventListener('pointermove', e => cena?.apontar(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

atualizarTopo();
requestAnimationFrame(t => { ultimo = t; laco(t); });
// dá um respiro pro primeiro quadro compilar os shaders antes de tirar o carregador
requestAnimationFrame(() => requestAnimationFrame(liberar));

// RNCWEB
