# Política de segurança

## Escopo

Este repositório é um **template**. Ele não contém dados de produção, e suas configurações padrão servem ao desenvolvimento local: o usuário de demonstração e a API key da API falsa são placeholders. Um problema de segurança no template é um problema no código ou nos padrões que todo projeto novo herda, por exemplo uma Function que falha aberta, um cookie sem os atributos corretos, uma CSP mais frouxa do que deveria, um padrão inseguro no workflow de deploy ou uma dependência vulnerável.

## Versões suportadas

Apenas o último commit em `main` e o último release são mantidos.

## Reportar uma vulnerabilidade

Por favor, **não abra uma issue pública** para uma vulnerabilidade. Use o reporte privado do GitHub: abra a aba **Security** deste repositório e escolha **Report a vulnerability**. Inclua o que você encontrou, como reproduzir e quais arquivos estão envolvidos.

Você pode esperar uma confirmação de recebimento em alguns dias. Este é um projeto pessoal, então não há prazo de resposta garantido nem programa de recompensas.

## Para projetos criados a partir deste template

Este arquivo pertence ao template e é apagado pelo `npm run init`. As regras de segurança do seu projeto estão em `docs/SECURITY.md`; leia-as antes do primeiro commit. Em resumo:

- Nunca faça commit do `.dev.vars`; configure os secrets como variáveis criptografadas do projeto Cloudflare Pages e nos environments do GitHub.
- A API falsa em `mock-api/` é apenas para desenvolvimento. Ela nunca deve ficar exposta à internet.
- Ative o secret scanning com push protection, os alertas do Dependabot e o reporte privado de vulnerabilidades no seu repositório.
- Revise os pull requests do Dependabot: eles trazem as atualizações de segurança das suas dependências.
