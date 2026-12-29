# The sequence editor

Cut a video on the timeline in Lolly Design. Put clips in order, trim them, add sound and captions, then export an MP4 or WebM.

![Lolly Design with a green title card on the canvas and the timeline below, with its music track and clips](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.fc-toolbar%7Bopacity%3A1!important%7D&format=svg&walker=1&chrome=1&dark=1&filename=seq-studio-stage)

<!--i:eti-film-->
## Your first edit

::: steps
- <!--i:eti-file-plus--> **Add clips** Open [Lolly Design](/#/tool/design), press **Timeline**, then **Add**.
- <!--i:eti-grid--> **Arrange** Drag clips to change their order.
- <!--i:eti-crop--> **[Trim](#trimming)** Drag either end of a clip.
- <!--i:eti-blend--> **[Cross-fade](#crossfades-you-can-see-and-drag)** Pull the dot between two clips to the right.
- <!--i:eti-download--> **Export** Choose MP4 or WebM, for the whole video or [one part](#markers-ranges-and-frame-rate).
:::

Each edit is one undo step. Everything runs on your device.

<!--i:eti-file-plus-->
## Start from a video template

::: cards
- <!--i:eti-film--> **[Video](/#/tool/design?template=video)** A full picture, timed words and music.
- <!--i:eti-megaphone--> **[Launch teaser](/#/tool/design?template=launch-teaser)** Three timed lines, in wide, story or square.
- <!--i:eti-checklist--> **[Feature tour](/#/tool/design?template=feature-tour)** A title, three highlights and a sign-off.
- <!--i:eti-monitor--> **[YouTube screencast](/#/tool/design?template=screencast)** Record your screen, trim, then add captions.
:::

To record your own clip, press **Add** and choose **Record a video**, **Record screen**, **Record a voiceover** or **Script a voiceover**.

<!--i:eti-scissors-->
## Splitting a clip

Put the playhead inside a clip and press `S`, or choose **More tools**, then **Split clip**. `Shift+S` splits every clip under the playhead.

::: details Which clips a split cuts
A split cuts the selected clips under the playhead. If no selected clip is there, it cuts the clip in the main row. If there is nothing to cut, the button is grey and reads **Split at playhead**. Cuts snap to clip edges and whole seconds.
:::

::: details Join clips after a split
A fresh split plays as if there were no cut, and a thin line marks the place. To undo the split later, choose **Join clips** from the clip's right-click menu, the **Edit** menu or the dot between the two halves. **Join clips** goes away once you trim one side, change its speed or add a transition.
:::

<!--i:eti-crop-->
## Trimming

Drag either end of a clip. A label shows the new length and the change, and the clips after it move along. Hold **Alt** to turn snapping off.

![A clip being trimmed, with its new length and the change above the edge](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1100&height=760&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D&drive=drag%3A.tl-clip-seq%7Cdx%3D90%7Cat%3D0.99%2C0.15%7Chold&cropSelector=.tl-panel&format=svg&walker=1&dark=1&filename=seq-trim-drag)

The edge stops where the source file ends. If a clip is too narrow to drag, zoom in or type a **Length** in the panel above the tracks.

::: details Trim from the keyboard
- `[` or `]` selects the start or the end of the clip.
- `,` or `.` moves that edge one frame. Hold **Shift** for ten frames.
- `E` moves that edge to the playhead.
- `Esc` lets the edge go.

**Edit** also has **Trim start to playhead** and **Trim end to playhead**.
:::

::: details Remove the background from a clip
Choose **Remove background…** from a video clip's right-click menu. Lolly makes a transparent copy on your device and saves the copy as a new asset. The methods are the same as in [Assets](/info/using.html#assets-your-library).
:::

<!--i:eti-blend-->
## Crossfades you can see and drag

Pull the dot between two clips to the right. The first clip fades out while the next fades in, and the sound crosses at the same time. To remove the crossfade, drag back to the cut. To type a length, click the dot.

![The Transition between clips dialog, with Cut, Crossfade, a length and Join clips](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px!important%7D.fc-toolbar-dock%7Bdisplay%3Anone!important%7D&drive=click%3A.tl-ruler%7Cat%3D0.42%2C0.5%3Bpress%3AEnter%7Con%3D.tl-mobile-tools%3Bclick%3A.tl-split%3Bclick%3A.tl-seam.is-through&cropSelector=.tl-junction-modal&format=svg&walker=1&dark=1&filename=seq-junction-dialog)

::: warning A hatched band exports as a frozen frame
The first clip has no footage left there. The export holds the last frame. To avoid the freeze, shorten the clip or the crossfade.
:::

::: details Clips with their own entrance or exit
A clip that animates in or out has a wedge at that end. Drag the grip on the wedge to change the length, up to half the clip. Choosing **Cut** or **Crossfade** at that point replaces the animation of both clips.
:::

<!--i:eti-volume-->
## Sound

Select an audio clip, or a video with sound, to see its controls.

| Control | What it does |
|---|---|
| **Volume** | 0 to 200%, with a diamond for keyframes and a bolt to normalize |
| **Pan** | Moves the sound left or right |
| **Under other audio** | Lowers the music while someone speaks |
| **Effect** | Fourteen presets, such as **Voice cleanup** for background noise |
| **EQ** | Low, Mid and High |
| **Pitch** | Up or down by up to an octave |

For a podcast or a streaming service, choose **Loudness** in the export panel.

::: details Loudness, limits and preview sound
- Amber marks audio within 1 dB of full scale, and red marks audio over full scale. Volume above 100% applies in the export only. The export keeps true peaks at or below -1 dBTP.
- The bolt normalizes a clip to -16 LUFS. **Loudness** is off by default. Choose -14 LUFS for streaming, -16 for podcasts or -23 for broadcast.
- The effect on a video clip is applied in the exported file. The preview plays that clip untreated.
- Leave **Preserve pitch** on when you change a clip's speed.
- Splitting or trimming a clip keeps its volume keyframes.
- Preview audio stays on your device and is removed when the timeline closes, or after a day.
:::

::: details Detach audio
**Detach audio**, in the clip's right-click menu, the **Edit** menu or on `Shift+D`, moves the sound to its own track so you can trim and move it separately. The picture is muted, and a chain mark on both parts shows that they are linked. Selecting one selects both. Alt-click selects only one. **Re-attach audio** puts the sound back, and it still works after a split.
:::

### Subtitles and the transcript

Right-click a clip with speech. Both of these run on your device.

- **Generate subtitles**, or **Captions** under **More tools**, listens to the clip and writes timed caption boxes. The first run downloads the speech model once and shows its size.
- **Edit transcript** opens the transcript as flowing text. Click a word to move the playhead, or select a sentence and cut that part of the video.

<!--i:eti-pin-->
## Markers, ranges and frame rate

To export one part of the video:

::: timeline
- <!--i:clock--> Press `I` where the part starts.
- <!--i:clock--> Press `O` where the part ends.
- <!--i:download--> Export. **Markers > Clear range** brings the whole video back.
:::

Press `M` to add a marker at the playhead, or `Shift+M` to give the marker a label. **Markers > Export chapters** saves chapter markers as a WebVTT file.

::: details Preview mix, chapters and snapping
**Markers > Preview mix** renders the range with every effect and its sound, at most 960 pixels wide. The export uses the size you chose. An empty or reversed range exports the whole video.

Click a marker to change its label, colour and type: Marker, Chapter, Range or Note. **Ctrl+Left** and **Ctrl+Right** step through the markers. Clips snap to markers and to the in and out points. Markers are saved with the document and its link.
:::

::: details Project frame rate
**Project frame rate** is 24, 25, 30, 50 or 60 fps. It sets the steps for editing and the default rate for video exports. Existing documents use 30. The export's own **Frame rate**, or `fps` in a link, replaces that rate for one file. Changing the project rate does not move any clip. A video clip's Timing controls show the rate of the source, where VFR means a variable rate.
:::

::: details Marker link format
Lolly Design appends `projectFps` and `sequenceMarks` to its inputs. `fps` stays an export parameter. The versioned marker value looks like `v1|m,1000,,888888,Intro|c,2000,,ffcc00,Chapter%201|i,1000|o,4000`. Each marker entry holds its kind (`m`, `c`, `r` or `n`), absolute milliseconds, an optional range end, a six-digit RGB colour and a URI-encoded label. In and out entries use `i` and `o`. Readers ignore malformed entries and unknown versions. Limits are 256 markers, 160 characters per label, one hour and 65,536 characters for the whole value.
:::

<!--i:eti-eye-->
## Preview and playback

Press **Space** to play. **J**, **K** and **L** play backward, stop and play forward without sound, and a second press of J or L doubles the speed, up to 4x. **Loop**, beside Play, repeats the selected clips or the marked range.

**Onion skin** shows the clips before and after as ghosts over the current one. Press `Shift+O`, or choose **More tools**, then **Onion skin**.

![Onion skin on: the next clip appears as a ghost over the current one](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D%23tool-stage%7Bbackground-image%3Anone%21important%7D.fc-toolbar-dock%7Bdisplay%3Anone%21important%7D&drive=click%3A.tl-mobile-tools%3Bclick%3A.tl-onion%3Bhover%3A.tl-ruler%7Cat%3D0.01%2C0.5&cropBottom=0.35&format=svg&walker=1&chrome=1&dark=1&filename=seq-onion-ghosts)

::: details Onion skin options
Right-click the button, hold it down or press `Alt+Shift+O`. Choose **Outlines** or **Filled**, the strength and up to two clips on each side. Past clips are warm and later clips are cool blue, with a label such as `-1` or `+2`. **Hide colourful previews** (see [Inclusive Design](/info/inclusive-design.html)) changes Filled to Outlines. Ghosts never appear in an export. Your choice is stored on this device.
:::

::: details Loop a preview
Choose **Loop selected clips** or **Loop in/out range**, then press Play. A selection loops from its first start to its last end, with any gaps. **Loop off**, clearing the selection or closing the timeline stops the loop. Looping never changes the export.
:::

::: details Preview staggered starts
Select two or more clips outside the main row and choose **Edit → Offset starts by…**. Set the gap and an order: **Forward**, **Reverse**, **Centre outward** or **Random**. **Preview start order** highlights the starts without a change to the document. **Offset starts by** applies them in one undo step, from the earliest start. Clip lengths stay the same.
:::

::: details How selection follows the playhead
- Selecting a clip in the timeline moves the playhead inside that clip. Moving the playhead never changes the selection.
- If you scrub away from the selected clip, a banner with the button **Go to it** appears. While the clip is off screen, keys that change the design do nothing. The panel above the tracks and the sidebar still edit the selected clip.
- A click on the canvas selects only what is visible at that moment.
- When you move or resize a clip in the main row, overlays that start inside it move too. If you delete the clip, those overlays move to its start.
- A pasted clip goes after the clip under the playhead. A pasted overlay starts at the playhead.
:::

<!--i:eti-animation-->
## Lottie animations

Drop a `.lottie` or Lottie `.json` file on the gallery and choose **Edit animation in Sequence**, or add one with **Add media**. Trim, split and move the clip like any other.

Press **+** on the clip, or choose **Animation layers**, to change layers, colours, keyframes and easing inside the animation. The original file does not change, and **Reset internal edits** restores the clip. To export the result as one animation, choose **dotLottie**.

::: details What a Lottie file can contain
- **Works**: shape layers, nested compositions, embedded still images, solid shapes and paths. A package can hold several animations, and you choose one for each clip.
- **Not supported**: text that needs a font, expressions, 3D, masks, mattes, effects and themes. Text and video from the editor cannot go into a dotLottie file. Lolly shows the unsupported feature and never replaces the animation with a still. Export a video instead.
- **Limits**: a package can be up to 64 MiB, and a clip lasts at least 0.1 seconds.
- A `.lolly` file includes the source animation and your edits, for another device.
:::

::: details What dotLottie keeps and refuses
Shapes and paths keep keyed fill colour, stroke colour, stroke width, corner radius and path trim (see [Key one property at a time](/info/animating.html#key-one-property-at-a-time)). The project frame rate and the in and out range apply. A colour or a spring is written as one value per frame, so the file matches the preview. A curve or spring from the design system is written as it is at export time.

- A curved [motion path](/info/animating.html#edit-the-motion-path) stays curved. A curved path with keyframes that set X without Y, or Y without X, stops the export with the layer's name.
- Anchor and scale axes need matching curves. Position axes can differ.
- The export also stops for colour keys on a shape with no fill or stroke, for appearance keys on an image or a Lottie clip, and for a trimmed box with an animated stroke width or corner radius.
- Source keys keep their own times and easing. A key cannot be added inside a curved source path. Animated source fills and strokes are kept.
- Files include the credits their sources require. They do not include signed Content Credentials.
:::

<!--i:eti-folder-move-->
## Exchange a timeline with another editor

In Lolly Design, open the file with **Import a design** and choose **Replace the board**. Select the media files too, or keep placeholders.

| Format | From or to |
|---|---|
| **Premiere XML** (`xmeml`) | Premiere, in both directions |
| **CMX 3600 EDL** (`.edl`) | From Resolve, Premiere, Avid and Final Cut |
| **OpenTimelineIO** (`.otio`) | From Resolve, Premiere and Avid adapters |
| **FCPXML 1.8 to 1.11** (`.fcpxml`) | From Final Cut Pro and Resolve |

::: details Premiere XML exchange
**From Premiere**: export the edit as Final Cut Pro 7 XML. Frame rates, sources, tracks and frame counts are kept. The report lists missing media and any effect or transition Lolly does not support.

**To Premiere**: export **Premiere XML + media**, a ZIP of timed clips, the original media and a report. Unzip the file, import `sequence.xml` in Premiere and relink the media. Placement, fitting and effects do not transfer, so render those layers first or export a finished video. Check the timing of media whose rate differs from the project. Native `.prproj` files are not supported.

To see an XML timeline's frame counts and inputs from the [command line](/info/cli.html):

```sh
lolly adobe timeline sequence.xml
```
:::

::: details EDL, OpenTimelineIO and FCPXML exchange
Clips keep their order, gaps, tracks and In and Out points. A timeline that mixes rates keeps each clip's own rate. The import report lists what Lolly leaves out:

- transitions become cuts, and speed changes play at normal speed;
- effects, colour decisions, transforms, crops, markers and locators;
- compound clips, nested stacks, multicam clips, titles and generators.

An EDL has no frame rate. Lolly uses 29.97 for a drop-frame list and 24 for any other, and shows this in the report. From the command line, give the rate yourself:

```sh
lolly adobe timeline cuts.edl --rate=25
```

These formats are import only. A `.fcpxmld` bundle is not read, so export a plain `.fcpxml`. The limits are 10,000 clips, 128 tracks and 8 MB for the XML formats.
:::

<!--i:eti-keyboard-->
## Keyboard shortcuts

Press `?` in the timeline for the full list.

| Key | What it does |
|---|---|
| `Space` | Play or pause |
| `S` | Split at the playhead |
| `[` and `]` | Select the start or the end of a clip |
| `I` and `O` | Set the in or out point |
| `M` | Add a marker |
| `Shift+K` | Add a [keyframe](/info/animating.html) |

::: details Wide colour and HDR
Sequence uses the document's **Colour** setting. A Wide colour / HDR document keeps 10-bit video through the timeline. Turn on HDR output for a 10-bit PQ video, or export an SDR copy. See [Wide colour and HDR editing](/info/hdr-editing.html).
:::
