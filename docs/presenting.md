# Presenting with camera

Put your camera, logo and name over a Lolly Design deck or a countdown. The audience sees one picture, and your notes and controls stay in a private window.

::: figure presenting-two-windows
The audience window and your private window.
:::

<!--i:eti-monitor-->
## Start a presentation

::: steps
- <!--i:eti-monitor--> **Open your deck** Under **Present options**, choose **Present with camera**.
- <!--i:eti-layers--> **Keep both windows open** The first is for the audience. The new one is private.
- <!--i:eti-camera--> **Start the camera** Choose a **Camera device**, then **Start camera**.
- <!--i:eti-sliders--> **Choose a layout** Then choose **Apply scene**.
- <!--i:eti-link--> **Share the audience tab** Do this in your call, and check the preview.
:::

In [Countdown](/t/countdown-timer), **Present with camera** is above the tool.

::: warning Share the audience tab, not a whole display
A whole display can include your private controls.
:::

::: note Changes wait for Apply scene
Layout, framing, logo and caption changes stay private until you choose **Apply scene**. Slides, the camera and the lower third change at once.
:::

::: details Microphone, picture size and privacy
Keep your microphone selected in the call, because starting the camera does not start a microphone. Lolly cannot check that the call receives your picture, so ask another person what they see before the talk.

The audience picture is 1280 × 720 at 30 fps. Share a tab to leave out window borders. Your camera stays on this device until you share or record. Camera pictures, device choices and permissions are not saved, and no Lolly Work server is needed.
:::

<!--i:eti-camera-->
## Set up the picture

Choose a **Prepared scene**.

::: figure presenting-layouts
The five layouts.
:::

| Layout | The audience sees |
|---|---|
| Content only | Your slides |
| Camera inset | Your camera over the slides, where you place the inset |
| Side by side | Slides on the left and your camera on the right |
| Camera full screen | Your camera |
| Holding screen | Black. This stops the camera and pauses the countdown. |

::: details Frame your camera
Open **Camera → Framing**. For **Camera inset**, drag the camera area to move the inset, or drag its corner to resize. The arrow keys move one pixel, or ten with Shift. The other layouts have fixed areas.

- **Camera crop zoom** moves closer. The horizontal and vertical crop go from 0 to 1, with the centre at 0.5.
- **Fit whole camera image** shows the whole picture, with space around the edges if needed.
- **Camera corner radius** and **Camera border width** style the frame.
- **Mirror camera in output** flips the camera for the audience. **Mirror my private preview** flips your view only.

You can change the **Camera device** while the camera runs.
:::

### Add your logo and name

Under **Logo**, choose a PNG, JPEG, WebP or SVG. Under **Lower third**, enter your name and role. Choose **Apply scene**, then **Show lower third**.

### Keep reusable scenes

Under **Saved scenes**, enter a **Scene name** and choose **Save scene**. A document can have eight, such as an opening, a close-up and a closing scene.

::: details Update, delete and reopen scenes
Choose **New scene** before you save another. To update a scene, select it, change the settings and save again. Selecting a scene is private until you choose **Apply scene**. **Delete scene** does not change the audience picture.

A scene has the layout, framing, logo and captions, without a slide number or a countdown time. Save the document too. When you open the document again, the camera is off and the lower third is hidden.
:::

<!--i:eti-speak-->
## During the talk

The private window shows the current slide, the next slide and your notes. For Countdown, the private window has the time and its controls.

| To | Do this |
|---|---|
| Change slide | Arrow keys, Page Up or Page Down |
| Go to black and stop the camera | Press B, O or Escape in the audience window |
| Open the private window | Press S in the audience window |
| Come back from black | Choose **Apply scene**, then **Start camera** |
| Finish | Stop sharing in the call, then choose **End presentation** |

Closing the private window, or pressing Escape or S there, also goes to black. The camera stops and a recording ends.

<!--i:eti-film-->
## Record what the audience sees

1. In the private window, open **Recording**. Tick **Record microphone** to include your voice.
2. Choose **Record output**, then press **R** in the audience window.
3. In the browser's picker, choose that same audience tab.
4. Press **R** again to stop, and wait for the file to save.

A recording stops at 30 minutes or 512 MiB. Sound from the slides and the call is not included.

::: warning Closing or reloading can lose a take
If saving fails, keep the presentation open and choose **Save recording** to try again.
:::

::: details Which browsers can record
Recording needs a browser that can capture part of its own tab, and the control shows when it cannot. The macOS desktop app cannot record this way. You can still share its audience window.
:::

::: details Use OBS Studio as a virtual camera (experimental)
Lolly has no virtual camera of its own, and nobody has completed a test from OBS Studio into a call yet.

1. In OBS, add a scene for the Lolly audience window and frame the 16:9 picture. On macOS, use **macOS Lolly Screen Capture** with **Window Capture** ([OBS guide](https://obsproject.com/kb/macos-screen-capture-source)).
2. Choose **Start Virtual Camera** ([OBS guide](https://obsproject.com/kb/virtual-camera-guide)).
3. Choose the OBS camera in the call, and your microphone separately.
4. Check the text, crop and mirroring in the call before you present.
:::

<!--i:eti-help-->
## Troubleshooting

::: details The private window did not open, or the camera does not start
- **No private window:** allow pop-ups for Lolly, then start again. Your notes never appear in the audience picture.
- **Camera access denied:** allow the camera in the browser and system settings, then choose **Start camera**.
- **Camera busy:** close the other app that uses the camera, or choose another **Camera device**.
- **Black picture:** press S in the audience window, choose **Apply scene** and start the camera.
- **Logo missing:** choose the image again and apply. Keep that image in your assets.
:::

::: details Recording does not start, or the slides look small in the call
- **Record output is unavailable:** use another browser, or record the window in another app.
- **Recording did not start:** choose the audience tab in the picker, and check the capture and microphone permissions.
- **Slides look small or cut off:** share your screen or tab in the call. A call's camera view can crop or shrink the picture.
:::

::: details What has been tested
Automated tests cover the picture and the recording in a browser, and the macOS controls were tried in a development build. Tests in Meet, Zoom, Teams and OBS Studio on other devices are not done yet. Keep the audience window open and visible.
:::
