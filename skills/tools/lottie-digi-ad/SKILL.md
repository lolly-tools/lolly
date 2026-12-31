---
name: lolly-lottie-digi-ad
description: Build multi-scene animated digital ads with per-scene Lottie motion assets across standard social and display banner sizes using Lottie Ad (lottie-digi-ad).
---

# Lottie Ad (lottie-digi-ad)

Use `lottie-digi-ad` to stack up to `12` sequential ad scenes, each pairing
copy and contrasting colours with an optional Lottie animation asset, in `10`
standard social and display banner sizes.

Choose a sibling tool when the job differs:

- `digi-ad` (where installed) handles multi-scene animated ads built from
  static images instead of Lottie motion JSON files.
- `logo-motion` animates a single logo reveal, end card, partnership lockup,
  or app icon.
- `card` builds one static social or banner graphic without scene timelines.

Read [the lottie-digi-ad workflow](skill/workflow.md) for format caveats
(`webp-anim` / `svg-anim` freeze), duration caps, and MCP/CLI/URL examples.
Read [the actual input definitions](reference/inputs.json) for choices and
defaults.

## Key rules

- Pick `size` from `sq` (`1080x1080`), `portrait` (`1080x1350`), `story`
  (`1080x1920`), `landscape` (`1200x628`), `mrec` (`300x250`), `halfpage`
  (`300x600`), `skyscraper` (`160x600`), `billboard` (`970x250`),
  `leaderboard` (`728x90`), or `mobile` (`320x50`).
- Put scenes in `scenes` (capped at `12`; extra scenes are dropped with a
  warning). The final scene acts as the resting end card when `animated: false`
  or during still exports.
- Export `mp4`, `webm`, `gif`, or `apng` for animated scene playback. In
  `hooks.js`, `ANIMATED_FORMATS` omits `webp-anim` and `svg-anim`, so
  `beforeExport` freezes those two formats on the final scene.
- Respect duration ceilings: `gif` and `apng` cap at `16 s`; `mp4` and `webm`
  cap at `24 s` (and `Math.floor(595 / fps)`).
- Use the browser tier when rendering Lottie scenes: the template emits empty
  `<div data-lottie-src="...">` containers that the shell's Lottie mounter
  populates.
