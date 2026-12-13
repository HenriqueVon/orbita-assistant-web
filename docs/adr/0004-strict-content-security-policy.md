# 0004. Uma Content-Security-Policy estrita, sem script nem estilo inline

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

Cookies que scripts não conseguem ler ([ADR 0001](0001-bff-with-httponly-cookies.md)) não impedem que um script faça requisições como o usuário. É possível dizer ao navegador para executar apenas o código que o app entrega, o que limita o que um script injetado pode fazer e para onde ele pode enviar dados.

## Decisão

O `public/_headers` envia uma política em que toda diretiva é a própria origem: `default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `img-src 'self'`, `font-src 'self'`, `connect-src 'self'`, com `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` e `frame-ancestors 'none'`. Sem `unsafe-inline`, sem `unsafe-eval`, sem `data:`, sem nenhum outro host. As fontes são auto-hospedadas (`@fontsource`), os ícones são componentes SVG, e a página não tem script, estilo nem event handler inline. O `tests/repo/csp.spec.ts` e o `tests/repo/guardrails.spec.ts` falham se uma diretiva for afrouxada.

## Alternativas consideradas

- **Uma política permissiva que permita o que o código precisa** (`'unsafe-inline'` para estilos, uma CDN para fontes). Mais fácil de começar, mas ela cresce até não proteger nada, e cada exceção é um lugar para injetar.
- **Nonces ou hashes para código inline.** Exigem que o servidor renderize a página, o que uma SPA estática não tem. Desnecessários quando não há código inline.
- **Nenhuma política.** O padrão da maioria dos templates. Deixa o navegador livre para executar qualquer coisa que uma injeção traga.

## Consequências

- O Tailwind gera um arquivo CSS, que o `style-src 'self'` permite. O React define um estilo (o tamanho de um spinner, as colunas da barra inferior) pela API de estilo do DOM, que a política também permite; um atributo `style="…"` escrito no markup ou no `index.html` não seria permitido.
- Uma nova fonte, um script de uma CDN, um snippet de analytics ou um vídeo incorporado exige uma mudança deliberada da política e do seu teste, com um motivo. A primeira resposta é auto-hospedar.
- Uma biblioteca que injeta estilos inline ou usa `eval` não funciona. Confira antes de adotá-la.
- A política cobre as páginas servidas pelo Pages. As Functions respondem JSON, que um navegador não executa.
