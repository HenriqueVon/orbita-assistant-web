# Arquitetura

Como o app é construído hoje. Por que ele é construído assim está em [adr/](adr/README.md); o que a API deve fornecer está em [API-CONTRACT.md](API-CONTRACT.md); as regras de segurança estão em [SECURITY.md](SECURITY.md).

## 1. Partes

```
┌─────────────── browser ───────────────┐      ┌──── Cloudflare Pages ────┐      ┌──── API ────┐
│ React SPA (src/)                       │      │ Functions (functions/,   │      │ /v1/api/*   │
│  screen → hook → apiRequest            │─────▶│ server/)                 │─────▶│             │
│  no token or key in JavaScript         │ /api │ adds x-api-key + Bearer  │      │ API key +   │
│  cookies sent by the browser (HttpOnly)│◀─────│ sets and clears cookies  │◀─────│ Bearer token│
└────────────────────────────────────────┘      └──────────────────────────┘      └─────────────┘
```

- **SPA** (`src/`): Vite, React, React Router, TanStack Query e Tailwind. Compilada em `dist/` e servida como arquivos estáticos.
- **Functions** (`functions/` e `server/`): Cloudflare Pages Functions, o backend for the frontend (BFF). Elas são donas dos tokens e da API key ([ADR 0001](adr/0001-bff-with-httponly-cookies.md)).
- **API**: um projeto separado. O que as Functions esperam dela está em [API-CONTRACT.md](API-CONTRACT.md).
- **API falsa** (`mock-api/`): o substituto para desenvolvimento, testes e CI ([ADR 0005](adr/0005-fake-api.md)).

A página e o `/api` compartilham uma única origem, então não há CORS.

## 2. Uma requisição, de ponta a ponta

1. A **tela** chama um hook, por exemplo `useExamplePage(page)` (`src/api/examples.ts`).
2. O **hook** é dono da cache key e chama o `apiRequest`. O `createResource` (`src/api/resource.ts`) constrói as chamadas e os hooks de um recurso que segue as cinco rotas usuais.
3. O **client HTTP** (`src/api/client.ts`) chama `GET /api/examples?limit=20&offset=0&…`, enviando `X-Requested-With: my-web-app` e os cookies. Ele nunca adiciona um token.
4. O **proxy** (`functions/api/[[path]].ts`) recusa uma escrita entre sites, recusa `.`, `..` e segmentos vazios e qualquer path fora da allowlist (`server/routes.ts`) com `404`, recusa um método que a rota não aceita com `405` e um header `Allow`, devolve `401 AUTH_TOKEN_EXPIRED` quando o cookie de acesso está ausente, recusa um body maior que 1 MiB com `413`, e encaminha método, query, body e `Content-Type`.
5. A **chamada à API** (`server/upstream.ts`) adiciona `x-api-key` e `Authorization: Bearer <access cookie>`, mais o dispositivo do navegador. Uma falha de rede ou um timeout (10 segundos) vira `503 API_UNAVAILABLE`; uma variável ausente vira `500 BFF_MISCONFIGURED`, registrada em log apenas pelo nome.
6. A **resposta** volta sem alteração, mantendo apenas `Content-Type` e `Retry-After`, com `Cache-Control: no-store`. Um `Set-Cookie` da API nunca é repassado.
7. **No navegador**, uma resposta não 2xx vira um `ApiError` (status, `code`, `retryAfter`, `issues` de validação), e a tela a mostra com o `errorMessage`, pelo código, no idioma do usuário.

## 3. Sessão

| Momento | O que acontece |
|---|---|
| **Primeiro carregamento** | O `AuthProvider` pergunta `GET /auth/me` (`probeSession`). `200` significa autenticado, e traz o usuário; um `401` que sobrevive ao refresh mostra o login; um `403` mostra "sem acesso"; um `429`, `503` ou falha de rede mostra "indisponível" com um botão de tentar de novo, e o usuário continua autenticado. Uma última atividade com mais de 30 minutos faz logout em vez de abrir o app. |
| **Login (senha)** | `LoginPage` → `login()` → `POST /api/auth/login` (`functions/api/auth/login.ts`). Em caso de sucesso, a Function define os dois cookies e retorna apenas `expiresIn`; o provider limpa o cache de queries e verifica a sessão. Um login recusado lança o `ApiError`, e a página o mostra pelo código (credenciais erradas, espere antes de tentar de novo). | <!-- @template:login-password:line -->
| **Login (Google)** | `LoginPage` → `startLogin()` → o navegador vai para `GET /api/auth/google/start`, que cria o verifier do PKCE e o state, guarda os dois no cookie `__Host-app_pkce` (HttpOnly, `SameSite=Lax`, 10 minutos) e redireciona para o serviço de login. O serviço devolve o navegador para `/auth/callback?code&state`. O `CallbackPage` os remove da URL na hora, roda **uma vez** (o code funciona uma vez, e o React roda os efeitos duas vezes em desenvolvimento) e chama `POST /api/auth/exchange`, que compara o state com o cookie, troca o code usando o verifier, define os cookies da sessão e apaga o cookie do PKCE em todo desfecho. A página que o usuário queria fica guardada no `sessionStorage`, só nesta aba, e o `safeReturnPath` aceita apenas um path deste app. O callback é uma rota da SPA e não uma Function que redireciona, então a navegação depois do login parte da própria página do app e os cookies `SameSite=Strict` são enviados. | <!-- @template:login-google:line -->
| **Token de acesso expirado** | `401 AUTH_TOKEN_EXPIRED` faz o `apiRequest` chamar `refreshSession()` uma vez e tentar de novo. Apenas um refresh roda por vez: as abas o compartilham por meio de uma promise e do `navigator.locks`, e um logout usa o mesmo lock ([ADR 0003](adr/0003-one-refresh-at-a-time.md)). |
| **Outros 401** | `AUTH_TOKEN_INVALID`, `AUTH_SESSION_REVOKED` e `AUTH_SESSION_MISSING` não fazem refresh: a sessão acabou e o login é mostrado com uma mensagem. Um refresh que falha por um motivo temporário (`429`, `503`, rede) é lançado para a tela e nunca encerra a sessão. |
| **403** | `FORBIDDEN` mostra "sem acesso", não o login. |
| **Logout** | `POST /api/auth/logout` revoga a sessão e limpa os cookies; a Function sempre responde `204`. Se a requisição nunca chega à Function (sem conexão), os cookies ainda são válidos e o JavaScript não consegue limpá-los, então a sessão é **mantida** e a tela diz isso, em vez de mostrar uma página de login que um reload contornaria. "Sair de todos os dispositivos" chama `/api/auth/logout-all` depois de uma confirmação e limpa os cookies apenas em caso de sucesso. |
| **Inatividade** | Depois de 30 minutos sem interação em qualquer aba, com um aviso no último minuto, o app faz logout. O horário da última atividade é compartilhado por todas as abas no `localStorage`. A tela fecha mesmo quando o logout não pode ser enviado (o usuário está ausente); o tempo de inatividade continua vencido quando o app abre de novo, então o logout é enviado nesse momento. |
| **Outras abas** | Um logout é publicado em um `BroadcastChannel`; as outras abas limpam o cache e mostram o login. |

## 4. Rotas

```
/login                  LoginPage
/                       HomePage
*                       NotFoundPage (inside the shell)
```

<!-- @template:login-google:start -->
`/auth/callback` é o `CallbackPage`, o retorno do Google; ele fica fora do shell, como o login.

<!-- @template:login-google:end -->
<!-- @template:example:start -->
`/examples` é o `ExamplesPage`, a tela de referência.

<!-- @template:example:end -->

Tudo, exceto as rotas de login, fica dentro de `RequireAuth` e `AppShell`. As seções do menu são listadas uma única vez, em `src/layout/nav-items.ts`, que alimenta o menu lateral, a barra inferior do celular, o título da barra superior e o título da página. No celular, as seções marcadas como `mobile` preenchem a barra inferior e as demais abrem em "Mais".

## 5. Telas

Uma tela é uma pasta em `src/pages/<name>/` feita de alguns blocos compartilhados e do seu próprio código explícito, sem um objeto de configuração que construa a página:

- `PagedListScreen`: o cabeçalho com o botão de criar, a escolha entre tabela ou cards (`ViewToggle`, guardada neste navegador), as páginas, e os estados de carregamento, erro e vazio. A API pagina a lista e a tela mostra uma página por vez; a página anterior continua visível, esmaecida, enquanto a próxima carrega.
- `FormDialog` (criar e editar, em um modal) com `TextField` e `TextAreaField`, que ligam o rótulo, o controle e a mensagem para leitores de tela. Uma validação que falha move o foco para o primeiro campo com erro.
- `ConfirmDialog` para exclusões, e o toast (`useToast`) para a mensagem depois de um sucesso.
- `useRecordDialogs`: qual diálogo está aberto e para qual registro.

Como uma tela escreve: os campos são verificados no navegador com os limites da API (`src/lib/validation.ts`); uma edição envia apenas os campos que mudaram (`changedFields`); um `409` é explicado pela operação (`saveErrorMessage`).

## 6. Camada de dados

- Um módulo por recurso em `src/api/`, com seus tipos, query keys e hooks. Os tipos espelham a API.
- Query client (`src/App.tsx`): dados frescos por 30 segundos, sem refetch no foco da janela, uma nova tentativa exceto em um 4xx, mutations nunca repetidas.
- Toda mudança invalida o que o recurso guardou em cache, para que a tela mostre o que foi salvo.
- Dinheiro, datas e números do seu domínio passam por helpers em `src/lib/` e `src/i18n/use-format.ts`, nunca formatados à mão em uma tela.

## 7. Idiomas

A interface está em inglês ou em português (pt-BR), escolhido pelo usuário. O `src/i18n/` guarda a camada: `messages/` tem o dicionário em áreas, cada uma escrita para os dois idiomas com o `defineMessages` (uma chave ausente em um idioma não compila), o `I18nProvider` guarda o idioma (o salvo neste navegador, senão o do navegador, senão o inglês) e o `lang` da página, e o `useT()` e o `useI18n()` dão o `t(key, params)` e o `tx(key, nodes)` (para um texto com um elemento dentro, como um nome em negrito). Os helpers fora do React recebem o `t` (`errorMessage`, `validateText`), e o `createTranslator(language)` dá um aos testes. O `src/i18n/i18n.spec.ts` confere que os dois idiomas têm as mesmas chaves e placeholders.

## 8. Pastas

```
functions/api/        auth/login.ts, auth/google/start.ts, auth/exchange.ts, auth/refresh.ts, auth/logout.ts,
                      auth/logout-all.ts, [[path]].ts (the proxy)
server/               code the Functions share; not routed by Pages
  upstream.ts         Env, callApi, passThrough, jsonResponse
  cookies.ts          Cookie names, attributes, set, clear, read (session and PKCE)
  security.ts         The CSRF check
  session.ts          Responses for a successful or refused login or refresh
  pkce.ts, login.ts   PKCE, state and the redirect_uri of the Google login
mock-api/             The fake API (app.mjs, server.mjs) and its types
src/                  main.tsx, App.tsx (providers and routes), index.css (tokens, fonts), app-info.ts (the name)
  api/                client.ts, pagination.ts, resource.ts (createResource), one module per resource
  auth/               AuthProvider, auth-context, RequireAuth, probe, callback and return-path parsing, idle and
                      IdleWatcher, session-channel
  layout/             AppShell, SideNav, BottomNav, TopBar, UserMenu, nav-items
  components/         Button, Card, PageHeader, Modal, ConfirmDialog, FormDialog, fields, states, DataList,
                      PagedListScreen, Pagination, ViewToggle, ToastProvider, record-dialogs
  lib/                errors, storage, validation, changed-fields
  i18n/               the language layer and the dictionary
  pages/              LoginPage, CallbackPage, HomePage, NoAccessPage, UnavailablePage, NotFoundPage, one folder per screen
tests/bff/            the Functions, with a mocked fetch
tests/contract/       the Functions against the fake API, with no mock
tests/repo/           guardrails for a repository that may be public
e2e/                 Playwright: the app in a real browser, with the real headers and the fake API
public/               _headers (CSP, security headers, caching), robots.txt, favicon
.github/              CI, Dependabot, pull request template
```

Testes e código auxiliar ficam fora de `functions/`, porque o Pages transforma todo arquivo ali em uma rota.

## 9. Camadas de segurança

| Camada | Onde | O que faz |
|---|---|---|
| Cookies | `server/cookies.ts` | Prefixo `__Host-`, HttpOnly, Secure, `Path=/`; sessão `SameSite=Strict` |
| CSRF | `server/security.ts` | As escritas exigem o mesmo `Origin` e `X-Requested-With` |
| Allowlist | `server/routes.ts`, `functions/api/[[path]].ts` | Apenas os paths listados, cada um com seus próprios métodos; sem path traversal; um body de requisição de no máximo 1 MiB |
| Segredos | Environment do Pages | A `API_KEY` existe apenas nas Functions |
| Headers | `public/_headers` | CSP `'self'` em toda diretiva (sem `unsafe-inline`, sem `data:`; verificada pelo `tests/repo/csp.spec.ts`), HSTS, sem framing, `nosniff`, sem referrer, sem indexação |
| Guardrails | `tests/repo/` | `.dev.vars` ignorado, os exemplos guardam placeholders, nenhum padrão de segredo em arquivos versionados, nenhum segredo em uma variável `VITE_` |
| Logout por inatividade | `src/auth/` | Logout após 30 minutos sem interação, em todas as abas |
| Respostas | `passThrough`, `jsonResponse` | `Cache-Control: no-store`; apenas `Content-Type` e `Retry-After` são repassados; nunca `Set-Cookie` |
| Navegador | `src/` | Nenhum token ou chave no JavaScript, no storage ou nas URLs; apenas o escape do React; o path de retorno e os parâmetros do callback são validados antes do uso |

A API continua verificando tudo por conta própria: a chave, o token e a entrada. As verificações do app são uma segunda linha, nunca a única ([SECURITY.md](SECURITY.md)).

## 10. Build, checagem de tipos e testes

- O `npm run build` executa `tsc -b` e depois `vite build`. Ele escreve `dist/`: `index.html`, assets com hash e os arquivos de `public/`.
- Projetos TypeScript, referenciados pelo `tsconfig.json`: `tsconfig.app.json` (`src/`, para o navegador), `tsconfig.functions.json` (`functions/`, `server/`, `tests/bff`, `tests/contract`, com os tipos de Workers), `tsconfig.node.json` (os arquivos de configuração e `tests/repo`) e `tsconfig.e2e.json` (`e2e/` e `playwright.config.ts`, com os tipos do DOM para o código que roda na página).
- O Vitest roda `tests/**/*.spec.ts`, `src/**/*.spec.ts` e `src/**/*.spec.tsx`. A lógica e as Functions rodam no Node. Um **teste de componente** (`*.spec.tsx`) renderiza o componente com o Testing Library em jsdom: ele começa com o comentário `// @vitest-environment jsdom`, para que os outros testes continuem rodando no Node. O `tests/setup-dom.ts` limpa o documento depois de cada teste, salva o inglês como idioma e dá ao jsdom o `showModal` e o `close` do `<dialog>` nativo que o `Modal` usa. Os testes procuram o que o usuário vê (rótulos, roles, mensagens), não a estrutura.
- Os **testes ponta a ponta** (`e2e/`, `npm run test:e2e`) dirigem um navegador real (Playwright, com o Chrome da máquina) contra o build servido pelas Functions com os headers reais e a API falsa atrás delas, que é onde a CSP, os cookies, o refresh entre abas e o layout são decididos. Eles não fazem parte do `npm run test:run`: precisam de um navegador e de duas portas livres, e o CI os roda como um job próprio antes do deploy.
- Localmente, o `wrangler pages dev` roda as Functions na porta 8788, e o Vite na 5173 faz proxy de `/api` para ela. No Cloudflare Pages, o mesmo `dist/` e `functions/` são implantados juntos, pelo workflow do GitHub Actions depois que lint, checagem de tipos, testes e build passam.

## 11. Variáveis de ambiente

| Nome | Onde | Tipo | Significado |
|---|---|---|---|
| `API_URL` | Functions | variável | URL base da API, com o seu path de versão |
| `API_KEY` | Functions | **secret** | O `x-api-key` da API |
| `AUTH_PUBLIC_URL` | Functions | variável | URL base do serviço de login, sem o path de versão; onde o navegador inicia o login | <!-- @template:login-google:line -->
| `AUTH_CLIENT_ID` | Functions | variável | Client id público deste app no serviço de login | <!-- @template:login-google:line -->

Localmente elas vêm do `.dev.vars`; na Cloudflare, das variáveis e dos secrets criptografados do projeto. Nenhuma variável `VITE_` guarda um segredo.
