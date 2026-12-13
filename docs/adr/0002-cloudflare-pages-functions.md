# 0002. O backend for the frontend roda como Cloudflare Pages Functions

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

O BFF do [ADR 0001](0001-bff-with-httponly-cookies.md) precisa estar na mesma origem da página, ser barato de rodar, ficar perto do usuário e ser implantado junto com os arquivos estáticos, para que um release seja um único passo atômico.

## Decisão

Hospedar o app no **Cloudflare Pages**: a SPA compilada é servida como arquivos estáticos e o código em `functions/` roda como Pages Functions na mesma origem. Um release é um único `wrangler pages deploy dist`, a partir do GitHub Actions, para um projeto com um preview em `develop` e uma branch de produção `main`. As variáveis e a API key são configurações do projeto Pages.

## Alternativas consideradas

- **Um Worker com assets estáticos.** A forma mais nova de hospedar na Cloudflare, com um único arquivo de configuração e o mesmo runtime. As Pages Functions foram mantidas porque os dois apps de onde o template veio rodam nelas e o roteamento baseado em arquivos (`functions/api/auth/login.ts` é `/api/auth/login`) mantém cada Function pequena. Migrar é, na maior parte, uma mudança de layout e de comando de deploy; o código em `server/` não depende do Pages.
- **Um servidor Node** (Express, um container, uma VM pequena). Mais espaço para bibliotecas, mas é algo para rodar, atualizar e escalar, e uma segunda origem ou um reverse proxy para manter os cookies first-party.
- **AWS** (CloudFront com Lambda@Edge, ou uma rota de API na própria API). Mantém tudo em uma nuvem, mas acopla o deploy do frontend à API e perde a hospedagem estática gratuita e os previews por branch.
- **Functions da Vercel ou da Netlify.** Equivalentes para este propósito; a Cloudflare já estava em uso.

## Consequências

- As Functions rodam no runtime de Workers, não no Node: `fetch`, `Request`, `Response`, Web Crypto e mais nada. Nenhum pacote exclusivo do Node pode ser usado em `functions/` ou `server/`, o que também mantém o código pequeno.
- Cada arquivo em `functions/` vira uma rota, então testes e helpers ficam em outro lugar (`tests/`, `server/`).
- O `CF-Connecting-IP` é definido pela Cloudflare na sua borda e substitui qualquer valor que o navegador envie, então o app pode repassar o IP real à API. Fora da Cloudflare, esse header não deve ser considerado confiável.
- As Functions têm limites de tempo de CPU e de tamanho de requisição. Uma chamada à API que demore mais de 10 segundos é cortada pelo app e respondida com um `503`.
- Os deploys do Pages são previews por branch: uma branch que não é a branch de produção do projeto ganha o seu próprio endereço, que é como o `develop` funciona.
