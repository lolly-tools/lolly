# The sequence editor

**Sequence** is the timeline under Lolly Design's canvas. Use Sequence to put clips in order, trim them, cross-fade between them, set the sound and export the whole piece or one part.

The bar above the tracks has the everyday controls: **Add** for media, text and recordings, **Edit** for the selected clips, **Track height**, **Fit to view** and **Always on**. **More tools** holds the rest in three groups: **Edit clips** (split, captions and +Keyframe), **View and timing** (snapping, onion skin and zoom) and **Help** (the **Quick video guide** and the keyboard shortcuts).

![The timeline, tool bar first: Add, Add media, Text, Record, Edit, Track height, Fit to view, Always on and More tools, over the ruler, an audio lane, the overlay lane and the magnetic sequence row](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A252px!important%7D&cropSelector=.tl-panel&format=svg&walker=1&tolerance=0.03&dark=1&filename=seq-studio-timeline)

Everything runs on your device, and the exported file contains what plays in the timeline. Long sequences scroll both ways inside the tracks panel: use a trackpad or wheel, drag an empty track area on touch, or focus the tracks and use the arrow and Page keys. On a half-folded foldable on a desk, the preview sits above the fold and the timeline below. [Timeline (Sequence)](/info/design.html#timeline-sequence) in the Lolly Design guide gives a short tour.

<!--i:eti-film-->
## Your first edit

::: steps
- <!--i:eti-grid--> **Arrange** Drag clips to change their order. **Add** brings in media, a title or a recording.
- <!--i:eti-crop--> **[Trim](#trimming)** Drag either end of a clip to change its length.
- <!--i:eti-scissors--> **[Split](#splitting-a-clip)** Park the playhead inside a clip and press `S`.
- <!--i:eti-blend--> **[Cross-fade](#crossfades-you-can-see-and-drag)** Pull a seam to the right to turn a cut into a crossfade.
- <!--i:eti-download--> **Export** Choose MP4 or WebM in Export, or [mark a range](#markers-ranges-and-frame-rate) first.
:::

Each of these is one undo step. For a recording, **Add** offers **Record a video**, **Record screen**, **Record a voiceover** and **Script a voiceover**.

<!--i:eti-scissors-->
## Splitting a clip

**Split clip** cuts one clip into two at the playhead. Open **More tools** and choose it, press `S`, or use the clip's right-click menu.

The button label says what it will cut: *Split clip* when the playhead is inside one, *Split 3 clips* when a selection spans the playhead, and *Split at playhead*, greyed out, when there is nothing to cut.

![More tools showing Split clip when the playhead is inside a clip](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1100&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D%5Bdata-tip%5D%3A%3Aafter%7Bbottom%3Aauto%21important%3Btop%3Acalc%28100%25%20%2B%208px%29%21important%7D%5Bdata-tip%5D%3A%3Abefore%7Bbottom%3Aauto%21important%3Btop%3Acalc%28100%25%20%2B%203px%29%21important%3Bborder-top-color%3Atransparent%21important%3Bborder-bottom-color%3Ahsl%28var%28--foreground%29%29%21important%7D&drive=click%3A.tl-ruler%7Cat%3D0.42%2C0.5%3Bpress%3AEnter%7Con%3D.tl-mobile-tools%3Bhover%3A.tl-split&cropSelector=.tl-tool-menu&format=svg&walker=1&dark=1&filename=seq-split-blade)

Lolly picks what to cut in this order:

1. every **selected** clip the playhead is inside, so a multi-selection cuts in one press;
2. failing that, the **sequence clip under the playhead**, with no selection needed;
3. failing that, nothing is written and the panel explains why.

`Shift+S`, or Shift-clicking the blade, cuts every timed clip the playhead is inside, on every lane, ignoring the selection. That cut is one undo step. Cuts snap to clip edges and whole seconds, so a second press at the same spot does nothing.

### Through edits, and Join

A cut you have not acted on yet is a **through edit**: the two halves still run continuously, and the sequence plays as if there were no cut. A hairline marks those seams, so you can tell them from cuts that are decisions.

![A through edit: the two halves of a fresh cut still run continuously, and the seam is marked with a hairline rather than looking like every other edit](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1100&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&drive=click%3A.tl-ruler%7Cat%3D0.42%2C0.5%3Bpress%3AEnter%7Con%3D.tl-mobile-tools%3Bclick%3A.tl-split%3Bhover%3A.tl-ruler%7Cat%3D0.01%2C0.5&cropSelector=.tl-panel&format=svg&walker=1&dark=1&filename=seq-through-edit)

Click the seam and the transition dialog offers **Join clips** beside Cut and Crossfade. Join is also in a clip's right-click menu and the timeline's **Edit** menu, and works from either side. The two halves become one clip again, with the second half's ending restored. A seam whose sides were trimmed apart, sped up differently or given a transition offers no Join.

![The transition dialog opened from a seam: Cut, Crossfade, a length and Join clips - offered only where the two sides are still continuous](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&drive=click%3A.tl-ruler%7Cat%3D0.42%2C0.5%3Bpress%3AEnter%7Con%3D.tl-mobile-tools%3Bclick%3A.tl-split%3Bclick%3A.tl-seam.is-through&cropSelector=.tl-junction-modal&format=svg&walker=1&dark=1&filename=seq-junction-dialog)

<!--i:eti-crop-->
## Trimming

Drag either end of a clip to trim the clip. The grip is a narrow bar with a wider hit area, at least 24 pixels for a finger or a pen. A clip too narrow for two grips offers neither, and its tooltip says to zoom in or use the inspector.

While you drag:

- a **readout** at the dragged end shows the new length and the signed change (`4.2s  +0.6s`);
- a **ghost extent** shows how much source is still reachable past the edge;
- the edge shows a **limit** state when you ask for more than the file has;
- on the sequence row, downstream clips move as you drag to show the ripple;
- hold **Alt** to override snapping.

Nothing is written until you let go.

![A trim in flight: the dragged edge lit, a readout showing the clip’s new length and the signed change and a ghost extent showing how much source is still reachable past the edge](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1100&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D&drive=drag%3A.tl-clip-seq%7Cdx%3D90%7Cat%3D0.99%2C0.15%7Chold&cropSelector=.tl-panel&format=svg&walker=1&dark=1&filename=seq-trim-drag)

Every trim also works from the keyboard:

| Key | What it does |
| --- | --- |
| `[` / `]` | Aim at the in edge or the out edge of the selected clip |
| `,` / `.` | Nudge that edge one frame earlier or later (hold Shift for ten) |
| `E` | Pull that edge to the playhead |
| `Esc` | Let the edge go (then a live recording, then close the panel) |

![Trimming from the keyboard: the in edge of the selected clip is aimed and has been nudged two frames earlier](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1100&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D&drive=click%3A.tl-clip-seq%7Cat%3D0.5%2C0.15%3Bpress%3ABracketLeft%3Bpress%3AComma%3Bpress%3AComma&cropSelector=.tl-panel&format=svg&walker=1&dark=1&filename=seq-trim-keyboard)

<!--i:eti-blend-->
## Crossfades you can see and drag

A crossfade is drawn as a band that starts at the cut and lies over the head of the next clip, as wide as the crossfade is long. The first clip plays unchanged up to the cut, then fades out across the band while the next fades in. The two sounds cross at equal power, so the level does not drop. Preview and export follow the same rule.

Drag the grip at the band's right end to change the length, in steps of one project frame, up to the length of the next clip. A badge shows the length as you drag. Drag the grip back to the cut to make a plain cut, or pull a plain seam to the right to make a crossfade. Escape cancels a drag. Click the seam to open the dialog and type the length.

::: warning A hatched band exports as a frozen frame
If the first clip runs out of footage before the crossfade ends, that part of the band is hatched. The export holds the clip's last frame there and never invents picture. If you do not want a frozen frame, shorten the clip or the crossfade.
:::

A clip that animates in or out on its own carries a wedge at its head or tail, as wide as that animation. Hover the clip and drag the grip on the wedge's inner end to lengthen or shorten the animation, up to half the clip. A seam between a clip that fades out and one that rises in is not a crossfade. Choosing Cut or Crossfade there replaces the two clips' own transitions, and the dialog says so.

Undo follows what you did, not the clock: one drag is one step, and adding, deleting, pasting or splitting a clip is always its own step. A pasted main-row clip goes in after the clip under the playhead. A pasted overlay starts at the playhead.

<!--i:eti-volume-->
## Sound

Select a clip with audio, an audio box or a video's soundtrack, and the inspector shows a sound strip. Pressing a level control opens a tall fader over the timeline, and you can type a value in the number beside each.

- **Volume** (0 to 200%). Above 100% boosts the exported file. The preview plays at 100%, and the control says so. The diamond keys the level at the playhead with the same keyframes as motion, so a split or trim keeps the volume curve. The bolt **normalizes** the clip to -16 LUFS.
- **Pan** (-100 to 100), equal-power in preview and file.
- **Under other audio.** A music bed set under speech drops wherever the other clips make sound, measured from their audio, and comes back up in the gaps.
- **Effect.** Fourteen presets, from **Voice cleanup** (an on-device model that removes background noise) through tone shapes, reverb spaces and a telephone. A preset writes all its settings into the clip, so a later re-tune never changes a link you already shared. The sliders button opens the **EQ**: Low, Mid and High as dB faders.
- **Pitch** (semitones, an octave each way, voices kept natural). A speed-changed clip also gets **Preserve pitch**, on by default, so slow motion stays in key.

![The sound strip on a selected audio clip: icon-labelled Volume with its keying diamond and Normalize, Pan, the ducking select, the Effect rack with its EQ door and Pitch - and the waveform tinted where it will play hot](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fbx%3Dt1%252Ctext%252C200%252C140%252C1500%252C220%252C0%252Crect%252C16%252C%252C100%252C%252Ccontain%252Cnormal%252CVoiceover%252520session%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252Cseq%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1%252C%252Cfalse%252C%252C60%252C%252C%252C1%257Ea1%252Caudio%252C200%252C500%252C400%252C80%252C0%252Crect%252C16%252C%252C100%252Czzfxm%25253A7%25253Alofi%252Ccontain%252Cnormal%252C%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252C%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1.3%252C%252Cfalse%252C%252C60%252C%252C%252C1%26_sel%3Da1&width=1800&height=720&dpi=180&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&cropSelector=.tl-panel&format=png&dark=1&filename=seq-sound-strip)

![The EQ door open over the timeline: Low, Mid and High as vertical dB faders with live readouts, editing the effect chain directly](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fbx%3Dt1%252Ctext%252C200%252C140%252C1500%252C220%252C0%252Crect%252C16%252C%252C100%252C%252Ccontain%252Cnormal%252CVoiceover%252520session%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252Cseq%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1%252C%252Cfalse%252C%252C60%252C%252C%252C1%257Ea1%252Caudio%252C200%252C500%252C400%252C80%252C0%252Crect%252C16%252C%252C100%252Czzfxm%25253A7%25253Alofi%252Ccontain%252Cnormal%252C%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252C%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1.3%252C%252Cfalse%252C%252C60%252C%252C%252C1%26_sel%3Da1&width=1440&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D.fc-toolbar-dock%7Bdisplay%3Anone%21important%7D&drive=click%3Abutton%3Ahas-text%28%22Inspector%22%29%3Bclick%3A.tl-eq-btn%3Bwait%3A600&cropSelector=.tl-eq-popover&format=svg&walker=1&dark=1&filename=seq-sound-eq)

One envelope drives the preview and the export mix, so the file sounds like the timeline. Audio preview keeps a bounded temporary cache of decoded sound on your device, released when the timeline closes. An abandoned cache expires after a day. On the waveform, a stretch within 1 dB of full scale is tinted amber, and a stretch over full scale is red. A true-peak limiter has every export to -1 dBTP. The export bar's **Loudness** select adds a platform target: Off by default, or -14 LUFS (streaming), -16 (podcast) or -23 (broadcast).

### Detach audio

**Detach audio** moves a video clip's sound onto its own overlay lane, where you can trim, move and mix the sound separately. It is in the clip's right-click menu, the timeline's **Edit** menu and on `Shift+D`. The two halves stay linked:

- the picture is muted and carries a chain mark saying where its sound went, and the sound carries the same mark back;
- selecting either selects both, so they move together; Alt-click selects only the one you clicked;
- **Re-attach audio**, from either side, puts the sound back and un-mutes the picture.

The link holds through a split: both halves of a split picture still point at the sound. A video clip's menu also offers **Remove background…**. It makes a transparent cut-out of the clip on your device with the same methods as [Assets](/info/using.html#assets-your-library), and saves the cut-out as its own asset.

![A clip’s right-click menu. This clip is a card, so it offers Split at playhead, Make always on and Delete - Detach audio is absent because there is no sound to detach](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&drive=click%3A.tl-clip-seq%7Cright%7Cat%3D0.5%2C0.15&cropSelector=.tl-ctx-menu&format=svg&walker=1&dark=1&filename=seq-clip-menu)

### Subtitles and the transcript

A clip with speech offers two on-device actions in its right-click menu, and **Generate editable captions** is under More tools:

- **Generate subtitles** listens to the clip and writes timed caption boxes. The first run downloads the speech model once and shows its size.
- **Edit transcript** opens the transcript as flowing text: click a word to move the playhead there, or select and cut a sentence. A clip with no transcript gets one in the background first, and the editor opens when the transcript is ready.

## Preview staggered starts

Select two or more timed clips outside the main sequence row, then choose **Edit → Offset starts by…**. Set the gap and choose **Forward**, **Reverse**, **Centre outward** or **Random**. Forward, reverse and centre orders use the clips' current timing, with ties in layer order. Random is repeatable for that selection, including after you apply the timing.

The list shows each clip's proposed start. **Preview start order** highlights the starts without editing the document. With reduced motion enabled, the list remains still. **Offset starts by** applies the order and gap in one Undo step, anchored at the earliest selected start; clip lengths stay unchanged.

## Loop a preview

Use the **Loop** button beside Play to choose **Loop selected clips** or **Loop in/out range**, then press Play. A selection loops from its earliest start to its latest end, including gaps between clips. The range option uses the project's in and out points. Selection or range changes update the loop; clearing the selection or range turns that mode off.

Playback returns to the loop start with audio and video following the playhead. **Loop off** restores ordinary playback. Closing the timeline also turns looping off. Looping is a preview preference and does not change the document, export range or exported duration.

<!--i:eti-pin-->
## Markers, ranges and frame rate

**Project frame rate** sets the editing grid and the default movie export rate: 24, 25, 30, 50 or 60 fps (existing documents use 30). Frame steps, splits, trims and transition handles follow that grid. An export **Frame rate** or the `fps` link parameter overrides the file's rate. Changing the project rate leaves clip times in place. A video clip's Timing controls show its source rate. VFR means the source uses variable frame spacing.

Press **M** to add a marker at the playhead, or **Shift+M** to add one with a label. Click a marker on the ruler to edit its label, colour and type: Marker, Chapter, Range or Note. **Ctrl+Left** and **Ctrl+Right** visit the previous and next marker. Markers and in and out points are snap targets, saved with the document and its link, and never extend the duration. The **Markers** menu exports chapters as a WebVTT sidecar, timed from the start of the sequence.

To export part of a sequence:

::: timeline
- <!--i:clock--> Press **I** at the start of the part you want.
- <!--i:clock--> Press **O** at its end. The ruler highlights the range and the export bar shows its times.
- <!--i:search--> Choose **Markers > Preview mix** to render the range with picture and sound, including effects the live preview cannot show. The preview is at most 960 pixels wide. The export uses the output size you chose.
- <!--i:download--> Export. Movie and audio files contain only that interval, with motion and sound in their original positions.
:::

Points past the end are clamped. An empty or reversed range exports the whole sequence. **Markers > Clear range** restores the whole sequence. Closing Preview mix cancels an unfinished render.

**J**, **K** and **L** shuttle backward, stop and shuttle forward. Repeating J or L steps through 1x, 2x and 4x, and changing direction returns to 1x. Shuttle scrubs silently, and Space plays with sound.

When a main-row clip is moved or resized, overlays that start within the clip follow its start. Deleting that clip moves those overlays to the start of the removed interval. Joining two pieces keeps the overlays inside. An overlay you move yourself keeps its position.

::: details Marker link format
Lolly Design appends `projectFps` and `sequenceMarks` to its inputs. `fps` stays an export parameter. The versioned marker value looks like `v1|m,1000,,888888,Intro|c,2000,,ffcc00,Chapter%201|i,1000|o,4000`. Each marker entry holds its kind (`m`, `c`, `r` or `n`), absolute milliseconds, an optional range end, a six-digit RGB colour and a URI-encoded label. In and out entries use `i` and `o`. Readers ignore malformed entries and unknown versions. Limits are 256 markers, 160 characters per label, one hour and 65,536 characters for the whole value.
:::

<!--i:eti-animation-->
## Lottie animations

Drop a `.lottie` package or Lottie `.json` file on the gallery and choose **Edit animation in Sequence**, or add one from the timeline's media picker. If a package holds several animations, choose one. The new artboard takes its dimensions and the clip its duration.

Each instance keeps its own animation choice. Trim, split, duplicate, change speed and animate position, scale, rotation or opacity with the usual controls. The original package stays intact in your library, and a `.lolly` document carries the source and your edits to another device.

Expand a clip with **+**, or choose **Animation layers**, to edit its internal layers: names, visibility, source in and out frames, transform values and keys, easing and static fill and stroke colours. The playhead previews the result. Internal edits apply to this clip only, and **Reset internal edits** restores the original.

Choose **dotLottie** in Export to download the edited sequence as one animation. It supports imported shape animations, nested compositions, embedded still images, solid native shapes, paths and outer transform keys. A native shape or path also keeps its keyed fill colour, stroke colour, stroke width, corner radius and path trim (see [Key one property at a time](/info/animating.html#key-one-property-at-a-time)). The project frame rate and in and out range apply.

Font-dependent text, expressions, 3D, masks, mattes, effects and themed appearance are not supported, nor are native text and video from the editor. An unsupported import or export lists the feature and is never silently replaced by a still. Use a movie export instead.

::: details What dotLottie keeps and refuses
Sources keep their original timing, including fractional frame rates. A new document uses a 30 fps editing grid when the source rate is outside the five project choices. Source keys keep their own frame times and easing. Existing spatial position keys can be edited, but a key cannot be inserted inside a curved spatial path. Animated fill and stroke properties are preserved. For nested time-remapped compositions, selecting a source key does not guess a timeline position. Scrub to preview.

Position axes can use different curves in a dotLottie export. Anchor and scale axes must use matching curves; otherwise use a movie export.

A curved motion path (see [Edit the motion path](/info/animating.html#edit-the-motion-path)) is written as one position with native path tangents. A curved stretch whose curve overshoots is written one key per frame, and a curved path whose keyframes set X without Y, or Y without X, is refused with the layer's name.

A keyframe eased by a spring is written as one value per frame across its segment, because Lottie has no springs. The values match what the preview plays. A keyframe that follows a design-system curve or spring is written with the curve the token has at export time. Keyed stroke width and path trim keep their curves. A keyed colour is written as one value per frame, because a Lottie player blends colours differently from Lolly's OKLab blend. Every frame of the file still carries Lolly's colour. A path trim reaches the stroke only, as on the canvas. dotLottie refuses colour keys on a shape with no fill or stroke, appearance keys on an image or a Lottie clip, and a trimmed box whose stroke width or corner radius is animated. A nested composition reused within one clip stays shared within that clip, and duplicated clips can diverge.

Packages can be up to 64 MiB, and clips must last at least 0.1 seconds. Required credits travel inside the exported package as readable files. dotLottie exports do not carry signed Content Credentials.
:::

<!--i:eti-repeat-->
## Premiere XML exchange

To bring a Premiere edit in, export it as Final Cut Pro 7 XML (`xmeml`) and open it with **Import a design** in Lolly Design, using **Replace the board**. Select the media files or keep placeholders. The clips open in Sequence. The reader keeps rational rates, source references, tracks and frame counts, and reports clock conversions, missing media and unsupported effects or transitions. A Lolly ZIP with `sequence.xml` and a `Media` folder opens the same way.

To send an edit to Premiere, export **Premiere XML + media**: a ZIP of timed, unprocessed clips, the original media and a report. Unzip it, import `sequence.xml` in Premiere and relink the media. Check the timing of media whose rate differs from the project rate. Native `.prproj` files are not supported.

::: warning Placement, fitting and effects do not transfer
Render generated layers first, or export finished video.
:::

The CLI reports an XML timeline's frame counts and mapped inputs without opening the app:

```sh
lolly adobe timeline sequence.xml
```

<!--i:eti-folder-plus-->
## EDL, OpenTimelineIO and FCPXML exchange

Sequence also opens three more timeline formats with **Import a design** and **Replace the board**. Lolly reads each one by its content, not its file name.

| Format | Typical source | What comes across |
|---|---|---|
| **CMX 3600 EDL** (`.edl`) | Resolve, Premiere, Avid, Final Cut | Cuts, gaps, source In and Out, drop-frame and non-drop timecode, video and audio channels, clip names and source file comments |
| **OpenTimelineIO** (`.otio`) | Resolve, Premiere and Avid adapters, pipeline tools | Video and audio tracks, clips, gaps, source ranges, rates and start time |
| **FCPXML 1.8 to 1.11** (`.fcpxml`) | Final Cut Pro, Resolve | The primary storyline, connected clips on their lanes, gaps, source ranges, rational rates and drop-frame timecode |

All three open like a Premiere XML timeline: clips are on the sequence clock with their In and Out points, gaps stay empty, and media is relinked from the files you select or shown as labelled placeholders. A timeline that mixes rates, such as 23.976 media on a 24 fps edit, keeps each clip's own rate. Positions are rounded to whole timeline frames. Drop-frame timecode at 29.97 and 59.94 is counted as broadcast tools count drop-frame, so a clip is on the frame the source app showed.

An EDL holds no frame rate. Lolly assumes 29.97 for a drop-frame list and 24 for any other, and the import report says so. From the command line, pass the real rate:

```sh
lolly adobe timeline cuts.edl --rate=25
```

Nothing is dropped silently. The import report lists every feature Lolly does not apply, with a count when it repeats:

- transitions (dissolves, wipes and keys), which import as cuts;
- speed changes and retiming, where the clip plays at normal speed;
- effects, colour decisions, transform and crop adjustments;
- markers and locators;
- compound clips, nested stacks, multicam clips, titles and generators.

These formats are import only. To send an edit out, use [Premiere XML + media](#premiere-xml-exchange). A `.fcpxmld` bundle is not read. Export a plain `.fcpxml` instead. Files can hold up to 10,000 clips and 128 tracks, and the XML formats are limited to 8 MB.

<!--i:eti-eye-->
## How selection follows the playhead

A timed canvas shows one instant. Three rules keep editing predictable:

- **Moving the playhead never changes what is selected.** A value typed into a panel always reaches the clip you picked.
- **Selecting in the timeline moves the playhead** inside that clip, so the clip is on screen. The playhead never moves while playing, for an Always on box or when the playhead is already inside the clip.
- **An off-playhead selection is flagged.** If you select a clip and scrub away, the canvas removes the outline and handles and shows a banner with **Go to it**, which seeks to the clip's start. The banner stays away during playback, where scenes coming and going is expected. The banner is hidden during playback. While the selection is off-playhead, keys that would change the design are refused. Escape, Tab and Select all still work.

The timeline's own inspector (Length, Trim in, Speed, the two transitions and Mute) and the tool sidebar edit the selected clip wherever the playhead is. They are the precise and accessible route.

![A clip selected in the sequence row: the playhead has stepped inside it, the canvas shows that scene with its selection outline and handles, and the timeline inspector fills with the clip’s Length, Trim in, Speed and transitions](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D%23tool-stage%7Bbackground-image%3Anone%21important%7D&drive=click%3A.tool-canvas%7Cat%3D0.5%2C0.5%3Bclick%3A.tl-ruler%7Cat%3D0.62%2C0.5&walker=1&format=svg&dark=1&filename=seq-rule-selection)

Clips not live at the playhead are not painted, so a click falls through them to the topmost visible box underneath.

![The canvas at one instant: only the clip live at the playhead is painted, so a click hits it or falls through to whatever is underneath](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D%23tool-stage%7Bbackground-image%3Anone%21important%7D&drive=wait%3A600&cropBottom=0.35&walker=1&format=svg&dark=1&filename=seq-click-live-scene)

<!--i:eti-layers-->
## Onion skin

**Onion skin** shows neighbouring clips as ghosts over the live one. It is off by default, and your choice is remembered on this device.

- Open **More tools** and choose **Onion skin**, or press `Shift+O`.
- Long-press the button, right-click it or press `Alt+Shift+O` for options: the mode, the strength and up to two clips before and after.

![The onion skin options popover: the mode, how many scenes to ghost before and after and the strength](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D.fc-toolbar-dock%7Bdisplay%3Anone%21important%7D&drive=press%3AEnter%7Con%3D.tl-mobile-tools%3Bclick%3A.tl-onion%3Bpress%3AAlt%2BShift%2BO%7Con%3D.tl-clip&cropSelector=.tl-onion-pop&format=svg&walker=1&dark=1&filename=seq-onion-options)

- **Outlines**, the default, draws each neighbour's boxes as plain rectangles, which stay readable over an opaque scene. **Filled** adds each ghost's own colour and picture.
- Past clips are warm and future clips cool blue. Each ghost also carries a `-1` or `+2` chip, so direction never depends on colour alone. With **Hide colourful previews** on (see [Inclusive Design](/info/inclusive-design.html)), Filled falls back to Outlines.

![Onion skin on: the neighbouring scenes drawn as ghosts over the live one, each carrying a small -1 or +1 chip saying how far away in the sequence it is](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D%23tool-stage%7Bbackground-image%3Anone%21important%7D.fc-toolbar-dock%7Bdisplay%3Anone%21important%7D&drive=click%3A.tl-mobile-tools%3Bclick%3A.tl-onion%3Bhover%3A.tl-ruler%7Cat%3D0.01%2C0.5&cropBottom=0.35&format=svg&walker=1&chrome=1&dark=1&filename=seq-onion-ghosts)

Ghosts are drawn outside the exported canvas and stripped before any format is written, so an export with onion skin on is byte for byte the same as one without.

<!--i:eti-keyboard-->
## Keyboard shortcuts

Every timeline shortcut is a bare letter or punctuation key, because editor chords such as `Ctrl/Cmd+B` collide with browser bindings that a web page cannot reliably take over. To see every key and what it does, press `?` with the timeline focused, or open **More tools** and choose **Keyboard shortcuts**. Escape closes the sheet and returns focus.

![The shortcut sheet, printed in the app: every key the timeline binds with what it does, generated from the same list the key handler is written against](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&drive=press%3AEnter%7Con%3D.tl-mobile-tools%3Bclick%3A.tl-keys&cropSelector=.tl-keys-modal&format=svg&walker=1&dark=1&filename=seq-shortcut-sheet)

<!--i:eti-sun-->
## Wide colour and HDR

Sequence follows the Lolly Design document's **Colour** setting, so a Wide colour / HDR document keeps its float pixels and 10-bit video through the timeline. Turn on HDR output for a 10-bit PQ movie, or export an SDR copy from the same document. See [Wide colour and HDR editing](/info/hdr-editing.html).
