# Órbita

> A interface da Órbita: o Office (resumir, redigir e classificar texto) e o Dev (revisar trechos de código), sobre o Órbita Gateway, com a auditoria do tenant para o administrador.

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
Entre com `demo@example.com` e `demo-password`.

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
