# RNCWEB · Assistência Técnica de Smartphones

Site estático, sem build. Um celular 3D feito de blocos (Three.js) acompanha a rolagem: diagnóstico, desmontagem, reparo e entrega. Depois vêm serviços, processo, diferenciais, dúvidas e orçamento direto no WhatsApp.

```
index.html          conteúdo e seções
css/estilo.css      identidade (preto quente + brasa), layout e responsivo
js/principal.js     rolagem, menu, revelações, formulário → WhatsApp
js/cena.js          cena 3D: celular em blocos, faíscas, bloom
vendor/             three.js e GSAP locais (sem CDN)
fontes/             Outfit
```

Abra com qualquer servidor estático (os módulos ES não rodam via `file://`):

```bash
npx serve .
```
