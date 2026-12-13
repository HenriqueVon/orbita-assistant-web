# 0006. Um dicionário verificado em tempo de compilação em vez de uma biblioteca de i18n

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

A interface está disponível em dois idiomas, e um dos apps de onde o template veio cresceu um dicionário de centenas de textos. A falha comum de apps traduzidos é um texto que existe em um idioma e está ausente, ou tem placeholders diferentes, no outro, e que ninguém vê até que um usuário veja.

## Decisão

O dicionário é TypeScript puro: cada área do app tem um arquivo (`src/i18n/messages/*.ts`) que escreve **os dois idiomas de uma vez** com o `defineMessages`, que infere as chaves a partir dos dois objetos, então uma chave que existe em um idioma e não no outro é um erro de compilação. O `t(key, params)` substitui os `{placeholders}`; o `tx` faz o mesmo para um texto que contém elementos. Um teste confere que os dois idiomas têm os mesmos placeholders e que nenhum texto está vazio. O provider escolhe o idioma (o salvo neste navegador, senão o do navegador, senão o inglês) e mantém o `lang` da página.

## Alternativas consideradas

- **`react-i18next`, `react-intl` ou `lingui`.** Maduras, com plurais, mensagens ICU e ferramentas de extração. Adicionam uma dependência, uma etapa de carregamento de catálogos e chaves que são strings, que o compilador não consegue verificar. São a escolha certa quando tradutores trabalham em outras ferramentas, ou quando há muitos idiomas.
- **Arquivos JSON por idioma.** Fáceis para tradutores, mas o compilador não percebe que uma chave está ausente, e um erro de digitação em uma chave só aparece em runtime.
- **Sem i18n, apenas inglês.** O mais simples. Adicionar um segundo idioma a um app com textos espalhados por todo componente é uma mudança grande e sujeita a erros.

## Consequências

- Adicionar um idioma é uma nova coluna em toda chamada de `defineMessages`, e o compilador lista os lugares que a omitem.
- Os plurais são escritos como duas chaves (`.one`, `.other`) escolhidas pela tela. Para um idioma com mais formas, troque por `Intl.PluralRules` em um helper.
- Números e datas passam pelo `useFormat()`, que usa `Intl` com o idioma do usuário; nunca os formate à mão.
- As mensagens que vêm da API nunca são mostradas: o app mapeia cada código de erro para um texto próprio (`src/i18n/messages/errors.ts`), então o idioma do usuário é o idioma do erro.
