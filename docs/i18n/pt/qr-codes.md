# Crie um QR Code com seu logotipo

Crie um QR Code nas suas cores, com seu logotipo no centro. O código abre seu endereço diretamente e nunca expira. Você não precisa de conta.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Crie o código

1. Abra o [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Troque o endereço em **URL** pelo seu, começando com `https://`.
3. Defina **Cor dos módulos** e **Fundo**. Use uma cor escura sobre uma clara, para que os celulares consigam ler o código.
4. Em **Logotipo**, escolha seu logotipo em **Centre logo**.
5. Em **Modules**, defina **Correção de erros** como **Alta (30%)**. O código continua legível com um logotipo por cima.

Em **Modules**, **Zona de silêncio** é a margem lisa ao redor do código. Mantenha a margem em 4 ou mais. **Encodes**, em **Setup**, cria códigos para uma rede Wi-Fi, um cartão de contato ou um evento de calendário.

<!--i:eti-download-->
## Baixe o arquivo

Pressione **Exportar** e escolha um formato:

- <!--i:document--> **SVG ou PDF** para impressão, em qualquer tamanho.
- <!--i:photos--> **PNG** para uma tela ou uma mensagem.

<!--i:eti-user-check-->
## Teste o código

Leia o arquivo com um celular antes de compartilhar o código. Para impressão, teste uma cópia no tamanho final.

<!--i:eti-repeat-->
## Crie muitos códigos

Coloque um endereço em cada linha de uma planilha e o [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) cria um arquivo para cada linha. Pela [linha de comando](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Leia um código

Defina **Modo** como **Scan** para ler um código pela câmera, por uma imagem ou pelo texto dele.
