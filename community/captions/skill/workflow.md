# Captions workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "captions",
  "format": "vtt",
  "inputs": {
    "transcript": "1\n00:00:00,200 --> 00:00:02,600\nWelcome to the walkthrough.\n\n2\n00:00:02,900 --> 00:00:05,800\nSubtitles travel further than sound.\n"
  }
}
```

Supported formats: `png`, `svg`, `penpot`, `srt`, `vtt`, `ttml`, `scc`, `json`,
`jpg`, `webp`. Use `jpg`, not `jpeg`.

For a burned-in preview frame, pick `format: "png"` with `style` (`bar`,
`outline`, `box`, `karaoke`), `position` (`bottom`, `top`, `centre`),
`fontSize` (20 to 140, default 54), `maxLines` (1 to 3, default 2),
`showTimecodes` (default `false`), `burnIn` (default `true`) and `time`
(`0` to `600`, default `0`).

## 2. Via local CLI

```bash
lolly run captions \
  --style=outline \
  --position=centre \
  --fontSize=64 \
  --time=1.4 \
  --transcript="1\n00:00:00,000 --> 00:00:03,000\nFirst line of speech.\n" \
  --export=png \
  --output=caption-frame.png

# Inspect parsed cues and timing warnings as JSON:
lolly run captions \
  --transcript="WEBVTT\n\n00:00:00.000 --> 00:00:02.500\n<v Ana>Hello team.\n" \
  --export=json \
  --output=captions.json

# Convert SRT/VTT to IMSC1.1 TTML:
lolly run captions \
  --transcript="1\n00:00:00,000 --> 00:00:02,500\nHello team.\n" \
  --export=ttml \
  --output=captions.ttml
```

No input ID or `urlKey` collides with reserved CLI flags, so bare flags work.
`time` accepts short URL alias `t`.

## 3. URL-only / small-model recipe

Editable link:

`/t/captions?style=bar&position=bottom&t=1.2&fontSize=54&burnIn=true`

Only `time` has a short `urlKey` (`t`); use full IDs for all other inputs. Do
not embed private transcripts in URL query strings (`sharePrivacy: "personal"`).

## 4. Gotchas and verification checklist

1. **Sample default transcript**: `transcript` starts pre-populated with 3
   sample cues. Always replace or clear that text before exporting.
2. **Half-open timing and overlaps**: each cue renders on `[start, end)`, so a
   cue vanishes at exact `end`. On overlapping cues, the earlier cue wins.
   Out-of-order, backwards, overlapping and unreadable blocks produce warnings
   in the preview sidebar (`data-export-hide`) and in `--export=json`
   (`{"cues":[...],"warnings":[...]}`).
3. **Inline tags and entities**: tags such as `<v Ana>` or `<b>` are stripped,
   and `&lt;`, `&gt;`, `&nbsp;`, `&quot;` and `&amp;` are decoded. WebVTT output
   re-encodes `&` and `<`; SRT leaves characters literal.
4. **TTML (IMSC1.1) limits**: `ttml` writes `application/ttml+xml` with
   `xml:lang="en"`, `ttp:timeBase="media"` and one bottom-centre region. Caps:
   20,000 cues, 10,000 chars per cue, 360,000 s (100 hours). Disallowed XML
   control characters throw `CaptionFormatError`.
5. **SCC (CEA-608) limits**: `scc` writes pop-on channel 1 (CC1) at 29.97 fps
   (`text/plain`), 15 rows by 32 columns max (20,000 cues, 2,000 chars/cue).
   Characters outside the CEA-608 basic, special and Western European extended
   sets fail the export instead of dropping glyphs. SCC output has not yet been
   checked against a broadcast tool or hardware decoder; validate before
   broadcast delivery.
6. **British spelling and format name**: use `position: "centre"` (not
   `"center"`). Use `jpg` (not `jpeg`).
7. **On-device speech boundary**: `hooks.js` never runs speech recognition.
   In the web shell, Transcribe downloads the speech model on first use; drop
   in an existing `.srt` or `.vtt` file to bypass the model completely.
8. **Empty `media` and audio art**: empty `media` renders a blank stage. Audio
   clips show deterministic still waveform bars rather than live playback.
9. Confirm `warnings` is empty in `json` output, and verify non-empty cues
   before shipping `.srt`, `.vtt`, `.ttml` or `.scc`.
