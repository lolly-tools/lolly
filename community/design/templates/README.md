# Launch motion collection

## Motion collection

Three starters show repeating content, each with its own subject:

| Template | Starting point |
| --- | --- |
| `motion-editorial-loop` | A radio schedule: the frequency set up the side, three shows and an animal, with Soft drift loop. |
| `motion-feature-loop` | Three plants and their sowing notes on still colour panels, with Assemble loop. |
| `motion-photo-loop` | A composed Darkroom photograph beside editable type. |

Open `/t/design?template=<id>`. The base loop lasts six seconds; `preset=short`
and `preset=long` select four and eight seconds. Every track remains editable.
Colours and font roles follow the active design system. Photo title uses an
ordinary composed Darkroom link, so its sample comes from the active catalog or
Darkroom's procedural fallback. Replace that image with your own upload, or paste
your edited Darkroom share link into the image picker.

Darkroom's Motion looks collection provides `motion-warm`, `motion-clean` and
`motion-mono`. Each starts with grain off. Pick a still, export a graded image or
LUT, or use Grade a video on the finished loop. Save your edited result as a user
template to reuse the same artwork and look.

Choreograph offers an explicit Preview motion button and a position slider.
Preview does not write the document or its history. Length in seconds controls
the preview and Apply; selected clip ends fit that length. Unselected tracks keep
their timing. A requested length must reach every selected clip's start.

Edit these three seeds and the Darkroom looks in `scripts/build-motion-starters.ts`,
regenerate them with `pnpm run build:motion-starters`, then rebuild and validate all
mounted catalogs.

Four editable 1920 × 1080 compositions, each for a different launch:

| Template | Motion treatment |
| --- | --- |
| `launch-editorial` | A picture book. The title rises line by line from behind a bench where an animal sits, then the details follow. |
| `launch-snap` | A shoe drop. Three full-width beats cut hard, then the name lands and an animal walks in front. |
| `launch-cascade` | Bike cafe prices. A wheel rolls in behind the headline and three price steps rise in turn. Each step and its text share one track. |
| `launch-loop` | A swimming club. Six waves travel exactly one wavelength while the word floats, so the last frame meets the first. |

Open `#/tool/design?template=<id>`. Each template includes `calm` (7.5 s) and
`brisk` (4.2 s) presets; the base lasts 6 s. Add `&preset=calm` to the link, or
choose a pace in the template dialog. The editor opens at the readable poster;
an explicit `_t=` playhead in a link takes precedence.

Colours reference semantic `--brand-*` roles; fonts use `display`, `sans` and
`mono`. Text shrinks to fit its authored box when a brand's typography is wider.
Change the active design system to restyle the same composition. The animals are the
shared `lolly/demo/sample-*` pictures, named by id. No brand artwork, font files or
rendered video is embedded in these seeds.

All motion is ordinary `boxes` data: `lane`, `start`, `dur` and `kf`. Every
arrival, overshoot, settle and hold remains editable in the timeline and survives
URL mode. The corresponding four Choreograph recipes can be applied to a selection
with one button; length, stagger and order remain adjustable.

`motion` is discovery metadata only: collection, recipe, duration, poster time and
short beat descriptions. Preview and export hydrate the same Design template and
use the shared sequence clock. Reduced-motion users get still posters and may
explicitly play a preview. Only one discovery preview plays at a time.

After editing, rebuild and validate **all** mounted catalogs. Parent-repo checks:

```sh
pnpm run build:catalog:all
pnpm run validate:catalog:all
node --import ./tests/css-stub.mjs --test tests/launch-motion.test.ts
LOLLY_MOTION_TEST_URL=http://localhost:5173 LOLLY_MOTION_EXPORT=1 node --test tests/launch-motion.browser.test.ts
```

The browser check uses an isolated profile, installs two test brands, checks
desktop/mobile previews and loop poses, and writes sampled PNGs, WebM/MP4 exports
and timings to `/tmp/lolly-motion-223` (override `LOLLY_MOTION_TEST_OUTPUT`).

## Video category

| Template | Starting point |
| --- | --- |
| `launch-teaser` | A seven-second countdown to a tram line opening, with `story` and `square` presets. |
| `feature-tour` | Twelve seconds on a harbour map: title, three timed features and a sign-off. |
| `video` | A seven-second film title where an animal lands on the letters, with a music bed. |
| `screencast` | A title bar over a 1680 × 945 recording area. Replace the sample chart with your recording. |

The first three carry `motion` details, so the gallery shows a full scene as the poster.

## Publishing collection

The **Publishing** filter offers three still, editable compositions:

| Template | What it demonstrates |
| --- | --- |
| `publishing-field-notes` | A portrait journal page with a balanced two-column article and named paragraph styles. |
| `publishing-long-read` | One article in three linked frames across two artboards; the opening frame also has two columns. |
| `publishing-type-in-orbit` | Separate circular and open curved guides, with ordinary editable source text. |

Open `/design?template=<id>`. These seeds carry a versioned `textDocument`,
ordered story/frame links and exact pins for the bundled SUSE and SUSE Mono
faces. The paper, ink and mint are authored artwork colours; the journal's
small accent follows the active brand. Source text remains editable and the
examples start without overflow. The text guide includes captured examples of
all three compositions.
