<!-- @template:only:start -->
# template-react-bff-cloudflare

[![CI](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/deploy.yml/badge.svg)](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/deploy.yml)
[![Init](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/template-init.yml/badge.svg)](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/template-init.yml)
[![CodeQL](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/codeql.yml/badge.svg)](https://github.com/HenriqueVon/template-react-bff-cloudflare/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Um ponto de partida pensado para produção para aplicações web que autenticam usuários e conversam com uma API: **React 19**, TypeScript, Vite, Tailwind e TanStack Query no navegador, e um **backend for the frontend nas Cloudflare Pages Functions** que mantém todo token fora do alcance do JavaScript. Crie um projeto, rode um comando e comece com uma sessão que se renova sozinha, uma CSP estrita, uma API falsa para desenvolver, testes e CI.

[**Use este template**](https://github.com/HenriqueVon/template-react-bff-cloudflare/generate)

## Por que é útil

- **Nenhum token exposto ao JavaScript.** O token de acesso e o de refresh vivem em cookies HttpOnly `__Host-` definidos pelas Functions, que também guardam a API key e encaminham cada chamada. Um script injetado na página não consegue ler nem roubar a sessão, e a chave nunca está no bundle. O HttpOnly não impede que esse script faça requisições como o usuário enquanto a página está aberta, e a documentação diz isso ([ADR 0001](docs/adr/0001-bff-with-httponly-cookies.md)).
- **Uma sessão que se comporta.** O refresh token rotaciona e apenas um refresh roda por vez, entre abas, então um usuário com três abas abertas não é deslogado pela detecção de reuso da API ([ADR 0003](docs/adr/0003-one-refresh-at-a-time.md)). Logout por inatividade, logout em todas as abas e "sair de todos os dispositivos" estão incluídos.
- **Dois logins, um mantido.** `npm run init -- --login password` ou `--login google`: e-mail e senha, ou Google com PKCE e `state`. O código, os testes e a documentação do outro são removidos.
- **Desenvolve sem uma API.** Uma API falsa sem dependências implementa o contrato (login, rotação com detecção de reuso, o fluxo do Google, um CRUD), então o template roda um minuto depois do `npm install`. E **as Functions reais são testadas contra ela, sem mock**, então as Functions e a API falsa não conseguem se afastar sem que um teste falhe. A sua própria API ainda pode diferir delas: o [docs/API-CONTRACT.md](docs/API-CONTRACT.md) diz o que ela deve responder ([ADR 0005](docs/adr/0005-fake-api.md)).
- **Testado em um navegador de verdade.** O Playwright dirige o build servido do jeito que a Cloudflare o serve, com os headers reais: o login, a sessão se renovando sozinha, **duas abas fazendo refresh ao mesmo tempo**, um logout sem conexão, a CSP, os cookies e o layout em um celular, um tablet e um notebook. O teste da corrida foi verificado removendo o lock e vendo-o falhar ([ADR 0003](docs/adr/0003-one-refresh-at-a-time.md)). Uma CSP com `'self'` em toda diretiva e sem código inline, uma verificação de CSRF, uma allowlist para o proxy, e testes que falham se qualquer um deles for afrouxado ([ADR 0004](docs/adr/0004-strict-content-security-policy.md)).
- **Uma tela de referência.** `src/pages/examples` é um CRUD paginado completo (validação, diálogos, toasts, estados, uma tabela ou cards) com um teste de componente por fluxo, para copiar ao adicionar um recurso.
- **Dois idiomas, verificados pelo compilador.** Inglês e português: uma chave ausente em um deles não compila ([ADR 0006](docs/adr/0006-dictionary-checked-at-compile-time.md)).
- **CI que prova o gerador.** Um workflow roda `npm run init` em quatro combinações e depois lint, checagem de tipos, testes e build em cada projeto gerado.
- **Pronto para trabalho assistido por IA.** O `AGENTS.md` (importado pelo `CLAUDE.md`) e o `docs/` dão a um agente de IA, ou a uma pessoa nova no time, a arquitetura, as regras, os limites do que ele pode fazer e as verificações a executar.

## Como ele se parece

A tela de referência do template, como um teste do Playwright a captura do app real, com a API falsa atrás dele (`SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`). As cores são tokens em `src/index.css`: um projeto muda o tema do app alterando-as.

![A lista de exemplos: uma tabela com o nome, a descrição e a data, e os botões de editar e apagar](docs/images/examples.png)

<table>
  <tr>
    <td width="36%"><img src="docs/images/login.png" alt="A página de login, com o formulário do login por senha e o botão do login com Google"></td>
    <td width="36%"><img src="docs/images/form.png" alt="O diálogo para editar um exemplo, com o campo verificado antes de ser enviado"></td>
    <td width="28%"><img src="docs/images/phone.png" alt="A lista em um celular: cards em vez de uma tabela, e o menu na parte de baixo"></td>
  </tr>
</table>

## Como usar

1. Clique em **Use this template** (ou copie esta pasta).
2. Rode `npm run init -- --name orders-web --login password` (ou `--login google`; adicione `--remove-example` para começar sem a tela de exemplo).
3. Rode `npm install`, depois `npm run dev`, e abra http://localhost:5173.

Todas as opções, as decisões por trás do template e como evoluí-lo estão em [TEMPLATE.md](TEMPLATE.md).

## Os primeiros minutos, com saída real

Como é criar um projeto chamado `orders-web`, e o que as Functions respondem. A saída abaixo foi copiada de execuções reais, com os cortes marcados; seus tempos serão diferentes, e o `npm install` foi omitido porque só baixa pacotes.

<details>
<summary>Criar o projeto, rodar as verificações e chamar a Function de login</summary>

**1. Crie o projeto a partir do template**

```text
$ npm run init -- --name orders-web --login password

Project "orders-web" (Orders Web) is ready.
Login: email and password.
The example screen was kept: delete it when you no longer need it as a reference.
.dev.vars was created from .dev.vars.example with a generated API_KEY.

Next steps:
  1. npm install
  2. npm run dev                 (the fake API, the Functions and Vite; open http://localhost:5173)
     Sign in with demo@example.com / demo-password.
  3. npm run lint && npm run check:ts && npm run test:run && npm run build

Then point API_URL in .dev.vars (and in Cloudflare) to your API, and replace the fake one: docs/API-CONTRACT.md
lists what the Functions expect from it.

Before the first deploy: create the Pages project, set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_PAGES_PROJECT as variables
and CLOUDFLARE_API_TOKEN as a secret in the dev and prd GitHub environments, and set the variables of the Functions in
the Pages project (docs/DEVELOPMENT.md, "Deployment").
```

**2. Rode os testes** (a lista de arquivos foi cortada)

```text
$ npm run test:run

 Test Files  19 passed (19)
      Tests  228 passed (228)
   Duration  7.50s (transform 2.13s, setup 722ms, import 6.60s, tests 8.61s, environment 18.92s)
```

Entre eles, o `tests/contract/` roda as Functions reais contra a API falsa, sem mock: o login, a rotação do refresh token (um token substituído encerra a sessão inteira), o logout de todos os dispositivos e o recurso de exemplo.

**3. Build** (a lista de fontes foi cortada)

```text
$ npm run build

✓ built in 584ms
```

**4. Chame a Function de login** (com `npm run dev:api` e `npm run dev:functions` rodando, no próprio template, então o header leva o nome dele, `my-web-app`; em um projeto é o nome do projeto; os valores dos cookies foram cortados)

```text
$ curl -si -X POST http://localhost:8788/api/auth/login \
    -H 'Origin: http://localhost:8788' -H 'X-Requested-With: my-web-app' -H 'Content-Type: application/json' \
    -d '{"email":"demo@example.com","password":"demo-password"}'

HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
Set-Cookie: __Host-app_at=at_…; Path=/; Max-Age=900; HttpOnly; Secure; SameSite=Strict
Set-Cookie: __Host-app_rt=session-….…; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict

{"expiresIn":900}
```

Os tokens estão nos cookies e o body não tem nenhum: o JavaScript da página nunca consegue lê-los. A mesma requisição sem o header `X-Requested-With` (o que um formulário em outro site enviaria) é recusada:

```text
HTTP/1.1 403 Forbidden
Content-Type: application/json; charset=utf-8
Cache-Control: no-store

{"message":"Cross-site request refused","code":"CSRF_REJECTED"}
```

</details>

## Como uma requisição flui

```mermaid
flowchart LR
  spa["React app<br/>no token or key in JavaScript"] -- "/api, cookies" --> fn["Pages Functions<br/>CSRF check, allowlist"]
  fn -- "x-api-key + Bearer" --> api[("Your API")]
  fn -. "401 expired" .-> spa
  spa -. "one refresh at a time" .-> fn
```

O navegador só conversa com a própria origem, então não há CORS. Um token de acesso expirado (`401 AUTH_TOKEN_EXPIRED`) faz o client renovar uma vez e tentar de novo; qualquer outro `401` encerra a sessão, e um `503` nunca encerra.

## Notas de design

| Leia | Para aprender |
|---|---|
| [docs/adr/](docs/adr/README.md) | Por que cada fundação foi escolhida, as alternativas e o que ela custa |
| [docs/API-CONTRACT.md](docs/API-CONTRACT.md) | O que as Functions esperam da API, rota por rota |
| [docs/SECURITY.md](docs/SECURITY.md) | As regras para um repositório que pode ser público, e o que o design não garante |
| [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) | As ameaças, a mitigação de cada uma, o teste que a prova e os riscos residuais |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | A sessão, as telas, a camada de dados e as pastas |

## O que há dentro

```
functions/api/   the Pages Functions: login or Google start/exchange, refresh, logout, and the proxy
server/          what the Functions share: the call to the API, cookies, CSRF, session answers
mock-api/        the fake API for development, tests and CI
src/             the React app: api, auth, layout, components, i18n, pages
tests/           bff (mocked fetch), contract (against the fake API), repo (guardrails)
docs/            architecture, conventions, development guide, API contract, security, decision records
```

| Preocupação | Escolha |
|---|---|
| Runtime | Cloudflare Pages: arquivos estáticos e Functions em uma única origem |
| Navegador | React 19, React Router 8, TanStack Query 5, Tailwind 4, Vite 8 |
| Linguagem | TypeScript, pronto para a 6 |
| Testes | Vitest, Testing Library (jsdom), Playwright |
| CI/CD | GitHub Actions, `wrangler pages deploy`, Dependabot, CodeQL |

---

*Abaixo está o README com o qual todo projeto novo começa; `npm run init` substitui tudo que está acima desta linha.*

<!-- @template:only:end -->
# My Web App

> Uma frase sobre o que este app faz. Substitua esta linha.

Um app React que autentica usuários e conversa com uma API por meio de um backend for the frontend nas Cloudflare Pages Functions. Os tokens vivem em cookies HttpOnly e nunca são expostos ao JavaScript.

**Stack:** TypeScript · React 19 · Vite · Tailwind 4 · TanStack Query · React Router · Cloudflare Pages Functions · Vitest.

## Início rápido

Requisitos: Node.js 24 (veja `.nvmrc`) e npm. Nada além disso: em desenvolvimento o app conversa com a API falsa deste repositório.

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:5173.
Entre com `demo@example.com` e `demo-password`. <!-- @template:login-password:line -->
O serviço de login falso autentica o usuário de demonstração na hora. <!-- @template:login-google:line -->

O `npm run dev` inicia a API falsa (4010), as Functions (8788) e o Vite (5173). Quando você tiver uma API, defina `API_URL` e `API_KEY` no `.dev.vars`: o [docs/API-CONTRACT.md](docs/API-CONTRACT.md) lista o que ela precisa fornecer, e o [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#3-conectar-a-sua-api) traz os passos.

## Git hooks

Hooks versionados em `.githooks/` bloqueiam commits diretos em `main` e `develop`, e pushes que atualizam ou apagam essas branches. O `npm install` os ativa apontando `core.hooksPath` para essa pasta. Para ativá-los manualmente, rode `git config core.hooksPath .githooks`.

Eles são uma proteção local: `--no-verify` os ignora. A proteção de branch no remoto é a barreira de verdade.

## Verificações

```bash
npm run lint
```

```bash
npm run check:ts
```

```bash
npm run test:run
```

```bash
npm run build
```

O CI executa as mesmas verificações em pull requests para `develop` e `main`, e antes de todo deploy.

## Deploy

Um push para `develop` publica o preview `develop.<project>.pages.dev`; um push para `main` publica a produção (GitHub Actions e `wrangler pages deploy`). O projeto da Cloudflare, os environments do GitHub, as variáveis e os secrets estão listados em [docs/DEVELOPMENT.md §7](docs/DEVELOPMENT.md#7-deploy).

## Documentação

| Documento | Finalidade |
|---|---|
| [AGENTS.md](AGENTS.md) | Como um agente de IA opera neste repositório. O `CLAUDE.md` o importa. |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Como o app é construído hoje. |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Configuração, comandos, guias passo a passo e armadilhas. |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | As regras que o código novo segue. |
| [docs/API-CONTRACT.md](docs/API-CONTRACT.md) | O que as Functions esperam da API. |
| [docs/SECURITY.md](docs/SECURITY.md) | As regras de segurança do repositório e do app. |
| [docs/THREAT-MODEL.md](docs/THREAT-MODEL.md) | As ameaças, suas mitigações e os riscos residuais. |
| [docs/adr/](docs/adr/README.md) | Architecture decision records. |

## Licença

[MIT](LICENSE)
