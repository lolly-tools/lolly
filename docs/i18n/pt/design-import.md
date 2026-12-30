# Importar um design

Abra um arquivo do Figma, Penpot, Illustrator, InDesign, Photoshop ou Affinity no Lolly Design e edite os textos, as formas e as imagens. O arquivo é lido no seu dispositivo e nada é enviado.

::: steps
- <!--i:eti-lolly--> **Abra o importador** No [Lolly Design](/#/tool/design), abra o **menu Lolly** e escolha **Importar um design**.
- <!--i:eti-layers--> **Escolha como** Em **Importar como**, substitua a prancheta, adicione pranchetas ou crie um vídeo.
- <!--i:eti-upload--> **Escolha o arquivo** Cada camada vira uma caixa que você pode editar.
- <!--i:eti-eye--> **Compare** Confira as fontes e as cores com o original.
:::

![O Lolly Design com um pôster na tela e o menu Lolly no topo da barra de ferramentas](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Escolha como o arquivo entra

| Importar como | O que você obtém |
|---|---|
| **Substituir a prancheta** | Uma página, no tamanho do arquivo. Um PDF ou uma apresentação longa pergunta qual página. |
| **Como pranchetas** | Cada página ou slide como uma prancheta |
| **Como cenas cronometradas** | Cada página como uma cena na linha do tempo |

<!--i:eti-image-upload-->
## O que vem de cada app

| App | Arquivo | O que entra |
|---|---|---|
| **Figma** | `.fig`, em *File → Save local copy* | Camadas editáveis, sem conta nem plugin do Figma |
| **Penpot** | `.penpot` ou `.zip` | Pranchetas, camadas, páginas e grupos. Um arquivo `.penpot` também mantém os [layouts](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` salvo como *compatível com PDF* ou `.pdf` | Arte vetorial, texto e imagens |
| **InDesign** | `.idml` ou `.indd` e `.indt` em [versão prévia](#indesign-files) | Todas as páginas espelhadas com as margens |
| **Photoshop** | `.psd` ou `.psb` | Texto, formas e caminhos. [Outras camadas](#photoshop-files) viram imagens. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` ou `.aftemplate` | [Pranchetas, formas, texto e imagens](#affinity-files) |
| **PowerPoint** | `.pptx` | Um slide ou todos. [Mudar a marca de uma apresentação](/info/rebrand.html) também muda o visual. |
| **AutoCAD e apps de CAD** | `.dxf` | [Linhas, curvas e texto](#dxf-drawings-and-floor-plans), em grupos |
| **Qualquer outro app de design** | `.svg` | Formas, texto e imagens. No Figma, desmarque *Outline text* antes de exportar. |

::: details Arquivos do Premiere, do Final Cut e do Bannerbear
- **Premiere** e Final Cut Pro 7: um arquivo `.xml` ou um ZIP do Lolly com XML e mídia. [Troca de XML com o Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO e Final Cut Pro X**: um arquivo `.edl`, `.otio` ou `.fcpxml` (1.8 a 1.11). [Troca em EDL, OpenTimelineIO e FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: um modelo de imagem V5 em `.json`. [Modelos do Bannerbear](#bannerbear-templates)

Para os arquivos de linha do tempo, escolha **Substituir a prancheta**. Os clipes abrem na linha do tempo, e o relatório da importação lista o que não foi aplicado. [Formatos](/info/formats.html#bringing-files-in) traz todos os outros arquivos que o Lolly abre.
:::

Não tem um arquivo à mão? Abra um destes designs.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## O que acontece com as camadas

- **Texto** continua texto, com tamanho, peso, alinhamento e cores.
- **Retângulos, círculos e pílulas** continuam formas, com preenchimento, opacidade e rotação.
- **Imagens** vão para **Minhas imagens** no seu dispositivo.
- **Arte complexa**, com gradientes ou mesclas, vira uma imagem que mantém o visual.

Compare o resultado com o original antes de compartilhar. Texto cortado, fontes ausentes e cores CMYK podem ficar diferentes.

<!--i:eti-palette-->
## Fontes e cores do seu sistema de design

Uma fonte que você não tem é trocada por uma do seu sistema de design. Um aviso lista cada troca e tem o botão **Adicionar fontes da marca**. Para manter a fonte da sua empresa, adicione-a na sala **Tipografia** do [Lolly Design System Setup](/info/brand-studio.html) antes de importar. As cores importadas ficam como estão até você escolher outras da sua paleta.

<!--i:eti-info-->
## Notas sobre cada app

::: details Layouts do Penpot: mantidos ou fixos
Um arquivo `.penpot` mantém os layouts flexíveis e em grade, os grupos aninhados, as páginas com nome, a opacidade e os modos de mesclagem. [Layout no Lolly Design](/info/design-layout.html) explica os controles. Um grupo com máscara, sombra ou desfoque vira uma imagem quando dá para manter o visual, e uma combinação sem suporte mostra um erro.

A exportação ZIP mais antiga do Penpot traz cada página como SVG, então cada camada tem posição fixa. A mensagem depois da importação informa quantos layouts ficaram fixos. Uma única prancheta exportada como SVG entra do mesmo jeito, sem mensagem.
:::

::: details Arquivos do InDesign
**A importação de `.indd` e `.indt` é uma versão prévia.** Espaçamento, estilos e efeitos podem ficar diferentes do InDesign, e o relatório da importação lista os avisos. Quando o resultado importa, exporte um arquivo `.idml` pelo InDesign (*File → Export → InDesign Markup*) e importe esse arquivo.

O Lolly converte o arquivo no seu dispositivo, sem o InDesign. Abre arquivos do InDesign 2.0 em diante, com até 100 MB no app e 128 MB em um terminal. Você pode cancelar a conversão.

- **Mantidos:** estilos de parágrafo e de caractere, itens de páginas-mestre, tabelas, listas, preenchimentos, traços, cantos arredondados, opacidade e modos de mesclagem.
- **Aproximados:** o texto justificado fica alinhado à esquerda. Um quadro com vários tamanhos ou fontes usa os mais comuns. Um gradiente usa a primeira cor. O texto que corre por vários quadros fica todo no primeiro. Células mescladas perdem as bordas internas, e cantos de outros formatos são desenhados arredondados.
- **Deixados de fora:** espaço antes e depois dos parágrafos, recuos, caixa alta, versaletes, sobrescrito, subscrito, escala horizontal, inclinação, contorno de texto em torno de objetos, sombras, outros efeitos, alinhamento vertical em um quadro, estilos de tabela e objetos ancorados no texto. O relatório conta cada um.
- **Foto ausente:** selecione o nome dela no Navegador, escolha **Definir imagem** no Inspetor e envie o original.

Em um terminal, `lolly adobe indd document.indd --output=document.idml` converte um arquivo e `lolly adobe idml document.indd` lista as páginas espelhadas. O conversor foi escrito a partir de arquivos de exemplo. [Fonte e ressalvas](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Arquivos do Photoshop
O Lolly abre documentos RGB, em tons de cinza, CMYK e Lab de 8, 16 e 32 bits e os mostra em 8 bits. Textos, efeitos e objetos inteligentes que o Lolly não consegue ler viram imagens ou aproximações. A equivalência com o Photoshop não foi verificada, então compare o resultado.

Em um terminal, inspecione um arquivo, guarde uma cópia intacta ou crie um documento do Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

O último comando grava cada camada de imagem como PNG em `media`, para que `lolly package design.json --asset-dir=media` possa criar um arquivo `.lolly`. O [Lolly Darkroom](/info/darkroom.html) também abre camadas do Photoshop e do GIMP para correção de cor.
:::

::: details Arquivos do Affinity
Arquivos do Affinity 1, 2 e 3 abrem no seu dispositivo, sem o Affinity.

- **Mantidos:** pranchetas (ou páginas), grupos e seus nomes, opacidade, modos de mesclagem comuns, retângulos, curvas com pontos editáveis, preenchimentos sólidos e em gradiente, traços, sombras projetadas, estilos de texto, tabelas e imagens.
- **Deixados de fora ou aproximados:** chanfro, desfoque, brilho e outros efeitos, ajustes, filtros ao vivo, máscaras, páginas-mestre, traços por dentro ou por fora de uma curva e o perfil de cor de imagens CMYK. O relatório da importação lista cada um com a quantidade.
- **Texto** é diagramado de novo, então as quebras de linha podem mudar. Uma fonte ausente é trocada pela mais parecida.

A Affinity não publica o formato dos seus arquivos. O leitor foi escrito com ajuda de IA a partir de uma descrição pública e não foi conferido no Affinity. Se as camadas não puderem ser lidas, o arquivo abre como uma única imagem com uma nota. Quando o resultado importa, exporte um SVG ou PDF pelo Affinity.

Um arquivo pode ter até 96 MB, com 32 milhões de pixels decodificados. Bibliotecas de ativos, pincéis e estilos não abrem. Em um terminal, `lolly affinity file.afdesign` mostra os detalhes, `--preview=preview.png` grava a prévia e `--output=design.json` grava as camadas. [Fonte e procedência](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Desenhos DXF e plantas baixas
Abre arquivos ASCII e binários salvos pelo AutoCAD R12 a 2018. Cada camada do DXF vira um grupo, e cada texto vira uma caixa de texto. O desenho é ajustado para cerca de 2.400 pixels no lado maior. O relatório da importação informa a escala real como “one pixel is N mm”. Um arquivo sem unidades é lido em milímetros.

- **Deixados de fora e contados no relatório:** referências externas (XREFs), layouts de espaço de papel, viewports, camadas desligadas ou congeladas, hachuras, sólidos, linhas de chamada e imagens. Abra uma referência externa como um arquivo à parte.
- **Fontes:** o Lolly não consegue desenhar fontes SHX, então esse texto usa a fonte padrão.
- **Limites:** 32 MB, 2 milhões de códigos de grupo, 250.000 entidades, 10.000 blocos e 2.000 camadas do Lolly Design. Os blocos se expandem até oito níveis.

Em um terminal, `lolly dxf plan.dxf` mostra o relatório. `--output=plan.svg` grava uma prévia, `--output=plan.json` grava as caixas e `--layers=WALLS,DOORS` mantém só essas camadas.
:::

::: details Modelos do Bannerbear
Baixe o JSON do modelo V5 ou deixe que o [`lw render-api inventory`](/info/work-move-from-render-api.html) guarde uma cópia de cada um. Abra o arquivo aqui ou execute `lolly import template.json`.

- **Mantidos:** textos, retângulos, círculos e quadros de imagem, com posição, tamanho, rotação e opacidade. Os nomes das camadas viram ids, então solicitações antigas podem usar os mesmos nomes.
- **Aproximados:** uma forma SVG vira uma caixa simples, pronta para receber a arte.
- **Listados e deixados de fora:** imagens e fontes são listadas, mas não baixadas. QR Codes, códigos de barras, avaliações, Lottie, ondas de áudio, fundos animados, grupos, camadas ocultas e camadas sem caixa fixa ficam de fora.

Esta importação foi feita a partir da documentação pública do Bannerbear e não foi testada com uma conta real. Compare o resultado com a prévia do modelo. O Bannerbear V2 e o Placid só fornecem os nomes dos campos e uma prévia, então refaça esses modelos a olho.
:::

<!--i:eti-film-->
## Transforme em vídeo

Escolha **Como cenas cronometradas** ou solte o arquivo na galeria e escolha **Criar um vídeo a partir dos quadros**. Cada quadro, prancheta ou página vira um clipe, em ordem. Apare os clipes, adicione música ou narração e exporte em MP4, WebM, GIF ou APNG. [O editor de sequências](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Continue

- [Compartilhe um design com regras](/info/create-a-tool.html): deixe outras pessoas mudarem as palavras e as imagens.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): anime as camadas de uma página importada.
- [Crie muitas versões](/info/batch.html#make-many-versions-of-one-design): um arquivo pronto para cada linha de uma planilha.
- [Exporte um arquivo](/info/exporting.html#word-opendocument-and-indesign): impressão, web e InDesign IDML.
- [Tokens de design](/info/design-tokens.html): traga suas cores do Penpot ou do Tokens Studio.

<!--i:eti-shield-check-->
## Limites e segurança

- Um arquivo pode ter até 100 MB, e um documento do Lolly Design até 20.000 camadas e 256 páginas.
- A arte em SVG vai até 2.000 elementos. O Lolly mostra um aviso e deixa o resto de fora.
- O Lolly remove scripts, manipuladores de eventos e objetos externos de todos os SVGs, então nenhum código do arquivo é executado.
