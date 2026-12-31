# Dynamic Layout workflow

## 1. Through MCP (`lolly_render`)

```json
{
  "toolId": "dynamic-layout",
  "format": "png",
  "width": 1080,
  "height": 1350,
  "inputs": {
    "arrangement": "poster",
    "theme": "lead",
    "heading": "Made to be mended",
    "subheading": "Bring something broken and leave with it working.",
    "detail": "Saturday 6 March, Town Hall",
    "cta": "> Book a bench"
  }
}
```

## 2. Through the CLI

The same message as a wide banner and a phone story:

```bash
lolly run dynamic-layout --arrangement=auto --input.theme=lead \
  --heading="Made to be mended" --detail="Saturday 6 March" \
  --width=1600 --height=400 --export=png --output=banner.png

lolly run dynamic-layout --arrangement=auto --input.theme=lead \
  --heading="Made to be mended" --detail="Saturday 6 March" \
  --width=1080 --height=1920 --motion=build --export=mp4 --output=story.mp4
```

## 3. As a link to finish by hand

`/t/dynamic-layout?arrangement=poster&theme=lead&heading=Made+to+be+mended`

The person can add a picture and drag it into place on their own device.

## 4. Checks

1. Look at every size, the widest and the tallest first.
2. Check that words over a picture are easy to read. Raise `bgOpacity` if not.
3. Check the crop of a picture or a portrait: faces stay whole.
4. Read dates, places and web addresses against the source.
