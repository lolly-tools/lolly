# Implantar

Rode o Lolly no Kubernetes, em um servidor, em uma conta de nuvem, no YunoHost ou em uma hospedagem estática. O app em [lolly.tools](https://lolly.tools/) não precisa de configuração, então só faça uma implantação quando quiser ter endereço, sistema de design ou espaço de trabalho compartilhado próprios.

## Duas coisas que você pode rodar

- ![A ferramenta Design na galeria do Lolly](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&localize=1&dark=1&cropSelector=.gtile%5Bdata-tool-id%3D%22design%22%5D&filename=gallery) **[O app web do Lolly](/info/deployment.html)** Arquivos estáticos em qualquer servidor web. O trabalho fica no navegador de cada pessoa.
- ![A página Overview do console do Lolly Work](/info/shots/work/overview-dashboard.svg) **[Lolly Work](/info/work-overview.html)** O mesmo app com um servidor: login, projetos compartilhados, uma biblioteca da marca, aprovações e exportações no servidor.

## Escolha pelo que você já tem

::: cards
- <!--i:eti-hexagon--> **[Kubernetes e Rancher](/info/work-platform-deployment.html)** Você precisa de um cluster, do PostgreSQL e de um provedor de identidade. Recebe o Lolly Work em um chart do Helm assinado.
- <!--i:eti-monitor--> **[Um servidor](/info/work-ready-made-package.html)** Você precisa de uma máquina Linux com Docker e de um domínio. Recebe o Lolly Work com HTTPS e login por senha.
- <!--i:eti-layers--> **[AWS ou MulgaDC Spinifex](/info/work-aws-compatible.html)** Você precisa de uma conta que possa criar servidores. Recebe o Lolly Work em um cluster ou em uma máquina virtual.
- <!--i:eti-globe--> **[UpCloud ou Evroc](/info/work-cloud-deployment.html)** Você precisa de uma conta e do OpenTofu ou do Terraform. Recebe um servidor novo com firewall, pronto para o Lolly Work.
- <!--i:eti-home--> **[YunoHost](/info/work-install.html#7-yunohost)** Você precisa de um servidor YunoHost e de um domínio inteiro. Recebe o Lolly Work com login pelas contas do YunoHost.
- <!--i:eti-file--> **[Uma hospedagem estática](/info/deployment.html#build-the-files)** Você precisa de qualquer servidor web ou CDN. Recebe só o app web, online ou atrás do seu firewall.
:::

Para rodar só o app web em um cluster, use o [chart próprio do app web](/info/build-kubernetes.html). Para distribuir os apps para computador e celular, comece por [Lolly no seu dispositivo](/info/install.html).

## Experimente o Lolly Work antes

::: cards
- <!--i:eti-eye--> **[A demonstração pública](/info/start/what-lolly-work-does-today.html#try-the-demo)** Entre pelo navegador com um perfil de exemplo, de marketing ou de administrador.
- <!--i:eti-hexagon--> **[Um comando do Helm](/info/work-platform-deployment.html#try-it-with-one-command)** O console de administração no seu cluster, com pessoas de exemplo e sem banco de dados.
- <!--i:eti-cpu--> **[Seu próprio computador](/info/work-install.html#1-try-it-on-your-computer)** Uma cópia local a partir do código-fonte, com Node.
:::

## Depois da instalação

::: cols
## Configure a instância

- [Primeiras configurações](/info/work-customer-setup.html)
- [Todas as configurações](/info/work-configuration.html)
- [Login único e SCIM](/info/work-enterprise-identity.html)
- [Exportações assinadas](/info/work-c2pa.html)
- [Serviços externos que o app pode acessar](/info/connector-origins.html)

## Mantenha tudo funcionando

- [Atualizações, backups e recuperação](/info/work-operations.html)
- [Métricas e alertas](/info/work-metrics.html)
- [Painéis de uso](/info/work-telemetry.html)
- [Uma CDN na frente](/info/work-edge-cdn.html)
- [O log de auditoria](/info/work-audit.html)

## Verifique e compile

- [Os testes que cada pacote já passou](/info/work-official-installations.html)
- [Como as partes se encaixam](/info/work-deployment.html)
- [Verificação antes da produção](/info/work-production-readiness.html)
- [Compile os apps você mesmo](/info/build-guide.html)
:::
