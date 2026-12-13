# Guia de desenvolvimento

Como trabalhar neste repositório: setup, comandos, guias passo a passo e as armadilhas encontradas no caminho. As regras para código novo estão em [CONVENTIONS.md](CONVENTIONS.md).

## 1. Setup

Requisitos: **Node.js 24** (veja o `.nvmrc`) e npm. Nada mais: a API com a qual o app conversa em desenvolvimento é a falsa deste repositório.

```bash
npm install
npm run dev
```

O `npm run dev` inicia três processos, com prefixos coloridos, e encerra todos quando um falha:

| Prefixo | Processo | Porta | O que é |
|---|---|---|---|
| `api` | `node mock-api/server.mjs` | 4010 | A API falsa ([ADR 0005](adr/0005-fake-api.md)) |
| `bff` | `wrangler pages dev public` | 8788 | As Functions, rodando do jeito que a Cloudflare as roda |
| `web` | `vite` | 5173 | O app. Ele faz proxy de `/api` para as Functions |

Abra **http://localhost:5173** (não `127.0.0.1`, e não a porta 8788). <!-- @template:login-password:line -->
Faça login com `demo@example.com` e `demo-password`. <!-- @template:login-password:line -->
O serviço de login falso autentica o usuário de demonstração na hora, sem o Google. <!-- @template:login-google:line -->

As Functions leem o `.dev.vars` **quando iniciam**; reinicie o `npm run dev` depois de alterá-lo. O `npm run init` o cria a partir do `.dev.vars.example` com uma `API_KEY` aleatória, que a API falsa lê do mesmo arquivo.

Para ver a sessão se renovar sozinha, dê à API falsa um token de acesso curto e rode os outros dois processos em outros terminais: `MOCK_ACCESS_TTL_SECONDS=20 npm run dev:api` em um shell POSIX, ou `$env:MOCK_ACCESS_TTL_SECONDS = 20; npm run dev:api` no PowerShell. O `MOCK_REFRESH_DELAY_MS` deixa a resposta de um refresh lenta, para que dois refreshes ao mesmo tempo se sobreponham (os testes ponta a ponta o usam).

## 2. Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | A API falsa, as Functions e o Vite juntos |
| `npm run dev:api`, `dev:functions`, `dev:web` | Um dos três |
| `npm run lint` | ESLint, sem erros e sem avisos |
| `npm run check:ts` | `tsc -b` nos três projetos TypeScript |
| `npm run test:run` | Todo teste unitário, de componente e de contrato uma vez. O `npm run test` inicia o modo watch |
| `npm run test:e2e` | O app em um navegador real (Playwright). Precisa do Chrome e das portas 4010 e 8788 livres. O `E2E_FIREFOX=1` adiciona o Firefox para as specs de sessão e segurança, depois de `npx playwright install firefox` (um download); o CI o roda como um job próprio |
| `npm run build` | `tsc -b` e `vite build`, para `dist/` |
| `npm run preview` | Faz o build e depois serve o `dist/` com as Functions na porta 8788 |

Antes de reportar uma mudança como concluída: `lint`, `check:ts`, `test:run`, `build`. Para uma mudança visível, abra-a também no navegador, com 375, 768 e 1024 px de largura: a própria página não pode rolar para os lados (só uma tabela pode, dentro do seu card).

## 3. Conectar a sua API

1. Leia o [API-CONTRACT.md](API-CONTRACT.md): ele lista o que as Functions esperam.
2. Defina `API_URL` (com o path de versão) e `API_KEY` no `.dev.vars`, e reinicie o `npm run dev:functions`.
   - Para o login do Google, defina também `AUTH_PUBLIC_URL` e `AUTH_CLIENT_ID`, e registre `http://localhost:5173/auth/callback` como uma URL de redirecionamento do client no serviço de login. <!-- @template:login-google:line -->
3. Troque as rotas da allowlist do proxy (`server/routes.ts`) e os módulos de recurso (`src/api/`) pelos da sua API. Um path que não está na allowlist responde `404`.
4. Se a API não tem `GET /auth/me`, mude o `src/auth/probe.ts` para usar uma chamada autenticada barata.
5. Pare a API falsa (`dev:api`) e, quando nada mais precisar dela, apague o `mock-api/`, o `tests/contract/` e o script. Mantenha-os enquanto forem úteis como um test double.

A API de desenvolvimento pode não ter uma rota que existe apenas em uma branch da sua API. Para testá-la antes do deploy, aponte o `API_URL` para a sua API local e reinicie as Functions. Nunca mantenha uma cópia do `.dev.vars` no projeto (um backup, por exemplo): ele guarda segredos, e o git ignora apenas o arquivo com esse nome exato.

## 4. Adicionar uma tela

Use a tela de exemplo como modelo (`src/pages/examples/`, `src/api/examples.ts`, `src/i18n/messages/examples.ts`).

1. **O módulo de API.** `src/api/<resource>.ts`: os tipos da API e `createResource({ key, path, orderBy })`. Um recurso cujas rotas diferem escreve as suas próprias chamadas.
2. **O proxy.** Adicione a rota, com os seus métodos, ao `ALLOWED_ROUTES` em `server/routes.ts`, e um caso ao `tests/bff/routes.spec.ts` (e à API falsa, se você a mantiver).
3. **Os textos.** `src/i18n/messages/<resource>.ts` com os dois idiomas, registrado em `src/i18n/messages.ts`.
4. **As regras.** Os limites da API em `src/lib/validation.ts`.
5. **A tela.** `src/pages/<resource>/<Resource>Page.tsx` e o seu diálogo de formulário, com `PagedListScreen`, `FormDialog`, `ConfirmDialog` e o toast.
6. **A rota e o menu.** Uma rota em `src/App.tsx` e um item em `src/layout/nav-items.ts`.
7. **Os testes.** Um teste de componente dos fluxos (veja o `ExamplesPage.spec.tsx`): lista, vazio, erro, criar com um erro de validação, editar, excluir.

## 5. Adicionar um idioma

1. Adicione o código a `Language` e `LANGUAGES` em `src/i18n/language.ts`.
2. O compilador lista toda chamada de `defineMessages` que o omite. Escreva os textos.
3. O `src/i18n/i18n.spec.ts` confere que os idiomas têm as mesmas chaves e placeholders.

## 6. Testes

| Tipo | Onde | O que cobre |
|---|---|---|
| Lógica | `src/**/*.spec.ts` | O client HTTP, o construtor de recursos, a verificação de sessão, a regra de inatividade, o dicionário |
| Componentes | `src/**/*.spec.tsx` | A página de login, os diálogos, a paginação, a tela de exemplo, o provider da sessão. Testing Library em jsdom |
| Functions | `tests/bff/` | Cada Function e o proxy, com um `fetch` mockado |
| Contrato | `tests/contract/` | As Functions reais contra a API falsa, sem mock: a sessão inteira, a rotação e o replay, o recurso de exemplo |
| Repositório | `tests/repo/` | Segredos ficam fora do git, os exemplos guardam placeholders, a CSP mantém cada diretiva na própria origem, o workflow mantém as suas proteções |
| Ponta a ponta | `e2e/` | O build servido pelas Functions com os headers reais, conduzido por um navegador real: o login, a sessão se renovando sozinha, duas abas fazendo refresh ao mesmo tempo, um logout sem conexão, a CSP, os cookies, o layout em três larguras, a tela de exemplo |

Os testes usam apenas dados inventados.

### Testes ponta a ponta (Playwright)

O `npm run test:e2e` compila o app, o serve com as Functions do jeito que a Cloudflare faz (os headers do `public/_headers` incluídos) ao lado da API falsa, e o conduz com um navegador real. Ele usa o navegador instalado na máquina, então nada é baixado: o Chrome por padrão, que os runners do GitHub têm; o `E2E_CHANNEL=msedge npm run test:e2e` usa o Edge, e o `E2E_CHANNEL=chromium` usa o que o `npx playwright install chromium` baixa. Um checkout novo ganha um `.dev.vars` a partir do exemplo, com placeholders.

- Pare o `npm run dev` primeiro: os testes iniciam a API falsa com um **token de acesso de 4 segundos** e um **refresh lento** (`playwright.config.ts`), e reaproveitam um servidor que já escute em 4010 ou 8788, que não teria essas configurações.
- Os testes compartilham o estado da API falsa, então rodam um de cada vez. Um teste cria os próprios dados (um nome com a hora nele) e não depende de outro teste.
- O teste das duas abas é o que prova o lock entre abas ([ADR 0003](adr/0003-one-refresh-at-a-time.md)): com o lock removido do `refreshSession` ele falha. O teste de um logout durante um refresh lento faz o mesmo para `logout` e `logoutAll`. Faça o mesmo experimento quando mudar esse código.
- Uma execução que falha guarda o screenshot e o trace em `test-results/`, e o CI os envia: `npx playwright show-trace <trace.zip>`.

### Verificação ponta a ponta contra a sua API

Os testes automatizados usam a API falsa. Antes de um release, ou depois de uma mudança que toque o contrato, confira o app à mão contra a API real de **desenvolvimento**: faça login, abra cada seção, crie, edite e exclua um registro, saia, e deixe o token de acesso expirar (ou encurte o tempo de vida dele na API) para ver o refresh. O console do navegador não deve mostrar erros além do `401` da verificação de sessão antes do login, e nenhuma violação da Content-Security-Policy. Fazer login e toda escrita vão para o banco de desenvolvimento: avise antes de rodar, e apague os registros que criar.

## 7. Deploy

Um push para `develop` implanta o preview `develop.<project>.pages.dev`; um push para `main` implanta a produção. Os dois rodam o `validate` primeiro. Os pull requests rodam apenas `validate` e `audit`.

Configuração única:

1. **Cloudflare.** Crie um projeto Pages por **Direct Upload** (o deploy é feito pelo `wrangler` a partir do GitHub Actions). Defina as variáveis das Functions no projeto, para **Production** e para **Preview**: `API_URL` e `API_KEY` (como um secret *criptografado*). Os environments de preview e de produção podem apontar para APIs diferentes.
   - Para o login do Google, também `AUTH_PUBLIC_URL` e `AUTH_CLIENT_ID`. <!-- @template:login-google:line -->
2. **Token da API da Cloudflare** com a permissão *Cloudflare Pages: Edit* nesta única conta. Um por environment se você quiser revogá-los de forma independente.
3. **Environments do GitHub** `dev` e `prd`, cada um com as variáveis `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_PAGES_PROJECT` e o secret `CLOUDFLARE_API_TOKEN`. Adicione required reviewers ao `prd`.
4. **Branches** `develop` e `main`, protegidas: exija um pull request e o check `validate`. As branches de feature entram em `develop` por pull request, depois `develop` em `main`, sempre com um merge commit.
<!-- @template:login-google:start -->
5. **O serviço de login** deve listar `https://<project>.pages.dev/auth/callback`, o endereço do preview e o seu próprio domínio, se houver, como URLs de redirecionamento do client, exatamente.
<!-- @template:login-google:end -->

As configurações que apenas a pessoa dona pode ativar no GitHub estão em [SECURITY.md](SECURITY.md).

## 8. Armadilhas comuns

1. **Um arquivo em `functions/` é uma rota.** Nunca coloque ali um teste, um helper ou um arquivo de tipos: o Pages o publicará. O código compartilhado fica em `server/`.
2. **O `wrangler pages dev` lê o `.dev.vars` apenas quando inicia.** Reinicie-o depois de uma mudança. Ele também lê um `.dev.vars` na pasta de onde é executado, então, para rodar as Functions contra uma API falsa em um smoke test, copie `functions`, `server` e `public` para uma pasta fora do projeto e passe valores placeholder com `--binding NAME=placeholder`.
3. **Windows: parar o processo do npm pode deixar o `wrangler` e o `workerd.exe` rodando na porta 8788.** Encerrar o `workerd` não basta, porque o processo `node` pai o inicia de novo: encerre primeiro o processo `node` do `wrangler` (ache-o por `wrangler` e pela porta na linha de comando), depois os `workerd` filhos dele. Não encerre todo `workerd`, o que também pararia servidores que você roda para outros projetos. Confira que as portas estão livres.
4. **Portas.** Antes de iniciar um servidor, veja o que já escuta em 4010, 5173 e 8788. O Vite usa `strictPort`, então falha em vez de escolher outra porta.
5. **Abra o app em `localhost:5173`.** Os cookies dependem do host: `127.0.0.1` é outro site.
   - A URL de redirecionamento registrada para o login do Google precisa bater exatamente com o endereço, então use o mesmo host ali. <!-- @template:login-google:line -->
6. **O `CF-Connecting-IP` existe apenas atrás da Cloudflare.** Localmente a API falsa não vê IP nenhum. Nunca leia o `X-Forwarded-For`: o navegador pode escrevê-lo.
7. **A CSP faz parte do build.** Um script de uma CDN, uma fonte do Google Fonts ou um `style="…"` no markup é bloqueado em produção (e no `npm run preview`) mesmo funcionando no `npm run dev`. Confira uma mudança visível também no preview. Veja o [ADR 0004](adr/0004-strict-content-security-policy.md).
8. **Lock file.** Gere o `package-lock.json` no Linux, onde o CI roda. Um lock file feito no Windows pode fazer o `npm ci` falhar no CI Linux com `Missing: … from lock file`: os pacotes opcionais de WebAssembly do Tailwind e do rolldown precisam do `@emnapi/*` no nível superior, e o npm no Windows os aninha ou os descarta. Todo `npm install` ou `npm uninstall` no Windows pode desfazer uma correção, então repita a receita depois de cada mudança de dependência. Regenere o lock a partir de uma cópia que contenha apenas o `package.json` e o `package-lock.json`: `docker run --rm -v <copy>:/work -w /work node:24-slim npm install --package-lock-only`, depois `npm ci --dry-run` no mesmo container (no Git Bash, defina `MSYS_NO_PATHCONV=1`). Não reconstrua o lock do zero no Windows. Baixar a imagem é um download: faça-o deliberadamente. O Dependabot roda no Linux, então os pull requests dele são seguros.
9. **Um `503` não é um problema de sessão.** A API fora do ar nunca deve deslogar o usuário: apenas um `401` com um código que encerra a sessão faz isso.
10. **O TypeScript está em `~5.9.3`.** A configuração está pronta para a 6 (sem `baseUrl`, `paths` relativos) e a checagem de tipos passa na 6.0.3. O `typescript-eslint` suporta até `<6.1.0`, então não passe da 6.0 até que ele passe.
11. **O Safari não mantém cookies `Secure` em `http://localhost`.** Chrome, Edge e Firefox tratam o `localhost` como um contexto seguro e os mantêm; no Safari o login parece funcionar e a sessão nunca começa. Use outro navegador no trabalho local, ou sirva o app por HTTPS.
12. **Os testes ponta a ponta precisam das portas 4010 e 8788.** Eles reaproveitam um servidor que já esteja ali, e o que você roda com o `npm run dev` tem um token de acesso longo e um refresh rápido, então os testes de sessão falham contra ele. Pare-o primeiro.
13. **O code do login do Google funciona uma vez, e o React roda os efeitos duas vezes em desenvolvimento.** O `CallbackPage` protege a troca com uma ref. Não a remova. <!-- @template:login-google:line -->
