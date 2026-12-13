# Template: react-bff-cloudflare

Base para aplicações web que autenticam usuários e conversam com uma API por meio de um backend for the frontend: **React 19 · TypeScript · Vite · Tailwind 4 · TanStack Query · React Router · Cloudflare Pages Functions · Vitest**.

Ele foi extraído de dois apps do mesmo autor, um painel administrativo com login por e-mail e senha e um app de finanças pessoais com login do Google, que compartilham o mesmo tratamento de sessão, e mantém o que os dois têm em comum. Este arquivo é para quem **usa ou evolui o template**. O `npm run init` o apaga, então ele nunca chega a um projeto.

## Criar um projeto

Há duas formas de obter uma cópia: no GitHub, **Use this template** no repositório do template (copia os arquivos sem o histórico); ou copiar esta pasta à mão. Depois:

1. Copie esta pasta para o local do novo repositório (não copie `node_modules`, `.git`, `dist` nem `.wrangler`). Pule este passo se você usou **Use this template**.
2. Na cópia, rode:

   ```bash
   npm run init -- --name orders-web --login password
   ```

   | Opção | Efeito |
   |---|---|
   | `--name <name>` | Obrigatória. kebab-case, no máximo 50 caracteres. Substitui o nome do pacote, o valor do header de CSRF, as chaves do storage do navegador, o nome do canal da sessão e do lock, e a documentação. |
   | `--login <password\|google>` | Obrigatória. `password`: e-mail e senha. `google`: Google, com PKCE. O código, os testes e a documentação do outro são removidos. |
   | `--title "<Title>"` | O nome mostrado no menu, na barra superior, na página de login e no título da página. Padrão: derivado do nome (`orders-web` → `Orders Web`). |
   | `--remove-example` | Apaga a tela de referência `examples`, o módulo de API dela, os textos, os testes e todos os registros dela. |

   O `init` também cria o `.dev.vars` a partir de `.dev.vars.example` com uma `API_KEY` aleatória (a chave nunca é impressa), remove os arquivos do template, remove o script `init` e apaga a si mesmo. Não precisa de `npm install` antes.
3. Siga os "Next steps" que ele imprime: `npm install`, depois `npm run dev`.
4. Edite a descrição de uma linha no `README.md`, depois rode `git init` e faça o primeiro commit.
5. Crie a branch `develop`: o `AGENTS.md` e o workflow presumem `develop` e `main`, e **Use this template** copia apenas a branch padrão.
6. Antes do primeiro deploy, crie o projeto Cloudflare Pages e os environments `dev` e `prd` no GitHub ([docs/DEVELOPMENT.md §7](docs/DEVELOPMENT.md#7-deploy)).

## O que está incluído

| Área | Conteúdo |
|---|---|
| Sessão | Cookies HttpOnly `__Host-` para o token de acesso e o de refresh, refresh com rotação, um refresh por vez entre abas, `GET /auth/me` para saber quem está autenticado, logout por inatividade após 30 minutos, logout em todas as abas, "sair de todos os dispositivos" |
| Login | `password` (e-mail e senha) ou `google` (OAuth com PKCE e `state`), escolhido quando o projeto é criado |
| BFF | Pages Functions: login ou início e troca do Google, refresh, logout, logout-all, e um proxy com uma allowlist de paths e métodos, uma verificação de CSRF, um timeout e o dispositivo do navegador repassado à API |
| Proteções do navegador | Uma CSP com `'self'` em toda diretiva e sem código inline, HSTS, sem framing, `nosniff`, sem referrer, sem indexação |
| App | Um shell (menu lateral no desktop, barra inferior no celular, barra superior, menu do usuário com o idioma), `RequireAuth`, as páginas de sem acesso, serviço indisponível e não encontrado |
| Telas | `PagedListScreen`, `FormDialog`, `ConfirmDialog`, toast, estados, paginação, tabela ou cards: um CRUD completo em `src/pages/examples` |
| Dados | `apiRequest` com a renovação da sessão, `createResource` para as cinco rotas usuais, hooks do TanStack Query |
| Idiomas | Inglês e português, com um dicionário que o compilador verifica |
| API falsa | `mock-api/`: um servidor sem dependências com o login, o fluxo do Google, a rotação do refresh token, o `GET /auth/me` e o recurso de exemplo, usado pelo `npm run dev`, pelos testes e pelo CI |
| Testes | Vitest: o client, o construtor de recursos, a sessão, as Functions com um `fetch` mockado, **as Functions contra a API falsa sem mock**, testes de componente em jsdom, guardrails para um repositório que pode ser público, e **testes ponta a ponta em um navegador real** (Playwright) contra o build servido com os headers reais |
| CI/CD | `validate` (lint, checagem de tipos, testes, build), `audit`, `e2e` (Playwright), deploy de `develop` (preview) e `main` (produção) com o `wrangler`, e Dependabot |
| Docs e IA | `AGENTS.md` (importado pelo `CLAUDE.md`) e `docs/`: arquitetura, convenções, guia de desenvolvimento, contrato da API, regras de segurança, um modelo de ameaças e seis decision records |

## Apenas no repositório do template

Estes arquivos descrevem ou testam o template, então o `npm run init` os apaga e um projeto nunca os herda:

| Arquivo | Finalidade | Configuração única no GitHub |
|---|---|---|
| `TEMPLATE.md`, `CHANGELOG.md`, `SECURITY.md` | O guia, o histórico de versões e a política de segurança do template | Settings → Security → habilite **Private vulnerability reporting** (a política aponta para ele) |
| `.github/workflows/codeql.yml` | Code scanning com CodeQL, gratuito apenas em repositórios públicos (os privados precisam do GitHub Advanced Security) | nenhuma (roda a cada push e semanalmente) |
| `docs/images/`, `e2e/screenshots.spec.ts` | As imagens do README, tiradas do app real: `SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts` (pare o `npm run dev` antes). Rode de novo quando o visual do app mudar | nenhuma |
| `.github/workflows/template-init.yml` | Testa o template **como gerador**: roda o `npm run init` em uma cópia, em quatro combinações (cada login, com e sem o exemplo), confere que nenhum nome, marcador ou arquivo exclusivo do template restou, e roda `npm ci`, lint, checagem de tipos, os testes, o build e os testes ponta a ponta no projeto gerado | nenhuma |

O bloco do `README.md` entre `<!-- @template:only:start -->` e `<!-- @template:only:end -->` (a vitrine) também some.

Para lançar uma versão: adicione as mudanças em `[Não lançado]` no `CHANGELOG.md`, mova-as para uma nova versão e crie o release no GitHub com a tag `vX.Y.Z`.

## Decisões por trás do template

Elas foram tomadas quando o template foi criado. Mude-as no template, não em cada projeto.

1. **Os dois logins, escolhidos no `init`.** Os dois apps diferem no login e em pouca coisa além disso. Cada login são alguns arquivos e alguns blocos marcados; o projeto mantém um. O custo é que o template carrega os dois e o CI prova os dois.
2. **Uma API falsa.** O template precisa rodar para quem não tem nenhuma das APIs contra as quais ele foi construído ([ADR 0005](docs/adr/0005-fake-api.md)). Ela segue o formato do módulo `example` do template de API.
3. **`GET /auth/me` para conhecer a sessão.** Um dos apps o tinha, o outro sondava com uma chamada de listagem porque a API dele não tinha essa rota. O contrato o pede; o [docs/API-CONTRACT.md](docs/API-CONTRACT.md) diz como viver sem ele.
4. **Um tema neutro.** Os apps tinham o visual das suas marcas. Os tokens em `src/index.css` mantêm os nomes do Material 3 (`primary`, `surface`, `on-surface`) com uma paleta simples, então um projeto muda o tema do app alterando valores.
5. **Inglês primeiro.** O idioma padrão é o inglês, e o português está incluído para mostrar o dicionário funcionando. Remova um idioma apagando o objeto dele em cada chamada de `defineMessages`; o compilador os lista.
6. **Sem MFA, gráficos, QR codes nem telas de domínio.** Eles pertencem a um dos apps, não à fundação.
7. **TypeScript 5.9, pronto para a 6.** O `tsconfig.app.json` não tem `baseUrl` (obsoleto no TypeScript 6 e removido no 7) e os paths são relativos ao arquivo. A checagem de tipos dá o mesmo resultado na 5.9.3 e na 6.0.3, então um projeto pode atualizar sem tocar na configuração. Ele fica em `~5.9.3`, como nos apps de origem; a 6.0 funciona, e o `typescript-eslint` suporta até `<6.1.0`.

## O que ficou de fora de propósito

- Tudo que é específico de domínio: as telas de administração (clientes, papéis, usuários, auditoria, MFA) e as telas de finanças (livros, fundos, lançamentos, categorias, dashboards).
- Uma biblioteca de estado, uma de formulários e uma de componentes. O TanStack Query e os componentes compartilhados bastam, e o [docs/CONVENTIONS.md](docs/CONVENTIONS.md) diz para manter assim.
- Sentry, analytics e feature flags: eles trazem hosts de terceiros, que a CSP proíbe por padrão.

## Diferenças em relação aos repositórios de origem (corrigidas na extração)

| Problema na origem | No template |
|---|---|
| `baseUrl` no `tsconfig.app.json`, obsoleto no TypeScript 6 e removido no 7 | `paths` relativos ao arquivo; a checagem de tipos dá o mesmo resultado no TypeScript 5.9.3 e 6.0.3 |
| Testes de componente em apenas um dos apps | Testes de componente em jsdom, e guardrails para segredos e a CSP, no template |
| Os documentos de cada app nomeavam as suas APIs, os seus environments e as suas decisões por número (`M-003`, `W-001`) | Decision records numerados a partir de 0001 e escritos para o template |
| Um `package-lock.json` feito no Windows que falhava o `npm ci` no CI Linux | O lock é regenerado no Linux (armadilha 8 do [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#8-armadilhas-comuns)) |
| Nenhum teste rodava as Functions contra algo além de um `fetch` mockado | O `tests/contract/` as roda contra a API falsa |

## Itens conhecidos herdados dos repositórios de origem

- As **Cloudflare Pages Functions** são uma de duas formas de hospedar isto na Cloudflare; a mais nova é um Worker com assets estáticos ([ADR 0002](docs/adr/0002-cloudflare-pages-functions.md)). Os dois apps usam o Pages, e o código em `server/` não depende dele.
- **O cookie de refresh dura 30 dias** (`REFRESH_COOKIE_MAX_AGE` em `server/cookies.ts`) porque a API não informa às Functions por quanto tempo o refresh token dela vive. Ajuste-o à sua API.

## Evoluir o template

- No GitHub, o repositório está marcado como **template repository** (Settings → General). Os jobs de deploy do `deploy.yml` o ignoram por meio de `!github.event.repository.is_template`, então só `validate` e `audit` rodam ali.
- Mantenha-o **executável**, e mantenha executável o que ele **gera**: o workflow `Test the init script` faz isso a cada push e pull request. Para reproduzir localmente, copie a pasta para outro lugar, rode `npm run init -- --name x-web --login password` (e as outras combinações), depois `npm ci`, `npm run lint`, `npm run check:ts`, `npm run test:run` e `npm run build`; faça isso no Linux, como o CI (veja a nota sobre o lockfile abaixo).
- Ao adicionar um arquivo que só faz sentido no template, inclua-o em `TEMPLATE_ONLY` em `scripts/init.mjs` **e** na lista do workflow acima, ou um projeto o herdará e o workflow falhará.
- Ao adicionar um arquivo que pertence a um login ou ao exemplo, inclua-o em `PASSWORD_FILES`, `GOOGLE_FILES` ou `EXAMPLE_FILES` em `scripts/init.mjs`.
- Comentários marcadores permitem que o `init` personalize arquivos. `// @template:login-password:start` … `// @template:login-password:end` envolvem as linhas do login por senha, `login-google` as do login do Google, e `example` os registros da tela de exemplo (`<!-- … -->` em markdown, `{/* … */}` em JSX). Em uma linha de tabela ou em um item de lista, onde um marcador de bloco quebraria o markdown, termine a linha com `<!-- @template:login-google:line -->`: o `init` descarta a linha inteira quando essa opção não é escolhida e remove apenas o marcador quando é. Um marcador nunca vai no meio de uma frase.
- O `docs/THREAT-MODEL.md` segue a mesma regra: uma ameaça que pertence a um login (hoje a 8, o fluxo do Google, e a 15, força bruta da senha) termina com o marcador de linha desse login, então o `init` a descarta do projeto que tem o outro. Os números são identificadores e nunca são renumerados, então uma tabela gerada pula um. As outras linhas não devem nomear um login, seus arquivos nem seus testes: o workflow `Test the init script` falha se um modelo de ameaças gerado mencionar o login que foi removido.
- Os placeholders são valores reais: `my-web-app` e `My Web App`. Não os use para mais nada, porque o `init` substitui toda ocorrência.
- Um `*.spec.ts` que existe para um login ou para o exemplo precisa dos seus marcadores ou do seu lugar nas listas acima, ou o projeto gerado falha no próprio lint e nos próprios testes.
- Melhorias descobertas em um projeto (um componente melhor, uma convenção) são portadas para o template à mão, com as verificações acima. Os projetos não sincronizam automaticamente com o template.
- O `package-lock.json` é commitado para que o `npm ci` funcione na primeira execução do CI. Regenere-o **no Linux** ao mudar uma dependência (armadilha 8 do [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#8-armadilhas-comuns)). O Dependabot roda no Linux, então os pull requests dele são seguros.
