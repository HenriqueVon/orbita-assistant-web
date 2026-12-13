# My Web App — Instruções para agentes

As instruções para qualquer agente de IA que programe neste repositório (Claude Code, Codex, Cursor, Copilot e outros): o `CLAUDE.md` importa este arquivo, então há uma única fonte. Como operar aqui: um app React com um backend for the frontend (BFF) nas Cloudflare Pages Functions. As regras ficam em `docs/`; este arquivo não as repete.

## 1. Leia antes de mudar o código

- [docs/SECURITY.md](docs/SECURITY.md): **este repositório pode ser público.** Leia-o antes de qualquer mudança.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): como o app é construído hoje.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): como trabalhar aqui, com comandos, guias passo a passo e armadilhas.
- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): as regras que o código novo deve seguir (MUST / SHOULD / AVOID).
- [docs/API-CONTRACT.md](docs/API-CONTRACT.md): o que as Functions esperam da API.
- [docs/adr/](docs/adr/README.md): as decisões por trás das fundações. Leia-as antes de mudar a sessão, os cookies, a CSP ou o deploy.

Leia as seções relevantes para a tarefa antes de editar.

## 2. Fonte da verdade

- **O código commitado é a fonte da verdade.** Infira arquitetura, padrões e convenções a partir do `HEAD`.
- Mudanças locais não commitadas não são arquitetura oficial. Não as copie, não as documente e não as trate como padrão. Considere-as apenas quando o usuário pedir explicitamente.
- Se a branch local estiver atrás do remoto ou divergir dele, avise antes de fazer mudanças. Não faça pull, merge, rebase nem mude para o estado do remoto, a menos que o usuário peça explicitamente.
- Para o contrato da API, o código da API vence a documentação dela e este app. Se eles discordarem (paths, formatos, status codes, códigos de erro, parâmetros de query), reporte; não contorne em silêncio.
- Quando a documentação e o código discordarem, o código vence. Reporte a divergência.

## 3. Regra de produto

O app mostra apenas dados reais da API. Uma tela que a API ainda não consegue alimentar diz isso ("em breve"); nunca a preencha com dados de exemplo. Não calcule o que a API não define. Necessidades que dependem de uma mudança na API (filtros, agregações, um endpoint) são listadas para o dono da API; não as contorne com leituras grandes no navegador. Não presuma a intenção do produto: se a resposta não estiver em `docs/`, pergunte.

## 4. Segurança — repositório público

Leia o [docs/SECURITY.md](docs/SECURITY.md); estas são as regras a aplicar em toda tarefa:

- **Nunca escreva um segredo em lugar nenhum**: código, testes, fixtures, documentação, comentários, texto de mensagem de commit, texto de pull request. Use placeholders (`example.com`, `replace-with-…`). Nenhum host real, id de conta, nome de projeto, client id ou e-mail dos environments de dev ou prod.
- **Nenhum dado pessoal ou de negócio real**, nem mesmo em testes, documentação ou exemplos. Invente valores.
- Nunca leia, imprima nem faça commit do conteúdo de `.dev.vars` ou `.env*`. Confira que um valor está definido sem mostrá-lo.
- Nenhum token, API key ou `client_secret` chega ao JavaScript do navegador, ao `localStorage`, a uma variável `VITE_` ou a uma URL. Os tokens vivem nos cookies HttpOnly definidos pelas Functions.
  - A única exceção é o `code` de login de uso único em `/auth/callback`, removido na hora. <!-- @template:login-google:line -->
- Toda chamada passa por `/api` e pelo `apiRequest` (`src/api/client.ts`). Nunca chame a API a partir do navegador.
  - A única visita do navegador a outro serviço é o redirecionamento que inicia o login com Google. <!-- @template:login-google:line -->
- Uma nova rota de API para o app deve ser adicionada a `server/routes.ts` de propósito, com os métodos que a API define para ela e um teste. Nunca a amplie para "tudo", e nunca permita um método de que a rota não precisa.
- Mantenha a verificação de CSRF, os atributos dos cookies e a CSP (`public/_headers`). Não enfraqueça nenhum deles para fazer uma tarefa ou um teste passar; reporte.
- Não registre em log tokens, cookies, códigos, chaves, senhas, bodies de requisição nem valores pessoais. Os logs levam apenas um nome de evento e campos seguros.
- Não adicione uma dependência, uma GitHub Action nem uma permissão de workflow sem necessidade demonstrada. Nunca use `pull_request_target`.
- **Antes de reportar uma mudança como concluída**, varra o diff e os arquivos novos em busca de segredos e dados pessoais (chaves, tokens, JWTs, chaves privadas, e-mails, hosts reais) e diga que o fez. O teste de guardrail (`tests/repo/guardrails.spec.ts`) deve passar; não o edite para fazer uma mudança passar.
- Se um segredo puder ter sido exposto, diga isso na hora e siga o [docs/SECURITY.md](docs/SECURITY.md#se-um-segredo-for-exposto): a pessoa dona o revoga primeiro. Nunca reescreva o histórico.
- Você não pode mudar configurações do GitHub nem da Cloudflare. Quando uma regra precisar de uma ([docs/SECURITY.md](docs/SECURITY.md#configurações-que-o-dono-deve-ativar-no-github)), avise o usuário.

## 5. Convenções

Siga o [docs/CONVENTIONS.md](docs/CONVENTIONS.md). As que vale lembrar:

- **Estrutura:** uma pasta por tela em `src/pages/`; componentes compartilhados entre telas em `src/components/`; um módulo por recurso em `src/api/`. Nada além de rotas em `functions/`.
- **Dados:** um hook do TanStack Query por recurso, com suas query keys. As mutations invalidam exatamente as queries que mudam. Componentes nunca chamam `fetch`.
- **Estados:** toda tela que carrega dados mostra os estados de carregamento, vazio e erro, com uma mensagem clara no idioma do usuário.
- **Erros:** as mensagens vêm de `errorMessage` (`src/lib/errors.ts`), pelo código de erro da API. Um `503` não é um problema de sessão.
- **Validação:** verifique no navegador as mesmas regras que a API verifica, para que as mensagens estejam no idioma do usuário. A API as verifica de novo.
- **Ações destrutivas:** use um diálogo de confirmação que diga o que acontece e com o quê.
- **Idioma:** todo texto da interface vem do dicionário em `src/i18n/messages/` (`useT()`), escrito uma vez para os dois idiomas. Nunca escreva um texto da interface em um componente. Números e datas passam pelo `useFormat()`. Código e comentários são em inglês; a documentação, as mensagens de commit e os PRs são em português.
- **Estilo:** cores e tamanhos vêm dos tokens em `src/index.css`. Sem atributo `style` no markup, sem script inline, sem host externo: a CSP os proíbe.
- **Simplicidade:** escreva código simples para a próxima pessoa desenvolvedora. Nenhuma dependência, abstração ou biblioteca de estado nova sem necessidade demonstrada.

## 6. Verificação

Antes de reportar uma mudança como concluída, execute e reporte:

1. `npm run lint`: sem erros nem warnings.
2. `npm run check:ts`.
3. `npm run test:run`. O `npm run test` inicia o modo watch. Uma tela nova com formulário, diálogo ou fluxo do usuário recebe um teste de componente (`*.spec.tsx`, com `// @vitest-environment jsdom` no topo).
4. `npm run build`.
   - `npm run test:e2e` quando a mudança tocar a sessão, as Functions, os headers, os cookies ou um fluxo entre páginas. Ele precisa do Chrome e das portas 4010 e 8788 livres (pare o `npm run dev`); se não puder rodar, diga isso.
5. Para uma mudança visível: abra-a no navegador e confira, em larguras de celular e de desktop.
6. `git status` e `git diff`: apenas os arquivos pretendidos; sem código de debug (`console.log`, campos temporários); a varredura de segredos da seção 4.

Use apenas os scripts do `package.json`. "Compila" não é "pronto".

## 7. Ambiente local

- Rode como o [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) diz: o `npm run dev` inicia a API falsa, as Functions e o Vite. Rode servidores de longa duração em segundo plano.
- Antes de iniciar um servidor, confira o que já escuta nas portas 4010, 5173 e 8788: o usuário pode tê-los rodando. Use esses em vez de iniciar cópias.
- No Windows, parar o processo do npm pode deixar o `wrangler` e o `workerd.exe` rodando na porta 8788. Encerre os que você iniciou ao terminar, e não os que o usuário roda; a receita está no [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#8-armadilhas-comuns).
- O `wrangler pages dev` lê o `.dev.vars` apenas na inicialização, e ele guarda valores reais quando o projeto aponta para uma API real. Nunca o imprima, e nunca mantenha uma cópia dele no projeto.
- **Lock file.** Gere o `package-lock.json` no Linux; um lock file gerado no Windows pode fazer o `npm ci` falhar no CI ([docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#8-armadilhas-comuns), armadilha 8). Baixar a imagem do Docker de que ele precisa é um download: pergunte antes.
- Fazer login e todo create, update ou delete escrevem no banco da API para a qual o app aponta. Antes de qualquer teste que faça login ou mude dados em um environment real, pergunte antes e diga qual é o environment, sem credenciais.

## 8. Documentação

Atualize apenas quando a mudança a alterar:

- como o app é construído (caminho da requisição, sessão, rotas, camada de dados, pastas) → `docs/ARCHITECTURE.md`;
- como rodá-lo ou implantá-lo → `docs/DEVELOPMENT.md`;
- o que a API deve fornecer → `docs/API-CONTRACT.md`, a API falsa e o teste de contrato;
- uma regra para código novo → `docs/CONVENTIONS.md` (ou este arquivo);
- uma regra de segurança → `docs/SECURITY.md`;
- uma decisão tomada → um novo registro em `docs/adr/`. Uma decisão ainda em aberto é uma decisão, não uma tarefa: apresente as opções ao usuário.

Ao fim de uma tarefa, liste tudo que foi descoberto no caminho e em que a próxima sessão tropeçaria (uma pegadinha de ferramenta ou de deploy, uma regra que se mostrou necessária), e onde isso pertence: uma pegadinha vai para a seção 8 do `docs/DEVELOPMENT.md`. Se não houver nada, diga isso.

### Documentação de produto

A documentação de produto e de arquitetura da Órbita fica no repositório `orbita-product-docs`. Antes de dar uma mudança por concluída, verifique se ela altera comportamento, contrato, arquitetura, segurança, operação ou decisões do produto:

- Se alterar, atualize o documento correspondente no `orbita-product-docs` no mesmo trabalho e cite o link no PR. Mapa: regra de produto, escopo ou requisito → `SDD.md` e `MATRIZ-REQUISITOS.md`; arquitetura e fluxo de requisição → `ARQUITETURA.md`; decisão nova ou revisada → um ADR em `decisoes/`; fluxos de Office e Dev → `FLUXOS.md`; roteamento e qualidade das respostas → `EVALS.md`; comandos de execução e demonstração → `DEMO.md`; prazo, ordem e cortes → `PLANO-4-DIAS.md` e `ROADMAP.md`.
- Se não alterar, escreva no PR uma frase dizendo que nenhum documento de produto mudou.
- Não edite o `orbita-product-docs` sem que o usuário peça ou aprove; proponha a mudança.

## 9. Git e publicação

- **Antes de escrever qualquer código, verifique a branch atual (`git branch --show-current`). Ela deve ser `develop`.** Se não for, pare, reporte a branch e peça ao usuário para trocar. Não troque de branch, não faça pull nem crie branches por conta própria.
- Não faça commit, push nem crie branches. O usuário faz isso.
- Não reescreva o histórico: sem force push, rebase ou amend. Não execute comandos destrutivos (`reset --hard`, `clean`, `checkout -- <file>`) sem autorização explícita.
- Branches de feature entram em `develop` por pull request, depois `develop` em `main`, sempre com um merge commit.
- Mostre rascunhos (texto de pull request, issues, comentários) antes de publicá-los. Eles podem ser públicos: aplique a seção 4 a eles também.
- Não crie issues, labels, milestones nem mudanças no project board, a menos que o usuário peça.
- Não faça deploy, e não mude o projeto Cloudflare Pages, seus secrets nem as configurações do repositório.

## 10. Checklist de conclusão

- [ ] Escopo respeitado; sem mudanças não relacionadas
- [ ] Nenhum segredo, host real, id real ou dado pessoal em nenhum lugar do diff (varredura feita)
- [ ] As regras de segurança da seção 4 respeitadas; teste de guardrail verde
- [ ] Convenções respeitadas; o contrato da API conferido no código dele
- [ ] lint · checagem de tipos · testes · build ok (resultados mostrados)
- [ ] Diff revisado; sem arquivos não intencionais
- [ ] Documentação atualizada apenas onde necessário; aprendizados listados com seu destino, ou "nada a registrar"
- [ ] Documentação de produto (`orbita-product-docs`) verificada: atualizada, ou PR diz que nada mudou
- [ ] Sem commit, sem push
