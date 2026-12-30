# Perguntas & respostas

Perguntas frequentes, renderizadas como o acordeão em `/info/start/faq.html`.

**Como manter:** cada título `##` abaixo é uma pergunta. Tudo abaixo do título,
até o próximo `##`, é a resposta. As respostas usam o markdown leve do site:
separe os parágrafos com uma linha em branco. Adicione, remova ou reordene perguntas aqui e
execute de novo `pnpm run build:info` (ou `pnpm run dev:web`).
A compilação ignora tudo acima do primeiro `##` (este título e estas notas).

A ordem é a de quem chega pela primeira vez: primeiro a pegadinha, depois seus arquivos, depois obter
e executar o Lolly, depois organizações, depois como ele foi feito. A âncora de cada pergunta
é construída a partir da pergunta em inglês na mesma posição, então uma tradução mantém a
ordem do inglês.

## Por que é gratuito? Qual é a pegadinha?

**Criamos o Lolly para nós mesmos.** A SUSE precisava de milhares de arquivos alinhados à marca, feitos sem entregar nada a serviços externos. Então criamos uma ferramenta que faz tudo isso no dispositivo e a lançamos como código aberto, como tudo o que fazemos. Continuamos a mantê-la porque a usamos todos os dias. **Não há obrigação:** tudo aqui funciona com ou sem nós.

Toda versão lançada mantém sua licença de código aberto, então ninguém pode tirar de você uma cópia que já usa.

## Quanto a SUSE está mantendo privado? (ou: quando vão puxar o tapete?)

O motor, os apps, os esquemas e as ferramentas gerais são de código aberto. A SUSE mantém privados suas marcas registradas, suas ferramentas com a própria marca e o trabalho que conecta o Lolly aos sistemas internos de TI da SUSE.

Quando outra empresa fechou o código do seu Linux corporativo, em 2023, a SUSE cofundou a [OpenELA](https://openela.org) para manter esse código aberto.

## Por que o nome "Lolly Tools"?

Na Austrália, na Nova Zelândia e na Grã-Bretanha, lolly é um doce. Uma ferramenta espera até você pegá-la, e o Lolly não roda nem observa você entre um uso e outro.

## Por que tudo é verde?

O lolly.tools abre no [Lolly Demo](/info/lolly-demo.html), um sistema de design de exemplo cuja cor principal é o verde. Escolha outra [variação de cor](/info/colourways.html) ou mude para o seu próprio sistema de design em [Configurações → Sistemas de design](/#/settings?focus=design-systems-section).

## Posso usar minha própria marca?

Sim. O **Lolly Design System Setup** (`#/start`) cria um sistema de design a partir de uma cor, de um arquivo de tokens de design ou de um design pronto. Todas as ferramentas passam a usar esse sistema de design. [Traga sua marca](/info/quickstart.html#put-your-brand-in) mostra os passos.

Um sistema de design da sua organização tem um cadeado e é somente leitura. Faça uma cópia editável para poder mudar.

## Onde está o que eu fiz ontem?

- **Você pressionou Salvar ou Salvar como:** abra **Projetos** na tela inicial, no mesmo navegador ou app.
- **Você só pressionou Baixar:** procure na sua pasta de downloads e depois em **Ativos**.

[Encontre e recupere seu trabalho](/info/find-your-work.html) cobre todos os casos.

## Fechei a aba. Perdi meu trabalho?

O trabalho salvo está em **Projetos**. Algumas ferramentas [salvam enquanto você trabalha](/info/find-your-work.html#which-tools-save-as-you-work), e o trabalho não salvo delas também está em **Projetos**. Nas outras, o trabalho não salvo se perde quando você fecha a aba, então pressione **Salvar como** antes.

## Como mudo o idioma?

Abra o menu no canto superior da tela inicial e escolha **Idioma**. O Lolly tem 27. Estes guias têm um botão de idioma próprio ao lado da caixa de busca.

## Como removo o fundo de uma foto?

Adicione a foto a **Ativos**, abra-a e escolha **Remover fundo…**. O Lolly salva uma cópia recortada, e a foto fica no seu dispositivo. Para um fundo liso, escolha **Chave de cor**. Esse método não precisa de download.

## Posso compartilhar meu trabalho como arquivo em vez de link?

Sim. Escolha um arquivo **.lolly** na caixa de compartilhamento quando a peça tiver suas próprias fotos ou muito texto. Um único arquivo contém o design, as imagens dele e, se você quiser, a ferramenta.

Seu nome só vai junto se o seu perfil permitir. Artes licenciadas ficam de fora, a menos que você mesmo as inclua. [Compartilhar seu trabalho](/info/using.html#sharing-your-work) explica cada opção.

## Para que servem os dados do meu perfil?

Eles preenchem as ferramentas que os pedem, como o nome em um crachá. Ficam no seu dispositivo e não entram nos seus arquivos, a menos que você ative essa opção. [Privacidade](/info/privacy.html) lista o que o Sync e o Lolly Work enviam.

## Como obtenho os apps para celular ou computador?

[Lolly no seu dispositivo](/info/install.html) tem um guia e um download para cada celular, tablet e computador.

Sua organização também pode compilar a própria cópia do app: veja o [Guia de compilação](/info/build-guide.html).

## O Lolly diz que precisa de WebGPU. O que posso fazer?

O Lolly desenha com o WebGPU, um recurso gráfico dos navegadores atuais. Tente nesta ordem:

1. Atualize seu navegador.
2. Ative a aceleração gráfica ou de hardware nas configurações do navegador e reinicie-o.
3. Use um [navegador testado](/info/supported-environments.html).
4. Em um Mac, iPhone ou iPad, [instale o app](/info/install.html).

## O Lolly pode editar e renderizar meus arquivos do Figma, Penpot, Illustrator ou InDesign?

Sim. No **Lolly Design**, escolha **Importar um design** e selecione o arquivo: **.fig** do Figma, **.penpot** do Penpot, **.ai** do Illustrator, **.idml** ou **.indd** do InDesign, **.psd** do Photoshop, **.pptx** do PowerPoint, **.pdf**, **.dxf**, um documento do Affinity ou **qualquer SVG**. Você não precisa de conta, plugin nem licença de app de design.

O texto continua editável e as imagens entram na sua biblioteca. [Importar um design](/info/design-import.html) lista o que vem de cada app.

## Duas pessoas podem trabalhar no mesmo design sem internet?

Sim, na mesma rede, incluindo a rede compartilhada de um celular. Uma pessoa envia o convite como link, QR Code ou código curto, e a outra aceita. Para pessoas em redes diferentes, use o Lolly Work. Veja [Trabalhando juntos](/info/collaborate.html).

## Como ativo ou desativo um recurso?

Abra [Configurações → Opções adicionais](/#/settings?focus=feature-flags-section) e use os interruptores. Sua organização pode definir alguns deles por você, e esses vêm identificados.

## O que diferencia os utilitários das ferramentas?

Uma ferramenta cria algo novo. Um utilitário faz uma tarefa em um arquivo que você já tem, como comprimir um PDF, converter uma foto ou remover dados ocultos. Seu arquivo fica no seu dispositivo, então um contrato ou uma foto de família não vai parar em um site que você não conhece. [Veja os utilitários](/info/utilities.html).

![A aba Utilitários, com cartões do Lolly Compare, do Lolly Convert, do Prepare for sharing e do Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Nossa organização pode usar SSO, projetos compartilhados e aprovações?

Sim, com o **Lolly Work**, um servidor de código aberto operado pela sua organização. Ele acrescenta login único, projetos e ativos compartilhados, aprovações e registros de auditoria.

Se sua organização já tem o Lolly Work, leia [Use o Lolly na sua organização](/info/organisation.html). Para configurar um servidor, comece por [Implantar o Lolly Work](/info/work-deployment.html).

## Que obstáculos posso esperar ao adotar o Lolly?

Mudar o jeito de trabalhar de uma equipe leva mais tempo que a instalação. Alguém precisa configurar o sistema de design e os primeiros modelos. Comece com uma peça que sua equipe faz com frequência e compare a versão antiga com a nova.

[Adoção e governança](/info/adoption-governance.html) cobre funções, pilotos e o que medir.

## O Lolly foi feito com "vibe coding"?

Pessoas e modelos de IA construíram o Lolly juntos. Uma pessoa criou a arquitetura, revisou o código e cuidou da direção de arte. Vários modelos de empresas diferentes ajudaram com código, pesquisa e, em muitos lugares, com o conteúdo.

Um alerta de segurança alto ou crítico nas dependências do Lolly bloqueia um lançamento. Uma exceção precisa de aprovação e de um motivo por escrito. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) lista as atuais e explica como relatar uma vulnerabilidade.

O build também rejeita textos que parecem feitos por máquina nos comentários do código, no app e nesta documentação, para manter a escrita simples. Um efeito colateral é que um detector pode ter mais dificuldade para dizer qual texto um modelo escreveu. Esse não era o nosso objetivo.

**Declaração de uso de IA generativa:**

- **Código escrito por LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (esta lista pode crescer)
- **Descoberta com LLM:** Gemini 3.1, Fable, Codex Astra
- **Documentação:** Sonnet 5
- **Bibliotecas de código aberto:** Seus respectivos autores, indicados na SBOM, nos comentários e nos cabeçalhos dos arquivos

Esta lista não inclui os modelos incorporados ao Lolly.

**Contribuições humanas:**
- **Ideação, revisão e feedback:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, a comunidade Penpot, Tim Hildred (lista não exaustiva)
- **Arquitetura, direção de arte & limpeza de conteúdo ruim:** Andy Fitzsimon

## Para onde foram as ferramentas com a marca SUSE?

Elas ficam em um repositório privado, porque contêm marcas registradas da SUSE. Uma cópia pública do Lolly tem as ferramentas gerais e um sistema de design em branco para você preencher.

## Qual é o sabor daquele logotipo do Lolly?

Limão, hortelã ou maçã, depende de quem responde.

## O que o Lolly entende por soberania de conteúdo?

Você controla como seu conteúdo é feito, armazenado e movido e por quais sistemas ele passa. [Soberania de conteúdo](/info/content-sovereignty.html) explica cada controle e seus limites.

## Podemos manter nosso DAM atual?

Sim. Um DAM compatível pode continuar sendo a fonte oficial enquanto o Lolly Work conecta recursos selecionados às ferramentas do Lolly. O acesso à fonte, as edições permitidas, os direitos de uso e a aprovação da saída final são decisões separadas. [Use o Lolly com seu DAM atual](/info/use-with-dam.html) explica essa configuração, e [A experiência da SUSE com o Brandfolder](/info/suse-brandfolder.html) registra o uso bem-sucedido durante a adoção.
