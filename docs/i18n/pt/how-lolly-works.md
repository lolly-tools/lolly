# Como o Lolly funciona

Uma ferramenta do Lolly reúne as regras de um tipo de arquivo: o layout, a tipografia, as cores e quais partes outras pessoas podem mudar. Você, um colega, um script ou um agente de IA preenchem os campos, e todos os arquivos seguem essas regras.

<!--i:eti-repeat-->
## Uma ferramenta, suas regras, muitos arquivos

Configure a ferramenta uma vez. A partir daí, todo arquivo sai com a mesma tipografia, cor e espaçamento, de um único cartão a uma planilha com linhas em uma dezena de idiomas.

![A ferramenta Wordmark com Form digitado na caixa de texto e o logotipo tipográfico rosa pronto ao lado dos controles](/info/shots/aud-rules-in-the-tool.svg)

Quem faz o centésimo arquivo só digita as palavras, então há menos para conferir.

<!--i:eti-users-->
## Quem usa uma ferramenta

Três funções em uma organização trabalham em um único cartão de campanha.

![Um designer define as regras uma vez em uma ferramenta; um desenvolvedor a executa por um script e qualquer pessoa pode preencher seus campos; ambos geram arquivos prontos](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Um designer define as regras.** Ele monta o cartão no Lolly Design com a tipografia e as cores da marca e escolhe quais campos ficam abertos. Faz isso uma única vez.
- <!--i:code--> **Um desenvolvedor amplia o uso.** A mesma ferramenta roda pela linha de comando em um script noturno. Um gráfico atualizado ou uma versão em outro idioma fica pronto toda manhã.
- <!--i:people--> **Qualquer pessoa preenche.** Um vendedor em um avião, sem rede e sem formação em design, abre a ferramenta e faz o cartão da reunião de amanhã.
:::

O gráfico atualizado do desenvolvedor é uma renderização como esta, feita a partir de uma string de dados e algumas configurações:

![Um gráfico de áreas empilhadas com título, três séries em faixas de uma paleta fria, eixos e legenda](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Quatro caminhos para um arquivo

Cada caminho executa o mesmo mecanismo na mesma ferramenta, então o arquivo gerado por um script corresponde ao que você vê na prévia do app.

Cada controle abaixo foi gerado a partir de um input declarado no `tool.json`. Você escreve a linha do manifest, o host desenha o widget, e o mesmo modelo alimenta a CLI e a URL.

- <!--i:people--> **No app, um por vez.** Abra uma ferramenta, preencha os campos e pressione **Exportar**. [Faça seu primeiro arquivo](/info/make-something.html) mostra o caminho completo.
- <!--i:layers--> **No app, muitos de uma vez.** O [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) recebe uma tabela colada ou importada e renderiza um arquivo pronto por linha.
- <!--i:cpu--> **Por um script ou agente de IA.** A [CLI](/info/cli.html) roda uma ferramenta sem interface, e o [servidor MCP](/info/mcp.html) permite que um agente descubra e execute ferramentas. O link de uma ferramenta leva os campos preenchidos.
- <!--i:server--> **Pelo servidor da sua organização.** O [Lolly Work](/info/organisation.html) renderiza no servidor, com o login e a política de ferramentas da sua organização, mantém jobs que pode retomar e guarda o resultado para download ou entrega aprovada.

O caminho que uma tarefa pode usar depende dos formatos da ferramenta e dos recursos do ambiente que a executa. Alguns formatos precisam de um navegador, então a linha de comando os encaminha a uma camada de navegador. [Renderizar com a CLI](/info/cli-rendering.html) lista quais formatos são renderizados em cada lugar.

<!--i:eti-monitor-->
## O que roda onde

A criação, a edição e a exportação rodam no seu dispositivo, sem conta. Um recurso que precisa de um servidor, como o Sync ou o envio de um arquivo a um serviço conectado, só se conecta quando você o usa. Com o Lolly Work, projetos compartilhados, edição ao vivo em equipe, aprovações e tarefas no servidor usam o servidor da sua organização. [O que roda onde](/info/compare.html#what-runs-where) coloca as duas partes lado a lado.

<!--i:eti-graduation-cap-->
## Leia a seguir

- [Criar seu primeiro arquivo](/info/make-something.html), para experimentar agora.
- [Começar](/info/quickstart.html), para inserir seu próprio sistema de design.
- [Automatizar](/info/builders.html), para a linha de comando, links e agentes.
- [Arquitetura do Lolly](/info/overview.html), para colaboradores: o mecanismo, as interfaces e as regras que os integram.
