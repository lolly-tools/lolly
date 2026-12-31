# Agenda workflow

## 1. Via MCP (`lolly_render`)

Call `lolly_describe_tool` for `agenda` first to inspect the exact `sessions`
table columns before populating rows.

```json
{
  "toolId": "agenda",
  "format": "pdf",
  "inputs": {
    "title": "Engineering Summit 2027",
    "subtitle": "Day 1 Programme",
    "pageSize": "a4-portrait",
    "layout": "overview",
    "style": "editorial",
    "eventDay": "2027-03-10",
    "tz": "Europe/Berlin",
    "brandLogo": true,
    "showSpeakers": true,
    "showRooms": true,
    "clockMode": "snapshot"
  }
}
```

Export `"ics"` for calendars, `"html"` for interactive pages, `"pptx"` for
slides, or `"mp4"` for lobby screens.

## 2. Via local CLI

```bash
lolly run agenda \
  --title="Engineering Summit" \
  --pageSize=a4-portrait \
  --layout=overview \
  --brandLogo=true \
  --export=pdf \
  --output=programme.pdf
```

## 3. URL-only / small-model recipe

Editable link using declared aliases (`ly` for `layout`):

`/t/agenda?title=Engineering+Summit&pageSize=a4-portrait&ly=overview&brandLogo=true`

Pass large session tables via MCP `lolly_render` or CLI instead of query strings.

## 4. Verification checklist

1. Read `warnings` for truncated titles, overlapping room times, or timezone mismatches.
2. Verify `eventDay` and `tz` match the venue.
3. Inspect each page/screen for legibility at the chosen `distance` (`desk`, `room`, `hall`).
