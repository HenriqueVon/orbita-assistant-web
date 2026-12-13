# My Web App — Instruções para o Claude

@AGENTS.md

## Claude Code

As regras para todo agente estão no [AGENTS.md](AGENTS.md), importado acima: leia-as primeiro, e coloque uma regra lá quando ela não for específica do Claude Code, para que os outros agentes também a recebam. Este arquivo contém apenas o que é específico do Claude Code.

## Modelo e esforço

- No início de cada tarefa nova, diga em uma linha o modelo e o nível de esforço que melhor se encaixam nela, e explique por que esse modelo é o mais adequado em comparação com as alternativas (por exemplo: "Sonnet, esforço baixo: atualização mecânica de documentação; o raciocínio mais profundo do Opus aumentaria o custo sem melhorar o resultado").
- Se o modelo ou o esforço recomendado for diferente do da sessão atual, não comece a tarefa: peça ao usuário que troque e encerre o turno. Quando o usuário responder, confirme a troca lendo o modelo e o esforço da sessão atual (ferramenta de informações da sessão, `get_session` com `"self"`), reporte o resultado e só então comece a tarefa. Se a sessão ainda estiver diferente, diga isso e peça de novo.
- Reavalie se a tarefa se mostrar mais difícil ou mais fácil do que o estimado, e peça a troca de novo da mesma forma.

## Registro de uso de IA

- O registro de uso de IA fica no `USO-DE-IA.md` do repositório `orbita-product-docs`. Ele é geral: por fase e decisão, não por interação nem por commit.
- Ao concluir um marco relevante neste repositório (uma fase de implementação, uma decisão de arquitetura, um conjunto de protótipos), proponha ao usuário a linha ou a correção correspondente e só edite o registro depois do ok.
- Registre apenas fatos verificáveis: o que a IA fez, o que o usuário decidiu e o que precisou ser corrigido, com a causa. Nunca invente sugestões rejeitadas, testes ou resultados.
