---
name: lolly-brief
description: Turn a short Markdown note into a branded one-page PDF, PNG, SVG or HTML brief using Lolly Brief (brief).
---

# Brief (brief)

Use `brief` for **one-page** executive memos, release summaries, and meeting
handouts authored straight from Markdown. If content needs multiple pages,
code blocks, tables, task lists, or a cover page, route to `doc-studio` instead.

Read [the brief workflow](skill/workflow.md) for Markdown structure,
MCP/CLI/URL examples and style pairings. Read
[the actual input definitions](reference/inputs.json) for choices and defaults.

## Key rules

- Put Markdown in `body`: a first line in `**bold**` or a `# Heading` becomes
  the title; parts separated by `·` become metadata below the title; each
  `- **Label:** text` point or `## Heading` + paragraph becomes a section.
- Pick `style` (`classic`, `executive`, `sanctuary`, `technical`, `poster`,
  `editorial`), `layout` (`auto`, `columns`, `stack`, `cards`), and
  `orientation` (`landscape`, `portrait`, `wide`).
- Keep `body` concise so one page breathes cleanly; adjust `density`
  (`auto`, `compact`, `comfortable`, `spacious`) instead of trimming meaning.
- Use `ground` (`tint`, `lead`, `ink`, `surface`) to stay aligned with the
  active design system colourway.
