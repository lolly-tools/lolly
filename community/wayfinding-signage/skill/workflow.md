# Wayfinding Signage workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "wayfinding-signage",
  "format": "pdf",
  "inputs": {
    "kind": "room",
    "size": "a4",
    "distance": "hall",
    "roomNumber": "2.04",
    "heading": "Release Lab",
    "roomDetail": "Engineering workshops",
    "ground": "lead"
  }
}
```

Use `"format": "pdf-cmyk"` for commercial print or `"format": "svg"` for
cut/plotters.

## 2. Via local CLI

```bash
lolly run wayfinding-signage \
  --kind=notice \
  --size=a3 \
  --distance=hall \
  --heading="Main Entrance" \
  --body="Badge pickup opens at 08:30." \
  --export=pdf \
  --output=entrance-sign.pdf
```

## 3. URL-only / small-model recipe

Editable link:

`/t/wayfinding-signage?kind=room&size=a4&distance=hall&roomNumber=2.04&heading=Release+Lab`

Keep labels short so text stays legible at hall distance.

## 4. Verification checklist

1. Read `warnings` for legibility, contrast, or crowding at the chosen `distance`.
2. Inspect arrow directions (`directions`) and confirm left/right placement physically matches the room.
3. Use `pdf-cmyk` with bleed/marks when sending to a print shop.
