# Órbita

> A interface da Órbita: o Office (resumir, redigir e classificar texto) e o Dev (revisar trechos de código), sobre o Órbita Gateway, com a auditoria do tenant para o administrador.

Este é o frontend do desafio de Tech Lead. A documentação central (SDD, arquitetura, fluxos, evals, roadmap, instalação e evidências) está no [orbita-product-docs](https://github.com/HenriqueVon/orbita-product-docs), e o backend está no [orbita-gateway-api](https://github.com/HenriqueVon/orbita-gateway-api).

Um app React que autentica usuários e conversa com o Gateway por meio de um backend for the frontend (BFF) nas Cloudflare Pages Functions. Os tokens vivem em cookies HttpOnly e nunca são expostos ao JavaScript. As telas:

- **Office:** resumir, redigir e classificar texto, com o modelo que o Gateway escolhe para cada pedido.
- **Dev:** revisar um trecho de código pelo mesmo caminho.
- **Auditoria:** o histórico de pedidos do tenant, só para o `TENANT_ADMIN`.

Em todas, o resultado mostra o modelo, o motivo da escolha, o custo simulado, o saldo da equipe e quantos CPFs e e-mails foram mascarados. Os resultados são simulados: nenhum modelo real é chamado.

Para testar, envie o exemplo longo do Office e confira as datas e o orçamento extraídos. No Dev, o exemplo curto acessa uma posição fora do vetor. Substitua `events[events.length]` por `events.at(-1)` e repita o envio para observar a mudança. Essa segunda chamada usa novamente o orçamento da equipe.

**Stack:** TypeScript · React 19 · Vite · Tailwind 4 · TanStack Query · React Router · Cloudflare Pages Functions · Vitest.

## Início rápido, com o Gateway real

É o caminho para avaliar o produto: o login, o orçamento, o roteamento e a auditoria vêm do Gateway de verdade.

Requisitos: Node.js 24 (veja `.nvmrc`), npm e o Gateway rodando e com o seed aplicado. Siga o README do [orbita-gateway-api](https://github.com/HenriqueVon/orbita-gateway-api) até o `npm run dev` e anote a `PORT` (padrão `3000`) e a `API_KEY` do `.env` dele. Depois, neste repositório:

```bash
npm ci
```

```bash
cp .dev.vars.example .dev.vars
```

No PowerShell, use `Copy-Item .dev.vars.example .dev.vars`. No `.dev.vars` (nunca o versione), defina:

| Variável | Valor |
|---|---|
| `API_URL` | `http://127.0.0.1:<PORT>/v1/api`, com a `PORT` do Gateway |
| `API_KEY` | a mesma `API_KEY` do `.env` do Gateway |

Use `127.0.0.1` e não `localhost`: com outro serviço na mesma porta do lado do IPv4, o `localhost` pode chegar a ele em vez de ao Gateway. As Functions leem o `.dev.vars` só quando iniciam; reinicie-as depois de alterá-lo. Inicie as Functions e o Vite, em dois terminais, **sem** a API falsa:

```bash
npm run dev:functions
```

```bash
npm run dev:web
```

Abra http://localhost:5173 (não `127.0.0.1` nem a porta 8788) e entre com um usuário do seed, por exemplo `admin.alfa@example.com`, com a senha de `SEED_PASSWORD` do Gateway. A lista dos quatro usuários e os orçamentos de cada equipe estão na [tabela de usuários e orçamentos](https://github.com/HenriqueVon/orbita-product-docs/blob/develop/INSTALACAO.md#usuários-e-orçamentos-da-demonstração).

Se mudar a porta do Gateway, ajuste `API_URL`. A porta 8788 das Functions também está no proxy de `vite.config.ts`. Se trocar a porta 5173 do Vite, abra o endereço correspondente no navegador.

## Alternativa de desenvolvimento, com a API falsa

Em um clone novo, copie `.dev.vars.example` para `.dev.vars`. Se o arquivo já existe, confira que `API_URL` aponta para a API falsa local na porta 4010. Sem o Gateway, o `npm run dev` inicia a API falsa deste repositório (porta 4010), as Functions (8788) e o Vite (5173), e o `.dev.vars` pode ficar com os valores do exemplo:

```bash
npm ci
```

```bash
npm run dev
```

Abra http://localhost:5173 e entre com `demo@example.com` e `demo-password`.

| | Gateway real | API falsa |
|---|---|---|
| Usuários | Os quatro do seed, de dois tenants | Um só, `demo@example.com` |
| Orçamento, roteamento e auditoria | Regras de verdade, no PostgreSQL | Simulados no código, para os testes |
| Respostas | Resumos extrativos, rascunhos, classificação e revisão sintática | Frase de teste com tarefa e tamanho, sem análise de conteúdo |
| Para que serve | Avaliar o produto | Desenvolver e testar a interface sem banco |
| Testes e CI | Não usa | Usa: o `test:run` e o `test:e2e` rodam contra ela |

A API falsa segue o contrato de [docs/API-CONTRACT.md](docs/API-CONTRACT.md), e há testes de contrato que a mantêm igual ao que as Functions esperam do Gateway.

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

O `npm run test:e2e` conduz o app num navegador real (Playwright) contra a API falsa. Ele usa o Chrome já instalado (`E2E_CHANNEL=msedge` troca por outro; `npx playwright install chromium` baixa um) e precisa das portas 4010 e 8788 livres: pare o `npm run dev` antes.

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
