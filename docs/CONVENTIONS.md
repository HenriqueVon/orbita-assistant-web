# Convenções do Órbita

## 1. Finalidade

Este documento responde a uma pergunta: **quando eu escrevo código novo neste repositório, quais regras devo seguir?** É um livro de regras. A maior parte delas vem dos dois apps de onde o template foi extraído, e muitas são verificadas por ferramentas ou testes.

| Documento | Responde |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Como o app é construído hoje. |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Como trabalhar no repositório: setup, comandos, guias passo a passo. |
| **CONVENTIONS.md** | Quais regras o código novo segue. |
| [SECURITY.md](SECURITY.md) | As regras de segurança. Elas vêm primeiro quando discordam deste arquivo. |

| Nível | Significado |
|---|---|
| **MUST** | Obrigatório: uma invariante do projeto, verificada por ferramentas ou testes, ou uma decisão consolidada. |
| **SHOULD** | Convenção fortemente estabelecida; exceções são possíveis, mas precisam ser justificadas. |
| **AVOID** | Um padrão que não deve ser introduzido sem uma decisão explícita. |

---

## 2. Princípios gerais

1. **Tudo passa pelo `/api`.** O navegador nunca chama a API, e nunca guarda um token ou uma chave.
2. **Componentes nunca chamam `fetch`.** As telas chamam hooks; os hooks chamam o `apiRequest`.
3. **Toda tela mostra os seus estados:** carregando, erro e vazio, com uma mensagem clara no idioma do usuário.
4. **A API decide.** O navegador verifica as mesmas regras para as mensagens; a API as verifica de novo.
5. **A legibilidade humana vem primeiro.** Escreva código simples para a próxima pessoa desenvolvedora. Nenhuma dependência, abstração ou biblioteca de estado nova sem necessidade demonstrada.

### Design e legibilidade

**MUST**
- Use nomes descritivos, fluxo de controle explícito, funções pequenas e comentários que dizem **por quê**.
- Mantenha uma tela explícita: as colunas, os campos e os textos dela são escritos na própria tela, não construídos a partir de um objeto de configuração.

**AVOID**
- Uma biblioteca de estado global, de formulários ou de componentes "para o caso de precisar". O TanStack Query guarda os dados do servidor e o `useState` guarda o resto.
- Generics e abstrações espertos que economizam algumas linhas e custam uma hora a quem lê.

---

## 3. Estrutura

**MUST**
- Uma pasta por tela em `src/pages/<name>/`; componentes compartilhados entre telas em `src/components/`; um módulo por recurso em `src/api/`.
- O alias de path `@/` para imports a partir de `src/`; imports relativos apenas dentro de uma pasta.
- Uma nova seção do menu é adicionada ao `src/layout/nav-items.ts`, uma única vez. O menu, a barra inferior, os títulos e o título da página leem dele.
- O código das Functions em `functions/` (as rotas) e `server/` (o que elas compartilham). **Testes e helpers nunca vão em `functions/`**: todo arquivo ali vira uma rota.

**SHOULD**
- Nomeie os arquivos pelo que guardam: `OfficePage.tsx`, `AiRequestScreen.tsx`, `ai.ts`, `use-list-view.ts` (hooks e módulos que não são componentes em kebab-case).

---

## 4. Dados

**MUST**
- Um hook do TanStack Query por recurso em `src/api/<resource>.ts`, com as suas query keys. Um recurso com as cinco rotas usuais usa o `createResource`.
- As mutations invalidam exatamente as queries que mudam.
- Toda chamada passa pelo `apiRequest` (`src/api/client.ts`). Ele envia o header de CSRF, renova um token expirado uma vez e nunca adiciona um token.
- Uma nova rota da API é adicionada ao `server/routes.ts` de propósito, com os métodos que a API define para ela e um teste. Nunca a amplie.
- Os tipos espelham a API ([API-CONTRACT.md](API-CONTRACT.md)). As datas chegam como strings ISO e são mostradas pelo `useFormat()`.

**AVOID**
- Ler uma lista grande inteira no navegador para filtrá-la. Pagine com a API (`PagedListScreen`) e, quando ela precisar de um filtro que a API não tem, adicione o filtro à API.
- Dinheiro como um número do JavaScript. Mantenha a string da API, mostre-a com um helper que trabalhe sobre a string, e some em centavos inteiros.

---

## 5. Telas e formulários

**MUST**
- Use `PagedListScreen`, `FormDialog`, `ConfirmDialog` e o toast (`useToast`) para uma tela de CRUD; as telas de Office, Dev e Auditoria não têm CRUD e usam o formulário e a tabela próprios.
- Verifique os campos com o `src/lib/validation.ts`, com os limites da API, antes de enviar. Mova o foco para o primeiro campo com erro (o `FormDialog` faz isso).
- Envie apenas os campos que mudaram em uma edição (`changedFields`).
- Explique um `409` pela operação (`saveErrorMessage`): "já existe" ao criar e atualizar, "em uso" ao excluir.
- Uma ação destrutiva pede uma confirmação que diz o que acontece e com quem. O nome do registro está no texto e no rótulo do botão dele.
- Mostre todo erro da API com o `errorMessage` (pelo código). A mensagem bruta do servidor nunca é mostrada. Um `503` não é um problema de sessão.
- Os rótulos apontam para os seus controles, os erros são `role="alert"`, e todo botão que age sobre um registro diz qual no seu nome acessível.

**SHOULD**
- Use uma página (`/new`, `/:id/edit`) em vez de um diálogo quando um formulário tiver muitos campos; um celular tem pouco espaço.
- Mantenha a página anterior de uma lista na tela, esmaecida, enquanto a próxima carrega.

---

## 6. Idioma

**MUST**
- Todo texto da interface vem do dicionário em `src/i18n/messages/` (`useT()`), escrito uma vez para os dois idiomas com o `defineMessages`. **Nunca escreva um texto da interface em um componente.**
- Números e datas passam pelo `useFormat()`.
- Código e comentários são em inglês. A documentação (os arquivos `.md`), as mensagens de commit e os pull requests são em português, com o prefixo do conventional commits (`docs:`, `feat:`, `fix:`) e os termos técnicos mantidos em inglês.

**SHOULD**
- Um arquivo de dicionário por tela ou grupo de telas, registrado em `src/i18n/messages.ts`.
- Plurais como duas chaves (`.one`, `.other`).

---

## 7. TypeScript, lint e estilo

**MUST**
- `strict`, nenhum `any` sem um motivo em um comentário, e nenhum código sem uso. `npm run lint` e `npm run check:ts` passam sem erros nem avisos.
- Nenhum `console.log` (`console.error` e `console.warn` apenas para os eventos das Functions). Os logs carregam um nome de evento e campos seguros: nunca um token, um cookie, um code, uma chave, um body ou um valor pessoal.
- Cores, raios, espaçamento e tipografia a partir dos tokens em `src/index.css`; nunca uma cor escrita à mão. Para mudar o tema do app, altere os tokens.
- Nenhum atributo `style` escrito no markup ou no `index.html`, nenhum script inline e nenhum atributo de evento: a CSP os proíbe ([ADR 0004](adr/0004-strict-content-security-policy.md)). A prop `style` do React é aceitável.
- Fontes e assets auto-hospedados. Nenhum host externo na página.

**SHOULD**
- `type` em vez de `interface` para dados; uma união de literais em vez de um `enum`.
- Componentes pequenos; extraia um hook quando um componente tiver mais de uma responsabilidade.

**AVOID**
- `dangerouslySetInnerHTML`, `eval` e `new Function`.
- `useEffect` para derivar um estado que pode ser calculado durante a renderização.

---

## 8. Testes

**MUST**
- Uma mudança em uma Function tem um teste em `tests/bff/` com um `fetch` mockado; uma mudança no contrato também altera o `tests/contract/`.
- Uma tela nova com um formulário, um diálogo ou um fluxo do usuário tem um teste de componente (`*.spec.tsx`, com `// @vitest-environment jsdom` no topo). Procure o que o usuário vê (rótulos, roles, mensagens), não a estrutura.
- Uma mudança na sessão, nos cookies, nos headers ou em um fluxo que atravessa páginas tem um teste ponta a ponta em `e2e/` (Playwright). Prove que o teste de uma proteção pode falhar: remova a proteção por um instante e veja o teste quebrar.
- As fixtures usam apenas dados inventados e placeholders.
- A lógica (`src/lib`, `src/api`, `src/auth`) tem testes unitários ao lado dela (`*.spec.ts`).

**SHOULD**
- Nomeie os testes `should …`, com o comportamento na frase.
- Teste os caminhos de falha tanto quanto os de sucesso: um login recusado, um `409`, um `503`, uma sessão expirada.

---

## 9. Código que não deve ser copiado

Nada está listado hoje. Quando um projeto encontrar código que quebra uma regra acima e não puder ser corrigido agora, liste-o aqui com o motivo, para que ninguém o copie.
