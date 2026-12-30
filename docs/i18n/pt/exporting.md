# Exporte um arquivo

Pressione **Exportar**, escolha um formato e pressione **Baixar**. O Lolly cria o arquivo no seu dispositivo.

![Um pôster com o mapa das ruas de Brisbane na variação de cor Beach, com o painel de exportação aberto ao lado: nome do arquivo, formato, tamanho e um registro da variação de cor](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Exporte em quatro passos

::: steps
- <!--i:eti-upload--> **Pressione Exportar** É a metade esquerda do botão **Exportar | Salvar**. Em um celular, é o botão **Exportar**.
- <!--i:eti-file--> **[Escolha um formato](#pick-a-format)** O menu fica ao lado do nome do arquivo.
- <!--i:eti-crop--> **[Defina o tamanho](#size-and-print-units)** Use pixels para uma tela e milímetros para impressão.
- <!--i:eti-download--> **Pressione Baixar** Depois [encontre o arquivo](/info/find-your-work.html#find-a-file-you-downloaded) nos seus downloads.
:::

Abra um destes e exporte uma cópia.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Escolha um formato

| Para | Escolha |
|---|---|
| Uma tela, uma mensagem ou um slide | **PNG** |
| Uma página ou qualquer coisa que você vai imprimir | **PDF** |
| Um logotipo que precisa ficar nítido em qualquer tamanho | **SVG** |

::: figure exporting-format-chooser
Formatos para cada tipo de uso.
:::

::: details Todos os formatos e para que servem
- **PNG**, **JPG**: uma imagem para qualquer app. Arquivos JPG são menores, e o PNG não perde qualidade
- **WebP**, **AVIF**: uma imagem menor para um site
- **SVG**: um logotipo ou desenho em qualquer tamanho. Um efeito que o SVG não consegue desenhar entra como imagem
- **EMF**: um desenho para PowerPoint, Word ou Google Drawings, com texto que você pode editar
- **EPS**, **EPS (CMYK)**: um desenho para o Illustrator ou para uma gráfica
- **DXF**: linhas de corte para uma cortadora a laser, uma plotter de vinil ou uma máquina CNC
- **PDF**: uma página que é impressa no tamanho real
- **Print PDF**, **Print TIFF**: arquivos CMYK para impressão em gráfica
- **PowerPoint**, **Word**, **OpenDocument**: slides e documentos que as pessoas podem editar
- **Penpot**, **InDesign IDML (static subset)**: um layout para abrir no Penpot ou no InDesign
- **MP4**, **WebM**: vídeo
- **GIF**, **APNG**, **WebP animado**: uma imagem em movimento, sem som
- **Animated SVG**: um desenho em movimento que se repete em qualquer tamanho (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: uma linha do tempo do Lolly Design para ferramentas Lottie ou para o Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: som sem imagem
- **SRT**, **VTT**: legendas para um player de vídeo
- **TTML**, **SCC**: [legendas para transmissão](#broadcast-captions)
- **HTML**: um e-mail, uma assinatura de e-mail, uma página web ou uma animação que roda no navegador
- **MD**, **TXT**: texto simples
- **ICS**, **VCF**: um evento de calendário ou um cartão de contato
- **CSV**, **JSON**: dados para usar de novo
- **SCORM (LMS)**: [um curso de treinamento](#scorm-course-packages)
- **ICO**: um favicon ou ícone de app em vários tamanhos
- **ZIP**: vários arquivos juntos, como um [e-mail com as imagens dele](/info/create/email.html)

[Todos os formatos que o Lolly abre e cria](/info/formats.html) tem um cartão para cada um.
:::

::: details Texto em outro idioma
Quando uma fonte do seu sistema de design tem as letras, SVG e PDF as desenham como contornos. Quando nenhuma fonte as tem, o Lolly usa uma [fonte de reserva](/info/fallback-fonts.html), e o painel de exportação mostra qual.

Um texto que nenhuma fonte cobre vira imagem em um PDF, EPS ou WMF, e ninguém consegue selecionar nem buscar essas palavras. Em um SVG, elas continuam como texto editável. O painel de exportação lista os alfabetos. Adicione uma fonte com essas letras para manter as palavras como texto vetorial.
:::

::: details Uma ferramenta dentro de um design
Uma caixa de imagem no Lolly Design pode mostrar outra ferramenta, como um gráfico. O gráfico continua vetorial em SVG e PDF e vira pixels em PNG, JPG e WebP. Arquivos HTML, Markdown e TXT deixam de fora a ferramenta incorporada.
:::

### Transparência

Marque **Transparent background** no painel de exportação. PNG, WebP, AVIF, SVG, APNG e WebP animado mantêm a transparência, e GIF fica com uma borda dura. JPG e PDF sempre têm fundo.

<!--i:eti-crop-->
## Tamanho e unidades de impressão

Defina a largura, a altura e a unidade. Em `mm`, `cm`, `in`, `pt` ou `pc`, você também define o **DPI**, que começa em 300. Esta é uma página A4:

![A linha de dimensões definida como 210 por 297 mm, com o campo DPI visível porque a unidade é física](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Para uma imagem com mais detalhes, use largura e altura maiores ou um DPI mais alto.

::: details O que cada formato faz com um tamanho de impressão
- **PDF:** uma página exatamente desse tamanho.
- **PNG, JPG, WebP e TIFF:** os pixels para esse tamanho no DPI que você definiu, com a resolução registrada no arquivo.
- **SVG:** a unidade de impressão, com um viewBox em pixels.

Uma ferramenta sem campos de tamanho exporta no seu próprio tamanho em pixels.
:::

<!--i:eti-stamp-->
## Impressão

Uma impressora de escritório precisa de um **PDF**. Uma gráfica precisa de um **Print PDF**, que é CMYK. Marque **Marks & bleed** para adicionar sangria, marcas de corte e uma barra de cores e defina a sangria em milímetros.

::: details Perfis de impressão, tinta preta e marcas
**Perfil** define o padrão de impressão. O padrão inicial é **Coated FOGRA39**, e FOGRA51, SWOP e GRACoL estão no mesmo menu. Uma cor do sistema de design com valores de tinta próprios mantém esses valores. As outras cores são convertidas pelo perfil FOGRA39 do Lolly ou pelo seu próprio perfil, quando você escolhe a linha **Embed** dele. FOGRA51, SWOP e GRACoL usam uma conversão padrão.

Cinzas e preto são impressos só na chapa de preto, para que as letras pequenas saiam nítidas. O texto preto sobreimprime a cor de baixo, então um pequeno desvio na máquina não deixa borda branca.

**Print TIFF** são pixels CMYK para uma gráfica que pede um TIFF. Print TIFF e **EPS (CMYK)** usam o mesmo perfil de impressão.

**Detalhes do carimbo** imprime a data, a ferramenta e o seu nome na margem. Um nome com letras que a fonte da margem não tem, como árabe ou chinês, é desenhado como imagem.
:::

::: details PDFs de várias páginas e folhetos de notas
Booklet e ferramentas parecidas criam um PDF com capa, quantas páginas o conteúdo exigir e uma contracapa, em A4, US Letter ou A5. Esses arquivos são RGB e não têm marcas de corte nem de sangria. No Lolly Design, marque **Folheto de notas** para ter uma página em retrato para cada slide, com as notas do apresentador.
:::

::: details Tintas especiais em quadricromia
Um sistema de design pode dar a uma cor uma tinta especial, como uma cor Pantone ou HLC. O **Print PDF** imprime essa cor em uma chapa própria. No Lolly Demo, todas as cores têm uma tinta especial, menos Sugar, Daylight e Void.

Para um arquivo em quatro cores, marque **Imprimir tintas especiais como processo** no cartão **Perfil**. Cada tinta especial passa a ser impressa com ciano, magenta, amarelo e preto, com os valores CMYK do sistema de design. Uma cor sem valores CMYK é convertida pelo perfil de impressão. A opção vem desmarcada. Ela só aparece para **Print PDF** e só quando o sistema de design tem uma tinta especial.

Um acabamento, como foil, alto-relevo, verniz localizado ou corte especial, mantém a sua própria chapa mesmo com a opção marcada.

**Print TIFF** e **EPS (CMYK)** não têm chapas especiais, então todas as tintas saem em quadricromia. Nesses arquivos, um acabamento sai como uma forma preta, e o cartão **Antes de exportar** informa um erro.

Em um link, use `_spots=process`. Na linha de comando, use `--spots=process`. [Mais sobre _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Um acabamento tirado da arte
O cartão **Acabamento** adiciona ao **Print PDF** uma chapa para foil, UV localizado, alto-relevo, baixo-relevo ou toque aveludado. Escolha o acabamento e depois a arte inteira, as áreas claras, as áreas escuras ou uma cor. **Limiar** define a luminosidade em que a chapa começa, de 0 (preto) a 100 (branco). Para uma cor, um limiar mais alto inclui mais cores parecidas.

A arte é impressa sem mudanças, e a chapa sobreimprime. Uma gráfica que não pode usar a chapa vê preto sólido no lugar dela. A chapa entra na sangria e deixa de fora as partes transparentes da arte. Quando nenhuma parte da arte corresponde, o arquivo não tem chapa de acabamento.

O cartão começa em **Nenhum**. Um sistema de design também pode marcar uma cor como acabamento, e um arquivo pode ter os dois. A ferramenta Finish Preview mostra um acabamento em uma imagem antes de você encomendar a impressão.

Em um link, use `_finish=foil:dark:50`. [Saída pronta para impressão](/info/url-export.html#print-ready-output) tem todas as opções.
:::

::: details Verificações antes e depois de exportar
**Antes de exportar** é um cartão no pé do painel. Ele mostra o tamanho e a sangria, a cobertura de tinta, o número de chapas e o número de páginas. O cartão nunca bloqueia uma exportação. O Lolly Design sempre mostra o cartão, com [verificações próprias](/info/design.html#before-you-export). Para as verificações de impressão, ligue **Preflight de impressão** em **Configurações → Opções adicionais**. Essa opção vem desligada, e uma implantação do Lolly Work pode ligá-la para os seus membros.

**Depois de exportar**, o Lolly lê o arquivo pronto e o compara com as suas escolhas: formato, tamanho, duração, transparência, CMYK, HDR, Content Credentials e senha. O painel lista cada diferença. A linha de comando grava a lista inteira com [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [conta as chapas e confere um trabalho de impressão](/info/cli-automation.html#preflight-an-export-lolly-preflight) em um terminal.
:::

::: details Verificações de acessibilidade de PDF pela linha de comando
Para um PDF, `--export-report` também lista 32 verificações de acessibilidade. O resultado é aprovado, reprovado, não se aplica ou precisa de uma pessoa. Seis verificações sempre precisam de uma pessoa: ordem de leitura, contraste de cores, flashes, scripts, limites de tempo e links repetidos.

A lista não mostra que um PDF atende ao PDF/UA nem que as pessoas conseguem usá-lo com tecnologia assistiva. Teste o arquivo com um leitor de tela. Um arquivo que pede senha aparece como não verificado. Para conferir um PDF que você recebeu, solte o arquivo no [Lolly Verify](/#/verify).
:::

::: details Custo a partir de uma tabela de preços
Um cartão de custo pode calcular o preço de um trabalho de impressão com uma **tabela de preços**, uma lista em JSON da sua gráfica. O app não tem botão para carregar uma. Ela vem do catálogo de uma implantação ou de uma extensão opcional que ativa quem hospeda o Lolly por conta própria. Sem tabela de preços, nenhum preço aparece. Na linha de comando, use `--rate-card=<file.json>`.

Cada linha é o preço da sua gráfica multiplicado por uma contagem do Lolly, como `4 plate × €35.00`. O total mostra quem emitiu os preços e a data deles.

- Quando uma linha não tem preço, **não há total**.
- Quando uma contagem é um máximo, o subtotal mostra **até**.
- Depois que os preços vencem, você vê só as contagens até pressionar **Usar essas tarifas mesmo assim**.
- Quando você abre um **link**, os preços ficam ocultos até você pedir para vê-los naquele dispositivo.

O cartão não faz parte do arquivo, e só a sua gráfica pode dar um orçamento.
:::

<!--i:eti-pen-->
## Arquivos que continuam editáveis em outros apps

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda e outras ferramentas exportam PowerPoint, com um slide para cada página. Um colega pode editar o texto e as formas e tirar as imagens.

![O painel de exportação com PowerPoint escolhido: um slide por página, com texto e formas mantidos editáveis](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details O que continua editável no PowerPoint
- **O texto** vira caixas de texto com a mesma fonte, tamanho, cor, peso e alinhamento.
- **Logotipos e ícones** são imagens SVG. No PowerPoint, escolha **Convert to Shape** para editar um deles.
- **As imagens** ficam separadas e em resolução total. Uma imagem recortada mantém a parte oculta. Um filtro ou uma mesclagem passa a fazer parte da imagem.
- **Fundos, bordas e filetes** viram formas. Círculos, elipses e pílulas do Lolly Design continuam sendo formas.

O layout é aproximado. Um filtro ou uma máscara complexa vira imagem. Todos os slides ficam com o tamanho da primeira página.

Para trazer uma apresentação para o Lolly, veja [Mudar a marca de uma apresentação](/info/rebrand.html) ou [Importar um design](/info/design-import.html).
:::

::: details Penpot
A maioria das ferramentas que exportam SVG também exporta um arquivo do **Penpot** (`.penpot`). No Penpot, escolha um projeto e **Import**. Se você conectar o Penpot ao Lolly, **Enviar para o Penpot** importa o arquivo para você.

- Texto, formas, caminhos, gradientes e imagens continuam editáveis.
- Uma cor ou fonte do seu sistema de design é um token vinculado. Mude o token e mudam todas as formas que o usam.
- O design inteiro é um componente no painel Assets.
- Uma ilustração complexa ou uma tela animada vira imagem.

Cada quadro do Lolly Design vira um board. As cores, as tipografias e os tokens do sistema de design também vão. Para trazer de volta um token alterado, importe o arquivo no [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument e InDesign
O **Lolly Doc Studio** exporta **Word** (DOCX) e **OpenDocument** (ODT) com parágrafos e títulos que você pode editar. O arquivo do Word usa as fontes e a cor de texto do sistema de design e o tamanho de página que você escolhe.

O **Lolly Design** exporta **InDesign IDML (static subset)**: texto, retângulos, ovais e imagens PNG ou JPEG, com uma página dupla para cada prancheta. No InDesign, confira os links das imagens, as fontes e as quebras de linha. Efeitos, animação, fluxos de texto compostos e formas sem suporte interrompem a exportação, e um relatório os lista. Para arte-final, envie um PDF.
:::

::: details Linhas do tempo: dotLottie e Premiere
A partir de uma linha do tempo do Lolly Design, **dotLottie** cria uma animação que você pode editar em ferramentas Lottie. [Animações Lottie](/info/sequence-editor.html#lottie-animations) lista o que o arquivo mantém. **Premiere XML + media** reúne os clipes e a mídia original deles para o Premiere. Veja [Troca de XML com o Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (pacotes de curso)
Ligue **Treinamento e cursos** em **Configurações → Opções adicionais**. Depois escolha **Exportar curso** em uma ferramenta ou, em Projetos, para uma pasta ou seleção. No Lolly Design, escolha **SCORM (LMS)** e pressione **Baixar**.

1. Confira o conteúdo e a ordem.
2. Escolha páginas estáticas, vídeo, áudio ou um download para cada origem e adicione o texto e as descrições das lições.
3. Veja a prévia do curso.
4. Escolha Website, SCORM 1.2, SCORM 2004 4th Edition ou um destino xAPI experimental e baixe o ZIP.

Os alunos precisam confirmar cada lição obrigatória e escolher Finish. O pacote não precisa de conta do Lolly. Coloque um ZIP Website em uma hospedagem web ou importe um ZIP de LMS sem alterações e teste ali antes de compartilhar o curso. [Criar um curso](/info/training-creators.html) traz o guia completo.
:::

### DXF (arquivos de corte)

Cortadoras a laser, plotters de vinil e máquinas CNC leem DXF. Um design do Street Map é feito só de traços, então cada rua vira um caminho de corte.

::: showcase
![Uma renderização de Paris no Street Map em tinta sobre creme - arte feita só de linhas, então cada traço se mantém ao chegar a uma cortadora](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris em sete caminhos de corte.
:::

::: details O que um arquivo DXF deixa de fora
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map e Wordmark exportam DXF no formato AutoCAD R12, com contornos em milímetros. O texto vira contornos. Cada cor vira a mais próxima do AutoCAD Color Index, que costuma definir a operação da cortadora.

Uma foto ou uma área com filtro não tem caminho de corte, então a exportação a deixa de fora e avisa você. Use SVG ou PDF para manter as imagens. Um texto que nenhuma fonte cobre, nem mesmo uma [fonte de reserva](/info/fallback-fonts.html), interrompe a exportação com uma mensagem que cita o texto.
:::

<!--i:eti-film-->
## Movimento e som

### Vídeo

Escolha **MP4** ou **WebM** e defina a **Duração**. **Iniciar após** espera um momento antes de gravar, para que as fontes e as animações se estabilizem.

![As configurações de tempo para uma exportação animada: Start after, Duration, Motion blur com seu Shutter angle e Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Para uma apresentação, abra o menu Apresentar no Lolly Design e escolha **Exportar slides como vídeo**.

::: details Qualidade, codecs, legendas e música
- **Qualidade** tem Arquivo menor, Equilibrado e Melhor qualidade. **Avançado** tem **Codec**, **Taxa de quadros**, **Modo de taxa** e **Codificador**.
- **Desfoque de movimento** (desligado, rascunho, padrão ou alto) desfoca os movimentos rápidos e deixa a exportação mais lenta. **Ângulo do obturador** define quanto.
- **Gravar ao vivo** grava em tempo real a prévia da sua tela, se o navegador permitir.
- **Legendas** adiciona uma **Faixa incorporada** ou um **Sidecar .vtt + .srt** ao lado do vídeo.
- **Audio track** adiciona uma música que se repete ou para junto com o clipe, com fades e volume. **Duck to** baixa a música enquanto o clipe tem som.
- **Slides** ficam na tela cada um pelo seu próprio tempo ou, quando não têm um, pela **Duração**. A transição entre slides vira uma dissolução.

Quando um navegador não consegue criar MP4 ou WebM, um link que pede um deles entrega o outro. Quando uma gravação longa perde quadros ou duração, o painel de exportação mostra a mudança. Em um link, use `vq`, `codec`, `fps`, `seconds` e `wait` ([Parâmetros de URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Uma animação que roda no navegador
**HTML**, a partir de um documento do Lolly Design com tempo ou do Snippet, é um único arquivo com controles de reprodução, busca e som. Fontes, imagens e som vão dentro, e o arquivo funciona offline. Um filme com cenas também tem um menu. Uma sequência com um clipe de vídeo, Lottie ou 3D ainda não pode ser exportada como HTML, então exporte um vídeo.
:::

::: details Imagens estáticas de uma composição com tempo
Uma imagem estática de uma linha do tempo [Sequence](/info/sequence-editor.html) é o quadro que está no cursor de reprodução. Mova o cursor até o momento que você quer e exporte.

Para várias imagens, defina **Quadros** ao lado do tamanho, até 64. O Lolly divide a sequência em partes iguais e pega o meio de cada uma.

::: figure exporting-contact-sheet
Quatro quadros de uma sequência.
:::

PNG, JPG, WebP e SVG vêm em um ZIP: `<name>-01.png`, `-02.png` e assim por diante. PDF tem uma página para cada imagem. Em um link, use [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Legendas para transmissão
A ferramenta Captions também exporta **TTML** e **SCC**, com as mesmas palavras e os mesmos tempos dos arquivos SRT e VTT.

- **TTML** é o IMSC1.1 Text Profile com uma região no centro inferior. Não tem cor, fonte nem posição por legenda.
- **SCC** tem legendas pop-on CEA-608 no canal 1, a 29,97 quadros por segundo com timecode drop-frame. Cada legenda quebra em 32 colunas e tem no máximo 15 linhas. Um caractere fora dos conjuntos CEA-608 interrompe a exportação, e a mensagem mostra qual é. Uma legenda que não consegue carregar a tempo começa alguns quadros depois.

O Lolly não grava legendas roll-up nem paint-on. O SCC não foi conferido em uma ferramenta de transmissão nem em um decodificador físico, então teste antes um arquivo no seu próprio sistema.
:::

### Imagens animadas

Escolha **GIF** para chat e e-mail. Ele roda em todo lugar, mas tem poucas cores. **APNG** e **WebP animado** têm todas as cores e transparência. Nenhum deles tem som.

### Áudio

O Lolly Audiogram grava a sua voz ou usa um clipe que você adiciona e salva em **MP3**, **WAV**, **M4A** ou **Opus**. Cortar um WAV sem compressão, com o volume igual e sem fades, mantém as amostras originais.

<!--i:eti-copy-->
## Muitos arquivos de uma vez

| Você tem | Use |
|---|---|
| Uma tabela com uma linha para cada arquivo | O [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) cria um ZIP com os arquivos prontos |
| Trabalho salvo em Projetos | **Renderizar seleção** ou **Renderizar pasta** |
| Uma mesma mudança em vários designs | O [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) abre todos lado a lado |

::: details Ferramentas com várias páginas
Booklet, Print Sheet, Lolly Doc Studio e Lolly Markdown Slides exportam PNG, JPG, WebP e SVG com um arquivo para cada página, em um ZIP. O Print Sheet mantém a folha inteira e as marcas de corte no DPI que você define. Battlecards, na pasta de código aberto `community`, transforma cada linha de uma tabela em uma página de um único PDF.
:::

<!--i:eti-palette-->
## Cor e HDR

Arquivos para tela usam sRGB, e arquivos para impressão usam CMYK. O cartão **HDR** deixa as cores da marca e o texto branco mais brilhantes em uma tela HDR, e as áreas escuras continuam escuras. O cartão vem desligado.

::: details HDR (cores brilhantes)
O cartão aparece para PNG, JPG, AVIF, TIFF, MP4 e WebM. Ele tem quatro controles deslizantes: **Branco** (o ponto mais brilhante, de 400 a 2000 nits), **Reach** (até onde o brilho entra nos tons), **Dark lift** (`0` mantém os escuros escuros) e **Foco** (riqueza das cores).

Você vê o brilho em Preview, Quick Look e Safari nos dispositivos Apple ou no Chrome com um monitor HDR. Em uma tela SDR, o arquivo tem aparência normal.

::: warning Muitas plataformas removem o HDR
Uma plataforma que salva uma nova cópia do seu upload pode deixar a imagem escura ou desbotada. Use HDR onde você controla a tela ou o site.
:::

Em um link, use `hdr=1` ou `hdr=1600-60-0-50` para White, Reach, Dark lift e Focus. Na [linha de comando](/info/cli.html), `--hdr=1` funciona para PNG e JPG. Para manter os originais em HDR enquanto você edita, veja [Edição em gama ampla e HDR](/info/hdr-editing.html). [Mais sobre hdr](/info/url-parameters.html#more-on-hdr) lista o que cada arquivo contém.
:::

::: details Perfis de cor
- **PNG e JPG:** sRGB, com um perfil incorporado.
- **TIFF:** sRGB sem compressão.
- **Print PDF:** CMYK, com o padrão de impressão na intenção de saída.
- **Print TIFF:** pixels CMYK, com o padrão de impressão nos metadados e sem perfil incorporado.
- **SVG:** sRGB.
- **EMF e EPS:** RGB do dispositivo. **EPS (CMYK)** é CMYK do dispositivo.
- **DXF:** o AutoCAD Color Index.

Os dois formatos TIFF precisam de um computador, porque o navegador de um celular não consegue mostrar um TIFF.

SVG, EPS e DXF transformam o texto em contornos. EMF mantém texto que o Office e o Google Slides podem editar, a menos que você marque **Fontes com contorno**. Em um PDF vetorial, o texto em contornos ainda pode ser buscado e copiado. Em um link, use [`_text`](/info/url-parameters.html#the-file) para escolher. [Cor no motor](/info/colour-engine.html) explica como o Lolly trabalha com cor.
:::

::: details PDF/X-4 e o seu próprio perfil de impressão
Para um Print PDF em conformidade com PDF/X-4, carregue um perfil CMYK seu e escolha a linha **Embed** dele no cartão **Perfil**. O perfil FOGRA39 incluído converte as cores, mas não é incorporado, porque é de uma versão mais nova do que o PDF/X-4 aceita. Arte em RGB que não pôde ser convertida, **Detalhes do carimbo** ou uma senha **Forte** também impedem a declaração de PDF/X-4. [Quando um Print PDF declara PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) traz os detalhes.
:::

<!--i:eti-badge-check-->
## O que fica registrado no arquivo

O Lolly adiciona registros de como o arquivo foi feito. Abra **Declarações de conteúdo** no painel de exportação para vê-los e desmarcar os que você não quer.

::: figure exporting-what-travels
Cada registro, o seu padrão e o seu parâmetro de link.
:::

::: details Escolher uma licença para o seu trabalho
**Licença** começa em *Nenhuma (todos os direitos reservados)*. Você pode escolher CC0 1.0, Public Domain Mark 1.0 ou uma licença Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND ou BY-NC-ND). O nome e um link para a licença entram nos metadados e na Content Credential do arquivo. O Lolly não verifica nem faz cumprir os termos. A escolha é salva com o documento. Em um link, use `licence=`. A ferramenta Claim tem o seu próprio campo de licença.
:::

::: details Procedência e marca-d'água
**Metadados.** Quando o formato tem os campos, o arquivo leva o software, a origem, o nome da ferramenta e a sua linha de crédito. Nada é enviado.

**Carimbo DRAFT.** Uma ferramenta experimental imprime um carimbo visível. Desmarque **Include DRAFT stamp** para deixá-lo de fora.

**Lolly Imprint.** Esta marca-d'água invisível vem ligada em PNG, JPG, JPEG XL, WebP, AVIF, TIFF e BMP e nas imagens que o Lolly desenha em um arquivo PDF ou PowerPoint. Ela nunca é adicionada a uma imagem sua. Resiste à recompressão, então o [Lolly Verify](/#/verify) ainda consegue reconhecer uma cópia. É uma pista e não prova de onde veio uma imagem. Não tem dados pessoais. Desmarque **Lolly Imprint** ou use `imprint=0`. A resistência dela em um AVIF recodificado ainda não foi medida. [Como o Imprint funciona](/info/what-verify-checks.html#the-lolly-imprint)

**Credencial Durable.** Esta segunda marca-d'água usa o formato TrustMark, que outras ferramentas conseguem ler. Ela vem desligada, porque baixa um modelo uma vez e deixa cada exportação mais lenta. Funciona para PNG, JPG, WebP, AVIF e TIFF no app web. Em um link, use `durable=1`.
:::

::: details O registro do sistema de design
O arquivo registra o sistema de design, a versão publicada dele e a [variação de cor](/info/colourways.html), como *Records: Acme · Colourway: Beach*. O cartão **Sistema de design**, em **Declarações de conteúdo**, mostra as palavras exatas antes de você exportar, e o Lolly Design as lista em *Incorporado nas exportações*. Desmarque o cartão para deixar o registro de fora. O nome de um sistema de design pode ser o nome de um cliente, então leia as palavras antes.

A descrição também tem a variação de cor: *“Made with https://lolly.tools : Chart (Beach colourway)”*. A escolha entre claro e escuro não é registrada.

O [Lolly Verify](/#/verify) mostra o registro como **Sistema de design**. *Recreate with these settings* abre a ferramenta de novo com a mesma versão e a mesma variação de cor. Se este dispositivo não tem aquele sistema de design, a ferramenta abre com o que está ativo.

Estas execuções deixam o registro de fora: o Lolly Batch, uma pasta exportada de Projetos e uma coleção 3D e, no app de terminal, um lote CSV, uma exportação de Projetos e a tela que renderiza tudo. Exporte um arquivo pela ferramenta para registrar o sistema de design.

Em um link, use `_madewith=0` para deixar o registro de fora. Na linha de comando, use `--no-madewith`. No servidor MCP, use `madeWith: false`.
:::

::: details Skills de marca, páginas da marca e empresas parceiras no registro
**Skills da marca.** Quando um agente lista as [skills de marca](/info/brand-skills.html) que seguiu, o registro tem cada uma com a sua revisão, como *Guided by: acme-brand 1.0*. O Lolly não testa a peça em relação a uma skill. A lista só vem do argumento `brandSkills` do [servidor MCP](/info/mcp.html), então uma peça feita no app não tem nenhuma. O texto de uma skill interna nunca é registrado. Um PDF ou JPEG do servidor MCP só guarda a lista na Content Credential, então passe `c2pa` para esses arquivos.

**Página da marca.** Quem publica um sistema de design pode adicionar ao registro o endereço da [página da marca](/info/brand-page.html#lead-back-from-your-files). A configuração vem desligada, e um sistema de design copiado ou importado chega com ela desligada. Um sistema de design gerenciado mantém o endereço que o gestor definiu.

**Empresa parceira.** Uma peça de um programa de parceiros do Lolly Work registra a empresa, o programa e a revisão dos dados da empresa, como *Partner: Northwind IT (Resellers, EMEA)*, além da revisão do kit do parceiro. Não registra pessoa, contato, endereço nem moeda. Veja [O registro do parceiro nos arquivos](/info/manage/partner-programmes.html#the-partner-record-in-files).

Desmarque o cartão **Sistema de design** para deixar tudo isso de fora.
:::

::: details Onde cada formato guarda o registro do sistema de design
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` e `brandPage` na declaração `tools.lolly.export`.
- **PNG, JPEG, WebP e JXL:** os mesmos valores como propriedades `lolly:` no pacote XMP, no namespace `https://lolly.tools/ns/export/1.0/`.
- **SVG:** as mesmas propriedades `lolly:` no bloco `<metadata>`.
- **PDF:** palavras-chave, como *Design system: Acme* e *Colourway: Beach*.

HTML, Markdown e CSS só guardam o registro na Content Credential. CSV, JSON, arquivos de calendário, EPS, EMF, DXF e BMP não conseguem guardar um registro, então o cartão não aparece. Um PNG que a linha de comando desenha sem navegador só guarda o registro na credencial.
:::

::: details Content Credentials (C2PA)
Uma Content Credential é um registro [C2PA](https://c2pa.org) assinado do que criou o arquivo e quando. Uma mudança posterior no arquivo aparece como um registro rompido. O cartão **C2PA** vem marcado em quase todas as ferramentas. Desmarque o cartão ou use `c2pa=off` em um link para deixar a credencial de fora. Nesse caso, um SVG também perde a credencial de qualquer arte que esteja dentro dele. O Lolly assina no seu dispositivo, e a chave nunca sai dele.

**Formatos.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus e FLAC, e cada um deles dentro de um ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, os formatos do Office e os outros formatos de texto e dados não podem ter uma. Só o Lolly Verify consegue ler a credencial em arquivos WebM, OGG e Opus. Outros leitores precisam que um SVGZ seja descompactado antes.

**O que uma credencial registra**

- A ferramenta, o app e a hora, e qual renderizador desenhou uma página do Lolly Design.
- O [sistema de design e a variação de cor](#the-design-system-record).
- Suas configurações. Opções de menu, números, chaves e cores são registrados como estão. Títulos, nomes, notas, links e datas que você digita são registrados só como impressões digitais, então ninguém consegue ler as palavras no arquivo.
- Seu nome e e-mail como autor, só quando **Usar meus dados para criar** está ligado em **Configurações → Preferências → Seus dados**.
- Imagens na página que têm uma credencial própria, com qualquer origem de IA registrada nelas. No Darkroom, no Filter e no Lolly Asset Export, a imagem é registrada como o original.
- [Obras creditadas](#source-credits), como emojis, e [músicas salvas](/info/generated-music.html#what-a-track-records) em uma exportação de vídeo ou áudio. Quem fez uma música só é registrado quando **Usar meus dados para criar** está ligado.
- Para um clipe cortado de [uma gravação](/info/batch.html#start-from-a-recording): o nome e a impressão digital do arquivo da gravação e o início e o fim do corte. As palavras, quem fala e a pasta ficam de fora.
- [Uma aprovação](/info/work-approvals.html#review-an-exported-file) do Lolly Work, quando há uma registrada: o id dela, a data e a impressão digital do arquivo revisado. Não há nomes, e-mails nem comentários.
- Para um arquivo feito a partir de uma [intenção](/info/visual-intent.html#what-goes-in-the-file): a finalidade, a ferramenta e o idioma. O prompt é uma impressão digital, a menos que a pessoa ou o agente que faz a renderização peça para registrar as palavras.

**O que as outras pessoas veem.** Os apps da Adobe, o `c2patool` e contentcredentials.org/verify conseguem ler a credencial. Eles mostram quem assinou como *unverified*, porque a chave foi criada no seu dispositivo. Para assinar com uma [identidade verificada](/info/content-credentials-identity.html), cadastre-se em **Configurações → Preferências → Content Credentials**.

Para conferir um arquivo, solte-o no [Lolly Verify](/#/verify) ou execute `lolly validate <file>`. Um PDF com senha não pode ter uma credencial. Os utilitários que alteram um arquivo seu não adicionam credencial.
:::

::: details Créditos da fonte
Quando um design usa a obra de outra pessoa, como um conjunto de emojis, a credencial registra a obra, quem a criou, a licença e o que mudou. A linha **Créditos da fonte**, em **Declarações de conteúdo**, mostra o que cada fonte pede antes de você baixar. Depois do download, o Lolly lê o arquivo para confirmar os créditos. Quando uma licença deixa você escolher, um cartão mostra as opções. O Lolly nunca bloqueia o download. Em uma ferramenta desenhada como um único SVG, os emojis vêm do seu dispositivo e não têm crédito. [Direitos criativos e créditos](/info/creative-rights.html) lista as licenças.
:::

<!--i:eti-lock-->
## Proteção por senha

Para um PDF ou um ZIP, abra **Senha** em **Declarações de conteúdo** e digite uma senha. Para um arquivo confidencial, escolha **Strong: Encrypted AES-256**. **Weak: Simple Password** só impede que alguém abra o arquivo por acaso.

::: details O que cada proteção cobre
- **PDF fraca:** RC4 de 40 bits, para um PDF em RGB sem marcas de impressão nem sangria. A senha precisa ser ASCII simples, e só contam os primeiros 32 caracteres.
- **PDF forte:** AES-256 (PDF 2.0), para qualquer PDF, inclusive Print PDFs e PDFs em um ZIP de lote. Um Print PDF mantém o CMYK, as marcas e a intenção de saída, mas não pode declarar PDF/X-4.
- **ZIP:** uma exportação em ZIP, uma pasta de Projetos ou um lote. A senha protege todos os arquivos dentro dele, com ZipCrypto (fraca) ou AES-256 (forte). Um PDF dentro do ZIP também é protegido com AES-256.

Uma senha em branco significa sem proteção. O Lolly nunca coloca em um link uma senha digitada. Um link com `?password=` funciona uma vez, e o Lolly remove a senha do endereço ([mais sobre password](/info/url-parameters.html#more-on-password)).

Para colocar uma senha em um link de compartilhamento, veja [Compartilhar um link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Copiar, compartilhar ou enviar

- <!--i:photos--> **Copiar** coloca o arquivo na área de transferência. Quando um navegador não consegue copiar imagens, o Lolly baixa o arquivo.
- <!--i:folder--> **Keep editable** salva o design em Projetos, para você poder mudá-lo mais tarde.
- <!--i:link--> **Compartilhar** cria [um link ou um arquivo .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Enviar para** coloca o arquivo em um serviço que você conectou, como o Google Drive.
- <!--i:layers--> **More ways to save and reuse** tem **Save to Projects folder…**, **Save output to Assets** e **Make many versions**.

::: details Links de compartilhamento do Google Drive, Nextcloud, S3, Dropbox e OneDrive
Depois que você envia um arquivo, **Criar um link de compartilhamento** cria um link naquele serviço sem um segundo upload. **Compartilhe pela sua nuvem**, na caixa Compartilhar, envia um arquivo `.lolly` e cria o link dele de uma vez. O painel mostra quem pode abrir o link e quando ele expira.

Para parar de compartilhar, abra **Links que você compartilhou** na caixa Compartilhar. Um link do Nextcloud pode ter senha e data de validade. Um link do S3 dura de 1 a 7 dias, e não é possível encerrá-lo antes. O Lolly não guarda cópia do arquivo nem do seu login em um servidor. [Privacidade](/info/privacy.html#every-network-request-the-app-can-make) lista o que cada serviço recebe.
:::

::: details Aprovações e entrega com o Lolly Work (opcional)
Uma [organização que usa o Lolly Work](/info/organisation.html) pode escolher os formatos e as configurações que os seus membros veem. Quando um arquivo precisa de aprovação, **Solicitar aprovação** aparece no lugar de **Baixar**.

O Lolly Work também pode entregar um arquivo em destinos S3, WebDAV e HTTP, com etapas de aprovação, recibos e um registro de auditoria. Essa entrega envia o arquivo ao serviço da organização. Um download comum fica no seu dispositivo. Operadores podem ler o [guia de entrega](/info/work-delivery.html) e [Lotes e automação com a CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Ids de formato para links e para a CLI
Em um link, use `format=png`. Na [linha de comando](/info/cli.html), use `--export=png`. [Links que fazem algo ao abrir](/info/url-export.html#every-format-value) lista todos os valores. A linha de comando também aceita `svgz`, `wmf`, `bmp`, `aac`, `ogg` e `flac`, e os formatos de pacote `rpm` e `tar.gz` colocam o arquivo em um pacote Linux.
:::
