# Contrato da API

O que as Functions (o BFF) esperam da API por trás de `API_URL`. A API falsa em `mock-api/` implementa tudo isso em memória, e o `tests/contract/` roda as Functions reais contra ela, então a API falsa e as Functions não conseguem se afastar sem que um teste falhe. Nada verifica a sua própria API: ela precisa responder do mesmo jeito, ou as Functions mudam (este arquivo, o `mock-api/app.mjs` e o `functions/` mudam juntos).

O navegador nunca vê este contrato: ele só conversa com o `/api` da própria origem ([ARCHITECTURE.md](ARCHITECTURE.md)).

## Convenções

- `API_URL` é a URL base **com o seu path de versão** (por exemplo `https://api.example.com/v1/api`). Toda rota abaixo é relativa a ela.
- Toda requisição leva `x-api-key: <API_KEY>`. Uma requisição sem a chave correta é respondida com `401` e código `UNAUTHORIZED`.
- Requisições e respostas são JSON (`Content-Type: application/json`).
- Um erro tem o body `{ "message": string, "code": string }`. Um `400` causado pelo body ou pela query também tem `issues: [{ "path": string, "message": string, "code": string }]`.
- O proxy encaminha um body de requisição de no máximo **1 MiB** (`MAX_BODY_BYTES` em `server/body.ts`) e responde `413 PAYLOAD_TOO_LARGE` a um maior sem chamar a API. Aumente o limite para uma rota que receba uploads, ou faça streaming deles.
  - O login, que qualquer pessoa pode acessar, aceita no máximo **16 KiB** (`MAX_AUTH_BODY_BYTES`) e responde o mesmo `413`. <!-- @template:login-password:line -->
  - A troca do Google, que qualquer pessoa pode acessar, aceita no máximo **16 KiB** (`MAX_AUTH_BODY_BYTES`) e responde o mesmo `413`. <!-- @template:login-google:line -->
- As Functions adicionam `Authorization: Bearer <access token>` a toda chamada feita por um usuário autenticado, mais o dispositivo do navegador: `X-End-User-IP` (de `CF-Connecting-IP`) e `X-End-User-Agent`. Guarde-os na sessão ou em um log de auditoria se quiser; nunca confie no `X-Forwarded-For`.
- Uma resposta de tokens é `{ "accessToken": string, "tokenType": "Bearer", "expiresIn": number, "refreshToken": string }`. O `expiresIn` é o tempo de vida do token de acesso em segundos; as Functions o usam como tempo de vida do cookie de acesso, então o cookie expira junto com o token.

## Rotas de sessão

| Rota | Body | Sucesso | Erros que o app entende |
|---|---|---|---|
| `POST /auth/login` | `{ email, password }` | `200` tokens | `401 AUTH_INVALID_CREDENTIALS`, `403 FORBIDDEN` (sem acesso a este app), `429` com `Retry-After` | <!-- @template:login-password:line -->
| `POST /auth/exchange-code` | `{ code, codeVerifier, redirectUri }` | `200` tokens | `401 AUTH_CODE_INVALID`, `403 FORBIDDEN`, `429` com `Retry-After` | <!-- @template:login-google:line -->
| `POST /auth/refresh` | `{ refreshToken }` | `200` tokens, com um refresh token **novo** | `401 AUTH_TOKEN_INVALID`, `401 AUTH_SESSION_REVOKED`, `403 FORBIDDEN`, `429`, `503` |
| `POST /auth/logout` | `{ refreshToken }` | `204`, também quando a sessão já acabou | nenhum: o app sempre sai |
| `POST /auth/logout-all` | `{ refreshToken }` | `204`: toda sessão do usuário termina | `401 AUTH_TOKEN_INVALID` |
| `GET /auth/me` | nenhum (Bearer) | `200 { id, name, email }` | `401 AUTH_TOKEN_EXPIRED`, `401 AUTH_TOKEN_INVALID`, `403 FORBIDDEN` |

O que cada uma precisa garantir:

- **O refresh rotaciona o token.** A resposta traz um refresh token novo e o antigo para de funcionar. Usar um token substituído de novo significa que ele vazou: a API responde `401 AUTH_SESSION_REVOKED` e encerra a sessão inteira. É por isso que o navegador garante que apenas um refresh roda por vez, entre abas ([ADR 0003](adr/0003-one-refresh-at-a-time.md)).
- **O logout encerra a sessão inteira do token que recebe, mesmo um token que já foi substituído.** O navegador espera um refresh em andamento antes de fazer logout, mas duas requisições ainda podem se cruzar no caminho até a API (um refresh de uma aba sem Web Locks, uma nova tentativa). Se o logout revogasse apenas o token que recebeu, um refresh respondido um instante antes deixaria um token válido no navegador depois de o usuário sair. Revogar a sessão fecha isso, qualquer que seja a ordem.
- **O `GET /auth/me`** é como o app descobre quem está autenticado e se a sessão funciona. Um token de acesso expirado precisa ser distinguido de um inválido: `AUTH_TOKEN_EXPIRED` faz o app renovar e tentar de novo; qualquer outro `401` encerra a sessão. Uma API sem essa rota pode usar outra chamada autenticada barata: só o `src/auth/probe.ts` muda, e o menu do usuário não mostra nome até ter um.
- **Um `403`** significa que a sessão é válida mas este usuário não tem acesso a este app. O app mostra "sem acesso" e não desloga o usuário.
- **`429` e `5xx`** são temporários. O app mantém a sessão e mostra uma mensagem (com a espera, vinda do `Retry-After`).
<!-- @template:login-google:start -->

### O login do Google

O navegador não chama a API para isso. A Function `GET /api/auth/google/start` o redireciona para o **serviço de login** (`AUTH_PUBLIC_URL`, que pode ser a própria API):

```
GET <AUTH_PUBLIC_URL>/v1/api/auth/google
    ?client_id=<AUTH_CLIENT_ID>
    &redirect_uri=<origin of the app>/auth/callback
    &state=<random>
    &code_challenge=<base64url(SHA-256(verifier))>
    &code_challenge_method=S256
```

O serviço envia o usuário ao Google e, quando o usuário volta, redireciona o navegador para `redirect_uri?code=<code>&state=<state>` (ou `?error=<reason>&state=<state>`). Depois a Function `POST /api/auth/exchange` chama `POST /auth/exchange-code` com o `code`, o `codeVerifier` que ela guardou no cookie do PKCE e o mesmo `redirectUri`. O serviço deve:

- comparar o `redirect_uri` com as URLs de redirecionamento registradas para o client **exatamente** (scheme, host, porta, path, sem query), e recusar qualquer outra;
- devolver o `state` sem alteração;
- vincular o code ao `code_challenge` e ao `redirect_uri`, aceitá-lo uma única vez, e conferir o `SHA-256(codeVerifier)` contra o challenge na troca.

A API falsa faz tudo isso para o usuário de demonstração, sem o Google, então o fluxo inteiro roda localmente.
<!-- @template:login-google:end -->
<!-- @template:example:start -->

## O recurso de exemplo

`/examples` é o recurso de referência ([src/api/examples.ts](../src/api/examples.ts)). Ele segue o formato do módulo `example` do template de API, então os dois se encaixam. Um recurso seu segue as mesmas cinco rotas, e o `createResource` constrói as chamadas e os hooks dele.

| Rota | Body ou query | Sucesso | Erros |
|---|---|---|---|
| `GET /examples` | `limit` (1 a 100), `offset`, `orderBy` (`id`, `name`, `createdAt`), `orderDirection` (`asc`, `desc`) | `200 { items: Example[], total }` | `400` com `issues` |
| `POST /examples` | `{ name: string (3 a 100), description?: string \| null (no máximo 255) }` | `201 Example` | `400` com `issues`, `409 CONFLICT` quando o nome já existe |
| `GET /examples/:id` | nenhum | `200 Example` | `404 NOT_FOUND` |
| `PATCH /examples/:id` | os mesmos campos, todos opcionais, pelo menos um | `200 Example` | `400`, `404`, `409` |
| `DELETE /examples/:id` | nenhum | `204` | `404` |

`Example` é `{ id, name, description, createdAt, updatedAt }`, com as datas como strings ISO.
<!-- @template:example:end -->

## Códigos de erro para os quais o app tem uma mensagem

- A sessão: `AUTH_TOKEN_EXPIRED`, `AUTH_TOKEN_INVALID`, `AUTH_SESSION_REVOKED`, `AUTH_SESSION_MISSING`.
- O login por senha: `AUTH_INVALID_CREDENTIALS`. <!-- @template:login-password:line -->
- O login do Google: `AUTH_CODE_INVALID`, `LOGIN_STATE_INVALID`. <!-- @template:login-google:line -->
- O resto: `FORBIDDEN`, `CSRF_REJECTED`, `API_UNAVAILABLE`, `BFF_MISCONFIGURED`, `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE`, `NETWORK_ERROR`, `NOT_FOUND`, `CONFLICT`.

`CSRF_REJECTED`, `API_UNAVAILABLE`, `BFF_MISCONFIGURED`, `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE` e `NETWORK_ERROR` são produzidos pelas Functions ou pelo navegador; os outros são as respostas da sua API. Qualquer outro código recorre à mensagem do seu status (`src/lib/errors.ts`, `src/i18n/messages/errors.ts`). O app nunca mostra a mensagem bruta do servidor.

## Mudando o contrato

1. Mude este documento.
2. Mude o `mock-api/app.mjs` e o `mock-api/app.d.mts`.
3. Mude as Functions (`functions/`, `server/`) e, se o navegador precisar, o `src/api/`.
4. Rode `npm run test:run`: o `tests/contract/` falha quando as Functions e a API falsa discordam.
5. Adicione uma nova rota ao `server/routes.ts` **de propósito**, com os métodos que a API define para ela e um teste em `tests/bff/routes.spec.ts`: o proxy nunca encaminha "tudo", e nunca um método que a rota não aceita.
