# Remova a localização de uma foto

Uma foto pode guardar o lugar onde foi tirada, a hora e o celular usado. Veja o que há nela e salve uma cópia limpa. O Lolly lê a foto no seu dispositivo e não envia nada.

<!--i:eti-checklist-->
## Limpe uma foto

::: steps
- <!--i:eti-upload--> **[Abra o Verify](/#/verify)** Solte a foto na página.
- <!--i:eti-eye--> **Leia o que há nela** **Metadados incorporados** lista a localização, o dispositivo e o autor.
- <!--i:eti-download--> **Pressione Cleaned copy** O arquivo novo não leva esses dados.
:::

::: note Uma foto do iPhone
Ainda não dá para limpar uma foto HEIC. Em vez disso, [converta a foto para JPEG](/info/convert/heic-to-jpg/). A localização fica de fora, a menos que você marque **Keep location**.
:::

<!--i:eti-file-->
## Outros arquivos

O Verify limpa arquivos JPEG, PNG, SVG e PDF e arquivos de som, como MP3 e WAV. Para um documento do Word, abra o [Prepare for sharing](/#/prepare) e escolha quais propriedades remover.

Pela [linha de comando](/info/cli-files.html), a mesma tarefa é um único comando:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Vai enviar um documento com nomes no texto? [Cubra as palavras com tarja](/t/redact).
