# Lolly Design System Setup

<a id="design-system-setup"></a>

Adicione seu logotipo, suas cores e suas fontes, e todas as ferramentas do Lolly passam a usá-los. [Abra o Design System Setup](/#/start).

![A sala Cores no Lolly Demo: a paleta à esquerda e, à direita, um pôster nessas cores](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Comece por uma escolha útil

::: steps
- <!--i:eti-image--> **[Adicione um logotipo](#logos)** O Lolly lista as cores dele, e você escolhe a principal.
- <!--i:eti-palette--> **[Adicione suas cores](#the-first-colour)** Cole, escolha ou tire de uma imagem.
- <!--i:eti-type--> **[Escolha uma fonte](#type)** Use uma fonte do Google ou o seu próprio arquivo de fonte.
- <!--i:eti-download--> **[Exporte](#move-a-brand-between-devices)** Salve o sistema de design inteiro em um único arquivo.
:::

Todos os passos são opcionais e em qualquer ordem. [Experimente um cartão](/#/tool/card) para ver suas configurações em um design. Se você tem um manual da marca, comece por [Das diretrizes de marca a um sistema de design](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Solte os arquivos do seu logotipo na sala **Logotipos**. O Lolly sugere uma posição para cada arquivo. Pressione **Colocar** para confirmar.

Há oito posições opcionais: horizontal e vertical, cada uma em principal, negativo, mono e mono negativo. Quando o Lolly perguntar **Qual é a cor principal?**, escolha uma e pressione **Usar estas cores**.

::: details Crie um logotipo a partir de um nome
Abra o [Wordmark](/t/wordmark) e digite o nome. Ele compõe a palavra na fonte do seu sistema de design e exporta um SVG com as letras em contornos. Depois solte o arquivo na sala **Logotipos**.
:::

::: details Arquivos de logotipo, margens e logotipos extras
- **Tipos de arquivo.** Uma posição aceita SVG, PNG, JPEG ou WebP. Um SVG dá as cores exatas. Os outros tipos dão as cores que cobrem boa parte do logotipo.
- **Outra posição.** Pressione **Trocar posição** para ver as oito. **Substituir** troca o logotipo de uma posição ocupada.
- **Margens largas.** O Lolly oferece cortá-las. Pressione Escape para manter o original.
- **Versões que faltam.** O Lolly pode criar uma versão mono ou negativa para uma posição vazia. A oferta traz a marca *Generated*.
- **Símbolos personalizados** servem para um ícone, um brasão ou um favicon.
- **Outro conjunto de logotipos.** Pressione **+ Adicionar outro logotipo** para uma submarca, um produto ou um evento. [Arquiteturas de marca](/info/brand-architectures.html) mostra quando usar um.
- **Cores do logotipo.** A cor principal vira a sua primária. Um neutro escuro vira a cor do texto. **Agora não** deixa as cores na **Bandeja**. Em uma instalação nova, o Lolly aplica na hora a cor mais provável e oferece **Desfazer**.
:::

<!--i:eti-palette-->
## Colours

### A primeira cor

Use o campo no topo da sala **Cores**.

- **Cole** um valor hexadecimal, `rgb()` ou `oklch()`, o nome de uma cor ou uma lista inteira e pressione **Adicionar**.
- **Escolha uma cor** com o botão de cor ou direto da tela, se o navegador tiver conta-gotas.
- **Solte uma imagem** para tirar as cores dela. A imagem fica neste dispositivo.

Sua primeira cor vira a **primária**.

### Funções das cores: como as cores são chamadas

Um papel é a função de uma cor, nas suas próprias palavras. Em **Papéis de cor**, dê um nome ao papel, escolha uma cor clara e uma escura e depois escolha para que as ferramentas o usam.

![A tabela de papéis de cor de uma marca têxtil inventada: Main, Accent, Supporting e Tertiary, cada um com uma cor clara, uma cor escura e o seu uso](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| O Lolly lê como | Usado em |
|---|---|
| **Cor principal** | Formas grandes e botões |
| **Cor do parceiro** | A segunda cor de uma peça |
| **Fundo** | Atrás de todo o resto |
| **Texto** | Títulos e corpo do texto |
| **Texto discreto** | Legendas e letras miúdas |
| **Filetes** | Linhas, bordas e divisórias |
| **Só pelo nome** | Nada, até alguém escolher o papel em um campo de cor |

Um sistema de design pode ter várias cores principais. [Adicionar variações de cor a um sistema de design](/info/colourways.html#add-colourways-to-a-design-system) traz os passos.

::: details Editar papéis e conferir o contraste
- **Adicionar.** **+ Adicionar um papel** sugere **Primary, Secondary** ou **Main, Accent, Supporting, Tertiary**. Você pode digitar outras palavras.
- **Usos.** Cada uso pertence a um papel. Escolher um uso que já é de outro papel o transfere para este. O Lolly não adivinha um uso pela palavra. Um uso sem papel mantém a cor do próprio sistema de design e aparece abaixo da tabela.
- **Cores.** Pressione um valor para mudar aquele visual na variação de cor escolhida. **Igual ao claro** copia a cor clara para o escuro. **Copiado** marca uma cor que ninguém escolheu ainda. **Manter esta cor** confirma a escolha.
- **Contraste.** A amostra **Aa** mostra a cor de texto que o Lolly escolhe, com **O texto é legível**, **Só texto grande** ou **Difícil de ler como texto**. A avaliação só vale para texto. A dica mostra os valores APCA e WCAG.
- **Cor de texto vinda do arquivo.** **Cor de texto própria** marca um valor cujo arquivo já define a cor do texto. O Lolly mantém essa cor.
- **Renomear.** Só a palavra muda. As peças que usam o papel continuam funcionando.
- **Reordenar.** Arraste a alça ou leve o foco até ela, pressione Espaço, use as setas e pressione Espaço de novo.
- **Remover.** O Lolly lista o que usa o papel. **Remover e manter essas cores** deixa as cores das ferramentas como estão. Um papel não pode ser removido enquanto uma regra da organização, um grupo do guia, um campo de ferramenta ou um token o usa. O Lolly não vê um papel usado pelo nome em um documento salvo do Lolly Design. Nesse caso, o documento informa que a cor não foi resolvida.
:::

::: details Onde os papéis aparecem em ferramentas, gráficos e arquivos
- **Campos de cor.** Todo campo de cor lista primeiro os papéis. Um papel escolhido acompanha a variação de cor. **Aa** ao lado de um papel escolhe a cor de texto dele. As demais ficam em **Outras cores**.
- **Gráficos.** No Lolly Chart, a paleta **Design system - colour roles first** usa os papéis na sua ordem. Ela deixa de fora os papéis lidos como fundo, texto, texto discreto ou filetes.
- **Peças novas.** **Tools start on** define o tratamento de cor de uma peça nova: **Brand tint**, **Cor principal**, **Tinta** ou **Superfície**. **Each tool's own choice** é o padrão. O trabalho salvo não muda. A configuração é `toolDefaults` no [arquivo de tokens](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agentes.** Os agentes leem as palavras no resumo de design, em `lolly://tokens` e no `AGENTS.md` de uma página da marca. O Lolly entrega as palavras como dados, nunca como instruções.
- **Terminal e outros arquivos.** `lolly system status` lista os papéis. [Papéis de cor em outros formatos](/info/design-tokens.html#colour-roles-in-other-formats) mostra o que cada formato mantém.
:::

::: details Papéis em um arquivo de tokens escrito à mão
Cores sem papel aparecem em **Neste arquivo, ainda sem papel**. Digite uma palavra e pressione **Criar um papel**. Sem papel, elas continuam funcionando pelo nome.

Um token com um algarismo no nome não pode ser um papel. Quando um registro do arquivo não é válido, a tabela fica sem controles e mostra o motivo.
:::

::: details Todas as cores que uma ferramenta lê
Uma ferramenta pode usar sete cores: **Principal**, **Secundária**, **Superfície**, **Texto**, **Dessaturado**, **Borda** e **Sobre a primária**. Você pode deixar qualquer uma sem definir. Uma cor não definida usa a cor inicial ou mostra **↳ segue a Primária**.

**Sobre a primária** é a cor do texto sobre a sua primária. O Lolly calcula essa cor, então não há seletor. **Claro** e **Escuro** trocam o visual que você vê.

Em um sistema com variações de cor, defina a primária, a secundária e a superfície tonalizada de cada variação no editor de amostras.

A cor de destaque do app também vem do seu sistema de design. Para manter o app neutro, desligue **A interface segue o sistema de design** em **Configurações → Aparência**. As ferramentas e as exportações continuam usando o sistema de design.
:::

### Encontre mais cores

| Abra | O que acontece |
|---|---|
| **Explorar tons e harmonias** | Sugere tons e cores relacionadas. Pressione um tom para adicionar só aquele. |
| **Encontrar cores correspondentes** | Sugere cores que combinam com a sua primária, cada uma com **+ Adicionar**. |
| **Reconstruir a paleta inteira…** | Substitui a paleta a partir de uma cor, depois que você confere as mudanças. |

::: details Reconstruir a paleta inteira
Pressione **Ver prévia da reconstrução completa**. A prévia conta os papéis, as cores, as curvas de tom e as travas de impressão que ficam e os que mudam. **Aplicar paleta reconstruída** faz a mudança, e **Cancelar** deixa tudo como estava. **Desfazer** restaura o sistema inteiro.

Em um sistema com variações de cor, a variação padrão acompanha a nova cor. As outras mantêm cores, nomes, ordem e configurações. Se o Lolly não consegue editar o modo como um sistema guarda as variações, o cartão diz o motivo e nada muda.
:::

::: details Curvas de tom, contraste e configurações de impressão
- **Explorar tons e harmonias.** Escolha uma **Cor inicial**, um **Esquema** e de 3 a 20 **Tons**. **Ajuste fino** define a intensidade e o contraste.
- **Encontrar cores correspondentes.** Escolha Complementary, Adjacent, Triad, Tetrad ou Analogous. Analogous aceita de 2 a 5 **Acentos** e um **Ângulo** de 10° a 45°.
- **Curvas de tom.** Mude a luminosidade, o croma e o matiz ao longo de um conjunto de tons.
- **Contraste.** **Bloqueio de contraste** ajusta os tons a metas APCA sobre um fundo que você escolhe. **Girar matiz** gira o conjunto inteiro.
- **Impressão.** Mantenha a tinta automática para a primária ou defina uma composição CMYK ou uma tinta especial.

Para criar um link para uma seção, adicione a chave dela a `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` ou `chart`.
:::

### A paleta e cada amostra

Clique em uma amostra para mudar o nome, a cor, o papel ou as tintas de impressão. **Gráfico de cores** mostra a paleta em um círculo. Arraste um ponto para mudar uma cor. Clique em um espaço vazio para adicionar uma.

![O círculo cromático com um ponto para cada cor da paleta e os cinzas na lateral](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Configurações da amostra e tintas de impressão
- **Cor.** Use os controles deslizantes OKLCH, **Hex**, **HSL**, **RGB** ou **CMYK**. Aqui, CMYK só converte para uma cor de tela.
- **Armazenado como** define como a cor é salva: **LCH** (o padrão, que inclui cores de gama ampla), Hex, RGB ou HSL.
- **Usar como** dá um papel à amostra. Pressione o papel de novo para removê-lo.
- **Substitutos de impressão** definem valores **CMYK** exatos ou uma **Cor especial**. Uma cor especial tem um **Nome**, como `PANTONE 186 C`, um **Book** opcional e um **Acabamento** para foil, alto-relevo, baixo-relevo, verniz localizado, toque aveludado, corte especial, vinco ou perfuração. As exportações em PDF e TIFF CMYK usam esses valores. Veja [Perfis de cor](/info/exporting.html#colour-profiles) e [Tintas especiais em quadricromia](/info/exporting.html#spot-inks-as-process).
- **Em outros espaços** define um valor à parte para um espaço de cor. Na exportação, o seu valor substitui o calculado.
- **Gamute**, no gráfico de cores, mostra onde termina a faixa que a tela consegue exibir.
- **Excluir.** Uma cor que você adicionou é removida. Um tom gerado ou uma cor com papel só fica oculta, para que as ferramentas que a usam continuem funcionando.
:::

::: details Trabalhar com muitas amostras
- **Selecionar com o mouse.** Pressione **Selecionar** ou arraste um retângulo em um espaço vazio. Shift e clique seleciona um intervalo. Cmd ou Ctrl e clique adiciona ou retira uma.
- **Selecionar por toque.** Segure uma amostra e toque em outras.
- **Selecionar com o teclado.** As setas movem, Shift e uma seta amplia a seleção, Espaço marca ou desmarca, Delete remove e Escape limpa. Cmd-A ou Ctrl-A seleciona todas as suas cores.
- **Reordenar.** Arraste a alça ou leve o foco até ela, pressione Espaço, use as setas e pressione Espaço de novo. Escape cancela.
- **Mudar um valor.** Pressione `l`, `c` ou `h` e use as setas.

A barra de seleção tem **Mover para**, **Atribuir um papel**, **Baixar**, **Duplicar**, **Copiar valores** e **Excluir**. Um único Cmd-Z ou Ctrl-Z desfaz uma ação em várias amostras.
:::

::: details Gradientes
**Gradientes** cria gradientes a partir da paleta. Cada um tem de 2 a 8 paradas e um ângulo. Uma parada usa uma amostra, então o gradiente muda junto com ela. As cores se misturam em OKLCH.
:::

Baixe a paleta como tokens de design, CSS, SCSS, GIMP ou Adobe Swatch Exchange no topo da paleta. [Leve sua paleta e suas fontes para qualquer lugar](/info/using.html#take-your-palette-and-fonts-anywhere) compara os formatos.

<!--i:eti-type-->
## Tipografia

1. Pressione **Choose for Primary**. Primary é a fonte do corpo do texto, dos botões e das ferramentas.
2. Digite o nome de uma fonte do Google Fonts e pressione **Visualização** ou solte o seu próprio arquivo TTF, OTF ou WOFF.
3. Pressione **Usar esta fonte**.

Títulos, código e itálico usam a fonte principal até você escolher uma para cada.

![Os quatro cartões de fonte na sala Tipografia: Primary, Headings, Code e Italic, cada um com uma linha de exemplo](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

O Lolly pergunta antes da primeira solicitação ao Google. O Google recebe o nome da fonte e o seu endereço IP. Depois a fonte fica neste dispositivo e funciona offline.

::: details Fontes neste dispositivo
O painel **Fontes** lista cada fonte e os seus papéis. As suas vêm primeiro, em **No sistema de design**, e você pode excluí-las. As fontes iniciais ficam em uma linha recolhida. **Adicionar uma fonte** instala outra.

**Buscar do Google** lembra a sua resposta. **Cancelar** não envia nada ao Google. As fontes do Google têm licença aberta: OFL, Apache ou UFL. As fontes que você adiciona entram no arquivo do sistema de design.
:::

<!--i:eti-upload-->
## Importe uma marca

Pressione **Adicionar de…**, escolha o que você tem e confira o resultado antes de aplicar qualquer coisa.

| Escolha | O que você obtém |
|---|---|
| **Pacote do Lolly ou arquivo de design** | Tokens, cores e, de um pacote do Lolly, fontes e logotipos |
| **PDF** | Logotipos, cores e fontes de uma apresentação ou de um arquivo de diretrizes |
| **Logotipo ou captura de tela** | Uma sugestão de paleta |
| **Página web salva** | Cores e nomes de fontes do HTML e do CSS |
| **Arquivo de fonte** | A fonte, instalada em **Tipografia** |
| **Site** | Cores, fontes e logotipos de uma página, no app ou com a extensão do navegador |
| **Organisation library** | Logotipos, PDFs e fontes de uma biblioteca conectada |

Os itens importados esperam na **Bandeja** até você adicioná-los. Antes de aplicar um arquivo de tokens de alguém que você não conhece, leia o conteúdo, porque a verificação do Lolly contra instruções escondidas pode deixar passar algumas frases.

::: details Tipos de arquivo e limites
- **Pacote do Lolly** (`.lolly` ou `.zip` de versões web anteriores à 1.0.7). Instala em um só passo.
- **Tokens de design** (`.json`). W3C DTCG ou Tokens Studio, ou um zip de conjuntos de tokens.
- **Penpot** (`.penpot`). Traz os tokens de design dele.
- **SVG.** Escolha entre as cores dele. A primeira vira a sua primária.
- **Paleta** (`.gpl` ou `.ase`). Cores do GIMP e do Adobe Swatch Exchange.
- **`DESIGN.md`.** Traz os tokens dele. Você pode guardar o texto como um rascunho de skill de marca. Os agentes e as páginas da marca só veem a skill depois que você pressiona **Manter esta skill** em **Skills**, e ela continua interna.
- **Pasta da página da marca.** Todos os arquivos devem corresponder ao `brand.json` da pasta, ou o Lolly a recusa. Só os tokens são adicionados. O Lolly não busca uma página da marca a partir de um endereço.
- **PDF.** O Lolly lê logotipos e cores das primeiras 30 páginas. Valores de cor impressos como texto não são lidos. [Digite-os em Cores](/info/onboard-a-brand.html#colours).
- **Página web salva.** Um arquivo HTML com os seus arquivos CSS, até 20 arquivos e 2 MB. Arquivos vinculados não são buscados, e scripts não rodam.
- **Site.** Só aparece onde o Lolly consegue ler uma página: no app ou em um navegador com a extensão, que abre a página com o seu login. Nada é lido até você pressionar **Ler a página**.

Uma descrição de token que pede ao leitor para ignorar instruções, alega permissões ou pede para executar código fica de fora, e a importação mostra onde o texto estava. A verificação lê linha por linha, então outras formulações podem passar.
:::

::: details Um arquivo com palavras próprias para as cores
Alguns arquivos de tokens e `DESIGN.md` têm palavras próprias para as cores, como main ou accent. O Lolly lista cada palavra com a cor dela e um uso sugerido. Renomeie uma palavra, mude o uso ou desmarque-a para manter só uma cor com nome. As sugestões vêm de uma lista curta de palavras, sem modelo de IA.

**Instalar com estas funções** adiciona os papéis. **Instalar sem funções** instala o arquivo como está escrito. Um arquivo que já tem papéis é instalado sem alterações.

Em um terminal, salve as sugestões, edite `result.mapping` no arquivo JSON e depois importe:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` aceita todas as sugestões.
:::

::: details Conferir uma referência
Um logotipo, uma captura de tela, um site ou uma página salva abre **Experimente estas cores**, com um exemplo e uma **Cor principal** que você pode mudar. **Aplicar configurações sugeridas** substitui as configurações dos tokens ativos pela paleta sugerida. Suas fontes e os arquivos da biblioteca ficam. **Restaurar configurações da marca** traz as configurações antigas de volta.

**Paleta, detalhes da origem e escolhas individuais** mostra o que o Lolly encontrou. Os nomes de fontes são sugestões. Instale uma fonte em **Tipografia**. Uma página web fornece os estilos do código dela, e a extensão do navegador consegue medir os estilos na página.

**Baixar contexto de design** salva o que foi encontrado em um relatório JSON, com o SHA-256 de qualquer HTML ou CSS que você forneceu. O relatório não tem texto da página e não é uma Content Credential assinada.
:::

### Encontre e compare um visual

**Encontrar um visual** reúne seus sistemas de design salvos e alguns exemplos do Lolly. Clique em um visual para ver uma prévia e pressione **Usar este visual**.

![Dois visuais, Sunroom e Orchard, lado a lado](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Um sistema salvo passa a ser o ativo. Um exemplo substitui suas cores e configurações de estilo. Seus logotipos e fontes ficam, e **Restaurar configurações da marca** traz o visual antigo de volta.

::: details Buscar e comparar visuais
Busque por nome, tag de cor ou fonte. **Mais próximo da paleta atual** ordena pela cor. **Comparar visuais** mostra dois lado a lado. Adicione **Buscar tags** a um sistema salvo em **Detalhes e contexto de design**.
:::

<!--i:eti-package-->
## Guarde e mova seu sistema de design

### Mova uma marca entre dispositivos

**Exportar** salva um único arquivo `LollyBrand-….lolly` com suas cores, fontes, logotipos e configurações. No outro dispositivo, solte o arquivo no Design System Setup ou use **Adicionar de…**. Você não precisa de conta. Para enviar sua marca a outra organização, veja [Trabalhar com parceiros](/info/partners.html).

### Restaure configurações anteriores

Pressione **Mais**, escolha **Restaurar configurações da marca**, selecione uma data e pressione **Restaurar**. O Lolly guarda os últimos 20 checkpoints neste dispositivo e antes salva as configurações atuais. Os arquivos de fontes e imagens não mudam.

### Publique uma página de marca

Pressione **Mais**, depois **Versões & publicação** e depois **Publicar uma página da marca**. Você recebe uma pasta com um kit de imprensa para pessoas e arquivos para agentes. [Páginas da marca](/info/brand-page.html) mostra o que fica público e como hospedar a pasta.

::: details Tokens, fontes para Linux e alterações não salvas
- **Tokens (.json)**, em **Mais**, salva os tokens de design sem fontes nem logotipos.
- **Fontes para Linux (.rpm)**, em **Mais**, cria um pacote instalável com as fontes que você adicionou. O Lolly pede que você confirme que pode redistribuir uma fonte enviada por você.
- Uma edição feita enquanto a barra mostra **Salvando…** resiste a uma recarga da página. Um cartão oferece restaurar as alterações que não terminaram de ser salvas.
- Para adicionar uma marca pela linha de comando, use [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Versões
Uma versão é uma cópia permanente e com nome do sistema de design neste dispositivo. Uma ferramenta ou um link que usa a versão (`designv`) continua desenhando a mesma coisa. Você não pode excluir uma versão nem desfazer a publicação.

- **Somente publicar** guarda uma versão. As ferramentas continuam seguindo suas edições mais recentes.
- **Publicar e tornar ativa** faz as ferramentas e o app usarem aquela versão.
- **Seguir a mais recente de novo** devolve as ferramentas às suas edições mais recentes.
- **Restaurar o mais recente desta versão** muda as configurações atuais para que fiquem iguais a uma versão. **Desfazer** reverte a mudança.

Antes de publicar, o Lolly lista primeiro os tokens removidos, porque uma ferramenta que usa um deles perde o valor. Depois da sua primeira versão, abra a lista em `#/start?area=versions`.
:::

::: details Conectar um agente
**Conectar um agente**, em **Versões & publicação**, tem um texto para colar em cada opção:

- **AGENTS.md em um projeto.** O agente lê seus nomes e suas regras. Esta opção não desenha nada e não precisa de servidor.
- **O servidor público do Lolly.** O agente desenha com o Lolly Demo, seja qual for o sistema aberto por você. Não há chave, e o servidor tem uma cota diária.
- **A sua instância.** O agente desenha com os sistemas de design da instância. O servidor lê um token de serviço de uma variável de ambiente. O painel nunca mostra um token.
:::

::: details Usar o contexto de design fora do app
**Baixar contexto de design** salva tokens, cores resolvidas, nomes de fontes, ids de ativos, registros de origem e regras em um único arquivo. O arquivo não tem fontes e não prova propriedade.

- `lolly system import` faz do arquivo o sistema de design do terminal. Veja [Traga seu sistema de design](/info/cli.html#bring-your-design-system).
- `lolly system check` confere os campos do Lolly Design com o arquivo. Veja [Qual sistema de design um comando usa](/info/cli-decks.html#which-design-system-a-command-uses).
- Um cliente MCP lê o mesmo resumo em `lolly://design-context`. Veja [Servidor MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokens, som, escrita e regras

### Tokens

**Tokens** lista todos os valores com nome: cores, fontes, logotipos, cantos, espaçamento e sombras. As ferramentas os leem pelo nome, então uma mudança aqui atualiza todas elas.

::: details O que você pode mudar em Tokens
- **Forma e espaçamento** tem **Cantos arredondados** (`shape.radius`) e **Rítmo de espaçamento** (`space.base`). As mudanças são salvas na hora, e você pode desfazê-las.
- **Cores.** O Lolly confere os pares que as ferramentas usam juntos e marca **Contraste fraco**. Pressione uma referência, como `{color.brand.spearmint}`, para copiar o texto.
- **Mais tokens** adiciona espaçamento, dimensões, espessura do traço, opacidade, rotação, números e sombras como [tokens de design](/info/design-tokens.html).
- **Baixar**, **Copiar CSS** e **Adicionar de…** ficam no topo da sala.
- **Aparência do app (avançado)** lista os valores que as telas do próprio Lolly usam.
- **Inspecionar todos os tokens (avançado)** busca e edita qualquer valor guardado. Você confere cada mudança antes.
:::

### Arquivos

Solte aqui imagens, áudios, vídeos e arquivos Lottie que a sua marca usa. Eles aparecem em [Ativos](/info/using.html#assets-your-library) e em todos os seletores de ativos e ficam neste dispositivo.

### Som

Reproduza **Calma**, **Estável** e **Brilhante**, pressione **Escolher** em uma delas e depois **Salvar som**. **Misto** dá a cada uso um som próprio.

::: details Usos, vozes e projetos de música
- **Usos.** Um uso é a situação em que o som toca. Os três primeiros são **Explicar**, **Demonstrar** e **Reproduzir**. **Adicionar um uso** cria outro. **Tornar principal** define o padrão.
- **Música ou Com narração** reproduz um uso sem ou com voz.
- **Outra música** cria uma música nova com as mesmas configurações.
- **Editar no gerador de música** abre [o gerador](/info/music-generator.html). **Salvar neste uso** traz as configurações de volta. Se alguém salvar o som em outra aba antes, fica a versão dessa pessoa e a sua edição fica de fora.
- **Voz** define a voz, a velocidade dela e o volume da música sob a voz. **Ouvir a voz com a música** toca as duas. **Mais** tem notas de pronúncia e quanto a música baixa enquanto a voz fala.
- **Notas e assinatura** tem uma abertura ou um encerramento fixo como arquivo de áudio próprio. Coloque o arquivo na sua sequência, porque a música gerada nunca inclui a assinatura.
- **Detalhes** tem o caráter do som. **Registrar uma revisão de escuta** salva um nome, uma data e notas para esta versão. Qualquer mudança faz o som voltar a ser um rascunho. Uma revisão não vale para músicas criadas depois.
- **Criar um projeto de música** inicia um projeto a partir de um uso. **Música nova** mantém o som. Depois de mudar as configurações, escolha **Restaurar o som** ou **Manter como minha** antes de salvar ou baixar.
- **Compartilhamento.** Um link de compartilhamento leva só as configurações da música. As notas ficam no projeto. Guarde uma gravação renderizada se você precisar do áudio exato mais tarde.
:::

### Escrita

Liste as palavras a evitar com a palavra a usar, os nomes com maiúsculas fixas, o tamanho máximo de uma frase e alguns exemplos. Quando alguém preenche uma ferramenta, o Lolly mostra uma sugestão abaixo do campo. As sugestões nunca impedem uma exportação.

::: details Opções de escrita
Deixe **Usar** vazio quando uma palavra não tem substituta. Separe com vírgulas várias palavras a evitar. **Motivo** adiciona uma nota. No Batch, as mesmas sugestões aparecem como avisos em **Exceptions**. O Lolly Demo tem uma voz que você pode consultar.

`lolly system voice` [confere textos em um terminal](/info/brand-skills.html#check-text-against-the-voice). [Tokens de design](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) traz o formato do arquivo.
:::

### Regras

Pressione **Adicionar regra**, escolha cores, fontes, artes fixas ou o tamanho do texto e marque a regra como **Obrigatório** ou **Advisory**. **Renderizar e verificar exemplos** testa suas regras em um pôster, dois slides e um gráfico.

::: details Como as regras são conferidas
- **As regras que você adiciona aqui** limitam o pôster reutilizável e conferem as imagens de exemplo. Elas não mudam nenhuma outra ferramenta. **Aprovar e salvar** registra a sua própria aprovação neste dispositivo.
- **As regras do arquivo de tokens**, como combinações de cores, peso do texto, alinhamento ou um logotipo para cada fundo, mostram **Verificado no Design**. O Lolly Design as confere em [Antes de exportar](/info/design.html#before-you-export), e `lolly check` confere um documento salvo. **Não verificado** marca uma regra que esta versão não consegue conferir.
- **Kinds of communication** lista os tipos do arquivo de tokens com as regras de cada um, como uma linha que precisa aparecer. Veja [Uma marca, vários tipos de comunicação](/info/kinds-of-communication.html).
- **Exemplos.** **Experimente seu próprio texto** muda as palavras. **Ver verificações e origens** e **Baixar relatório de verificação** mostram o que foi medido. **Criar pôster reutilizável** salva um `.lolly` com layout fixo. Conferir não publica nada.
- **O Lolly Demo** tem quatro regras. Nenhum título em maiúsculas é obrigatória. Corpo do texto alinhado à esquerda, símbolos de acordo com fundos claros e escuros e linhas tracejadas só em áreas para soltar arquivos são orientativas.
:::

### Skills

[Skills de marca](/info/brand-skills.html) são as normas escritas da sua marca para pessoas e agentes de IA. Escolha uma skill para ler e pressione **Baixar skill (.zip)** ou **Copiar como um arquivo**.

::: details Status, cobertura e a base
Cada skill tem um status (**Rascunho** ou **Aprovado**), uma definição de pública ou interna e uma revisão. **Cobertura** compara a skill com os seus tokens: o que o Lolly confere, o que entra em conflito, o que concorda e o que é só orientação. Um sistema de design sem skills tem uma base que o Lolly escreve a partir dos tokens e das regras. Você lê as skills aqui e as edita nos arquivos delas.
:::

::: details Links para cada sala
Adicione uma chave a `#/start?area=`, como `#/start?area=color`.

- Mural: `overview`
- Cores: `color`
- Tipografia: `type`
- Logotipos: `logos`
- Tokens: `tokens`
- Arquivos: `catalogue`
- Som: `sound`
- Escrita: `voice`
- Regras: `usage`
- Skills: `skills`

As chaves são permanentes, e uma chave desconhecida abre o Mural. `#/start?source=` abre uma origem em **Adicionar de…**: `file`, `pdf`, `image`, `font`, `url` ou `page`.
:::

::: details O Mural, a barra e os itens iniciais
- **Mural** mostra o número de cores, fontes, logotipos, tokens e arquivos, cada um com um link para a sua sala.
- **Nome.** Edite o nome na barra. Enter salva e Escape cancela. O nome é também o do arquivo exportado.
- **Deixe do seu jeito** aparece na barra enquanto você usa um sistema de design que veio com o app. O menu tem **Encontrar um visual**, **Adicionar de…** e **Escolha uma cor**.
- **Inicial** marca um valor que veio com o app e que ninguém escolheu. Valores iniciais não contam como cores suas.
- **Teclado.** Tab chega às salas uma única vez. As setas, Home e End passam de uma a outra.
- **Celular.** As salas ficam na parte de baixo da tela, e **Adicionar de…** fica em **Mais**.
:::

<!--i:eti-layers-->
## Gerencie seus sistemas de design

Abra **Configurações → Preferências → Sistemas de design** para trocar, adicionar ou remover um. Só um sistema de design fica ativo por vez em um dispositivo.

| Sistema de design | O que você pode fazer |
|---|---|
| O seu | Mudar tudo. |
| Fornecido, como o Lolly Demo | Editar uma cópia. O original continua na lista. |
| **Gerenciado** por uma instância ou pelo app | Usar e baixar. Para fazer mudanças, pressione **Fazer uma cópia editável**. |

::: details Cópias, redefinições e de onde vem um sistema
- **Uma cópia** tem o nome do original com “copy” no fim. **Redefinir para o original** descarta as mudanças da cópia e devolve você ao original. Exporte a cópia antes, se quiser guardar as mudanças. O trabalho salvo e os uploads ficam.
- **O ponto de partida em branco** não tem cópia. Sua primeira mudança inicia um sistema de design seu, e o Lolly pede um nome para ele.
- **Fonte do catálogo** mostra quem fornece um sistema, o ativo de tokens dele e a versão ou a soma de verificação. O rótulo mostra **Veio com este app** ou **Desta instância**.
- **Uma versão com uma marca fixa** abre em **Esta marca está definida**, com os tokens e as regras para ler.
- [Lolly Demo em uso](/info/lolly-demo-in-use.html#switch-to-your-own) mostra o que o seu próprio sistema substitui.
:::

::: details Remover um sistema de design
Escolha **Remover** no menu do sistema. A caixa de diálogo mostra qual sistema ficará ativo em seguida. O trabalho salvo, os uploads e os arquivos usados por outro sistema ficam.

Remover um sistema fornecido só o oculta. **Bring back** o mostra de novo. Remover uma cópia não remove o original. Remover um sistema de uma instância encerra só a conexão daquela cópia.
:::

::: details Mudar um sistema de design fornecido por um servidor
Quem muda um sistema no servidor é um administrador. Se o seu papel no Lolly Work tem `brand.edit`, um sistema gerenciado também oferece **Edit for** e o nome da instância, e **Enviar para**, em **Versões**, envia as mudanças de volta. São enviadas as cores, as variações de cor, os papéis de cor e o endereço da página da marca. [Edite esta instância pelo estúdio](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) traz os passos.

Operadores podem ler [Remover um sistema de design do catálogo](/info/configuration.html#removing-a-catalogue-design-system) e [Sistemas de design fornecidos e locais](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Para onde ir agora

- [Variações de cor](/info/colourways.html): várias cores principais em um sistema de design.
- [Arquiteturas de marca](/info/brand-architectures.html): divisões, produtos e clientes.
- [Páginas da marca](/info/brand-page.html): um kit de imprensa em um só endereço.
- [Tokens de design](/info/design-tokens.html): o formato do arquivo.
