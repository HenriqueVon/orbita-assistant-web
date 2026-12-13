# Changelog

Todas as mudanças relevantes do template são registradas aqui, seguindo o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Os projetos criados a partir do template não herdam este arquivo (o `npm run init` o apaga).

## [Não lançado]

Primeira versão, extraída de dois apps web do mesmo autor.

### Adicionado

- App React 19 com Vite, Tailwind 4, TanStack Query e React Router: um shell para o desktop e o celular, as páginas de sessão, e uma tela de referência `examples` com lista paginada, criação, edição e exclusão.
- Um backend for the frontend nas Cloudflare Pages Functions: login ou início e troca do Google, refresh, logout e logout de todos os dispositivos, e um proxy com uma allowlist de paths e métodos, uma verificação de CSRF, um timeout e o dispositivo do navegador repassado à API. Os tokens vivem em cookies HttpOnly `__Host-` e nunca são expostos ao JavaScript.
- Dois logins, escolhidos com `npm run init -- --login password|google`: e-mail e senha, ou Google com PKCE e `state`.
- Uma sessão com rotação do refresh token, um refresh por vez entre abas, logout por inatividade, logout em todas as abas e uma verificação de quem está autenticado.
- Uma API falsa (`mock-api/`) que implementa o contrato do `docs/API-CONTRACT.md`, usada pelo `npm run dev`, pelos testes e pelo CI.
- Inglês e português, com um dicionário que o compilador verifica.
- Uma CSP estrita com `'self'` em toda diretiva e sem código inline, e testes que falham se ela for afrouxada.
- Testes: o client, o construtor de recursos, a sessão, as Functions com um `fetch` mockado, as Functions contra a API falsa sem mock, testes de componente em jsdom e guardrails para um repositório que pode ser público.
- GitHub Actions: `validate`, `audit`, deploy de `develop` (preview) e `main` (produção) com o `wrangler`; CodeQL; e um workflow que testa o script `init` em quatro combinações e roda as verificações de cada projeto gerado, os testes ponta a ponta inclusive. Dependabot.
- `npm run init`, um script sem dependências que dá nome a um projeto novo, escolhe o login e pode remover o exemplo.
- `AGENTS.md` (importado pelo `CLAUDE.md`) e `docs/` com arquitetura, convenções, guia de desenvolvimento, contrato da API, regras de segurança e seis decision records.
- Testes ponta a ponta em um navegador real (`npm run test:e2e`, Playwright com o Chrome da máquina, então nada é baixado) contra o build servido pelas Functions com os headers reais e a API falsa: o login, a sessão se renovando sozinha, duas abas fazendo refresh ao mesmo tempo, um logout sem conexão, a CSP, os cookies, o layout em três larguras e a tela de exemplo. Eles rodam como um job de CI próprio, que bloqueia o deploy.
- `docs/THREAT-MODEL.md`: os ativos, as fronteiras de confiança, dezesseis ameaças com a sua mitigação e o teste que a prova, os riscos residuais e o que a API precisa fazer.
- `AGENTS.md`, as instruções para qualquer agente de IA que programe; o `CLAUDE.md` o importa, então há uma única fonte.
- `MOCK_REFRESH_DELAY_MS` para a API falsa, para fazer dois refreshes simultâneos se sobreporem.
- As specs de sessão e segurança também rodam no Firefox, como um job de CI próprio que não bloqueia o deploy (`E2E_FIREFOX=1`; o Firefox é baixado). O WebKit não é coberto, e o modelo de ameaças diz por quê.
- O contrato da API diz que um logout encerra a sessão inteira do token que recebe, mesmo um já substituído.

### Alterado

- A allowlist do proxy amarra os métodos a cada rota (`server/routes.ts`): uma rota somente de leitura nunca recebe um `DELETE` repassado, e o `405` diz o que a rota aceita. O proxy recusa um body de requisição acima de 1 MiB com `413 PAYLOAD_TOO_LARGE` antes de chamar a API. O login e a troca do Google, que qualquer pessoa pode acessar, aceitam no máximo 16 KiB e respondem o mesmo `413`; antes, eles liam o body inteiro.
- O README e o contrato da API não dizem mais que "o contrato não pode se desviar": a API falsa e as Functions não conseguem se afastar sem que um teste falhe, mas nada verifica a API de um projeto.
- Os documentos dizem "nenhum token exposto ao JavaScript" em vez de "nenhum token no navegador", o que não era preciso: os tokens estão no navegador, em cookies que scripts não conseguem ler. Eles também dizem que o HttpOnly não impede que um script faça requisições como o usuário.

### Corrigido

- Um logout que não chega às Functions (sem conexão) não mostra mais a página de login enquanto os cookies ainda são válidos, o que um reload contornaria: a sessão é mantida e o app diz isso. O logout por inatividade fecha a tela de qualquer forma e envia o logout quando o app abre de novo.
- O modelo de ameaças de um projeto gerado não carrega mais a ameaça do login que ele não tem (o fluxo do Google ou a força bruta da senha), nem os arquivos e testes do outro login. Os números não mudam, então uma tabela gerada pula um. O workflow `Test the init script` verifica isso.
- Um logout que cruzava um refresh em andamento podia deixar cookies novos no navegador, definidos pela resposta tardia do refresh depois que o logout os limpou. O logout e o logout de todos os dispositivos agora usam o mesmo lock do refresh.
- O README dizia React Router 7 depois que a dependência passou para a 8.

[Não lançado]: https://github.com/HenriqueVon/template-react-bff-cloudflare/commits/main
