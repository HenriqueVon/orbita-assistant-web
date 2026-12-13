# 0005. Uma API falsa para desenvolvimento, testes e CI

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

Os apps de onde o template veio desenvolvem contra uma API real em um environment remoto, com logins reais. Um template não pode: quem o abre não tem essa API, e um repositório público não deve guardar endereços nem credenciais. Testes das Functions com um `fetch` mockado provam que o código faz o que o autor pensou que a API faz, o que não é o mesmo que provar que os dois concordam.

## Decisão

O `mock-api/` é um servidor HTTP em Node puro, sem dependências, que implementa em memória o contrato do [API-CONTRACT.md](../API-CONTRACT.md): o login, o refresh com rotação e detecção de reuso, o logout, o `GET /auth/me` e o recurso de exemplo, com os mesmos corpos de erro do template de API. O `npm run dev` o inicia com as Functions e o Vite, e o `tests/contract/` roda as Functions reais contra ele, sem mock, na execução normal de testes e no CI.

## Alternativas consideradas

- **Exigir uma API real.** Nada para manter aqui, mas ninguém consegue rodar o template, e o CI não consegue testar os fluxos de ponta a ponta.
- **Uma biblioteca de servidor mock** (MSW, json-server, um mock do Prism a partir de um arquivo OpenAPI). Menos código para escrever, mais uma dependência para manter, e nenhuma delas modela a rotação com detecção de reuso nem o PKCE sem mais código do que a própria API falsa.
- **Apenas `fetch` mockado nos testes.** Mantido, para os detalhes de cada Function (`tests/bff/`), mas não consegue dizer quando o contrato e o código se afastaram.
- **Estender o template de API com um login.** Faria dos dois templates um par. É um trabalho grande, com escolhas de design próprias (usuários, hashing, sessões), então foi deixado para depois.

## Consequências

- O template roda um minuto depois do `npm install`, sem nenhuma conta.
- O contrato está escrito em três lugares (o documento, a API falsa e as Functions). O `tests/contract/` falha quando a API falsa e as Functions discordam; o documento é mantido em sincronia por leitura.
- A API falsa não é segura e não é um modelo da sua API. Ela tem um usuário de demonstração e guarda tudo na memória. Ela nunca deve ficar exposta à internet, e é apagada ou deixada de lado quando a API real é conectada.
- Passar no teste de contrato não prova que a sua API real se comporta como a falsa. Rode a verificação manual de ponta a ponta contra ela antes de um release ([DEVELOPMENT.md](../DEVELOPMENT.md)).
