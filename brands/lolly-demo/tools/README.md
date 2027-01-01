# Lolly Demo tools

[Fauna Mascots](fauna-mascots/) is the demo pack's example of an editable
brand character. Pick a koala, quokka, wallaby, spotted quoll, black cat,
cavoodle, Australian white ibis or Tako the octopus, as a 2D drawing or in 3D. Drag an eye to look
around, drag the head, an arm or the tail to pose the animal, or use Fine
tuning. In 3D, drag the rest of the picture to turn the animal. Props and
clothes follow the active design system. The tool works offline.

Try a happy wave with "Welcome aboard!", change just the pose to Thumbs up,
then change just the words to "Thank you!". Save each step as SVG to compare.

## Gallery artwork

Try **Tako in ink** in Filter. The dots take their hue from the primary
colour of the active design system. **Tako TV** shows the same pose in
pink scanlines.

The Wild Beats poster, avatar and Mic check recording start with 3D stills.
Each keeps a Fauna Mascots link so you can reopen the pose. The gallery
ships small previews in both themes so opening Tools does not have to
draw the 3D scenes.

To customise a community tool's starting points, give its folder a
`tool.json` containing only its `id` and `"extends": "community"`. The pack
inherits the complete community manifest. A file in `templates/` replaces
the matching template or adds a new one. A full overlay manifest still
replaces the base manifest in full.

After changing the first look, rebuild the demo catalog and run
`pnpm run build:gallery-covers --profile=lolly-demo`. Check the cover and
the design it opens at phone size.
