# Arquitetura do Lolly

![Ícone do Lolly - Pirulito grande verde e branco](/info/icon.svg)

O Lolly tem um motor, vários shells e pacotes de ferramentas. O motor desenha todos os arquivos, um shell roda o motor em uma plataforma e uma ferramenta é uma pasta de dados que qualquer shell pode carregar. Para saber o que o Lolly faz e quem o usa, leia antes [Como o Lolly funciona](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) mapeia o motor módulo por módulo e é gerado a partir do código. [Modelo de ameaças e limites de confiança](/info/threat-model.html) descreve a mesma arquitetura como limites de confiança e lista o que o motor trata como não confiável.

<!--i:eti-layers-->
## Visão geral

As ferramentas, no topo, são dados. O motor, no meio, não depende de nenhuma plataforma. Os shells, na base, implementam um único contrato, e os catálogos fornecem o conteúdo.

![As ferramentas fornecem um manifesto, um template e hooks ao motor compartilhado. Os shells web, Tauri e de terminal implementam a ponte de capacidades HostV1 e leem ferramentas e recursos dos catálogos.](/info/diagrams/concepts/platform-layers.svg)

Tudo o que você consegue descrever com dados puros e Handlebars pertence ao **motor**. Tudo o que toca no DOM, no sistema de arquivos, na rede ou em qualquer API do navegador ou do sistema operacional pertence ao **host**, o lado do shell na ponte. O motor é de código aberto. Nada específico de uma marca entra no motor.

<!--i:eti-folder-shared-->
## Estrutura do repositório

O Lolly é um único repositório. Cada diretório abaixo é um diretório comum, exceto `brands/suse`: um submódulo git **privado** com o pacote de ferramentas e o catálogo da SUSE, que um clone público não baixa. Um perfil de conteúdo (`profiles.json`) define quais pacotes uma compilação lê. Cada processo resolve seu próprio perfil, e não há um seletor global. O [Guia de compilação](/info/build-guide.html) tem o comando de clonagem e mostra como fazer commit de uma alteração dentro do pacote privado.

| Diretório | Conteúdo |
|---|---|
| `engine/` | O núcleo independente de plataforma: carregador, runtime, campos, modelos, Modo URL, unidades e os módulos de formato |
| `shells/` | O app web, os apps Tauri para computador e celular, a CLI, a TUI e a extensão do navegador |
| `packages/` | O SDK para autores de ferramentas (`@lolly-tools/core`), as partes compartilhadas do shell Node e o renderizador da documentação, entre outros |
| `community/` | As ferramentas independentes de marca e os pacotes de emoji compartilhados |
| `brands/` | Pacotes de marca: `lolly-demo` (Lolly Demo, o sistema de design do lolly.tools), `lolly-start` (o ponto de partida em branco) e o `suse`, privado |
| `services/` | Os serviços opcionais de MCP, certificados e Penpot e o código de servidor que eles compartilham |
| `schemas/` | JSON Schema para manifestos de ferramentas, itens de ativos e referências a ativos |
| `scripts/`, `tests/`, `docs/`, `api/` | Scripts de compilação e de catálogo, os testes do motor, esta documentação e os pacotes serverless gerados |

::: details Os arquivos do motor e dos shells que você encontra primeiro
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note Não há diretório `tools/` nem `catalog/` na raiz do repositório
`packages/node-shell/src/content-roots.ts` usa o `profiles.json` para encontrar cada ferramenta e o catálogo. Um par real de `tools/` e `catalog/` só é gravado na saída de uma compilação, como `dist/`, o conteúdo de um RPM ou uma imagem de contêiner, porque um navegador busca esses dois caminhos por HTTP.
:::

<!--i:eti-monitor-->
## Onde o Lolly roda

Todos os apps usam o mesmo motor e os mesmos arquivos de ferramentas.

- **O app web.** Um app web progressivo. Funciona offline depois que o service worker guarda as ferramentas e os ativos em cache. Não precisa de conta, e o estado fica no IndexedDB de cada dispositivo. Um único layout responsivo atende ao computador e ao celular. No celular, os controles viram um painel deslizante, e os controles de exportação abrem a partir de uma pílula flutuante.
- **Os apps para computador e celular.** Pacotes Tauri do mesmo app web, com caixas de diálogo de arquivo nativas, estado no sistema de arquivos e uso totalmente offline.
- **A CLI.** `lolly <tool-id> --input=value --output=file.png` carrega o mesmo motor em um DOM sem interface e grava o arquivo. É o Modo URL por outro meio. Veja [CLI](/info/cli.html).
- **A TUI.** Um app de terminal em tela cheia, pensado para o teclado. Reutiliza a ponte da CLI e mantém as sessões salvas em disco: na pasta do app para computador quando ele está instalado, senão em `~/.lolly`. Só inicia um navegador sem interface, de escopo restrito, quando um formato precisa dele. Veja [TUI](/info/tui.html).

![A visão dividida no desktop: controles gerados a partir do manifesto à esquerda, o canvas ao vivo à direita](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Na largura de um celular, o painel de controles fica no topo e a prévia preenche a tela.

![Um audiograma em uma tela de 430px de largura: o painel de controles acima, a arte quadrada finalizada abaixo e a pílula flutuante de exportação](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

O app web também inclui o **Batch** (`#/batch`, `shells/web/src/pro/`), uma grade em estilo de planilha que renderiza muitas linhas de uma vez, com uma ou várias ferramentas. Veja [Batch e Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Configurações → Capacidades** lista tudo o que o Lolly sabe fazer.

![A grade do modo Lote com quatro placas de sala, uma em cada linha](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Compromissos de arquitetura

Estas decisões estão definidas. Todas as outras decisões na base de código dependem delas, então mudar uma exige um esforço grande.

### 1. Ferramentas declarativas, com uma alternativa imperativa

Uma ferramenta é um manifesto (`tool.json`), um template (`template.html`) e um `hooks.js` opcional. **O manifesto declara as entradas**. As entradas nunca são inferidas dos tokens Handlebars do template. A maioria das ferramentas tem apenas um manifesto e um template, então quem não é desenvolvedor também pode criá-las.

![A barra lateral do Street Map: a seção Place aberta no campo de cidade e na vista salva, com outras cinco seções recolhidas abaixo, todas desenhadas a partir do manifesto](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Ferramentas que calculam valores, como a codificação de um QR ou a montagem de um gráfico, acrescentam hooks: funções nomeadas do ciclo de vida que o runtime chama com a ponte de capacidades injetada. Os hooks são um contrato de portabilidade, não uma sandbox de segurança. Eles rodam dentro de um limite de tempo. Ferramentas cujos hooks comprovadamente não usam variáveis globais da página trazem `isolate: true` e rodam em um Worker. [Hooks de ferramentas](/info/tool-hooks.html) mostra o ciclo de vida e os limites de tempo. O [Modelo de ameaças](/info/threat-model.html) explica o que o executor dentro da página isola e o que não isola.

### 2. Ferramentas e recursos são dados, não código empacotado

Os apps web e Tauri buscam os catálogos de ferramentas e recursos ao iniciar, armazenam-nos em cache e trabalham com o que está no cache. Uma ferramenta ou um recurso novo não exige uma nova versão do app. Os bytes dos recursos têm somas de verificação SHA-256. O `id` e a `version` de um recurso determinam a invalidação do cache.

### 3. A ponte de capacidades é a única API que as ferramentas veem

As ferramentas nunca tocam no DOM fora de seu template, nunca chamam `fetch` diretamente e nunca leem o sistema de arquivos. Elas chamam métodos `host.*` versionados. O contrato é definido em `packages/core/src/host-v1.ts`, no SDK para autores de ferramentas `@lolly-tools/core`. Terceiros podem desenvolver com o SDK sem depender do motor. `engine/src/bridge/host-v1.ts` reexporta seus tipos.

| API obrigatória | O que faz |
|---|---|
| `host.profile` | Os dados do usuário; preenche entradas por meio de `bindToProfile` |
| `host.assets` | Consultas ao catálogo, resolução de recursos e o seletor do host |
| `host.state` | Salva e carrega slots de entradas: IndexedDB na web, o sistema de arquivos no Tauri, memória na CLI |
| `host.clipboard` | Grava texto ou uma imagem na área de transferência, com alternativas para cada plataforma |
| `host.export` | Rasteriza ou serializa o alvo de renderização e oferece o caminho de transformação de arquivos no dispositivo |
| `host.log` | Registro de logs por nível no host |

Todas as outras APIs são opcionais e aditivas: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` e muitas outras. O `requires` de um manifesto lista as APIs opcionais que os hooks chamam sem verificar antes. Um host que não tem uma delas não monta a ferramenta. As demais, os hooks verificam se existem. Algumas, como `recorder`, também precisam de um recurso do dispositivo que a ferramenta declara. `packages/core/src/host-v1/apis.ts` lista todas, e [API do host](/info/host-api.html) documenta cada uma. Adicionar um método é uma versão menor. Remover ou mudar um é uma versão maior, e a v1 continua funcionando quando a v2 é lançada.

### 4. Os ids de recursos são para sempre

`lolly/logo/primary` é um contrato. Depois de publicado, um id nunca muda e nunca é reutilizado. Uma alteração de bytes incrementa `version` na entrada do recurso. Uma substituição define `deprecated: true` e, opcionalmente, `replacedBy`. As referências existentes sempre são resolvidas, então sessões salvas e links compartilhados continuam funcionando por anos.

### 5. O modo URL tem suporte de primeira classe

Toda entrada pode ser expressa como um parâmetro de URL, então um link é um arquivo pronto:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Um cartão de citação em letras grandes: seis vozes, uma sala, sem amplificação, com crédito a Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Mude um parâmetro e você terá um arquivo diferente. Esta paleta é uma cor inicial, uma harmonia e um número de etapas:

![Nove tons em quatro matizes, todos criados a partir de uma única cor inicial](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

A CLI monta o mesmo estado de URL a partir dos argumentos e percorre o mesmo caminho, então a CLI não pode divergir do app. `engine/src/url-mode.ts` interpreta e serializa o estado da URL. Nomes reservados (`format`, `width`, `dpi`, `c2pa`, `z` e outros) nunca são passados a uma ferramenta. [Parâmetros de URL reservados](/info/url-parameters.html) lista todos. Campos de ativo são passados pelo `id` e resolvidos por `host.assets.get()` antes de o modelo ser preenchido.

### 6. O armazenamento passa pela ponte

O app web usa o IndexedDB, o Tauri usa o sistema de arquivos e a CLI usa a memória. As ferramentas veem apenas `host.state.save(slot, data)` e `host.state.load(slot)`, nunca `localStorage`. As pessoas podem manter várias sessões com nome por ferramenta, sem conta. Como todo o armazenamento passa pela ponte, esse estado também é portátil. `shells/web/src/data-transfer.ts` exporta o estado como um único arquivo `lolly-backup`, que pode ser importado em qualquer outra instalação ([Transferência de dados](/info/data-transfer.html)). O [Sync](/info/sync.html) envia o mesmo pacote ao armazenamento que a pessoa escolhe.

### 7. As tags de maturidade dizem o que uma ferramenta é

Todo manifesto define `status: official | community | experimental`. A galeria ordena pelo status. Ferramentas experimentais colocam marca d'água nas exportações por padrão: o runtime a ativa, a menos que quem faz a chamada passe `watermark: false`. Ferramentas que trabalham no dispositivo são isentas. O processo de catálogo de cada equipe se apoia nessas marcações.

### 8. As entradas têm tipos definidos no manifesto

Um campo tem um `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` ou `file`. O host renderiza um controle para cada tipo, então as ferramentas não escrevem código de controles. Qualquer campo pode ter `bindToProfile`. Três tipos são os mais importantes:

- **`asset`**, com `filter` e `allowUpload`, é a ponte para o sistema de ativos. `allowUpload: false` limita um campo aos ativos da biblioteca. Os uploads das pessoas usam o mesmo tipo `AssetRef` da biblioteca.
- **`blocks`** é um grupo de campos que se repete, editado em um painel lateral e usado por Agenda, Wayfinding, Diagrams e outras. Clicar em um bloco renderizado leva o foco à linha dele.
- **`file`** mantém o arquivo da própria pessoa na memória para utilitários no dispositivo, como Lolly Clean e Lolly Pages, e **`vector`** reúne um conjunto fixo de números em um só controle.

### 9. Templates não contêm lógica

Os modelos usam Handlebars, então quem não programa também pode escrevê-los. `{{x}}` faz o escape, e `{{{x}}}` é uma escolha explícita. A lógica fica em `hooks.js`, onde pode ser revisada. Muitos modelos usam `{{{` para marcação calculada por um hook, então cada hook deve fazer o escape do que entrega. Os helpers são `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` e `media`, além de `icsStamp`, `rfcText`, `csvCell` e `arrow` para os modelos `.ics`, `.vcf` e `.csv` que acompanham a ferramenta. [Modelos e renderização](/info/tool-rendering.html) explica cada um.

### 10. Ferramentas compõem outras ferramentas

Uma ferramenta pode incorporar a renderização de outra sem importações entre ferramentas. O motor resolve a composição. Um manifesto pode declarar `composes: [{ id, tool, inputs }]` e posicionar a ferramenta filha com `{{asset <id>}}`. Uma URL de incorporação portátil (`https://lolly.tools/tool/<id>.svg?…`) renderiza a filha localmente; é assim que o Lolly Design posiciona um código QR ou gráfico ao vivo. Uma filha em SVG continua vetorial em uma saída pai em SVG ou PDF. As filhas são intermediárias e nunca recebem marca d'água nem carimbo. Um shell que não consegue renderizar uma filha deixa o slot vazio, e a ferramenta pai continua sendo renderizada. [Composição e sobreposições de marca](/info/tool-composition.html) traz os detalhes.

<!--i:eti-scissors-->
## O que escolhemos não fazer

- **Nenhum JavaScript arbitrário nos modelos.** A lógica fica em `hooks.js`.
- **Nenhum servidor de ativos obrigatório.** As pessoas adicionam seus próprios arquivos a Ativos no app e passam o trabalho adiante como uma sessão: um link de compartilhamento para campos e configurações, um arquivo `.lolly` quando há uploads. Uma sessão compartilhada pode virar um modelo no seletor de uma ferramenta. Uma organização que quer um catálogo governado pode usar o catálogo, as aprovações e as políticas do Lolly Work ou manter o pacote de marca no git e revisar as mudanças lá.
- **Nenhum controle de acesso forçado.** O app aberto é público por padrão. As marcações de maturidade e as marcas d'água cuidam do risco para a marca. O login da organização, os papéis e as políticas vêm do Lolly Work quando uma equipe os quer.
- **Nenhum banco de dados central.** O estado de cada pessoa fica no dispositivo, e o Sync opcional o copia para o armazenamento que ela escolhe, nunca para um banco de dados do Lolly.
- **Nenhum caminho de código compartilhado entre as ferramentas e o motor.** O motor e as ferramentas da comunidade são de código aberto. Um pacote de marca, como o `brands/suse/` privado, tem as próprias ferramentas e o próprio catálogo, sob os próprios termos. Nenhuma ferramenta importa de `engine/`.

<!--i:eti-refresh-->
## O ciclo de vida de uma renderização

Alguém abre `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Início.** O app web abre o IndexedDB, monta a ponte de capacidades e sincroniza os catálogos de ferramentas e de ativos ou, quando está offline, os carrega do cache.
2. **Rota.** O caminho seleciona a tela da ferramenta `qr-code`, com a consulta como valores iniciais.
3. **Carregamento.** `loadTool` busca o `tool.json`, valida-o com o esquema e busca o modelo, os estilos e os hooks.
4. **Leitura do link.** `parseUrlState` transforma os parâmetros em valores dos campos. Uma referência a um ativo, como `?logo=lolly/logo/primary`, vira um `{ id }` ainda não resolvido.
5. **Início do runtime.** `createRuntime(tool, host, initialValues)` monta o modelo de campos com os dados do perfil, os valores padrão e o link, resolve as referências a ativos, carrega os hooks e chama `onInit`.
6. **Renderização.** O shell acompanha o runtime, desenha os controles a partir do modelo de campos e grava o modelo preenchido em `#tool-canvas`.
7. **Interação.** Digitar chama `runtime.setInput`, que aplica as restrições, chama `onInput`, preenche o modelo de novo e redesenha.
8. **Exportação.** **Baixar** chama `runtime.export(node, format)`, e o `host.export` do shell produz o arquivo: uma imagem raster, um vetor extraído do DOM, um PDF, um documento ou um dos outros formatos em `schemas/tool.schema.json`. As unidades físicas são convertidas em cada formato. Metadados e Content Credentials são incorporados onde o formato permite. Ferramentas experimentais recebem a marca d'água do host, não da ferramenta. [Modelos e renderização](/info/tool-rendering.html) e [Exportar um arquivo](/info/exporting.html) explicam a etapa de exportação.

![O painel de exportação que ?options abre: nome do arquivo e formato, tamanho e os botões que gravam o arquivo](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

O mesmo ciclo de vida roda no Tauri e na CLI com um DOM sem interface gráfica, onde a saída vai para um arquivo ou para stdout.

<!--i:eti-stamp-->
## Licenças

O código, incluindo `engine/`, `shells/`, `services/`, `schemas/` e o gerador da documentação, é MPL-2.0 e fica em um único repositório público, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). O texto da documentação é CC BY-SA 4.0. Cada pacote de marca tem os próprios termos no seu `NOTICE.md`: as ferramentas da comunidade são MPL-2.0, e o pacote privado da SUSE é propriedade da SUSE. [Sobre](/info/about.html) traz a nota de licenciamento completa.
