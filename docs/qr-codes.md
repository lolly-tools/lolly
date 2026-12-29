# Make a QR code with your logo

Make a QR code in your colours, with your logo in the centre. The code opens your address directly and never expires. You need no account.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Make the code

1. Open [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Replace the address in **URL** with yours, starting with `https://`.
3. Set **Module colour** and **Background**. Use a dark colour on a light one, so phones can read the code.
4. Under **Logo**, choose your logo in **Centre logo**.
5. Under **Modules**, set **Error correction** to **High (30%)**. The code still scans with a logo over part of it.

Under **Modules**, **Quiet zone** is the plain margin around the code. Keep the margin at 4 or more. **Encodes**, under **Setup**, makes codes for a Wi-Fi network, a contact card or a calendar event.

<!--i:eti-download-->
## Download the file

Press **Export** and choose a format:

- <!--i:document--> **SVG or PDF** for print, at any size.
- <!--i:photos--> **PNG** for a screen or a message.

<!--i:eti-user-check-->
## Test the code

Scan the file with a phone before you share the code. For print, test a copy at its final size.

<!--i:eti-repeat-->
## Make many codes

Put one address in each row of a spreadsheet and [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) makes a file for each row. From the [command line](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Read a code

Set **Mode** to **Scan** to read a code from your camera, a picture or its text.
