# 0003. Apenas um refresh da sessão roda por vez, entre abas

- **Status:** Aceito
- **Data:** 2026-11-23

## Contexto

O token de acesso tem vida curta. Quando ele expira, o app troca o refresh token por um novo par. Uma API que **rotaciona** os refresh tokens entrega um novo refresh token a cada vez e encerra a sessão inteira quando um token já substituído é usado de novo, porque isso significa que ele vazou. Duas chamadas que recebem `401` no mesmo instante, ou duas abas do mesmo navegador, tentariam cada uma fazer refresh com o mesmo cookie: a segunda apresentaria um token substituído e encerraria a sessão de um usuário que não fez nada de errado.

## Decisão

O refresh é serializado: dentro de uma aba, toda chamada que encontra o token expirado espera pela mesma promise (`refreshSession` em `src/api/client.ts`); entre abas, o refresh roda dentro de um Web Lock (`navigator.locks`), então a segunda aba espera pela primeira e depois envia o cookie que a primeira definiu. O logout e o logout de todos os dispositivos usam o mesmo lock: um logout que cruzasse um refresh poderia limpar os cookies antes de a resposta tardia do refresh definir novos, e o navegador manteria uma sessão que o usuário acabara de deixar. Só um `401 AUTH_TOKEN_EXPIRED` faz refresh, uma vez por chamada, e um refresh que falha por um motivo temporário (`429`, `5xx`, rede) é lançado para a tela sem encerrar a sessão.

## Alternativas consideradas

- **Fazer refresh antes de o token expirar, com um timer.** Reduz a janela mas não a fecha, e mantém viva uma sessão em uma aba que ninguém usa, contra o logout por inatividade.
- **Deixar o BFF fazer o refresh na hora.** A Function que encontra o cookie de acesso ausente poderia fazer o refresh antes de encaminhar. Isso tira a lógica do navegador, mas as requisições concorrentes ainda disputam, e as Functions não compartilham memória para travar. Um lock no navegador é onde a corrida pode ser fechada.
- **Uma API que tolera um token substituído por alguns segundos.** Uma escolha razoável do lado da API (uma janela de tolerância), que torna isto menos crítico, mas o app não pode presumi-la.

## Consequências

- A rotação com detecção de reuso funciona para usuários com várias abas abertas, e um refresh token roubado ainda é detectado.
- O `navigator.locks` está amplamente disponível; sem ele, o código recorre à promise dentro da aba, e duas abas podem disputar. Isso é aceito para os poucos navegadores sem ele.
- O cookie de refresh é `SameSite=Strict`, então um refresh feito a partir de uma navegação entre sites não o envia. O app começa a partir da própria página depois de um login por esse motivo (o callback é uma rota da SPA, não um redirecionamento de uma Function).
- A segunda aba ainda faz o seu próprio refresh depois de obter o lock. É seguro, porque ela envia o cookie que a primeira aba já renovou, e custa uma chamada. Pulá-lo exigiria um marcador compartilhado de "renovado há um instante" e uma forma de saber que ele ainda é válido.
- O `tests/contract/` prova a rotação e o replay contra a API falsa; o `src/api/client.spec.ts` prova o refresh único para várias chamadas; e o `e2e/session.spec.ts` prova o próprio lock em um navegador real: duas abas recarregam juntas depois de o token de acesso expirar, com um refresh cuja resposta é lenta para que as duas realmente se sobreponham. Com o lock removido de `refreshSession`, esse teste falha (a segunda aba apresenta o token substituído e a sessão termina), que foi como ele foi verificado. Uma versão anterior do teste, sem a resposta lenta, passava sem o lock, porque as duas requisições não se sobrepunham: um teste de corrida precisa fazer a corrida acontecer.
- O logout usa o mesmo lock, e o `e2e/session.spec.ts` o prova com o mesmo refresh lento: uma aba faz refresh, outra faz logout nesse meio-tempo, e nenhum cookie da sessão pode sobrar. Com o lock removido de `logout` e `logoutAll`, esse teste falha (o refresh tardio define os cookies depois de o logout os limpar), e os três testes do `src/api/client.spec.ts` que o cobrem também. O contrato pede que a API encerre a sessão inteira em um logout, então o pior caso sem o lock é um cookie que não funciona mais, não uma sessão viva.
