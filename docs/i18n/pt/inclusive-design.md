# Design inclusivo

Você pode reduzir o movimento, aumentar o contraste, ampliar o texto, ocultar as prévias coloridas e usar o Lolly em mais de 25 idiomas. Essas configurações mudam o app e deixam suas exportações como estão.

*Última atualização: 30 de dezembro de 2026*

> **Nosso ethos.** Uma comunidade de código aberto inclui todos nós. Um software que qualquer
> pessoa pode ler, executar e modificar só merece essa abertura quando qualquer pessoa consegue
> de fato usá-lo, seja qual for o seu jeito de ver, ouvir, processar, falar ou crer. Por isso,
> tratamos a adaptação como uma forma de celebração, nunca como uma concessão: uma preferência
> que deixa o Lolly mais calmo, mais sonoro, maior ou mais familiar para alguém não é um modo
> inferior do produto. É o próprio produto, encontrando mais um de nós
> onde quer que esteja.

::: cards
- <!--i:eti-sliders--> **[Quatro chaves, um cartão](#accessibility-settings)** Reduce motion, High contrast, Large text e Hide colourful previews. Cada uma fica desligada até você ligá-la, e nenhuma chega à sua tela de desenho nem às suas exportações.
- <!--i:eti-volume--> **[Mais calmo ou mais rico](#turning-it-down-turning-it-up)** Deixe a interface mais discreta ou aumente o som e a música. Cada camada tem a própria chave.
- <!--i:eti-globe--> **[Seu idioma](#your-language)** Mais de 25 idiomas, layouts da direita para a esquerda e cada idioma listado na própria escrita.
:::

<!--i:eti-pen-tool-->
## Seu trabalho continua sendo seu

O Lolly é uma ferramenta criativa: as pessoas vêm aqui para fazer coisas que as representam. Isso define a regra de todas as adaptações abaixo: **ajustar o app nunca ajusta o seu trabalho**.

As preferências de acessibilidade mudam o estilo da interface do próprio Lolly: menus, cartões, navegação e tipografia. Elas são feitas para nunca chegar à tela de desenho das ferramentas nem às etapas de exportação, e testes automáticos fazem a compilação falhar se os estilos de uma preferência chegarem a uma das duas.

<!--i:eti-sliders-->
## Configurações de acessibilidade

O Lolly segue os sinais da própria plataforma, como o modo escuro do sistema e a preferência por menos movimento. Os campos de formulário também seguem os modos de contraste aumentado e de cores forçadas do sistema, e o app para iPhone e iPad segue o tamanho de texto do sistema. Além disso, o Lolly traz quatro preferências próprias e opcionais, em um cartão simples em **Configurações**:

- <!--i:pause--> **Reduce motion** desliga transições, deslizamentos e floreios animados no app. A chave nunca se sobrepõe à configuração de movimento reduzido do seu sistema operacional: qualquer uma das duas basta para acalmar o app, e desligar a chave do Lolly devolve a escolha ao sistema. Com ela ligada, deslizar no modo de apresentação ainda muda o slide, sem que ele acompanhe o dedo. As exportações animadas continuam se movendo exatamente como foram criadas.
- <!--i:sunburst--> **High contrast** reforça bordas, textos e contornos de foco ao redor do seu trabalho. As palavras desenhadas na cor principal do seu sistema de design chegam a APCA Lc 75, e o contorno de foco do teclado cresce para 3px, com uma faixa da cor da página de cada lado. As cores da sua marca e a sua tela de desenho ficam exatamente como você as definiu.
- <!--i:font--> **Large text** aumenta os textos e os ícones do app em um quinto, e a linha do topo e os controles padrão crescem para acomodá-los. A documentação também acompanha, no app e em lolly.tools/info. Em um iPhone ou iPad com texto maior definido no sistema, vale o maior dos dois.
- <!--i:eyeoff--> **Hide colourful previews** troca as artes de prévia da galeria por cartões calmos com ícone e texto e suaviza as miniaturas dos projetos, com metade da cor e do contraste, para que continuem reconhecíveis sem o ruído visual. As cores voltam por completo assim que você entra em uma ferramenta, então as imagens mais estimulantes aparecem só no lugar em que você escolheu trabalhar.

![O cartão Acessibilidade nas Configurações: quatro chaves simples - Reduce motion, Hide colourful previews, High contrast e Large text - cada uma com uma dica de ajuda, depois a escolha da Mão dominante, direita ou esquerda, e a chave Som com o controle deslizante Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details O que Reduce motion mantém parado
Com Reduce motion, seja pelo sistema ou pela chave do próprio Lolly:

- a saudação da primeira visita mostra o pirulito já pronto, em vez de desenhá-lo;
- o símbolo do Lolly fica parado enquanto o app lê um arquivo ou aplica um visual, e os animais em traço das salas vazias também ficam parados;
- as capas animadas da galeria mostram um quadro fixo, e no celular o Cover Flow não vibra quando as capas passam pelo centro;
- os números de zoom do Design mudam de uma vez, sem rolar;
- o visualizador do player Neurospicy não inicia, e os medidores de nível ficam em repouso;
- o botão de embaralhar do gerador de música deixa de girar;
- Jelly effects e Wobbly windows, quando você os liga, seguem a mesma configuração;
- as páginas da documentação leem a mesma chave.
:::

O mesmo cartão tem **Mão dominante**. Em um dobrável, em um iPhone Duo ou em uma tela sensível ao toque quase quadrada, onde o Lolly mostra uma ferramenta em dois painéis, os controles ficam do lado oposto ao da mão com que você desenha ([Dobráveis e iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Você pode definir tudo isso agora: [abra as configurações de Acessibilidade](/#/settings?focus=a11y-section). Em Configurações, a Acessibilidade tem um item próprio na lista lateral, e a busca do app encontra cada chave pelas palavras que as pessoas costumam usar, como movimento, contraste ou texto maior. Assim, quem mal consegue ler a página como está ainda encontra as chaves.

Além das preferências, o app é feito para funcionar com teclado e leitor de tela:

- **Nomes e estados.** Os controles têm nomes acessíveis e estados de pressionado, e as mudanças são anunciadas aos leitores de tela.
- **Caminhos pelo teclado.** Um link **Skip to content** leva o foco ao conteúdo da página. As janelas sobrepostas fecham com Escape, as ferramentas de desenho respondem a teclas únicas, as setas deslocam o que está selecionado e o foco do teclado é visível, ainda mais forte com o alto contraste.
- **Cover Flow.** Quando você move o Cover Flow da galeria, o leitor de tela anuncia a ferramenta do centro e a posição dela, como “Chart, 2 of 6”, assim que as capas param.
- **A saudação da primeira visita.** É um pequeno cartão em um canto da galeria, não uma caixa de diálogo, então não captura o foco: o teclado chega à ação dele na ordem de leitura, e Escape o dispensa.
- **Ao abrir um documento salvo.** A ferramenta só é anunciada quando o editor já aceita digitação, então nada do que você digita em seguida se perde. O cartão de abertura põe o foco no título, para que um Espaço ou Enter acidental não cancele a abertura.
- **Réguas no celular.** Os controles em forma de régua que o Lolly Darkroom mostra no celular são controles deslizantes padrão para a tecnologia assistiva e respondem às setas, Page Up, Page Down, Home e End.
- **Cores de destaque legíveis.** Palavras e ícones que o app desenha na cor principal do seu sistema de design usam um tom com contraste de 4.5:1 ou mais sobre as superfícies do app.

<!--i:eti-volume-->
## Mais calmo ou mais intenso

Pessoas neurodivergentes não são um público único com uma única necessidade. O mesmo cérebro que se sobrecarrega com uma parede de miniaturas coloridas em um dia difícil pode buscar um estímulo sensorial forte em outro. Por isso, o Lolly se adapta nos dois sentidos, sempre por escolha sua:

- <!--i:moon--> **Mais calmo.** Reduce motion e Hide colourful previews reduzem a interface a ícones, texto e uma cor de destaque. A navegação fica calma para pessoas com TDAH, autistas e disléxicas que acham difícil percorrer imagens densas e variadas. Nada de que você precisa (favoritos, itens fixados, ações) desaparece na apresentação mais calma.
- <!--i:neurobeat--> **Mais intenso.** O Modo Neurospicy é uma camada sensorial proposital, com música para foco que o Lolly compõe enquanto toca, um mixer de atmosfera com sons ambientes de volume individual, um visualizador e efeitos sonoros da interface, para quem se concentra melhor com muito estímulo. Ele vem desligado e nunca toca antes de você pedir.
- <!--i:sliders--> **O som tem forma.** Algumas pessoas acham difícil suportar sons molhados e borbulhantes, e outras, toques secos e arranhões. Por isso, um controle deslizante abaixo da chave Som leva todos os sons da interface de um extremo ao outro: gotas redondas e graves no lado Bouba, toques secos e metal no lado Kiki, os sinos no meio. Cada extremo deixa de fora aquilo de que o outro é feito, e nenhum som da interface usa voz.
- <!--i:sliders--> **O som é separável.** Cada camada audível tem a própria chave, então “visual calmo, som rico” e o contrário são possíveis.

![Um cartão de utilitário em uma tela da largura de um celular: um bloco calmo com ícone e texto que mantém as ações de favoritar, fixar e ver informações](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![O player Neurospicy encaixado sobre o app: título da faixa e controles de reprodução com o botão de volume, um volume separado para Effects e o mixer Atmosphere com Wind, Birdsong e Crickets elevados](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![O visualizador aberto sobre o app, pintando a música como um campo em pleno movimento, com seus próprios controles de reprodução e volume](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Seu idioma

- <!--i:globe--> A interface e a documentação do Lolly estão traduzidas para mais de 25 idiomas, e nós **priorizamos os idiomas pelo número de falantes**, não pela receita do mercado: hindi, bengali, urdu e indonésio chegaram nas mesmas levas que francês e alemão.
- <!--i:convert--> Escritas da direita para a esquerda, como a árabe, têm um layout completo da direita para a esquerda.
- <!--i:layers--> Os idiomas são distintos, não intercambiáveis. Indonésio e malaio são catálogos separados, chinês tradicional e simplificado também, e o atributo de idioma é definido antes da primeira exibição da página, para que os caracteres Han e as fontes de reserva apareçam corretamente no seu idioma, não em um parecido.
- <!--i:checklist--> O menu de idiomas lista cada idioma com o próprio nome e na própria escrita e pode ser ordenado pelo número de falantes, então você nunca precisa saber o nome do seu em inglês. Quando o idioma do navegador é diferente do idioma do Lolly, a saudação da primeira visita também oferece a escolha.

Um texto novo chega aos outros idiomas na próxima rodada de tradução. Até lá, o que foi adicionado depois da última rodada fica em inglês.

![As configurações de aparência em árabe em uma tela da largura de um celular: um layout pensado da direita para a esquerda, não um espelhamento de última hora](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Inclusão cultural

- <!--i:palette--> O lolly.tools abre com o [Lolly Demo](/info/lolly-demo.html), o sistema de design de demonstração do próprio Lolly, e o neutro Lolly Starter está a uma troca de distância. O Lolly existe para que a sua identidade, a sua paleta e a sua tipografia substituam as nossas em minutos.
- <!--i:pentool--> Fontes enviadas e do Google são compostas corretamente em todas as escritas, então nomes, acentos e textos não latinos são exportados como contornos bem desenhados, não como quadradinhos de caractere ausente nem substituições. Escritas para as quais o Lolly ainda não tem fonte, como tâmil, etíope ou siríaca, entram em um PDF, EPS ou WMF como uma imagem das palavras; as [notas da versão 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) listam os casos.
- <!--i:sparkle--> Os emojis do seu texto são desenhados com um conjunto que você escolhe, não com o que a máquina por acaso tem, e cada conjunto traz o próprio crédito. Quando um tratamento da marca os recolore, tons de pele, bandeiras e símbolos personalizados mantêm as cores próprias por padrão.
- <!--i:people--> Os textos evitam expressões idiomáticas e referências culturais difíceis de traduzir, e quem traduz recebe frases sem fragmentos de marcação.

<!--i:eti-monitor-->
## O que o Lolly precisa para rodar

O app web precisa de WebGPU para iniciar: um navegador capaz de criar um adaptador e um dispositivo WebGPU, por HTTPS. Isso deixa de fora alguns dispositivos e navegadores mais antigos, e o Lolly explica o requisito antes de abrir uma ferramenta. O aviso lista os navegadores que funcionam, e [Ambientes compatíveis](/info/supported-environments.html) lista o que foi verificado.

<!--i:eti-shield-check-->
## Compromissos éticos

- <!--i:lock--> **Privacidade por arquitetura.** Seu trabalho fica no seu dispositivo, não há rastreadores nem ferramentas de análise no código, e os poucos pontos de contato com a rede estão listados na [Política de privacidade](/info/privacy.html). As preferências de acessibilidade e de idioma ficam no seu próprio dispositivo e só são copiadas para um backup ou uma cópia do Sync que você mesmo faz: a deficiência ou o idioma de uma pessoa nunca é telemetria. O app busca a tradução do seu idioma no próprio endereço dele, como qualquer outra parte do app.
- <!--i:server--> **Os servidores das organizações são separados.** Um servidor do Lolly Work, que uma organização opera para os seus membros, pode guardar eventos de uso compostos de rótulos, como o id de uma ferramenta, no nível definido pela organização e vindos de um cliente que ela conecta. Os apps do próprio Lolly não enviam nenhum hoje, e esses eventos nunca incluem configurações de acessibilidade nem de idioma; veja [Telemetria e painéis](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Procedência.** As exportações podem ter Content Credentials, e o conteúdo gerado por IA é identificado como tal. O público merece saber como uma mídia foi feita, e quem cria merece ferramentas que provem que o trabalho é seu. Veja [Nossa posição sobre IA](/info/ai-stance.html).
- <!--i:check--> **Sem padrões enganosos.** As preferências são chaves simples, desligadas até você escolhê-las, e as convenções da plataforma (rolagem nativa, atalhos do navegador, caixas de diálogo padrão) são respeitadas.
- <!--i:convert--> **Bom para o trabalho de todos.** As mesmas qualidades que tornam uma ferramenta utilizável em um dia difícil a tornam mais rápida em todos os outros. Ferramentas que partem de restrições quase não gastam a sua atenção com escolhas que um modelo já deveria ter feito, e a renderização no dispositivo mantém você trabalhando com uma conexão ruim ou em uma máquina com acesso restrito. [Como o Lolly se compara](/info/positioning.html) desenvolve o argumento.

<!--i:eti-flask-->
## Os testes nos cobram isso

Aqui, design inclusivo é uma política com testes. O motor, os shells e as ferramentas da comunidade são públicos, então cada afirmação desta página pode ser conferida no código, e os testes fazem a compilação falhar quando uma deixa de valer:

- todo atributo de acessibilidade é aditivo, então, com nada ligado, a experiência normal não muda;
- os estilos de uma preferência nunca chegam à tela de desenho das ferramentas nem às etapas de exportação;
- as duas cópias que o app mantém de cada preferência ficam em sincronia.

Quando uma adaptação e um recurso entram em conflito, nós refazemos o recurso. Quando uma opção de ocultar prévias também escondia as ações dos cartões de utilitários, a correção foi manter as ações.

Se algo no Lolly exclui você, seja um idioma que falta, um momento que sobrecarrega ou uma suposição que fizemos sem perceber, isso é um defeito. Conte para nós: [fitzy@suse.com](mailto:fitzy@suse.com).
