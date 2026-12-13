# Segurança

As regras de segurança do projeto. O [AGENTS.md](../AGENTS.md) diz aos agentes de IA como aplicá-las; o [ARCHITECTURE.md](ARCHITECTURE.md) mostra onde o app as faz valer; os [adr/](adr/README.md) explicam por quê.

**Este repositório pode ser público.** Qualquer pessoa pode ler todo arquivo, todo commit, toda issue e todo pull request, para sempre, e scanners automáticos os leem em minutos. Trate tudo que você escreve aqui como publicado.

## Princípio de design: sem segurança por obscuridade

O código, a arquitetura e os endpoints são públicos por design. A segurança precisa se sustentar quando um atacante conhece tudo, exceto os segredos:

- toda verificação roda no servidor (as Pages Functions e a API), nunca apenas no navegador;
- nenhuma URL, header ou parâmetro escondido protege coisa alguma;
- o navegador não é confiável: a UI esconde coisas por conveniência, os servidores decidem.

## Regras para tudo que é commitado ou publicado

Elas se aplicam a código, testes, fixtures, documentação, comentários, mensagens de commit, nomes de branch, pull requests, issues, screenshots e logs.

1. **Nenhum segredo, nunca.** Nem em código, exemplos, testes, comentários ou histórico: API keys (o `x-api-key` da API), client secrets, tokens de acesso ou de refresh, cookies, tokens da API da Cloudflare, credenciais de OAuth, senhas, chaves privadas, conteúdo de `.dev.vars` e `.env*`.
2. **Apenas placeholders.** Exemplos e fixtures usam valores obviamente falsos: `example.com`, `replace-with-the-api-key`. Nunca um host, id de conta, nome de projeto, client id ou e-mail reais dos environments de desenvolvimento ou produção.
3. **Nenhum dado pessoal ou de negócio real** em fixtures, screenshots, documentação, issues e pull requests. Invente valores.
4. **Nenhum arquivo capturado.** Não faça commit de arquivos HAR, logs, `dist/`, `.wrangler/`, saída de cobertura, nem screenshots que mostrem cookies, tokens, URLs com codes ou dados pessoais.
5. **Apenas os arquivos que você pretende.** Confira o `git status` e o diff antes de todo commit. O `.dev.vars` e o `.env*` são ignorados de propósito; nunca os adicione à força.

## Regras para o app

6. **Nenhum token ou chave exposto ao JavaScript.** Os tokens vivem apenas em cookies HttpOnly definidos pelas Functions, que um script não consegue ler (ele ainda pode fazer requisições como o usuário enquanto a página está aberta: a CSP e o escape do React é que limitam isso). O `x-api-key` da API é um segredo das Functions. Nada sensível no JavaScript, no `localStorage`, no `sessionStorage`, em uma variável `VITE_` ou em uma URL.
   - O único valor em uma URL é o `code` de login de uso único em `/auth/callback`, e a página o remove assim que o lê. <!-- @template:login-google:line -->
7. **Cookies:** prefixo `__Host-`, `HttpOnly`, `Secure`, `Path=/`, sem `Domain`. Os cookies de sessão são `SameSite=Strict`.
   - O cookie de login de curta duração (PKCE) é `SameSite=Lax`, porque o retorno do Google é uma navegação entre sites, e ele é apagado depois do uso. <!-- @template:login-google:line -->
8. **CSRF:** toda requisição `/api` que não seja `GET` ou `HEAD` precisa do mesmo `Origin` e de `X-Requested-With`, com o nome do projeto como valor.
9. **Allowlist do proxy:** as Functions encaminham apenas os paths conhecidos da API. Nunca a amplie para "tudo". Recuse `.`, `..` e segmentos vazios.
10. **CSP e headers** em `public/_headers`: `default-src 'self'`, sem script inline e sem estilo inline (`style-src 'self'`, sem `unsafe-inline`), sem imagem `data:`, fontes e assets auto-hospedados, sem framing, `nosniff`, sem referrer, sem indexação. Não os enfraqueça para fazer uma mudança funcionar; reporte. O React define os estilos de que precisa pela API de estilo do DOM, que a política permite.
11. **Login:**
   - As credenciais vão para a Function e dela para a API; nunca são armazenadas nem registradas em log, e um login recusado não define cookie. <!-- @template:login-password:line -->
   - O `code_verifier` e o `state` do PKCE são criados pelas Functions e guardados no cookie HttpOnly. O `state` é comparado antes de o code ser trocado. As URLs de redirecionamento são exatas. <!-- @template:login-google:line -->
12. **Erros e logs:** as respostas carregam uma mensagem genérica e um código. Os logs carregam um nome de evento e campos seguros apenas: nunca tokens, cookies, codes, verifiers, chaves, senhas, bodies de requisição ou de resposta.
13. **Comportamento da sessão:** um `503` da API não é um problema de sessão e nunca desloga o usuário; um login ou code recusado nunca dispara um refresh; o logout e o logout por inatividade alcançam todas as abas.
14. **Entrada:** trate todo valor da API como texto não confiável ao renderizar (apenas o escape do React; sem `dangerouslySetInnerHTML`). Valide no navegador as mesmas regras que a API verifica, pelas mensagens; a API as verifica de novo.

## Regras para dependências e CI

15. **Nenhuma dependência nova sem necessidade demonstrada.** Prefira pacotes conhecidos e mantidos. Faça commit do `package-lock.json`. Revise os pull requests do Dependabot; leia o changelog de uma atualização major.
16. **Os workflows usam o menor privilégio.** `permissions: contents: read` por padrão. Os secrets existem apenas nos environments `dev` e `prd` do GitHub e são usados apenas pelos jobs de deploy, que rodam em pushes para `develop` e `main`, nunca em pull requests.
17. **Nunca use `pull_request_target`** nem rode código de um fork com secrets. Nunca imprima um secret em um log de workflow. Use actions de publicadores oficiais.
18. **Token da Cloudflare:** restrito a *Cloudflare Pages: Edit* em uma conta, um por environment se você quiser revogá-los de forma independente.

O `tests/repo/` verifica as regras que uma máquina consegue verificar (segredos, placeholders, a CSP, o workflow). Não edite uma regra ali para fazer uma mudança passar.

## O que este design não garante

- **Um login de verdade para a API falsa.** O `mock-api/` tem um usuário de demonstração e guarda os tokens em memória. Ele é para desenvolvimento, nunca para um servidor que alguém possa alcançar.
- **Proteção contra uma API ou conta da Cloudflare comprometida.** As Functions confiam na API e guardam a chave dela.
- **Um rate limit.** O throttling do login pertence à API (a falsa mostra como o app reage a um `429`). Adicione uma regra de rate limiting da Cloudflare em `/api/auth/*` se a API não tiver nenhuma.
- **Segurança de conteúdo para HTML fornecido pelo usuário.** O app nunca renderiza HTML vindo da API. Se uma tela precisar, sanitize-o com uma biblioteca mantida e mantenha a CSP.

## Configurações que o dono deve ativar no GitHub

O assistente não consegue mudar as configurações do repositório. Ative estas e mantenha-as ativas:

- **Secret scanning** e **push protection** (Settings → Code security). A push protection bloqueia um push que contenha um segredo conhecido.
- **Alertas do Dependabot** e **security updates**; o repositório já tem atualizações semanais de versão.
- **Private vulnerability reporting.**
- **Branch protection** para `main` e `develop`: exija o check `validate` e um pull request; sem force push.
- **Actions → General:** permissões padrão do token somente leitura; exija aprovação para pull requests de colaboradores externos.
- **Environments** `dev` e `prd`: os secrets da Cloudflare vivem aqui; adicione required reviewers ao `prd`.
- Autenticação de dois fatores nas contas do GitHub e da Cloudflare.

## Se um segredo for exposto

Presuma que ele já foi copiado, mesmo que você o apague um minuto depois. Nesta ordem:

1. **Revogue ou rotacione primeiro.** A API key: mude-a na API e atualize o secret das Functions. Um token da Cloudflare: gere um novo. Um secret de OAuth: redefina-o no provedor e no serviço de login.
2. Confira os logs dos serviços em busca de uso do valor antigo.
3. Só então remova-o dos arquivos e, se necessário, do histórico. Reescrever o histórico não desfaz a exposição, e é feito pela pessoa dona, nunca pelo assistente.
4. Registre o que aconteceu e o que mudou em um [ADR](adr/README.md) se uma regra precisar mudar.
