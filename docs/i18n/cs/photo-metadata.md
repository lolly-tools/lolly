# Odstraň z fotky polohu

Fotka může obsahovat místo, čas a telefon, kterým vznikla. Podívej se, co je uvnitř, a pak ulož čistou kopii. Lolly čte fotku na tvém zařízení a nic nenahrává.

<!--i:eti-checklist-->
## Vyčisti fotku

::: steps
- <!--i:eti-upload--> **[Otevři Verify](/#/verify)** Přetáhni fotku na stránku.
- <!--i:eti-eye--> **Přečti si, co je uvnitř** **Vložená metadata** vypisují polohu, zařízení a autora.
- <!--i:eti-download--> **Stiskni Vyčištěná kopie** V novém souboru tyto údaje nejsou.
:::

::: note Fotka z iPhonu
U fotky HEIC zatím vyčištěnou kopii vytvořit nejde. Místo toho ji [převeď na JPEG](/info/convert/heic-to-jpg/). Poloha se nepřenese, pokud nezaškrtneš **Zachovat polohu**.
:::

<!--i:eti-file-->
## Další soubory

Verify vyčistí soubory JPEG, PNG, SVG a PDF i zvukové soubory, například MP3 a WAV. Pro dokument Word otevři [Prepare for sharing](/#/prepare) a vyber, které vlastnosti odstranit.

Na [příkazovém řádku](/info/cli-files.html) to zvládne jeden příkaz:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Posíláš dokument, který má jména přímo v textu? [Začerni slova](/t/redact).
