# Architecture Decision Records

Um ADR registra **uma decisão, por que ela foi tomada e o que ela custa**, para que a próxima pessoa desenvolvedora distinga uma escolha deliberada de um acidente e possa mudá-la sabendo o que ela protegia. Eles são curtos de propósito.

Estes registros descrevem as fundações do template. Foram escritos quando o template foi criado, a partir de dois apps web que já usavam essas escolhas. Um projeto os mantém como ponto de partida e **substitui** um deles por um novo ADR quando decidir diferente (marque o antigo como `Substituído por NNNN`). Nunca edite uma decisão aceita para dizer outra coisa: adicione um novo registro.

| # | Decisão | Status |
|---|---|---|
| [0001](0001-bff-with-httponly-cookies.md) | Um backend for the frontend mantém os tokens em cookies HttpOnly | Aceito |
| [0002](0002-cloudflare-pages-functions.md) | O backend for the frontend roda como Cloudflare Pages Functions | Aceito |
| [0003](0003-one-refresh-at-a-time.md) | Apenas um refresh da sessão roda por vez, entre abas | Aceito |
| [0004](0004-strict-content-security-policy.md) | Uma Content-Security-Policy estrita, sem script nem estilo inline | Aceito |
| [0005](0005-fake-api.md) | Uma API falsa para desenvolvimento, testes e CI | Aceito |
| [0006](0006-dictionary-checked-at-compile-time.md) | Um dicionário verificado em tempo de compilação em vez de uma biblioteca de i18n | Aceito |

## Formato

Copie este esqueleto para `NNNN-titulo-curto.md` (próximo número, título em kebab-case) e adicione uma linha à tabela acima.

```markdown
# NNNN. Título da decisão

- **Status:** Proposto | Aceito | Substituído por NNNN
- **Data:** AAAA-MM-DD

## Contexto
A situação e as forças em jogo: o que faz disto uma decisão.

## Decisão
O que fazemos, em uma ou duas frases.

## Alternativas consideradas
Cada opção e por que não foi escolhida.

## Consequências
O que fica mais fácil, o que fica mais difícil e o que aceitamos.
```
