# Deck workflow

## 1. Through MCP (`lolly_render`)

```json
{
  "toolId": "deck-builder",
  "format": "pptx",
  "inputs": {
    "look": "fields",
    "size": "wide",
    "transition": "match",
    "footerText": "Repair Summit 2027",
    "deck": [
      { "layout": "title", "content": "# Made to be mended\n\nA plan for spring", "notes": "Welcome everyone." },
      { "layout": "bignum", "content": "# 82%\n\nof visitors came back with a second repair" },
      { "layout": "split", "content": "# Before and after", "text1": "## Before\n\nOne bench, one evening", "text2": "## After\n\nSix benches, every week" },
      { "layout": "mainpoint", "content": "# Open the workshop in March\n\nWe need ten volunteers" }
    ]
  }
}
```

## 2. Through the CLI

```bash
lolly run deck-builder \
  --look=editorial \
  --transition=match \
  --deck='[{"layout":"title","content":"# Made to be mended"},{"layout":"mainpoint","content":"# Open the workshop in March"}]' \
  --export=pdf --output=plan.pdf
```

For a clip, use `--export=mp4`, `webm`, `gif` or `webp-anim`, with
`--slideDuration=` for the seconds each slide stays. A long deck is cut to what
one clip can hold, and the export says so.

## 3. As a link to finish by hand

`/t/deck-builder?look=blocks&size=wide&transition=match`

The person can type on the slides, move them in the strip and paste Markdown.

## 4. Checks

1. Look at every slide at full size, the longest one first.
2. Read numbers, names and dates against the source.
3. Open the PowerPoint file: check the slide count, the notes and that the text
   can still be edited.
4. Play a clip to the end. Nothing important should appear for less than a couple
   of seconds.
