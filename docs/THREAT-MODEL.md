# Modelo de ameaças

O que o design protege, de quem, como, e o que ele deixa para outros. Ele é curto de propósito: cada linha aponta para o código que faz o trabalho e para o teste que falha se ele parar. As regras a seguir ao escrever código estão em [SECURITY.md](SECURITY.md); os motivos das escolhas estão em [adr/](adr/README.md).

## Ativos

| Ativo | Por que importa |
|---|---|
| A sessão de um usuário (tokens de acesso e de refresh) | Quem a detém age como o usuário, por semanas se o refresh token vazar |
| A API key do app | Ela identifica o app para a API. Uma chave vazada deixa qualquer pessoa chamar a API como este app |
| Os dados que a API devolve a um usuário autenticado | O objetivo do app |
| A integridade do que o usuário envia | Uma requisição forjada não pode alterar dados em nome do usuário |

## Atores e fronteiras de confiança

```
 user's browser ──(1)──▶ Cloudflare edge: static files + Functions ──(2)──▶ the API
   ▲  scripts of the page are                the BFF: holds the tokens                 holds the data and
   │  not fully trusted                      and the key                               the real rules
   └─ pages of other sites, extensions
```

1. **Navegador para Functions.** O navegador não é confiável: ele pode ser conduzido por um script injetado na página, ou por outro site que engana o usuário para fazer uma requisição. As Functions não confiam em nada que ele envia, exceto nos cookies que elas mesmas definiram.
2. **Functions para API.** As Functions são confiáveis e guardam a chave. A API confia na chave e no token e ainda valida tudo.

Fora do escopo: um dispositivo, navegador ou extensão comprometidos do usuário; uma conta comprometida da Cloudflare ou do GitHub; uma violação da API.

## Ameaças e mitigações

| # | Ameaça | Mitigação | Onde | Falha se quebrar |
|---|---|---|---|---|
| 1 | Um script injetado na página **rouba os tokens** | Tokens apenas em cookies `__Host-` HttpOnly; nenhum no JavaScript, no storage ou nas URLs. Apenas o escape do React; sem `dangerouslySetInnerHTML` | `server/cookies.ts`, `src/` | `tests/bff/*`, `tests/contract/` (nenhum token em nenhum body), `tests/repo/guardrails.spec.ts`, `e2e/security.spec.ts` (o que um script da página consegue ver) |
| 2 | O mesmo script **faz requisições como o usuário** | Não dá para impedir com cookies. Limitado pela CSP (sem script inline, sem host externo para enviar dados) e pela API, que verifica toda chamada | `public/_headers` | `tests/repo/csp.spec.ts`, `e2e/security.spec.ts` (nenhuma violação em um navegador real) |
| 3 | **CSRF**: outro site envia uma escrita com os cookies do usuário | `SameSite=Strict`; uma escrita precisa do mesmo `Origin` e de um header personalizado, que um formulário de outro site não consegue definir e que um `fetch` de outro site não consegue enviar sem um preflight que as Functions nunca permitem | `server/security.ts` | `tests/bff/proxy.spec.ts`, `session.spec.ts`, `e2e/security.spec.ts` |
| 4 | Um **subdomínio** ou uma página insegura sobrescreve os cookies | Prefixo `__Host-`: `Secure`, `Path=/`, sem `Domain` | `server/cookies.ts` | `tests/bff/session.spec.ts` (`Set-Cookie` exato) |
| 5 | O proxy vira um **proxy aberto** (qualquer path, qualquer método, um path que sobe) | Uma allowlist de rotas com seus métodos; `.`, `..` e segmentos vazios recusados; cada segmento codificado; a URL base é fixa no servidor; os redirecionamentos não são seguidos | `server/routes.ts`, `functions/api/[[path]].ts`, `server/upstream.ts` | `tests/bff/proxy.spec.ts`, `routes.spec.ts`, `e2e/security.spec.ts` |
| 6 | Um **refresh token é roubado** e reutilizado | A API o rotaciona e encerra a sessão quando um token substituído é usado de novo; o cookie é `Strict` e HttpOnly | a API, `functions/api/auth/refresh.ts` | `tests/contract/` (o replay encerra a sessão) |
| 7 | **Dois refreshes ao mesmo tempo** encerram a sessão de um usuário honesto | Um refresh por vez dentro de uma aba e, com Web Locks, entre abas | `src/api/client.ts`, [ADR 0003](adr/0003-one-refresh-at-a-time.md) | `src/api/client.spec.ts`, `e2e/session.spec.ts` (duas abas, um refresh lento, um navegador real) |
| 8 | **Interceptação do code do OAuth** ou CSRF de login (login do Google) | PKCE com S256; o verifier e o `state` são criados pelas Functions e guardados em um cookie HttpOnly `Lax`; o `state` é comparado antes da troca; um code funciona uma vez; as URLs de redirecionamento são exatas | `functions/api/auth/google/start.ts`, `exchange.ts` | `tests/bff/google.spec.ts`, `tests/contract/` | <!-- @template:login-google:line -->
| 9 | A **API key vaza** | Apenas no environment das Functions; nunca em uma variável `VITE_`, no bundle ou em uma resposta; guardrails e secret scanning | `server/upstream.ts`, `.dev.vars` | `tests/repo/guardrails.spec.ts` |
| 10 | **Clickjacking** | `frame-ancestors 'none'`, `X-Frame-Options: DENY` | `public/_headers` | `tests/repo/csp.spec.ts`, `e2e/security.spec.ts` |
| 11 | **Dados autenticados ficam em um cache** (navegador, proxy, CDN) | `Cache-Control: no-store` em toda resposta de Function e nas respostas do proxy; apenas o `/assets/*`, que não guarda dados, é colocado em cache | `server/upstream.ts` | `tests/bff/proxy.spec.ts` |
| 12 | **Vazamento de informação** por erros ou logs | Mensagens genéricas com um código; a mensagem bruta do servidor nunca é mostrada; os logs carregam um nome de evento e campos seguros, nunca tokens, cookies, codes, senhas ou bodies | `src/lib/errors.ts`, `server/session.ts` | `tests/bff/*` (os logs são verificados) |
| 13 | Um **body enorme** ou uma API lenta esgota a Function | Bodies de requisição acima de 1 MiB (16 KiB para a rota de login, que qualquer pessoa pode acessar) são recusados com `413` antes de serem lidos ou de a API ser chamada; as chamadas à API expiram após 10 segundos | `server/body.ts`, `server/upstream.ts`, a Function de login em `functions/api/auth/` | `tests/bff/proxy.spec.ts` e a spec da Function de login em `tests/bff/` |
| 14 | O usuário **acha que saiu** enquanto a sessão continua viva (logout sem conexão, uma aba fechada) | Um logout que não chega às Functions mantém a sessão e diz isso; o logout por inatividade fecha a tela e envia o logout quando o app abre de novo. Um logout espera um refresh em andamento (usa o mesmo lock), então a resposta tardia desse refresh não consegue definir cookies depois de o logout os limpar | `src/api/client.ts`, `src/auth/AuthProvider.tsx` | `src/auth/AuthProvider.spec.tsx`, `src/layout/UserMenu.spec.tsx`, `src/api/client.spec.ts`, `e2e/session.spec.ts` (sem conexão; um logout durante um refresh lento) |
| 15 | **Força bruta** no login | A API limita as tentativas e responde `429` com `Retry-After`; o app mostra quando tentar de novo e não repete | a API | `src/pages/LoginPage.spec.tsx` | <!-- @template:login-password:line -->
| 16 | Uma **dependência ou workflow comprometidos** | Lock file; Dependabot; CodeQL; `npm audit` no CI; workflows com o menor privilégio; secrets apenas nos environments `dev` e `prd` e nunca em pull requests; sem `pull_request_target` | `.github/` | `tests/repo/guardrails.spec.ts` |

Os números identificam as ameaças e não mudam: um projeto tem um login, então descarta a ameaça que pertence ao outro, e a sua tabela pula esse número.

## Riscos residuais

- **Um script na página ainda pode agir como o usuário** (ameaça 2). A CSP dificulta injetar um e enviar dados para fora; a API deve autorizar toda ação e, nas sensíveis, pedir de novo (uma senha, um código).
- **Nenhum rate limit nas Functions.** O throttling pertence à API; adicione uma regra de rate limiting da Cloudflare em `/api/auth/*` se ela não tiver nenhuma.
- **Navegadores sem Web Locks** podem fazer duas abas disputarem um refresh (ameaça 7), ou um logout contra um refresh (ameaça 14). A detecção de reuso da API então encerra a sessão desse usuário, e uma API cujo logout encerra a sessão inteira ([API-CONTRACT.md](API-CONTRACT.md)) deixa, no pior caso, um cookie que não funciona mais. Raro, e recuperável fazendo login de novo.
- **Os testes rodam no Chrome, e no Firefox para as specs de sessão e segurança** (um job de CI separado). **O WebKit não é coberto**: o Safari não mantém um cookie `Secure` em `http://localhost`, então as specs falhariam por um motivo que não está no código. Web Locks e `BroadcastChannel` existem no Safari, mas nada aqui prova isso lá.
- **As GitHub Actions são fixadas em uma tag de versão, não em um hash de commit.** Uma tag movida poderia mudar o que roda. Fixe-as em um hash se o repositório guardar um segredo valioso.
- **A API falsa não é segura** e nunca deve ficar exposta à internet ([ADR 0005](adr/0005-fake-api.md)).
- **O cookie de refresh dura 30 dias** porque as Functions não conseguem ler o tempo de vida do token; a API faz valer o real.

## O que a API precisa fazer

O app é uma segunda linha de defesa, nunca a única. A API deve: verificar a chave e o token em toda chamada; autorizar cada ação para aquele usuário; validar toda entrada; rotacionar os refresh tokens e detectar reuso; limitar as tentativas de login; manter um log de auditoria; e responder os códigos do [API-CONTRACT.md](API-CONTRACT.md).

## Mantendo este documento verdadeiro

Quando uma mudança adicionar uma rota, um cookie, um header, uma dependência com acesso à rede ou uma nova forma de autenticação, adicione ou altere uma linha, e o teste que a prova. Uma linha sem teste é uma promessa, e deve dizer isso.

Numere uma linha nova depois da última, e nunca reutilize nem renumere uma antiga: revisões e pull requests se referem aos números.
