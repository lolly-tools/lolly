# Lolly Darkroom

Grade a photo or a video with film looks, LUTs and your design system's colours. The work is done on your device.

![A lorikeet with a lollipop open in Lolly Darkroom, with the Develop, Levels & curves and colour controls beside the photo](/info/shots/covers/darkroom.webp)

<!--i:eti-sun-->
## Grade a photo

::: steps
- <!--i:eti-image-upload--> **[Open Darkroom](/t/darkroom)** Choose a photo or a camera raw file.
- <!--i:eti-film--> **Choose a Film look** Chrome slide, Teal & orange or Bleach bypass, for example.
- <!--i:eti-sliders--> **Adjust the photo** Exposure, contrast and colour are under **Develop**.
- <!--i:eti-download--> **[Export](#export)** Save a picture, or save the look for another app.
:::

Turn on **Before / after split** to compare. On a phone, tap a value to type a number.

::: details All the controls
- **Levels & curves:** the whole photo or one channel, with **Auto levels**.
- **HSL / Colour:** hue, saturation and luminance for eight colours.
- **Black & white:** a mix for each colour, and a tint.
- **Colour balance:** shadows, midtones and highlights.
- **LUT:** a preset, or your own `.cube` or `.3dl` file.
- **Colour treatment:** Colour wash, Duotone, Gradient map or Split tone.
- **Texture:** grain, vignette, bloom, sharpening and dust. The same **Seed** gives the same grain.
:::

::: details Layers, Filter and HDR
Darkroom opens Photoshop and GIMP layers to position, blend and export. **Open in Filter** sends the photo to Lolly Filter. For HDR or wide-gamut originals, set **Editing range** to **HDR** ([HDR editing](/info/hdr-editing.html)).
:::

<!--i:eti-sparkles-->
## Start from a look

::: cards
- <!--i:eti-sun--> **[Warm portrait](/t/darkroom?template=warm-portrait)** A warm film look.
- <!--i:eti-palette--> **[Brand duotone](/t/darkroom?template=brand-starter)** Your photo in your brand colours.
- <!--i:eti-film--> **[Editorial mono](/t/darkroom?template=motion-mono)** Black and white with open shadows.
:::

<!--i:eti-camera-->
## Open a camera raw photo

Drop the raw file on Darkroom. Lolly makes a normal picture of up to 3840 pixels and does not keep the raw file.

| Your file | What you get |
|---|---|
| DNG | Exact colour |
| CR2, NEF, ARW, ORF, RW2, uncompressed RAF | Colour close to the camera's own JPEG |
| CR3, sRAW, compressed RAF or PEF | The camera's preview picture only |

::: details Raw file limits and the command line
A file can be up to 192 MB and about 50 megapixels. For a DNG with JPEG XL compression, export a lossless DNG first. HDR editing does not work on raw photos yet. The colour can differ most in photos with strong tone mapping, such as Active D-Lighting.

```sh
lolly run darkroom --image=IMG_4059.CR2 --output=graded.png
```
:::

<!--i:eti-upload-->
## Bring in an Adobe photo preset

Choose **Import Adobe photo preset** and pick an XMP file. Darkroom sets its own controls to match. The result is approximate, and a report lists what was left out.

::: details What a preset can change
Light, colour, the eight colour bands, black and white, grain, sharpening and a dark vignette. Profiles, masks and a light vignette are left out. So is a white balance in kelvin, unless the preset also has the photo's own white balance. Controls the preset does not include keep their values.

An old `.lrtemplate` file is refused, so export XMP from Adobe first. `lolly adobe preset look.xmp` gives the same settings in a terminal.
:::

<!--i:eti-repeat-->
## Reuse a look

- **Download look as .cube** saves the grade as a LUT for another app.
- **Grade a video** puts the look on every frame of a clip.
- **Save as a template** keeps the look for your next photo. A share link includes the look too.

::: details Frame rate and loops
A video keeps its frame rate, from 1 to 60 fps. A variable rate becomes a fixed one. For a loop, leave **Film grain** off so the first and last frames match. The three **Motion** templates have grain off.

**Before and after wipe** makes a short clip of the comparison. In Lolly Design, the [**Photo title** starter](/info/animating.html#start-from-a-motion-starter) accepts a Darkroom link.
:::

<!--i:eti-download-->
## Export

- **Picture:** PNG, JPG, WebP, AVIF, TIFF, PDF, SVG or Penpot.
- **Video:** MP4, WebM, GIF or APNG.
- **HDR:** OpenEXR or Radiance.

The export has a Content Credential that lists the original photo and your changes. See [Export a file](/info/exporting.html).
