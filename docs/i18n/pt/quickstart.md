# Comece

Abra uma peça pronta, troque as palavras e exporte a sua. Você não precisa de conta.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Mais exemplos](/info/examples.html) · [Faça seu primeiro arquivo, passo a passo](/info/make-something.html) · [O que é o Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Adicione sua marca

O lolly.tools abre no [Lolly Demo](/info/lolly-demo.html), um sistema de design de exemplo. Configure o seu e todas as ferramentas passam a usar suas cores, fontes e logotipo.

![A sala Colours do Lolly Design System Setup em um sistema de design novo: uma amostra ao vivo, um campo e toda a primeira decisão](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Abra o [Lolly Design System Setup](/#/start) e comece com o que você tem:

- <!--i:palette--> **Uma cor.** Escolha sua cor principal. O Lolly cria uma paleta a partir dela, com visuais claro e escuro.
- <!--i:upload--> **Um arquivo de tokens.** **Adicionar de…** aceita um arquivo de tokens do Penpot ou do Tokens Studio, um SVG ou um pacote `LollyBrand`.
- <!--i:pentool--> **Um design pronto.** No Lolly Design, escolha **Importar um design** e abra um [arquivo do Figma, Penpot, Illustrator, InDesign ou PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Diretrizes de marca.** [Das diretrizes de marca a um sistema de design](/info/onboard-a-brand.html) cobre uma identidade inteira.

Você pode parar depois de uma cor. O [Lolly Design System Setup](/info/brand-studio.html) explica cada sala.

::: details Veja, troque e compartilhe um sistema de design
- **Veja o que está ativo** em **Configurações → Sistema de design**.
- **Troque** em **Configurações → Preferências → Sistemas de design**. Uma organização pode ter vários. [Arquiteturas de marca](/info/brand-architectures.html) compara as formas de organizar isso.
- **Compartilhe** um sistema de design como um arquivo `LollyBrand`. Um colega importa o arquivo e recebe as mesmas cores, fontes e regras.
- **Um sistema de design gerenciado** vem da sua organização e tem um cadeado. Faça uma cópia para poder editar.

![A aba Sistema de design em Configurações: o sistema de design ativo como uma capa e páginas](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Para desenvolvedores: crie um pacote de marca pela linha de comando
`ingest:brand` lê um `tokens.json`, uma pasta de conjuntos de tokens com `$metadata.json` ou um arquivo `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` registra a marca como um perfil e monta o catálogo dela. Execute com `LOLLY_PROFILE=acme` para usar o novo pacote. Veja [Configuração](/info/configuration.html) e [Tokens de design](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Traga o que você já tem

- <!--i:pentool--> **Designs** abrem no Lolly Design com o texto e as camadas editáveis. [Importar um design](/info/design-import.html) lista cada formato.
- <!--i:document--> **Apresentações.** Solte um arquivo do PowerPoint e use os slides dele, ou [passe a apresentação inteira para o seu sistema de design](/info/rebrand.html).
- <!--i:layers--> **Dados.** Cole uma tabela ou solte um arquivo CSV para preencher um gráfico, uma programação ou um conjunto de ingressos.

Seus arquivos são lidos no seu dispositivo. Um site também pode [abrir um arquivo no Lolly por um link](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Crie em quantidade, compartilhe e automatize

Um pôster e quatro linhas em uma planilha:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Faça um para cada linha** no [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Compartilhe um link** que abre a mesma peça em outra tela ou [defina quais partes as pessoas podem mudar](/info/create-a-tool.html).
- <!--i:download--> **Exporte** para impressão, tela ou vídeo. [Exportar um arquivo](/info/exporting.html) cobre tamanhos e formatos.
- <!--i:cpu--> **Automatize** com [um assistente de IA](/info/collaborating-with-agents.html), [a linha de comando](/info/cli.html) ou [MCP](/info/mcp.html).
