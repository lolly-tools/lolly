# Lolly Batch e Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

O **Lolly Batch** cria muitas versões de um design, como um pôster para cada cidade. O **Lolly Multi-edit** faz uma mudança, como uma nova data, em vários designs salvos.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Crie muitas versões de um design

::: steps
- <!--i:eti-image--> **Escolha um design.** No painel de exportação de uma ferramenta, pressione **Make many versions** ou abra o [Lolly Batch](/#/batch) e escolha um modelo.
- <!--i:eti-table--> **Preencha as linhas.** Digite, cole células de uma planilha ou pressione **Importar CSV**.
- <!--i:eti-eye--> **Veja uma linha.** Pressione o olho ao lado do modelo dela.
- <!--i:eti-download--> **Pressione Renderizar.** Todas as linhas são baixadas em um único `.zip`.
:::

![Uma planilha do Batch com quatro certificados, um nome em cada linha](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Para uma campanha em vários canais, tamanhos e idiomas, use [Content Matrix e Campaign Factory](/info/content-factory.html).

::: details Preencher linhas a partir do Excel, Google Sheets ou Airtable
- **Cole** um bloco de células ou importe um arquivo `.csv` ou `.xlsx`. A importação adiciona linhas ou substitui o lote.
- **Conecte uma planilha** com **Mais ações** e depois **Connect sheet**, para Google Sheets, Airtable ou uma pasta de trabalho do Excel.
- **Colunas**, abaixo da grade, mostra mais campos. O botão **Preenchimento** de uma coluna preenche a coluna inteira, e **Token de design** vincula ali uma cor ou um tamanho a um token ([Vincular muitos documentos de uma vez](/info/token-workflows.html#link-many-documents-at-once)).
- Se você colar em uma célula com configurações de exportação, o Lolly pergunta qual campo cada coluna preenche.
:::

::: details Definir nomes de arquivo, formatos e tamanhos
**Configurações de exportação**, ao lado de **Renderizar**, tem o nome do arquivo ZIP, o formato padrão, as unidades e o DPI. Ali você também pode exportar as linhas como CSV ou enviá-las a uma folha de impressão.

Abra **Colunas** para dar a cada linha largura, altura, unidade e DPI próprios. Uma linha com formato, tamanho ou nome de arquivo próprio não usa os padrões.
:::

::: details Selecionar linhas e células
- **Linhas.** Marque uma linha ou use Shift e clique em uma segunda caixa de seleção para marcar um intervalo. A caixa do topo seleciona a página, e **Select all *N* rows** inclui as outras páginas. Depois use **Apply to selected**, **Edit input**, **Duplicar**, **Remover**, **Export selected CSV** ou **Print selected rows**. **Undo remove** traz de volta as últimas linhas.
- **Células.** Arraste, use Shift e clique ou use Shift e as setas. **Copiar células** (Ctrl+C ou Command+C) as copia para uma planilha. Um único valor colado preenche todas as células selecionadas.
- **Teclas.** Enter edita uma célula. Shift+Espaço seleciona a linha dela. Ctrl+A ou Command+A seleciona todas as células de todas as páginas ou, a partir de uma caixa de seleção, todas as linhas. Escape limpa a seleção.
:::

::: details Salvar um lote ou abrir uma pasta como linhas
**Sessões** salva todas as linhas da grade como um lote em Projetos. **Folders…**, no mesmo menu, abre uma pasta de Projetos com uma linha para cada peça salva.
:::

::: details Usar as mesmas configurações de novo
Depois de um download, **Make another** no painel de exportação tem duas opções. **Same settings with a different file** mantém as configurações de saída. **A different use for this piece** abre o design no Batch para mudar o tamanho ou o formato.

Para salvar uma configuração no Batch, selecione linhas e abra **Mais ações → Saved setups** ou pressione **Alt+Shift+R**. Uma configuração guarda a versão do modelo, o formato, o tamanho, a unidade, o DPI e as opções que você marcar, sem o conteúdo. **Pin** mantém até dez configurações ao lado das dez mais recentes.

**Apply to selected** mostra os nomes de arquivo, os tamanhos e amostras antes de renderizar. Se uma linha falhar, **Tentar novamente** renderiza o original de novo. Para usar uma correção, edite a linha e escolha **Review corrected row**.
:::

::: details Batch ou Renderizar pasta
Para renderizar de novo peças salvas sem uma grade, selecione-as em Projetos e escolha **Renderizar seleção** ou escolha **Renderizar pasta** ([Encontrar algo que você salvou](/info/find-your-work.html#find-something-you-saved)).
:::

### Comece por uma gravação

Transforme uma palestra ou entrevista em cartões de citação e audiogramas.

1. Escolha **Mais ações**, depois **Start from a recording** e selecione um arquivo de áudio ou vídeo.
2. Use **Reproduzir** em cada trecho e marque os que quer manter.
3. Escolha **Quotes**, **Audiograms** ou os dois e depois **Adicionar**. Cada trecho vira uma linha.

Confira nomes e números, porque o reconhecimento de fala pode se enganar.

::: details Tamanho do arquivo, modelo de fala e Content Credentials
O Lolly encontra os trechos no seu dispositivo. Na primeira vez, ele baixa o modelo de fala. Funcionam arquivos de até 250 MB. As setas em um trecho movem o início e o fim uma palavra por vez.

Uma linha do Quote deixa em branco o nome de quem fala, para você preencher. Uma linha do Audiogram tem legendas e é renderizada como MP4, e o clipe de som dela é salvo nos seus ativos.

Enquanto **Content Credentials** está marcado, cada clipe e cada audiograma [registra de qual gravação veio](/info/exporting.html#content-credentials-c2pa). Em um terminal, use [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Variações de cores e temas por linha

Dê a cada linha uma variação de cor própria, ou claro e escuro, na coluna `_themes` do CSV. Por exemplo, `{"":"dark","colourway":"beach"}`. A grade ainda não tem um controle para isso. Uma linha que vem de uma peça salva mantém as escolhas com que a peça foi salva.

::: details Células em branco, erros e o terminal
Uma célula em branco ou `{}` usa os padrões do sistema de design. Uma célula que o Lolly não consegue ler aparece como problema, e a linha dela usa os padrões.

Em um terminal, `lolly batch rows.csv --document=card.json` lê a mesma coluna.

- Uma coluna `theme` recebe um nome, como `beach` ou `dark`. Um nome que o sistema de design não tem interrompe o lote antes de gravar qualquer arquivo.
- `--theme=<name>` ou `--_themes=<json>` vale para todas as linhas. A célula da própria linha é usada primeiro.
- `--export=<format>` ou `--format=<format>` define o formato de todas as linhas. A célula `format` da própria linha é usada primeiro.
- `--themes` não funciona com um lote, porque grava um arquivo para cada tema.
:::

### Um idioma para cada linha

Uma ferramenta com textos próprios, como Certificate, pode ter uma coluna `language` com um código como `de`, `ja` ou `ar`. Os textos e a data ficam então nesse idioma. Árabe e urdu são lidos da direita para a esquerda. Uma célula em branco usa o idioma do app, e um idioma sem tradução sai em inglês.

### Traduza as linhas

1. Marque as linhas e pressione **Translate**.
2. Escolha os idiomas. Cada linha ganha uma cópia para cada idioma.
3. Abra **Exceptions**. Corrija um rascunho na planilha ou pressione **Accept**.

O Chrome e o Edge no computador escrevem os rascunhos no seu dispositivo, e o seu texto não é enviado a lugar nenhum. Em outros navegadores, as cópias mantêm o texto original para uma pessoa traduzir.

::: details O que é traduzido e como trabalhar com quem traduz
No primeiro uso de um idioma, o navegador baixa esse idioma.

Links, `{{placeholders}}`, nomes nos campos de nome de uma linha e os nomes da sala **Writing** do seu sistema de design ficam como estão. Tabelas dentro de uma linha e camadas do Design sem um campo com nome mantêm o texto original.

**Exceptions** lista os rascunhos que ninguém aceitou, os números que mudaram e os textos cortados ou muito pequenos. A lista não encontra texto que cobre outra coisa, então olhe também a prévia.

Para trabalhar com um tradutor, pressione **Translate** de novo e escolha **Exportar**. Ele preenche a coluna de tradução do CSV, e **Importar** coloca o texto nas linhas correspondentes.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Edite vários designs salvos juntos

1. Em **Projetos**, selecione de dois a oito designs salvos e escolha **Editar juntos**. No Batch, selecione linhas e escolha **Edit side by side**.
2. Mude um campo em **Compartilhados**. Todos os designs com esse campo mudam.
3. Clique em um cartão para mudar só aquele design.
4. Pressione **Salvar tudo** ou **Baixar tudo** para obter um único `.zip`.

Cada cartão mantém a sua variação de cor e o seu visual claro ou escuro.

::: details Campos compartilhados, designs individuais e uso do teclado
- **Compartilhados** tem os campos que dois ou mais designs têm em comum. Dois designs da mesma ferramenta compartilham todos os campos.
- Cada design tem um cartão recolhido próprio, com os outros campos, o formato, o tamanho e **Baixar**.
- Clique em um texto, preço ou logotipo de um design para ir ao campo dele. **Alt+Click** vai ao mesmo campo em **Compartilhados**.
- **Alt+ArrowUp** e **Alt+ArrowDown** vão ao mesmo campo no design anterior ou no próximo.
- **Filtrar campos…** filtra todos os cartões de uma vez. **Ações da entrada**, em **Compartilhados**, vincula um token de design em todos os designs.
- **Página** percorre designs com várias páginas. **Play / Pause** e a linha do tempo controlam todos os vídeos juntos.
:::

::: details Limites
- O Lolly Multi-edit abre até oito designs. Para mais, escolha **Editar como planilha** em Projetos para abri-los como linhas no Batch.
- Um link `#/multi` só funciona no seu próprio dispositivo. Não dá para compartilhar esse link.
- Pastas não abrem no Multi-edit. A barra de busca não abrange o Multi-edit.
:::

<!--i:eti-map-pin-->
## Para onde ir agora

- [Exportar um arquivo](/info/exporting.html)
- [Modelos](/info/templates.html)
- [Encontre e recupere seu trabalho](/info/find-your-work.html)
