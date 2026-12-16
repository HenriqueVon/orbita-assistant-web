# Contrato da API

O que as Functions (o BFF) esperam da API por trás de `API_URL`. A API falsa em `mock-api/` implementa tudo isso em memória, e o `tests/contract/` roda as Functions reais contra ela, então a API falsa e as Functions não conseguem se afastar sem que um teste falhe. Nada verifica a sua própria API: ela precisa responder do mesmo jeito, ou as Functions mudam (este arquivo, o `mock-api/app.mjs` e o `functions/` mudam juntos).

O navegador nunca vê este contrato: ele só conversa com o `/api` da própria origem ([ARCHITECTURE.md](ARCHITECTURE.md)).

## Convenções

- `API_URL` é a URL base **com o seu path de versão** (por exemplo `https://api.example.com/v1/api`). Toda rota abaixo é relativa a ela.
- Toda requisição leva `x-api-key: <API_KEY>`. Uma requisição sem a chave, ou com a chave errada, é respondida com `401` e código `UNAUTHORIZED`: nunca `403`, que fica para a sessão válida sem acesso a este app.
- Requisições e respostas são JSON (`Content-Type: application/json`).
- Um erro tem o body `{ "message": string, "code": string }`. Um `400` causado pelo body ou pela query também tem `issues: [{ "path": string, "message": string, "code": string }]`.
- O proxy encaminha um body de requisição de no máximo **1 MiB** (`MAX_BODY_BYTES` em `server/body.ts`) e responde `413 PAYLOAD_TOO_LARGE` a um maior sem chamar a API. Aumente o limite para uma rota que receba uploads, ou faça streaming deles.
  - O login, que qualquer pessoa pode acessar, aceita no máximo **16 KiB** (`MAX_AUTH_BODY_BYTES`) e responde o mesmo `413`.
- As Functions adicionam `Authorization: Bearer <access token>` a toda chamada feita por um usuário autenticado, mais o dispositivo do navegador: `X-End-User-IP` (de `CF-Connecting-IP`) e `X-End-User-Agent`. Guarde-os na sessão ou em um log de auditoria se quiser; nunca confie no `X-Forwarded-For`.
- Uma resposta de tokens é `{ "accessToken": string, "tokenType": "Bearer", "expiresIn": number, "refreshToken": string }`. O `expiresIn` é o tempo de vida do token de acesso em segundos; as Functions o usam como tempo de vida do cookie de acesso, então o cookie expira junto com o token.

## Rotas de sessão

| Rota | Body | Sucesso | Erros que o app entende |
|---|---|---|---|
| `POST /auth/login` | `{ email, password }` | `200` tokens | `401 AUTH_INVALID_CREDENTIALS`, `403 FORBIDDEN` (sem acesso a este app), `429` com `Retry-After` |
| `POST /auth/refresh` | `{ refreshToken }` | `200` tokens, com um refresh token **novo** | `401 AUTH_TOKEN_INVALID`, `401 AUTH_SESSION_REVOKED`, `403 FORBIDDEN`, `429`, `503` |
| `POST /auth/logout` | `{ refreshToken }` | `204`, também quando a sessão já acabou | nenhum: o app sempre sai |
| `POST /auth/logout-all` | `{ refreshToken }` | `204`: toda sessão do usuário termina | `401 AUTH_TOKEN_INVALID` |
| `GET /auth/me` | nenhum (Bearer) | `200 { id, name, email, role, tenant: { id, name }, teams: [{ id, name }] }` (`role` é `MEMBER` ou `TENANT_ADMIN`) | `401 AUTH_TOKEN_EXPIRED`, `401 AUTH_TOKEN_INVALID`, `403 FORBIDDEN` |

O que cada uma precisa garantir:

- **O refresh rotaciona o token.** A resposta traz um refresh token novo e o antigo para de funcionar. Usar um token substituído de novo significa que ele vazou: a API responde `401 AUTH_SESSION_REVOKED` e encerra a sessão inteira. É por isso que o navegador garante que apenas um refresh roda por vez, entre abas ([ADR 0003](adr/0003-one-refresh-at-a-time.md)).
- **O logout encerra a sessão inteira do token que recebe, mesmo um token que já foi substituído.** O navegador espera um refresh em andamento antes de fazer logout, mas duas requisições ainda podem se cruzar no caminho até a API (um refresh de uma aba sem Web Locks, uma nova tentativa). Se o logout revogasse apenas o token que recebeu, um refresh respondido um instante antes deixaria um token válido no navegador depois de o usuário sair. Revogar a sessão fecha isso, qualquer que seja a ordem.
- **O `GET /auth/me`** é como o app descobre quem está autenticado e se a sessão funciona. Um token de acesso expirado precisa ser distinguido de um inválido: `AUTH_TOKEN_EXPIRED` faz o app renovar e tentar de novo; qualquer outro `401` encerra a sessão. Uma API sem essa rota pode usar outra chamada autenticada barata: só o `src/auth/probe.ts` muda, e o menu do usuário não mostra nome até ter um.
- **Um `403`** significa que a sessão é válida mas este usuário não tem acesso a este app. O app mostra "sem acesso" e não desloga o usuário.
- **`429` e `5xx`** são temporários. O app mantém a sessão e mostra uma mensagem (com a espera, vinda do `Retry-After`).

## Rotas do produto

O Gateway ([orbita-gateway-api](https://github.com/HenriqueVon/orbita-gateway-api)) define estas rotas, e o app só as chama pelo proxy, cada uma na allowlist com o seu método. Todas pedem o token de acesso e o tenant vem sempre da sessão, nunca do pedido.

| Rota | Body ou query | Sucesso | Erros que o app entende |
|---|---|---|---|
| `POST /ai/requests` | `{ teamId, taskType, input }` (`taskType`: `classify`, `summarize`, `draft` ou `review-code`; `input` de 1 a 20.000 caracteres, com ao menos um que não seja espaço em branco; o texto válido não é alterado) | `200 { teamId, taskType, model, complexity, reason, costCents, output, masked, budget }` (`masked` é `{ cpf, email }`: quantos CPFs e e-mails o Gateway trocou por `[CPF]` e `[EMAIL]` antes do modelo, nunca os valores) | `400`, `404 NOT_FOUND` (uma equipe de que o usuário não faz parte), `403 BUDGET_NOT_CONFIGURED`, `429 BUDGET_EXCEEDED`, `504 MODEL_TIMEOUT` (a tela mostra `reason` e `output` sem tradução. As orientações do Gateway são em português e os trechos extraídos conservam o idioma de origem) |
| `GET /ai/budgets` | nenhum | `200 { items: [{ teamId, teamName, limitCents, usedCents, remainingCents, warning }] }`, só das equipes do usuário; a equipe sem orçamento tem `limitCents` e `remainingCents` nulos | `401` |
| `GET /audit-logs` | `limit`, `cursor`, `teamId`, `status` | `200 { items, nextCursor }`, do mais novo para o mais antigo, sem o conteúdo dos pedidos | `403 INSUFFICIENT_ROLE` (quem não é `TENANT_ADMIN`), `400` |

O campo `output` é texto simples com possíveis quebras de linha. O Office pode incluir partes do conteúdo mascarado. O Dev retorna achados e limites da análise. A tela renderiza esse texto com o escape do React e o copia sem interpretação. A API falsa devolve apenas um texto de teste para esse campo.

O servidor escolhe o modelo a cada pedido (por tipo de tarefa e tamanho da entrada) e o app nunca o escolhe. O custo é simulado, em centavos, e a tela o marca como tal.

## Códigos de erro para os quais o app tem uma mensagem

- A sessão: `AUTH_TOKEN_EXPIRED`, `AUTH_TOKEN_INVALID`, `AUTH_SESSION_REVOKED`, `AUTH_SESSION_MISSING`.
- O login por senha: `AUTH_INVALID_CREDENTIALS`.
- O produto: `BUDGET_EXCEEDED` (`429`, com `Retry-After`), `BUDGET_NOT_CONFIGURED` (`403`), `MODEL_TIMEOUT` (`504`) e `INSUFFICIENT_ROLE` (`403`). Um `429` com um código conhecido mostra a mensagem do código, não a de "muitas tentativas".
- O resto: `FORBIDDEN`, `CSRF_REJECTED`, `API_UNAVAILABLE`, `BFF_MISCONFIGURED`, `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE`, `NETWORK_ERROR`, `NOT_FOUND`, `CONFLICT`.

`CSRF_REJECTED`, `API_UNAVAILABLE`, `BFF_MISCONFIGURED`, `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE` e `NETWORK_ERROR` são produzidos pelas Functions ou pelo navegador; os outros são as respostas da sua API. Qualquer outro código recorre à mensagem do seu status (`src/lib/errors.ts`, `src/i18n/messages/errors.ts`). O app nunca mostra a mensagem bruta do servidor.

## Mudando o contrato

1. Mude este documento.
2. Mude o `mock-api/app.mjs` e o `mock-api/app.d.mts`.
3. Mude as Functions (`functions/`, `server/`) e, se o navegador precisar, o `src/api/`.
4. Rode `npm run test:run`: o `tests/contract/` falha quando as Functions e a API falsa discordam.
5. Adicione uma nova rota ao `server/routes.ts` **de propósito**, com os métodos que a API define para ela e um teste em `tests/bff/routes.spec.ts`: o proxy nunca encaminha "tudo", e nunca um método que a rota não aceita.
