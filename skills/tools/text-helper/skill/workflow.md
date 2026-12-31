# Text workflow

`text-helper` (`2.0.0`, `privacy: "on-device"`, `isolate: true`,
`requires: ["textTools"]`, `render.export: false`, `render.urlSync: false`,
`render.sidebar: false`) routes every action through `host.textTools.run()` in
web, desktop and CLI shells.

## 1. Via MCP (`lolly_render`)

`text-helper` declares **no** `type: "file"` input (its `source` input is a
`longtext` JSON metadata string), so `lolly_transform` cannot target a file
upload slot on this tool. `lolly_render` (`format: "html"`) renders only the
minimal template output (`<pre>{{resultText}}</pre>` plus notes), not the full
interactive web workspace or raw `exportFile` bytes:

```json
{
  "toolId": "text-helper",
  "format": "html",
  "inputs": {
    "body": "{\"b\":1,\"a\":2}",
    "operation": "json",
    "settings": "{\"style\":\"pretty\"}"
  }
}
```

Use the local CLI or the Lolly web/desktop app for full `exportFile` output,
character browsing, log filtering and XML/XSD or document-editing workflows.
Never send private logs, secrets or JWTs to a hosted MCP server.

## 2. Via local CLI

No input id in `text-helper` collides with `RESERVED` CLI flags. Pass input
text via `--body=` (not `--source=`, which holds source-identity JSON) and
operation options as valid JSON via `--settings=`:

```bash
# Format JSON compactly (hooks default settings to "{}"):
lolly text-helper --body='{ "a": 1, "b": 2 }' --operation=json --settings='{"style":"compact"}' --output=./out.html

# Convert JSON to YAML:
lolly text-helper --body='{"name":"demo","port":8080}' --operation=structured --settings='{"from":"json","to":"yaml"}'

# Generate 5 UUIDs:
lolly text-helper --operation=uuid --settings='{"count":5}'

# Decode a sample JWT (never verifies signature):
lolly text-helper --body='<header.payload.signature>' --operation=jwt
```

`exportFile` emits UTF-8 text named `text.<resultFormat>` (for example
`text.json`, `text.yaml`, `text.md`, `text.tsv`, `text.xml`, `text.txt`).

## 3. URL-only / small-model recipe

`render.urlSync` is `false` and `render.sidebar` is `false`, so URL query
parameters are **not** synced for `body`, `operation` or workspace tabs. Direct
the user to open `/t/text-helper` locally (or open a supported file via
`openWith`: `txt`, `md`, `markdown`, `csv`, `tsv`, `json`, `jsonl`, `html`,
`css`, `js`, `ts`, `xml`, `yaml`, `yml`, `py`, `sh`, `sql`).

## 4. Gotchas and verification checklist

1. **Exact operation IDs (`TEXT_OPERATIONS` + `identity`):**
   - **Edit:** `identity`, `upper`, `lower`, `title`, `sentence`, `kebab`,
     `snake`, `pascal`, `camel`, `trim`, `blank`, `dedupe`, `sort` (`order`:
     `ascending` | `descending`), `endings` (`style`: `LF` | `CRLF`),
     `normalize` (`form`: `NFC` | `NFD` | `NFKC` | `NFKD`), `replace` (`find`,
     `replacement`), `clean`, `restore` (`map` JSON string).
   - **Inspect:** `reword-rules`, `inspect`, `redact` (`literals`, one per
     line), `logs` (`query`, `match`: `contains` | `exact`, `severity`: `all` |
     `important` | `error` | `warning` | `info` | `debug` | `unclassified`,
     `source`, `from`, `until`), `regex` (`pattern`, `flags` default `gu`,
     `mode`: `matches` | `replace`, `replacement`), `diff` (`after`,
     `granularity`: `line` | `word`), `schema` (`schema` JSON string), `jwt`,
     `hash` (`algorithm`: `SHA-256` | `SHA-384` | `SHA-512` | `SHA-1`,
     `expected`), `helm` (`mode`: `values` | `lint`), `xml` (`mode`: `validate`
     | `format`, `schema`).
   - **Convert:** `json` (`style`: `pretty` | `compact`), `yaml`, `structured`
     (`from` / `to`: `json` | `yaml` | `toml`), `format` (`language`:
     `javascript` | `typescript` | `css` | `html` | `markdown` | `sql`, `style`:
     `pretty` | `compact` for JS/CSS), `base64-encode` (`alphabet`: `standard`
     | `url-safe`), `base64-decode`, `url-encode`, `url-decode`, `html-escape`,
     `html-unescape`, `table` (`format`: `markdown` | `tsv` | `html`), `rot13`,
     `qwerty` (`direction`: `encode` | `decode`), `emoji-cipher` (`direction`:
     `encode` | `decode`), `timestamp` (`unit`: `seconds` | `milliseconds`).
   - **Generate:** `ascii` (`style`: `compact` | `block` | `slant`, `ink`
     default `#`, `spacing` `0..8`, `width` `0..500`, `align`: `left` | `center`
     | `right`), `lorem` (`paragraphs` `1..100`), `uuid` (`count` `1..1000`),
     `random` (`length` `1..10000`, `alphabet` `1..256` unique chars).
2. **`settings` must be valid JSON:** `hooks.js` calls
   `JSON.parse(input.settings || '{}')` directly; malformed JSON fails the hook.
   Unknown `operation` values throw `Unknown text action: <operation>`.
3. **Key operation limits:** `body` max is `4` MiB UTF-8; `regex` caps reported
   matches at `10,000`; `logs` bounds parsed events at `50,000` (time filters
   omit lines missing a complete date and timestamp); `xml` requires shell
   `env.xml` (1 MiB XML, 256 KiB XSD, no external DTDs/schemas); `schema` uses
   Ajv draft-07 (`validateFormats: false`, no remote schema loading);
   `html-unescape` decodes numeric references plus `amp`, `lt`, `gt`, `quot`,
   `apos` and `nbsp` only.
4. **Structured conversions & Helm:** JSON/YAML/TOML conversions refuse
   unsupported nulls, cycles and unsafe numbers, and comments/anchors may not
   survive. `helm` is static text inspection only (no Go template evaluation).
5. **Security & privacy caveats:** `jwt` decodes without verifying signatures
   or claims. `redact` replaces detected values with `[PRIVATE_n]` aliases,
   while `details.aliases` holds the original private values. `emoji-cipher`
   drops case and is not encryption. `ascii` renders uppercase letters only.
6. **Verify before delivery:** read `resultNotes` for limitations/warnings,
   check line endings and whitespace on code/ASCII outputs, verify checksum
   match lines on `hash`, and confirm no private alias map is shared outward.
