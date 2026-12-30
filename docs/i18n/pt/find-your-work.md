# Encontre e recupere seu trabalho

O Lolly guarda seu trabalho no navegador ou app que você usou. Encontre o seu caso na tabela:

| O que você fez | Onde procurar |
|---|---|
| Pressionou **Salvar como** ou **Salvar** | [**Projetos**](#find-something-you-saved) |
| Pressionou **Baixar** | Na sua [pasta de downloads](#find-a-file-you-downloaded) e em **Ativos** |
| Não salvou, em uma [ferramenta que salva enquanto você trabalha](#which-tools-save-as-you-work) | **Projetos** e [**Histórico**](#go-back-to-an-earlier-version) |
| Não salvou, em outra ferramenta | Na aba em que você trabalhou, até fechá-la |
| Excluiu no app | [**Lixeira**](#get-back-something-you-deleted), por 30 dias |

::: figure find-your-work-places
Onde o Lolly guarda seu trabalho
:::

Com o [Sync](/info/sync.html) ligado, seus outros dispositivos também têm o seu trabalho.

::: details Encontrar trabalho compartilhado no Lolly Work (opcional)
Faça login no Lolly da sua organização e procure em **Projetos → Projetos de equipe**. Você vê as sessões a que tem acesso, em qualquer dispositivo. Fazer login não traz de volta seu trabalho pessoal.

Em uma [colaboração de trabalho](/info/collaborate.html#collabs-through-lolly-work-optional), espere por **Saved to work** antes de sair. Se faltar um projeto compartilhado, confira se você está no espaço de trabalho certo e pergunte ao operador sobre o acesso. Limpar os dados do navegador não remove a cópia no servidor da organização.
:::

<!--i:eti-search-->
## Encontre algo que você salvou

1. Pressione **Início** no canto superior esquerdo da ferramenta.
2. Abra a aba **Projetos**, um ícone de pasta no celular.
3. Abra a pasta do projeto ou digite na barra de busca na parte de baixo da tela.

Um item tem o nome de arquivo que você digitou ou, se não digitou nenhum, o nome da ferramenta. Abrir um item traz de volta todas as configurações.

Se você não encontrar um item:

- Procure na [Lixeira](#get-back-something-you-deleted).
- A busca em uma pasta abrange aquela pasta e as subpastas. Escolha **Search all projects** para procurar no resto.
- Outro navegador, uma janela privada ou outro dispositivo começa vazio. Use o [Sync](/info/sync.html) ou [mova seu trabalho](#move-your-work-to-another-device).
- Confira qual conta e qual espaço de trabalho estão abertos.

::: details Trabalhar em Projetos

- **Pastas.** Coloque sessões em pastas e pastas dentro de pastas. Arraste um bloco até uma pasta ou escolha **Mover para…**. Uma mensagem oferece então **Desfazer**.
- **Opções de exibição**, o botão com controles deslizantes no canto superior direito, tem **Grade**, **Cartão** e **Lista**. Ordene por nome, data de adição, última modificação, tamanho ou, em uma pasta, por ferramenta.
- **Novo recurso** abre o seletor. Escolha **Modelos** para começar por um modelo salvo.
- **Selecionar vários** no computador: marque blocos, arraste uma caixa ao redor deles ou use Shift e clique. Depois escolha **Renderizar seleção**, **Mover para…**, **Nova pasta** ou **Excluir**.
- **Editar juntos** abre de duas a oito sessões lado a lado. **Editar como planilha** abre qualquer seleção como linhas na grade do Batch.
- **Renderizar pasta** exporta todas as sessões de uma pasta e das subpastas em um único `.zip`.
- **O menu de um bloco** tem **Compartilhar link**, **Renomear**, **Duplicar** e **Mover para…**. Clique com o botão direito no bloco ou, no celular, pressione **•••**. Um link não inclui imagens do seu dispositivo. Veja [Compartilhar seu trabalho](/info/using.html#sharing-your-work).
- **Ver sessões** mostra só o trabalho feito com algumas ferramentas. Antes, marque as ferramentas na galeria.

![Opções de exibição em Projetos](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Se você fechou a aba ou saiu da ferramenta

- **Você fechou a aba.** O trabalho não salvo se perde, exceto nas [ferramentas que salvam enquanto você trabalha](#which-tools-save-as-you-work). Abra esse trabalho em **Projetos**.
- **Você recarregou a página.** Suas configurações voltam. Em uma ferramenta que não salva enquanto você trabalha, as imagens e os arquivos do seu dispositivo se perdem, assim como textos de uma linha com mais de 150 caracteres.
- **Você pressionou Início ou o botão de voltar no app.** O Lolly pergunta sobre as edições não salvas. **Save & leave** as salva, e **Sair mesmo assim** as descarta.

::: warning Fechar a aba não pede confirmação
Fechar a aba, recarregar e usar o botão Voltar do próprio navegador nunca pedem confirmação. Pressione **Salvar como**, ou **Salvar** no painel de exportação, antes de sair de uma ferramenta.
:::

**Se você escolheu Sair mesmo assim por engano**, abra a página **Histórico**, encontre as edições em **Alterações** e pressione **Abrir como cópia**. O Histórico guarda edições descartadas por 30 dias, só nas ferramentas que salvam enquanto você trabalha.

::: details Quais ferramentas salvam enquanto você trabalha
No app web, toda ferramenta que cria um documento salva enquanto você trabalha, como Lolly Design, Lolly Chart, Text e QR Code. Sua primeira mudança adiciona o trabalho a **Projetos**.

Estas não salvam enquanto você trabalha:

- ferramentas que trabalham em um arquivo que você traz, como Redact ou Sign. O Lolly nunca guarda uma cópia desse arquivo.
- ferramentas que gravam, como Record e Lolly Screen Capture
- uma ferramenta sem nada para mudar, como Countdown
- os apps para computador e celular
- qualquer ferramenta enquanto você trabalha ao vivo com outra pessoa

Abrir a ferramenta de novo pela tela inicial começa uma nova criação. Abra a anterior em **Projetos**.

**3D e Lolly Darkroom** não guardam um arquivo que você carrega neles, como um modelo 3D ou uma LUT. Guarde o original, porque a ferramenta pede esse arquivo de novo.

**Com o Sync ligado**, o trabalho vai para seus outros dispositivos. As versões anteriores ficam no dispositivo em que foram feitas.

**Em duas abas**, fica o último salvamento. O outro trabalho aparece em **Rascunhos protegidos** no Histórico, com **Abrir rascunho como cópia**.
:::

::: details Quando você precisa salvar por conta própria
Uma nota ao lado dos controles de edição mostra o que guardar.

- **Uma ferramenta que trabalha no seu arquivo:** salve suas configurações e guarde o arquivo original.
- **Uma ferramenta de gravação ou um utilitário sem Salvar:** salve ou baixe o resultado antes de sair.
- **Uma colaboração privada em que você entrou:** você tem uma cópia temporária. Salve a sua antes que a sessão termine. Quem convidou você fica com o documento e o histórico dele.
:::

<!--i:eti-download-->
## Encontre um arquivo que você baixou

Procure na lista de downloads do navegador. O Lolly não é informado sobre onde o navegador colocou o arquivo.

Se nenhum arquivo apareceu, pressione **Tentar o download de novo**, abaixo de **Baixar**, antes de sair da ferramenta. No Chrome, no Edge e em outros navegadores Chromium, **Salvar arquivo…** permite escolher uma pasta.

O Lolly também guarda:

- **Uma cópia do arquivo**, em **Ativos**, na seção **Seus uploads**. Para um vídeo ou um arquivo com mais de 50 MB, o app pergunta antes, e um zip não é copiado. Para interromper as cópias, desligue **Salvar minhas renderizações na minha biblioteca** em **Configurações → Preferências → Suas renderizações**.
- **As configurações dos seus últimos 24 downloads**, em **Exportações recentes**, dentro de **Projetos**. Imagens e arquivos do seu dispositivo não estão incluídos.

::: details Nos apps para computador e celular

- **Computador:** os arquivos vão para uma pasta **Lolly** dentro da sua pasta **Downloads**. Pressione **Mostrar na pasta** abaixo de **Baixar** ou escolha **Open Exports Folder** no menu **Window** ou **Exportações**. Um segundo arquivo com o mesmo nome é salvo como “name (1)”.
- **iPhone e iPad:** imagens e vídeos vão para **Fotos**. Todos os arquivos também ficam no app **Arquivos**, em **Lolly**. O Lolly pode adicionar itens a Fotos, mas não consegue ler a sua biblioteca. Para outros arquivos, ou sem permissão, abre o menu de compartilhamento. Para mudar a permissão, abra **Ajustes → Apps → Lolly → Fotos** no seu dispositivo.
- **Android:** abre o menu de compartilhamento. Escolha para onde o arquivo vai.

No iPhone, iPad e Android, um arquivo novo substitui um anterior com o mesmo nome.
:::

<!--i:eti-history-->
## Volte a uma versão anterior

Em [ferramentas que salvam enquanto você trabalha](#which-tools-save-as-you-work):

1. Pressione **Histórico**, o botão de relógio ao lado de **Desfazer** e **Refazer**. No celular, pressione antes **•••**.
2. Encontre a versão pela data e hora.
3. Pressione **Abrir como cópia**. A cópia fica em **Projetos**, e o trabalho que estava aberto continua igual.

Para guardar uma versão, pressione **Name version**, digite um nome e pressione **Keep milestone**.

Em qualquer ferramenta, **Desfazer** volta pelas suas últimas 100 mudanças até você sair da ferramenta ou recarregar a página. Com o Sync ligado, [**Restaurar uma cópia anterior**](/info/sync.html#how-sync-keeps-your-work-safe) devolve tudo no dispositivo a um dia anterior.

::: details O painel Histórico e a página Histórico
**O painel.** No Lolly Design, **Histórico** fica na barra superior. Em ferramentas sem **Desfazer**, fica ao lado de **Início**.

- As linhas **Checkpoint automático** são criadas enquanto você trabalha. As linhas **Versão salva** são os momentos em que você salvou.
- **Rascunhos protegidos** tem suas edições mais recentes entre um checkpoint e outro.
- **Lolly Compare** e **Verificar ativos** ajudam você a escolher uma versão.
- **Todo o histórico neste dispositivo** mostra todas as criações.

**A página.** No app web, pressione o botão de relógio no canto superior direito da tela inicial ou abra `#/history`.

- **Recentes** tem suas criações, com **Retomar**.
- **Alterações** tem checkpoints, downloads e resultados do Convert. Um download tem **Reopen settings**.
- **Milestones** tem as versões com nome.

Nos apps para computador e celular, o botão de relógio abre **Seu trabalho recente**, com suas últimas sessões salvas e exportações.

**Por quanto tempo as versões são guardadas.** O Lolly guarda um checkpoint automático por minuto na última hora, um por hora no último dia, um por dia durante 30 dias e depois um por semana. As versões salvas e as que têm nome ficam todas. Excluir uma criação leva as versões dela para a **Lixeira**.

Quando o Histórico está cheio, o Lolly remove primeiro os checkpoints automáticos mais antigos de criações que você não abre há 30 dias. Um salvamento ainda fica como o trabalho atual, e o Histórico mostra uma nota se não conseguiu guardá-lo como versão.
:::

<!--i:eti-folder-move-->
## Transfira seu trabalho para outro dispositivo

| Para | Use |
|---|---|
| Manter seus dispositivos iguais | [Sync](/info/sync.html) |
| Mover tudo uma vez | **Exportar meus dados**, abaixo |
| Enviar um design ou projeto | [Um arquivo .lolly](/info/using.html#the-lolly-file) |

1. No dispositivo antigo, abra **Configurações → Preferências → Armazenamento** e pressione **Exportar meus dados** em **Mover para outro dispositivo**. Você recebe um único arquivo `.zip`.
2. Copie o arquivo para o dispositivo novo.
3. No dispositivo novo, pressione **Importar dados…** no mesmo lugar, escolha o arquivo e pressione **Importar**.

A importação não apaga nada. Quando os dois dispositivos têm o mesmo item, fica o salvo mais recentemente. Seus dados no dispositivo novo ficam, e os campos vazios são preenchidos.

::: details O que há no arquivo de backup

- **No arquivo:** seu perfil, pastas, Lixeira, modelos e favoritos; sessões salvas; imagens, fontes e logotipos enviados; cópias dos seus downloads; sistemas de design; preferências; resultados do Convert; e o histórico de versões do app web.
- **Fora do arquivo:** logins, chaves, a frase-senha do Sync, a lista de downloads recentes, downloads offline e modelos de IA.
- **O histórico de versões** está só neste arquivo, não no Sync nem em um arquivo `.lolly`. Se o histórico for grande demais, os checkpoints automáticos mais antigos ficam de fora, e a exportação mostra quantos.
- **Uma cópia do Sync** também abre com **Importar dados…**. Uma cópia criptografada pede a sua frase-senha.
- **Export my data & render everything** adiciona um segundo zip, com cada sessão salva como um arquivo pronto.
- **O app de terminal** tem um formato de backup próprio, que os outros apps não conseguem ler.

[Transferência de dados](/info/data-transfer.html) descreve o formato por inteiro.
:::

<!--i:eti-globe-->
## Se você limpar os dados do navegador

::: warning Limpar os dados deste site remove seu trabalho
O Lolly não consegue trazer seu trabalho de volta. Antes, pressione **Exportar meus dados** em **Configurações → Preferências → Armazenamento** e guarde o arquivo em outro lugar.
:::

Você perde o trabalho salvo, imagens, fontes, sistemas de design, o histórico de versões e os downloads offline. Você ainda tem os arquivos que baixou, um arquivo de **Exportar meus dados**, uma cópia do [Sync](/info/sync.html) e os links que compartilhou.

![Armazenamento nas Configurações, em um celular](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Limpar todos os meus dados**, no fim de Armazenamento, pede que você digite uma palavra e desliga o Sync. Depois remove do navegador as mesmas coisas, além do seu perfil, das configurações, da Lixeira, dos resultados do Convert e dos modelos de IA.

**Quando falta espaço**, o navegador pode limpar o armazenamento do Lolly por conta própria. Para pedir que ele guarde seu trabalho, abra **Configurações → Preferências → Disponível offline** e pressione **Proteger downloads**. Se aparecer **Protected** ali, o navegador aceitou. Se não, mantenha uma exportação recente.

Limpar um navegador não afeta os apps para computador e celular. [Configurações](/info/dashboard.html#storage) tem os botões que liberam espaço.

::: details Onde os apps para computador e celular guardam as sessões salvas
Há um arquivo para cada sessão salva, em uma pasta `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` ou o mesmo caminho em `$XDG_DATA_HOME`
- iPhone, iPad e Android: o armazenamento do próprio app, que o app Arquivos não mostra

As imagens das sessões ficam em `saved-state/previews/`. As imagens enviadas e os sistemas de design ficam no armazenamento interno do app. O app de terminal e a linha de comando [leem a mesma pasta](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Recupere algo que você apagou

Pressione **Desfazer** na mensagem que aparece depois de uma exclusão. Mais tarde, em até 30 dias:

1. Abra a **Lixeira** em **Projetos**, em **Ativos → Seus uploads** ou em **Configurações → Preferências → Armazenamento**.
2. Pressione **Restaurar** ao lado do item. Ele volta para a pasta em que estava.

Sessões salvas, pastas, uploads e fontes vão para a Lixeira, e uma sessão mantém ali o histórico de versões. **Excluir para sempre** e **Esvaziar lixeira** removem os itens de vez.

::: warning Algumas exclusões são imediatas
Um sistema de design, um logotipo ou sua foto de perfil não vai para a Lixeira. A linha de comando e o app de terminal também excluem na hora.
:::

Um arquivo de **Exportar meus dados** ou **Restaurar uma cópia anterior**, no Sync, pode trazer de volta o que a Lixeira não tem.
