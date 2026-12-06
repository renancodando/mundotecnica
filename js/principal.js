// principal: a rolagem monta e desmonta o papel; menus e folhas também dobram
const CONFIG = {
  whatsapp: '5500000000000',
  saudacao: 'Olá! Vim pelo site da RNCWEB e quero um orçamento.',
};

const raiz = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const faixa = (v, a, b) => limitar((v - a) / (b - a));
const alternar = (el, classe, v) => { if (el.classList.contains(classe) !== v) el.classList.toggle(classe, v); };
const linkWhats = t => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const movel = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const carregando = raiz.classList.contains('carregando');
let estatico = !raiz.classList.contains('com-3d') || reduzido;

const estado = { abertura: carregando ? 0 : 1 };
const topo = $('#topo');
let W = raiz.clientWidth, V = innerHeight, maxY = 0, mundo = null, renderizar = false;

// ---------- seções: e = quanto já entrou, s = quanto ainda não saiu ----------
const secoes = $$('[data-secao]').map(el => {
  el._m = { e: estado.abertura, s: 1 };
  return { el, topo: 0, altura: 0, entra: V * .62, sai: parseFloat(el.dataset.sai || '.42'), e: estado.abertura, s: 1, ce: -1, cs: -1 };
});

function medir() {
  V = innerHeight; W = raiz.clientWidth;
  raiz.style.setProperty('--dist', `${(V / 2 / Math.tan(Math.PI / 15)).toFixed(1)}px`);
  maxY = Math.max(0, raiz.scrollHeight - V);
  for (const c of secoes) {
    const r = c.el.getBoundingClientRect();
    c.topo = r.top + scrollY; c.altura = r.height;
    // a última seção nunca sobe até 38% da tela, então ela monta no curso que de fato existe
    c.entra = Math.max(80, Math.min(V * .62, V - (c.topo - maxY)));
  }
}

const mudou = (atual, antes) => atual !== antes && (Math.abs(atual - antes) > 3e-4 || atual % 1 === 0);
function atualizarSecoes(y, dt) {
  if (estatico) return;
  const f = 1 - Math.exp(-dt * 7.5);
  for (const c of secoes) {
    const t = c.topo - y, ae = Math.min(faixa(V - t, 0, c.entra), estado.abertura), as = faixa(t + c.altura, 0, V * c.sai);
    c.e = Math.abs(ae - c.e) < 2e-4 ? ae : c.e + (ae - c.e) * f;
    c.s = Math.abs(as - c.s) < 2e-4 ? as : c.s + (as - c.s) * f;
    c.el._m.e = c.e; c.el._m.s = c.s;
    if (!mudou(c.e, c.ce) && !mudou(c.s, c.cs)) continue;
    c.ce = c.e; c.cs = c.s;
    const st = c.el.style;
    st.setProperty('--e', c.e.toFixed(4));
    st.setProperty('--s', c.s.toFixed(4));
    st.setProperty('--m', Math.min(c.e, c.s).toFixed(4));
  }
}

// ---------- rolagem suave na roda (o canvas fixo precisa andar junto com o DOM) ----------
const carregandoAgora = () => raiz.classList.contains('carregando');
const rolagem = { alvo: scrollY, atual: scrollY, ativa: false, ritmo: 9 };
addEventListener('wheel', ev => {
  if (estatico || ev.ctrlKey || carregandoAgora() || $('dialog[open]')) return;
  ev.preventDefault();
  const passo = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? V * .9 : 1;
  if (!rolagem.ativa) rolagem.atual = rolagem.alvo = scrollY;
  rolagem.alvo = limitar(rolagem.alvo + ev.deltaY * passo, 0, maxY);
  rolagem.ritmo = 9;
  rolagem.ativa = true;
}, { passive: false });
for (const tipo of ['touchstart', 'keydown', 'pointerdown']) addEventListener(tipo, () => { rolagem.ativa = false; }, { passive: true });

function rolarPara(el) {
  const alvo = el.closest('[data-secao]') ?? el, r = alvo.getBoundingClientRect();
  const y = limitar(alvo.id === 'inicio' ? 0 : r.top + scrollY - Math.max(topo.offsetHeight + 12, (V - r.height) / 2), 0, maxY);
  if (estatico) { scrollTo({ top: y, behavior: reduzido ? 'auto' : 'smooth' }); return; }
  rolagem.atual = scrollY; rolagem.alvo = y; rolagem.ritmo = 4.2; rolagem.ativa = true;
}

// ---------- topo: tira de papel que aparece, dobra pra cima descendo e volta subindo ----------
let acumulado = 0, yTopo = 0;
function atualizarTopo(y) {
  const dy = y - yTopo;
  yTopo = y;
  if (dy > 0) acumulado = Math.max(0, acumulado) + dy;
  else if (dy < 0) acumulado = Math.min(0, acumulado) + dy;
  alternar(topo, 'topo--papel', y > 24);
  if (acumulado > 90 && y > V * .7) alternar(topo, 'topo--dobrado', true);
  else if (acumulado < -30 || y <= V * .7) alternar(topo, 'topo--dobrado', false);
}

const trilho = $('.trilho'), trilhoNum = $('.trilho-num');
let pTrilho = -1;
function atualizarTrilho(y) {
  const p = maxY > 0 ? limitar(y / maxY) : 0;
  if (Math.abs(p - pTrilho) < 1e-3) return;
  pTrilho = p;
  trilho.style.setProperty('--p', p.toFixed(4));
  trilhoNum.textContent = `${Math.round(p * 100)}%`;
}

// ---------- menu: aba de papel que dobra e desliza até o item ativo ----------
function criarMenu() {
  const menuEl = $('#menu'), lista = $('.menu-lista', menuEl), links = $$('a', lista);
  links.forEach((a, i) => a.parentElement.style.setProperty('--i', i));
  const aba = document.createElement('div'), papel = document.createElement('div'), copia = lista.cloneNode(true);
  aba.className = 'menu-aba'; papel.className = 'menu-aba-papel'; aba.setAttribute('aria-hidden', 'true');
  for (const a of $$('a', copia)) { a.removeAttribute('href'); a.tabIndex = -1; }
  papel.append(copia); aba.append(papel); menuEl.append(aba);
  const alvos = links.map(a => $(a.hash)), grupos = alvos.map(el => el.closest('[data-secao]') ?? el);
  const preferido = new Map(), caixa = { t: 0, r: 0, b: 0, l: 0 };
  let atual = null, ofs = [];
  const desenhar = () => { papel.style.clipPath = `inset(${caixa.t}px ${caixa.r}px ${caixa.b}px ${caixa.l}px round 999px)`; };

  function mover(a, ja = false) {
    if (!a || (a === atual && !ja)) return;
    const anterior = atual;
    atual = a;
    for (const l of links) l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
    const m = menuEl.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (!m.width) return;
    const alvo = { t: r.top - m.top, l: r.left - m.left, r: m.right - r.right, b: m.bottom - r.bottom }, g = window.gsap;
    g?.killTweensOf(caixa);
    if (ja || !g || reduzido || !anterior) { Object.assign(caixa, alvo); desenhar(); return; }
    const dir = links.indexOf(a) > links.indexOf(anterior), frente = dir ? 'r' : 'l', tras = dir ? 'l' : 'r';
    g.to(caixa, { [frente]: alvo[frente], t: alvo.t, b: alvo.b, duration: .36, ease: 'power3.out', onUpdate: desenhar });
    g.to(caixa, { [tras]: alvo[tras], duration: .52, delay: .08, ease: 'power3.inOut', onUpdate: desenhar });
    g.fromTo(papel, { '--dobra': 0 }, { '--dobra': 1, duration: .26, ease: 'sine.inOut', yoyo: true, repeat: 1 });
  }

  return {
    medir() { ofs = alvos.map(el => el.getBoundingClientRect().top + scrollY); mover(atual ?? links[0], true); },
    atualizar(y) {
      if (y >= maxY - 2 && maxY > 0) return mover(links[links.length - 1]);
      let grupo = grupos[0];
      ofs.forEach((o, i) => { if (o <= y + V * .38) grupo = grupos[i]; });
      mover(preferido.get(grupo) ?? links[grupos.indexOf(grupo)]);
    },
    preferir(a) { const i = links.indexOf(a); if (i >= 0) preferido.set(grupos[i], a); },
  };
}

// ---------- peças: hover levanta, clique desdobra o detalhe ----------
function criarPecas() {
  const det = $('#detalhe'), titulo = $('.detalhe-titulo', det), texto = $('.detalhe-texto', det), pedir = $('[data-abrir]', det);
  let aberta = null, fechada = null, quando = 0, yAbriu = 0;

  function posicionar(p) {
    const r = p.getBoundingClientRect(), dw = det.offsetWidth, dh = det.offsetHeight;
    const x = limitar(r.left + r.width / 2 - dw / 2, 12, innerWidth - dw - 12);
    let y = r.bottom + 12, acima = false;
    if (y + dh > innerHeight - 12) { y = Math.max(12, r.top - dh - 12); acima = true; }
    det.style.left = `${x}px`; det.style.top = `${y}px`;
    det.style.setProperty('--seta', `${limitar(r.left + r.width / 2 - x, 18, dw - 18)}px`);
    det.classList.toggle('acima', acima);
    window.gsap?.fromTo(det, { rotationX: acima ? 92 : -92, opacity: 0, transformPerspective: 700, transformOrigin: acima ? '50% 100%' : '50% 0%' },
      { rotationX: 0, opacity: 1, duration: reduzido ? .01 : .62, ease: 'back.out(1.5)' });
  }

  function abrir(p) {
    if (!det.showPopover) return;
    if (det.matches(':popover-open')) det.hidePopover();
    titulo.textContent = $('.peca-nome', p)?.textContent ?? '';
    texto.textContent = p.dataset.detalhe ?? '';
    pedir.hidden = !p.dataset.servico;
    pedir.dataset.servico = p.dataset.servico ?? '';
    det.showPopover();
    posicionar(p);
    aberta = p; yAbriu = scrollY;
    p._papel.aberto = 1;
    p.classList.add('aberta');
  }

  det.addEventListener('beforetoggle', ev => {
    if (ev.newState !== 'closed' || !aberta) return;
    aberta._papel.aberto = 0;
    aberta.classList.remove('aberta');
    fechada = aberta; quando = performance.now(); aberta = null;
  });

  for (const p of $$('[data-peca]')) {
    const est = (p._papel ??= { hover: 0, aberto: 0 });
    const liga = v => () => { est.hover = v; };
    p.addEventListener('pointerenter', liga(1)); p.addEventListener('pointerleave', liga(0));
    p.addEventListener('focus', liga(1)); p.addEventListener('blur', liga(0));
    p.addEventListener('click', () => {
      if (aberta === p) return det.hidePopover();
      if (fechada === p && performance.now() - quando < 350) return;
      abrir(p);
    });
  }
  return {
    fechar() { if (aberta) det.hidePopover(); },
    atualizar(y) { if (aberta && Math.abs(y - yAbriu) > 80) det.hidePopover(); },
  };
}

// ---------- folhas: diálogo que chega dobrado em três e abre como carta ----------
function dobrarFolha(d, abrir) {
  const g = window.gsap, papel = $('.folha-papel', d);
  if (!g || reduzido) return Promise.resolve();
  g.killTweensOf(d);
  const t = papel.offsetHeight / 3;
  const abas = ['cima', 'baixo'].map(n => {
    let el = $(`.folha-aba--${n}`, d);
    if (!el) { el = document.createElement('i'); el.className = `folha-aba folha-aba--${n}`; d.append(el); }
    el.style.top = `${t}px`; el.style.height = `${t}px`;
    return el;
  });
  const p = abrir ? { a: 0, b: 0 } : { a: 1, b: 1 };
  const desenhar = () => {
    const ta = p.a * Math.PI, tb = p.b * Math.PI;
    abas[0].style.transform = `rotateX(${ta}rad)`;
    abas[1].style.transform = `rotateX(${-tb}rad)`;
    abas[0].style.filter = `brightness(${.7 + .3 * Math.abs(Math.cos(ta))})`;
    abas[1].style.filter = `brightness(${.7 + .3 * Math.abs(Math.cos(tb))})`;
    const cima = ta > Math.PI / 2 ? t * (1 + Math.cos(ta)) : t, baixo = tb > Math.PI / 2 ? t * (1 + Math.cos(tb)) : t;
    papel.style.clipPath = `inset(${cima}px 0 ${baixo}px 0 round 4px)`;
  };
  desenhar();
  return new Promise(resolver => {
    const fim = () => {
      abas.forEach(el => el.remove());
      papel.style.clipPath = '';
      if (!abrir) g.set(d, { clearProps: 'all' });
      resolver();
    };
    const tl = g.timeline({ onComplete: fim });
    if (abrir) {
      tl.fromTo(d, { y: 60, rotationX: -18, scale: .9, opacity: 0, transformPerspective: 1400 }, { y: 0, rotationX: 0, scale: 1, opacity: 1, duration: .5, ease: 'power3.out' }, 0)
        .to(p, { a: 1, duration: .6, ease: 'power2.inOut', onUpdate: desenhar }, .2)
        .to(p, { b: 1, duration: .6, ease: 'power2.inOut', onUpdate: desenhar }, .52);
    } else {
      tl.to(p, { b: 0, duration: .42, ease: 'power2.inOut', onUpdate: desenhar }, 0)
        .to(p, { a: 0, duration: .42, ease: 'power2.inOut', onUpdate: desenhar }, .22)
        .to(d, { y: 70, rotationX: 16, scale: .9, opacity: 0, duration: .34, ease: 'power2.in' }, .54);
    }
  });
}

function abrirFolha(d) {
  if (d.open) return;
  raiz.classList.add('folha-aberta');
  d.showModal();
  dobrarFolha(d, true);
}

function fecharFolha(d) {
  if (!d?.open || d._fechando) return;
  d._fechando = true;
  d.classList.add('fechando');
  dobrarFolha(d, false).then(() => {
    d.close();
    d.classList.remove('fechando');
    d._fechando = false;
    if (!$('dialog[open]')) raiz.classList.remove('folha-aberta');
  });
}

function avisar(texto) {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.add('visivel');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('visivel'), 3400);
}

function iniciarFormulario() {
  const f = $('#formulario'), tel = $('input[name="telefone"]', f);
  tel.addEventListener('input', () => {
    const d = tel.value.replace(/\D/g, '').slice(0, 11);
    tel.value = d.length > 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
      : d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
      : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d.length ? `(${d}` : '';
  });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    if (!f.reportValidity()) return;
    const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v).trim()]));
    const texto = [CONFIG.saudacao, '', `*Nome:* ${d.nome}`, d.telefone && `*WhatsApp:* ${d.telefone}`, `*Aparelho:* ${d.aparelho}`, `*Serviço:* ${d.servico}`, d.mensagem && `*O que aconteceu:* ${d.mensagem}`]
      .filter(l => typeof l === 'string').join('\n');
    window.open(linkWhats(texto), '_blank', 'noopener');
    avisar('Abrindo o WhatsApp com o seu pedido…');
    fecharFolha(f.closest('dialog'));
    const env = $('[data-papel="envelope"]')?._papel;
    if (env) { env.fechar = 1; setTimeout(() => { env.fechar = 0; }, 2600); }
  });
}

// ---------- boot ---------- RNCWEB
const menu = criarMenu(), pecas = criarPecas(), botaoMenu = $('.menu-botao');
const fecharMenu = () => { topo.classList.remove('topo--menu'); botaoMenu.setAttribute('aria-expanded', 'false'); };

botaoMenu.addEventListener('click', () => {
  const v = !topo.classList.contains('topo--menu');
  topo.classList.toggle('topo--menu', v);
  botaoMenu.setAttribute('aria-expanded', String(v));
});

document.addEventListener('click', ev => {
  const abre = ev.target.closest('[data-abrir]');
  if (abre) {
    const d = $(`#folha-${abre.dataset.abrir}`);
    if (!d) return;
    ev.preventDefault();
    if (abre.dataset.servico) $('select[name="servico"]', d).value = abre.dataset.servico;
    pecas.fechar(); fecharMenu();
    return abrirFolha(d);
  }
  const fecha = ev.target.closest('[data-fechar]');
  if (fecha) return fecharFolha(fecha.closest('dialog'));
  const a = ev.target.closest('a[href^="#"]');
  if (a && a.hash.length > 1 && !a.hasAttribute('data-whats')) {
    const alvo = $(a.hash);
    if (!alvo) return;
    ev.preventDefault();
    menu.preferir(a);
    fecharMenu();
    rolarPara(alvo);
  }
});

for (const d of $$('dialog.folha')) {
  d.addEventListener('cancel', ev => { ev.preventDefault(); fecharFolha(d); });
  d.addEventListener('click', ev => { if (ev.target === d) fecharFolha(d); });
}
addEventListener('keydown', ev => { if (ev.key === 'Escape') fecharMenu(); });

for (const a of $$('[data-whats]')) a.href = linkWhats(a.dataset.whats || CONFIG.saudacao);
$('#ano').textContent = new Date().getFullYear();
iniciarFormulario();

const envEl = $('[data-papel="envelope"]'), faixaContato = $('.faixa-contato');
for (const [tipo, v] of [['pointerenter', 1], ['pointerleave', 0], ['focusin', 1], ['focusout', 0]]) {
  faixaContato.addEventListener(tipo, () => { if (envEl._papel) envEl._papel.carta = v; });
}

let antes = performance.now(), yAnt = scrollY, vel = 0, tempo = 0;
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(.05, Math.max(.001, (agora - antes) / 1000));
  antes = agora; tempo += dt;
  if (rolagem.ativa) {
    rolagem.atual += (rolagem.alvo - rolagem.atual) * (1 - Math.exp(-dt * rolagem.ritmo));
    if (Math.abs(rolagem.alvo - rolagem.atual) < .5) { rolagem.atual = rolagem.alvo; rolagem.ativa = false; }
    scrollTo(0, rolagem.atual);
  }
  const y = scrollY;
  vel += ((y - yAnt) / dt - vel) * .25;
  yAnt = y;
  atualizarSecoes(y, dt);
  atualizarTopo(y);
  atualizarTrilho(y);
  menu.atualizar(y);
  pecas.atualizar(y);
  if (envEl._papel && movel) envEl._papel.carta = secoes.at(-1).e > .98 ? 1 : 0;
  if (mundo && renderizar) mundo.quadro({ y, t: estatico ? 0 : tempo, dt, vel });
}

let espera = 0, larguraAnt = innerWidth, observando = false;
function reconstruir() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    raiz.classList.add('medindo');
    medir();
    if (mundo) { mundo.redimensionar(W, V); mundo.construir(); }
    raiz.classList.remove('medindo');
    menu.medir();
  }, 160);
}
addEventListener('resize', () => {
  const larguraMudou = innerWidth !== larguraAnt;
  larguraAnt = innerWidth;
  medir();
  mundo?.redimensionar(W, V);
  if (larguraMudou) reconstruir();
});
new ResizeObserver(() => { if (observando) reconstruir(); observando = true; }).observe($('main'));

function iniciarIntro() {
  if (estado.abertura >= 1) return;
  if (window.gsap && !reduzido) window.gsap.to(estado, { abertura: 1, duration: 1.8, delay: .15, ease: 'power2.inOut' });
  else estado.abertura = 1;
}

async function iniciar() {
  await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1800))]);
  medir();
  menu.medir();
  requestAnimationFrame(quadro);
  if (!raiz.classList.contains('com-3d')) return;

  const abertura = $('#abertura');
  let liberar = () => {}, introducao = Promise.resolve();
  const pronto = new Promise(r => { liberar = r; });
  try {
    if (carregando) {
      const { executarCarregador } = await import('./carregador.js');
      introducao = executarCarregador({ tela: $('#abertura-tela'), caixa: abertura, legenda: $('#abertura-legenda'), alvo: $('#marca-icone'), pronto, aoRevelar: iniciarIntro });
    }
    const { criarMundo } = await import('./mundo.js');
    mundo = criarMundo($('#mundo'), { movel });
    raiz.classList.add('medindo');
    mundo.redimensionar(W, V);
    mundo.construir();
    raiz.classList.remove('medindo');
    for (const c of secoes) { c.el._m.e = 1; c.el._m.s = 1; }
    mundo.quadro({ y: scrollY, t: 0, dt: 1 / 60, vel: 0 });
    const compilando = mundo.compilar();
    for (const c of secoes) { c.el._m.e = c.e; c.el._m.s = c.s; }
    await compilando.catch(() => {});
    renderizar = true;
  } catch (erro) {
    console.error(erro);
    mundo = null; estatico = true; estado.abertura = 1;
    raiz.classList.replace('com-3d', 'sem-3d');
    for (const c of secoes) { c.el._m.e = c.el._m.s = 1; c.el.style.cssText = ''; }
  }
  liberar();
  await introducao.catch(erro => console.error(erro));
  if (carregando) { abertura.remove(); raiz.classList.remove('carregando'); }
  iniciarIntro();
}

iniciar();
