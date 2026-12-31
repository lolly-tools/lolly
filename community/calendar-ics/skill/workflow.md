# Calendar workflow

## 1. Via MCP (`lolly_render`)

```json
{
  "toolId": "calendar-ics",
  "format": "ics",
  "inputs": {
    "eventName": "Platform Architecture Review",
    "meetingTime": "2027-01-14T10:00",
    "meetingEndTime": "2027-01-14T11:00",
    "city": "Nuremberg / Video call",
    "url": "https://example.org/review",
    "reminder": "15",
    "description": "Review OCI registry runbook and release plan."
  }
}
```

Use `"format": "pdf"` or `"format": "png"` for the companion schedule graphic.

## 2. Via local CLI

```bash
lolly run calendar-ics \
  --eventName="Release Kickoff" \
  --meetingTime="2027-01-14T10:00" \
  --meetingEndTime="2027-01-14T11:00" \
  --export=ics \
  --output=kickoff.ics
```

## 3. URL-only / small-model recipe

Editable link:

`/t/calendar-ics?eventName=Release+Kickoff&meetingTime=2027-01-14T10%3A00&meetingEndTime=2027-01-14T11%3A00&view=list`

Do not place private meeting links or attendee lists in public URLs.

## 4. Verification checklist

1. Read `warnings` and confirm `SUMMARY`, `DTSTART`, `DTEND`, and `LOCATION` inside the `.ics`.
2. Double-check `allDay` versus timed events so dates never shift a day.
3. For month views, confirm `month` matches the intended `YYYY-MM`.
