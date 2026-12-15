# 0001. Um backend for the frontend mantém os tokens em cookies HttpOnly

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

Uma single-page app que autentica usuários precisa de um lugar para guardar o token de acesso e o refresh token. Tudo que o JavaScript consegue ler pode ser roubado por um único bug de cross-site scripting, no app ou em qualquer dependência dele, e um refresh token dura semanas. A API também tem uma chave que identifica o app, e uma chave embutida no bundle é pública.

## Decisão

O JavaScript da página nunca guarda, lê nem vê um token ou a API key: o navegador mantém os tokens apenas em cookies que scripts não conseguem ler. Um **backend for the frontend (BFF)** fino, um conjunto de Functions na mesma origem da página, autentica o usuário na API, mantém os tokens em cookies `__Host-` que são `HttpOnly`, `Secure` e `SameSite=Strict`, e encaminha cada chamada à API adicionando a chave e o token de acesso como um Bearer token. As respostas não carregam token. As requisições que mudam estado exigem o mesmo `Origin` e um header personalizado, e apenas os paths de uma allowlist são encaminhados.

## Alternativas consideradas

- **Tokens em `localStorage` ou `sessionStorage`.** Simples, e o padrão em muitos tutoriais, mas legível por qualquer script que rode na página. Um único bug de XSS expõe uma sessão que dura semanas.
- **Tokens na memória, refresh token em um cookie.** Melhor, mas o token de acesso ainda é legível na página, e a API key ainda precisaria de um lar.
- **Chamar a API diretamente do navegador.** Nenhum servidor nosso, mas expõe a chave, exige CORS na API e ainda deixa o problema do token.
- **Um framework com renderização no servidor** (Next.js, Remix). Resolve o mesmo problema e mais, ao preço de um modelo de programação diferente e de um runtime de servidor para hospedar. A SPA mais algumas Functions é a peça menor.

## Consequências

- Um bug de XSS ainda pode fazer requisições como o usuário enquanto a página está aberta, mas não consegue tirar a sessão dele, e a chave nunca vaza.
- O app precisa das Functions para rodar, também em desenvolvimento: o `npm run dev` as inicia ao lado do Vite, e o navegador conversa com uma única origem, então não há CORS.
- Todo novo path de API é adicionado à allowlist de propósito. Isso custa uma linha e um teste, e impede que o app vire um proxy aberto.
- Os cookies expiram junto com os tokens: o cookie de acesso tem o tempo de vida do token de acesso, então um cookie ausente significa "faça refresh". O cookie de refresh dura tanto quanto o refresh token da API, que as Functions não conseguem ler; a API faz valer o tempo de vida real.
- A defesa contra CSRF depende de `SameSite=Strict`, da verificação do `Origin` e de um header que um formulário de outro site não consegue definir. Ela não substitui as verificações da API.
