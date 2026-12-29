# Lolly para Desenvolvedores

A documentação técnica - para quem cria ferramentas, integra o Lolly a um pipeline, faz o self-host dele ou estende a plataforma.

**O que você ganha com isso.** Construa uma ferramenta uma vez e o pedido para de voltar pra você. Aquele "você pode só fazer um pra mim…" repetitivo que consome suas tardes vira um template que as outras pessoas preenchem sozinhas - direitinho, sem você precisar entrar no meio. Seu trabalho é HTML/CSS/JS puro: versionado, fácil de comparar, revisável, e roda sobre um engine aberto, sem vendor lock-in, então continua sendo seu. Automatize a produção e seu tempo vai para o problema interessante, não para a exportação número dez mil.

O Lolly é um **engine** independente de plataforma que executa o mesmo caminho de renderização em vários **shells** (web PWA, Tauri desktop/mobile, CLI, TUI). As ferramentas são **dados, não código empacotado** - um manifest, mais um template, mais hooks opcionais - então novas ferramentas são lançadas sem precisar de uma atualização do app. Comece pela [Visão Geral](/info/overview.html) para entender a arquitetura, e depois siga a trilha que combina com o que você está construindo.

Novo na plataforma? O **[Guia Rápido](/info/quickstart.html)** coloca uma marca e o seu primeiro render no lugar antes de você se aprofundar.

## Entenda a arquitetura



- **[Visão Geral](/info/overview.html)** - por que o Lolly existe, a separação entre engine/shell/tools, a bridge de capacidades e os compromissos arquiteturais já definidos.
- **[Design Tokens](/info/design-tokens.html)** - o modelo de tokens DTCG em que as marcas são expressas, e como as ferramentas os consomem.

## Crie ferramentas

Cada controle abaixo foi gerado a partir de um input declarado no `tool.json`. Você escreve a linha do manifest, o host desenha o widget, e o mesmo modelo alimenta a CLI e a URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Criação de Ferramentas](/info/authoring-tools.html)** - o guia completo: manifest, template, estilos, hooks, composição e publicação.
- **[Criação de Assets](/info/authoring-assets.html)** - assets do catálogo, tiers, locales, paletas, ícones temáveis e fontes.
- **[API do Host](/info/host-api.html)** - a bridge de capacidades `HostV1` contra a qual toda ferramenta é escrita (a única API que as ferramentas veem).
- **[Modo URL](/info/url-mode.html)** - cada input como um parâmetro de URL; parâmetros reservados, codificação compacta, links compactados.

## Execute e integre

- **[CLI](/info/cli.html)** - renderização headless; o mesmo caminho de renderização da GUI, controlado por argv no formato `--foo=bar`.
- **[TUI](/info/tui.html)** - o shell de terminal interativo.
- **[Servidor MCP](/info/mcp.html)** - o endpoint nativo que permite que um agente de IA descubra e execute ferramentas.
- **[Agentes de IA](/info/ai-agents.html)** - controlando o Lolly a partir de um modelo: uma URL é a API.
- **[Extensão do Chrome](/info/extension.html)** - capture uma URL ao vivo como um asset reutilizável.

## Publique e opere

- **[Guia de Build](/info/build-guide.html)** - compile cada target: CLI, TUI, desktop, mobile.
- **[Implantação](/info/deployment.html)** - o app web, os apps e os serviços de backend; onde cada peça roda.
- **[Configuração](/info/configuration.html)** - profiles, brand packs, capability gating, feature flags e validação do catálogo.

## Confiança e dados

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Identidade de Content Credentials](/info/content-credentials-identity.html)** - assinatura emitida por uma CA para C2PA no dispositivo; contratos do engine e o runbook do operador.
- **[Transferência de Dados](/info/data-transfer.html)** - o bundle `lolly-backup`: envelope, integridade e garantias entre shells.
- **[Sobre](/info/about.html)** - o projeto, o limite da sua licença e o repositório.
