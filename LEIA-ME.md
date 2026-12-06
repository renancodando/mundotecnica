# RNCWEB · Assistência Técnica e Loja de Celulares

Site estático, sem build. A página inteira é origami: cada faixa, peça, cartão, o celular do herói, os selos, a garça, os pássaros e o envelope são papel dobrado em WebGL (Three.js). Tudo é função da rolagem. A peça **monta** enquanto a seção entra na tela e **desmonta** enquanto sai, nos dois sentidos.

```
index.html          conteúdo, âncoras do papel (data-papel, data-peca, data-produto…) e diálogos
css/estilo.css      tema papel, layout responsivo e o texto que dobra junto com o 3D (--e, --s, --m)
js/principal.js     rolagem suave, estado de cada seção, menu com aba dobrável, folhas, formulário → WhatsApp
js/carregador.js    abertura: bola amassada → folha → vincos → lótus → logo voando até o topo
js/mundo.js         câmera presa na rolagem (1 unidade = 1 px) e montagem do mundo a partir do DOM
js/modelos.js       os modelos de papel: sanfona, gema, cartão, celular, fita, selo, garça, pássaro, produtos…
js/papel.js         material de papel (verso colorido + vincos), textura, Delaunay e utilitários
vendor/             three.js e GSAP locais (sem CDN)
fontes/             Outfit
```

Abra com qualquer servidor estático (os módulos ES não rodam via `file://`):

```bash
npx serve .
```

## Como funciona

- Cada `section[data-secao]` recebe dois valores de 0 a 1: `e` (quanto já entrou) e `s` (quanto ainda não saiu). O menor dos dois (`m`) monta o papel.
- O 3D lê esses valores direto do elemento. O CSS recebe `--e`, `--s` e `--m` e dobra o texto no mesmo ritmo das peças.
- As peças 3D nascem das caixas do DOM. Mudar o layout no CSS já muda o papel, inclusive no celular, onde as sanfonas viram verticais.
- Sem WebGL2 a página ganha a classe `sem-3d` e vira uma versão em CSS, com tudo montado. Com "reduzir movimento" ligado não há abertura e o papel fica montado.

## Antes de publicar

- Número do WhatsApp: `CONFIG.whatsapp` no topo de `js/principal.js` (só dígitos, com DDI e DDD, ex.: `5511999999999`).
- Endereço, horário, telefone e e-mail: rodapé da seção `#contato` no `index.html` (hoje estão com dados de exemplo).
- A avaliação do Lucas M. veio do conceito visual e é exemplo. Troque por avaliações reais de clientes.
- O texto de "Nossa história" e as descrições dos serviços e diferenciais são genéricos. Ajuste para a realidade da loja.
