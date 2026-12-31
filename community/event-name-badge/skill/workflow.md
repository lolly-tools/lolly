# Badges workflow

## 1. Through MCP (`lolly_render`)

```json
{
  "toolId": "event-name-badge",
  "format": "pdf",
  "inputs": {
    "firstname": "Alex",
    "lastname": "Rivera",
    "jobTitle": "Principal Engineer",
    "company": "Northfield",
    "status": "speaker",
    "size": "4x6in",
    "hole": "one",
    "eventName": "Repair Summit 2027",
    "when": "3 to 5 March",
    "showQr": true,
    "url": "https://example.org/speakers/alex"
  }
}
```

## 2. Through the CLI

```bash
lolly run event-name-badge \
  --firstname="Alex" --lastname="Rivera" \
  --status=speaker --size=4x6in \
  --eventName="Repair Summit 2027" \
  --export=pdf --output=badge-alex.pdf
```

A moving card for the same person:

```bash
lolly run event-name-badge \
  --piece=speaker --size=s45 --arrive=build \
  --firstname="Alex" --lastname="Rivera" \
  --talk="Made to be mended" --place="Main hall" \
  --eventName="Repair Summit 2027" \
  --export=mp4 --output=alex-speaking.mp4
```

## 3. As a link to finish by hand

`/t/event-name-badge?size=4x6in&status=attendee&eventName=Repair+Summit+2027`

The person who opens the link types the name on their own device.

## 4. Checks

1. Read the name, the pronouns, the role and the company against the source.
2. Look at the longest name and the longest job title at the chosen size.
3. Scan the code from a print at full size.
4. Print one badge and put it in the holder before printing the rest.
