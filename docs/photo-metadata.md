# Remove the location from a photo

A photo can hold the place it was taken, the time and the phone. See what is inside, then save a clean copy. Lolly reads the photo on your device and uploads nothing.

<!--i:eti-checklist-->
## Clean a photo

::: steps
- <!--i:eti-upload--> **[Open Verify](/#/verify)** Drop your photo on the page.
- <!--i:eti-eye--> **Read what is inside** **Embedded metadata** lists the location, the device and the author.
- <!--i:eti-download--> **Press Cleaned copy** The new file leaves those details out.
:::

::: note An iPhone photo
A HEIC photo has no cleaned copy yet. [Convert it to JPEG](/info/convert/heic-to-jpg/) instead. The location stays behind unless you tick **Keep location**.
:::

<!--i:eti-file-->
## Other files

Verify cleans JPEG, PNG, SVG and PDF files, and sound files such as MP3 and WAV. For a Word document, open [Strip Hidden Data](/t/strip-data) and choose which properties to remove.

From the [command line](/info/cli-files.html), the same job is one command:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Sending a document with names in the text? [Black out the words](/t/redact), or [replace private details](/#/prepare) in a text or data file.
