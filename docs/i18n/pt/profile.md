# Perfis

Digite seu nome e seus contatos uma vez, e as ferramentas os preenchem: um cartão de visita, uma assinatura de e-mail, um crachá ou um certificado. Seu perfil fica no seu dispositivo, e você não precisa de conta.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## O que há em um perfil

Abra **Configurações → Preferências → Seus dados**, preencha os campos que quiser e pressione **Salvar perfil**. Todos os campos são opcionais.

![Seus dados nas Configurações](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Seus dados** - nome, e-mail, telefone, cidade, país e uma foto de perfil.
- <!--i:sliders--> **Suas preferências** - tema, variação de cor, acessibilidade e [o resto das Configurações](/info/dashboard.html).
- <!--i:folder--> **Seu trabalho** - sessões salvas, imagens enviadas e contagens de atividade.

<!--i:eti-pen-->
## Como as ferramentas usam seu perfil

**Para preencher campos.** Uma ferramenta que precisa de um nome começa com o seu. Se você mudar o valor na ferramenta, seu perfil continua igual.

**Para dar crédito a você.** Ative **Usar meus dados para criar** para colocar seu nome e seus contatos nos arquivos que exporta e nas execuções do Lolly Batch. A chave fica desligada até você ligá-la. Com a chave desligada, o arquivo ainda registra que foi feito com o Lolly.

<!--i:eti-users-->
## Você, uma equipe ou um papel

Um perfil pode ser seu, de uma equipe ou de uma função. Para uma equipe, use o nome, o e-mail compartilhado e o logotipo dela e envie a todos o mesmo arquivo de perfil. Para uma função, como organizador de eventos, carregue o perfil para o evento e depois volte ao seu.

<!--i:eti-copy-->
## Guarde vários, use um

O Lolly usa um perfil por vez. Para trocar, vá a **Configurações → Preferências → Armazenamento**:

::: steps
- <!--i:eti-download--> **Salve este** Pressione **Exportar meus dados** e dê ao arquivo `.zip` o nome do perfil.
- <!--i:eti-trash--> **Limpe o app** Pressione **Limpar todos os meus dados**.
- <!--i:eti-upload--> **Carregue o outro** Pressione **Importar dados…** e escolha o arquivo dele.
:::

::: warning Exporte antes de limpar
**Limpar todos os meus dados** remove seu trabalho salvo deste dispositivo. O arquivo exportado é a sua cópia.
:::

::: details Dois perfis ao mesmo tempo e importação sem limpar
Para usar dois ao mesmo tempo, use um segundo perfil do navegador, outra conta de usuário ou outra cópia instalada do app web.

Se você importar sem limpar, os dois se juntam. Sessões e imagens são adicionadas, e, quando os dois têm o mesmo item, fica o salvo mais recentemente. Seus próprios dados ficam, e os campos vazios recebem os valores do arquivo. [Leve seu trabalho para outro dispositivo](/info/find-your-work.html#move-your-work-to-another-device) lista o que o arquivo contém.
:::

<!--i:eti-lock-->
## Privacidade

Seu perfil fica guardado neste dispositivo. Seus dados podem sair dele em um backup ou em uma cópia do Sync, no conteúdo que você compartilha ou exporta e quando você se cadastra para usar Content Credentials.

**Limpar todos os meus dados** limpa este dispositivo. Isso não apaga cópias no seu provedor de armazenamento nem na sua organização. Veja a [Política de privacidade](/info/privacy.html).

::: details Perfis em uma organização que usa o Lolly Work
Quando você faz login no [Lolly de uma organização](/info/organisation.html), a política dela pode preencher ou bloquear campos do perfil. Um campo bloqueado tem um cadeado.

Um arquivo de perfil de equipe não torna ninguém membro nem substitui uma conta de trabalho. **Usar meus dados para criar** controla o crédito nas suas exportações. Login, trabalho compartilhado, telemetria e registros de auditoria [são coisas à parte](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Perfil, sistema de design e capacidades

- **Perfil** - você, sua equipe ou sua função.
- **Sistema de design** - as cores, fontes e logotipos que toda ferramenta usa. Veja [Lolly Design System Setup](/info/brand-studio.html).
- **Capacidades** - os recursos e as ferramentas do app.
- **Perfil de conteúdo** - uma configuração de compilação que escolhe as ferramentas e o catálogo de uma implantação. Veja o [Glossário](/info/glossary.html).
- **`profile` em um link** - o [perfil de cor](/info/url-parameters.html#print) de uma exportação.
- **Identidade verificada** - um certificado opcional que liga seu e-mail às suas exportações assinadas. **Usar meus dados para criar** define se ele é incorporado. Veja [Content Credentials](/info/content-credentials-identity.html).

Quem cria ferramentas pode ler sobre [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) e [`host.profile`](/info/host-api.html#host-profile).
:::
