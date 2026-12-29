# Formats Lolly can open and make

**Choose the format last.** Make it once, in your brand. Send it as a deck, a document, a web graphic, a video or a press-ready PDF. Bring decks, PDFs and design files back in and keep editing.

<!-- the format-last figure renders here -->

The table has three groups: formats Lolly can open, formats it can make and formats that work both ways. Press a format for the details. You can also [find a format by use](/info/formats/) or [convert a file](/info/convert/).

<!-- the three-zone formats table renders here -->

Open one of these and look at its format menu.

::: try year-in-review-deck radio-clip growth-pattern
:::

<!--i:eti-upload-->
## Bringing files in

Drop a file on the home screen and choose what to do. Lolly reads the file on your device and uploads nothing.

| File | You can choose |
|---|---|
| **A picture, video or sound** | **Edit in Design** or **Add to your asset library** |
| **PowerPoint** | **Edit in Design**, **Rebrand** or **Add slides to your library** |
| **PDF or Illustrator** | **Edit in Design**, **Add pages to your library** or **Compress this PDF** |
| **Figma, Penpot, InDesign, Affinity or DXF** | **Edit in Design** or **Make a video from its frames** |
| **Photoshop** | **Open as layers** or **Edit in Design** |
| **CSV or Excel** | **Open in Spreadsheet** or **Chart the data** |

[Import a design](/info/design-import.html) lists what each design app keeps. [Rebrand a deck](/info/rebrand.html) moves slides to your design system.

::: details Photos, HEIC and camera raw
- **PNG, JPG, WebP, GIF and APNG** are saved in **My images** byte for byte, so a Content Credential still verifies and an animation keeps every frame. For a very large picture, Lolly asks whether to keep the original or a smaller copy.
- **To remove EXIF and GPS data** from new pictures, turn on **Strip metadata from uploads** in **Settings → Additional options**.
- **HEIC and HEIF** photos from an iPhone open in every browser. **AVIF** needs a browser that can show AVIF.
- **DNG, CR2, NEF, ARW, ORF, RW2 and uncompressed RAF** become a normal picture. Colour is exact for DNG and approximate for the others. Canon CR3 opens the camera's JPEG preview. See [Lolly Darkroom](/info/darkroom.html#open-a-camera-raw-photo).
- **SVG** loses its scripts, event handlers and `javascript:` links.
:::

::: details Slides and PDF pages in your library
Each slide or page you pick becomes an SVG picture. Charts and SmartArt from PowerPoint become labelled placeholders.
:::

::: details Tables: CSV and JSON
Paste or drop a table to fill the repeating rows of a tool, up to 1,000 rows. CSV follows RFC 4180. JSON can be an array of objects, an array of arrays, or either one under `data` or `rows`.
:::

::: details Timelines and Lottie
Premiere XML, CMX 3600 EDL, OpenTimelineIO and Final Cut Pro XML open in Sequence with their clips, gaps and timecode. Choose the media files, or continue with labelled placeholders. See [The sequence editor](/info/sequence-editor.html#premiere-xml-exchange).

Lottie and dotLottie files stay vector animations. See [Lottie animations](/info/sequence-editor.html#lottie-animations).
:::

::: details Video, sound and MIDI
MP4, MOV, WebM, MP3, WAV, OGG, Opus, M4A, AAC and FLAC files are kept byte for byte. A sound can play as music under a video.

A `.mid` file plays on a small synthesiser on your device. MOD, XM, IT, S3M, STM and MTM tracker files play too.
:::

::: details Professional video
Lolly can read the header of a ProRes, DNxHD or DNxHR video in a MOV or MXF file. The details show the codec, frame size, frame rate, start timecode and sound tracks.

Lolly has no decoder of its own for ProRes, DNx, H.264, HEVC, AAC or AC-3, so your device must be able to play the file:

- **ProRes** opens in Safari and in the Lolly desktop app on a Mac.
- **MXF** plays in no browser. Export an H.264, HEVC or AV1 copy from your editing app.

The original stays unchanged in your library. A file with a damaged header is refused with a message.
:::

::: details Files with Content Credentials
[Lolly Verify](/#/verify) checks the credential in a PDF, PNG, APNG, JPG, GIF, SVG, TIFF, WebP, AVIF, MP4, WebM, MKV, MP3, WAV, M4A, OGG or Opus file. It can also remove hidden data from a file.
:::

To choose a format for a file you are making, see [Export a file](/info/exporting.html). Reviewers can read the [parser inventory](/info/parser-inventory.html), a list of every parser in Lolly.
