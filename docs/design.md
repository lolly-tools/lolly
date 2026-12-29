# Lolly Design: the free canvas

<a id="design-the-free-canvas"></a>

Lolly Design is the tool for layouts no template covers: a poster from scratch, a deck of slides or a motion piece with a soundtrack. You drag, resize, rotate and type into boxes on a canvas, and the canvas exports through the same render path as every other tool.

[Using Lolly](/info/using.html) covers what every tool shares, such as saving and sharing.

![Lolly Design with a festival poster on the canvas and the tools in a bar on the left](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-grid-->
## The Design window

The **top bar** starts with **Home**, the **File menu** and the document's name (click the name to rename the document). The middle holds **Undo**, **Redo**, **History**, the zoom controls (with **Fit all** and **Fit artboard**) and toggles for the **Timeline**, the **Navigator** and the **Inspector**. On the right sit **Share**, **Present** and **Export**. On a phone, the less-used buttons move into **More actions**.

The **tool rail** down the side holds the Lolly menu and the tools you draw with: **Pointer**, **Add a box**, **Pen** (the **Pencil** shares its button), **Edit points**, **Line**, then the Timeline, Artboards and Auto-arrange buttons.

![The free-canvas tool rail: a drag grip, the Lolly menu, then Pointer, Add a box, Pen, Edit points, Line, Timeline, Artboards and Auto-arrange](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Ftemplate%3D__blank__&width=1440&height=900&dpi=192&waitMs=2600&css=.fc-toolbar%7Bopacity%3A1!important%7D&cropSelector=.fc-toolbar&walker=1&format=svg&dark=1&filename=pen-editor-rail)

The canvas works like a designer's pasteboard around the artboard:

- **Park boxes off the artboard.** A box dragged past the frame edge stays visible and selectable. Everything outside the frame is faded, and the frame's shadow marks where the file begins.
- **Only the artboard exports.** Anything outside the frame, including the part of a box over the edge, is cropped from raster and vector output.
- **Zoom out past Fit** to see everything you have parked.
- **Resize the artboard** by changing the export size. Boxes keep their positions, so you can reframe a layout around existing content.

For print, set the document unit to mm. A Lolly Demo A5 notice is 148 by 210 mm, stored as CSS pixels at 96 px per inch. Each PDF page follows its artboard at 0.75 pt per px. An artboard is drawn in whole pixels, so an A4 page is 595.5 by 842.25 pt, within half a point of A4. PNG, JPEG and WebP artboard exports use the document DPI when the document unit is physical; pixel documents keep their pixel size.

On fixed artboards, terminal `--width`, `--height` and `--unit`, or link `w`, `h` and `unit`, resize the artboard as the export bar does. Use `--s` (or link `s`) to choose one artboard. Without an address, all artboards must share one size and all are resized. Children keep their positions. A document with a timeline is the exception: there a size is the size of the output, and the composition is scaled to fit. Responsive documents keep their declared staging rules. A member set to fill the artboard reaches every edge at each size the template serves, paper sizes in millimetres included. A layout container takes its size from the layout, so the width and height stored on the container make no difference to the picture. A member left with no room at all is refused with `layout.no-room` and the id of the layer. `lolly check` stages a responsive document before checking: at `--size`, at each size of `--sizes`, or at the size the template was drawn at.

Opacity runs from 0 to 100. A layer with `opacity: 0.45` is under 1 percent and draws almost nothing, so `lolly validate` and `lolly check` report `design.layer.opacity-fraction` for a value greater than 0 and less than 1.

![The editing stage: the artboard front and centre, the tool rail on the left and the zoom HUD in the corner](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.fc-toolbar%7Bopacity%3A1!important%7D&format=svg&walker=1&chrome=1&dark=1&filename=seq-studio-stage)

### The Navigator and the Inspector

The **Navigator** lists every artboard (headed **Artboards**, or **Slides** in a deck) as a folding group of its **Layers**. Select an artboard's name to jump there, or expand the artboard to select or reorder its layers. The arrow keys move through the list, and Left returns to the artboard heading. **Pages** groups artboards into named pages. Choosing a page only changes which artboards the editor shows.

The **Inspector** puts the selected object's text or image controls first. Option chips cover the quick choices, and **Advanced** holds the styling detail. On a phone the Inspector and the layers list share one panel that drops down from under the top bar, as in every other tool. **Inspect** and **Layer/Page** in the bottom bar open the panel on their tab. Drag or tap the handle on the panel's lower edge to move the panel between a strip with the two tabs, half the screen and nearly all of the screen. At half, the canvas below the panel shows your selection. Escape folds the panel back to the strip and keeps your selection.

![The Inspector's Document section: the Selection and Canvas tabs, then Dimensions and Style & look](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Ftemplate%3Dfeature-tour&width=1440&height=900&dpi=192&waitMs=3500&cropSelector=.fc-insp&walker=1&format=svg&dark=1&filename=design-narration)

<!--i:eti-crop-->
## Describe a slide

Right-click the canvas and choose **New slide from layout**. The field at the top finds a layout by name, and it also takes the slide itself in a sentence:

- Three reasons to join: fair prices, local growers, no waste
- Compare the bus routes. Old: 42 minutes, 2 changes. New: 25 minutes, no changes
- Our history: opened 1968, moved to Leith 1990, went online 2012
- 40% of our energy now comes from the roof

The layouts that suit those words are listed, best first. Choose one, or press `Enter` for the first, and the slide arrives with the words in place, in the design system's own layout and type. One **Undo** takes the slide out again.

This reads English and needs no AI model. Lolly only sorts the words you typed. A request to write something, such as "explain what a heat pump does", needs a model that your computer or browser already has: its layouts are marked **AI**, and an answer with a figure or an address you did not type is refused. Lolly downloads nothing for this.

## Resize, scale and rotate

Select an object, then drag a handle to change its size, or drag the round handle below the selection to turn the object. A size drag works in one of two modes:

- **Resize**, the default, changes the box only. Text rewraps to the new size, and font size, stroke width, corner radius and effects stay as they were.
- **Scale** grows or shrinks the object with its content: font size, stroke, corner radius, shadow, blur, padding and spacing all change by the same amount.

Press `K` to switch Scale on or off. Without a keyboard, choose **Scale mode** in the Lolly menu, or press and hold (or right-click) the **Pointer** button on the rail and choose **Scale**. On a touch screen the object bar also has a Scale toggle. While Scale is on, the Pointer button shows the Scale icon and each handle has a dot in its middle. `V` or **Escape** returns to Resize and keeps your selection. Every document opens with Scale off, so nobody scales strokes by accident. Every document opens with Scale off.

**Scale by a number.** With Scale on, or with several objects selected, click the readout on the object bar to open the **Scale** popover. Type a percentage, a width or a height, pick the point that stays still on the 3 x 3 grid and choose **Apply**. Each scale is one undo step.

**Several objects.** A selection of several objects has handles on its edges and its corners. While every object is upright or turned by whole quarter turns, and the selection holds no group or circle, a corner drag changes width and height freely. Otherwise the selection keeps its proportions and the readout adds **Proportional**. While you drag, a small label shows the size, or the percentage in Scale mode.

**Flip a selection.** Right-click and choose **Flip horizontal** or **Flip vertical**, or press `Shift+H` or `Shift+V`. Exported SVG, PDF and PNG files keep the flip.

**Keys you hold during a drag** take effect as you press or release them. The shortcut sheet (`?`) also lists them.

| Hold | Resizing or scaling | Rotating | Moving |
|---|---|---|---|
| **Shift** | Keeps the proportions (Scale always does) | Turns in 15 degree steps | No change |
| **Alt** (Option) | Works from the centre | Turns freely | Turns snapping and the grid off |
| **Cmd/Ctrl** | Turns snapping and the grid off | Turns freely | Turns snapping and the grid off |

With no key held, a turn snaps to the nearest 15 degrees when it comes within 4 degrees of one. Artboards do not rotate and have no rotate handle.

::: details Handles, grab zones and touch
**Grab anywhere along an edge.** Each side of a selection is a resize strip. With a mouse or a pen there is also a rotate zone just outside each corner. The pointer shows what a drag will do. A press in a strip or zone becomes a resize or a turn only once you start dragging, so a plain click still selects. A locked object has no handles, strips or zones.

**Small objects stay movable.** On an object 25 screen pixels or less across, the middle handles hide and the others move a little way out from the outline, so a press on the object moves the object. At 10 pixels or less the corner handles go too, and a thin line keeps a handle at each end. A press just beside a thin line or a tiny object, clear of its handles, moves the object.

**Large grab areas.** On a touch screen each corner zone is a quarter of the selection's width and height on screen, between 24 and 44 pixels, and each side zone covers the stretch between two corners. When the selection is too small, the zones move outside its outline. The zone under your pointer or finger is shaded. To get the same zones with a mouse or a pen, turn on **Large grab areas** in the Lolly menu. The setting stays on this device.

**Two fingers on a selection.** On a touch screen, put two fingers on a selected object: pinch to scale, twist to turn or move both fingers to move the selection. Each gesture is one undo step. With Scale on, a pinch also scales the content; with Scale off, a pinch resizes in proportion. A twist snaps to the nearest 15 degrees when close, and a two-finger move never snaps. The first finger must land on the selection and the second must follow quickly, on the selection or just outside its edge. Two fingers anywhere else zoom and pan the view, and so do two fingers on a selection that holds an artboard or a locked object, covers most of the view or runs past its edge.
:::

<!--i:eti-pen-tool-->
## Draw your own shapes

Boxes, circles and rounded frames cover most layouts. For any other shape, the rail's **Pen** button (or `P`) starts drawing mode. Four keys switch modes: `V` for the Pointer, `P` for the Pen, `Shift C` for the **Pencil** and `N` for **Edit points**. The Pointer always leaves drawing mode.

- **Click** to place a point. On the default curve type, **click and drag** pulls out the point's handles to make a curve; hold **Alt** as you click for a hard corner. On the other curve types every point is a corner and a drag does nothing.
- Hold **Shift** as you click to set the new segment at a multiple of 15 degrees from the point before, for level, upright and 45 degree lines. Shift also steps a handle you drag out.
- As you place them, points snap to the artboard, your other boxes and the path's other points. Alt turns off the grid while you draw, and turns off the grid and the edges when you drag a point later.
- **Click your first point** to close the shape. To keep an open drawing, press **Enter**, double-click or switch tools.
- **Escape** first abandons the drawing, then leaves the pen.
- **Delete**, or Undo (`⌘ Z` or `Ctrl Z`), while drawing drops the last point.

**Carry on an open path.** With the Pen on, press either end of an open path to continue drawing that path. Each click adds a point after that end, or before the first point when you started from the beginning. Enter keeps the result and Escape leaves the path as it was. The path stays the same box with its fill, stroke and arrowheads, and one undo reverses the change. Delete removes only the points you added. A closed shape, a line attached to a box and a path with several parts have no free end.

**Draw freehand with the Pencil.** Press `Shift C`, or press and hold (or right-click) the **Pen** button on the rail and choose **Pencil**. The button shows the Pencil until you pick the Pen again. The Pencil records your stroke as you drag. When you let go, Lolly smooths the stroke into a few points with Bezier handles. Sharp turns stay corners, and the curve stays within a couple of screen pixels of your stroke. A stroke that ends near its start closes.

A Pen or Pencil path is an ordinary box: move, resize, rotate, group, align, restack, fill, shade or fade the path like any other. The first path takes your brand's fill and stroke for paths, and each later path takes whatever you last used. When the brand sets nothing for paths, a new path is stroked in the colour you drew with, so the shape is never invisible.

**Edit the points again.** Double-click the shape, or use **Edit points** on the object bar. Drag a point to move it, drag a handle to re-aim the curve, click on the curve to insert a point or drag a box round several points and press Delete. A path always keeps at least two points.

- Hold **Shift** while you drag a point to move its angle in 15 degree steps, measured from the next point along the path that is not moving. Shift while you drag a handle steps the handle round its own point. A Shift-click still adds a point or a handle to the selection; the steps start once you drag.
- A dragged point snaps to the artboard, other boxes and the path's other points. Hold Alt to place the point freely.
- Click a handle, then press **Delete** to pull the handle back onto its point. That side of the point becomes a corner. With points selected, Delete removes the points.

**Spline type** decides what kind of curve runs through your points:

| Type | What it does |
|---|---|
| **Smooth (auto)** | The default. Sets its own handle lengths, so plain clicks give a smooth curve. A handle you set fixes the direction; the curve still sets the length. |
| **Bezier handles** | You control every handle, and inserting a point never moves the curve. |
| **Through the points** | Passes through every point, with no handles. |
| **B-spline** | Passes near the points, not through them, for a softer line. |
| **Straight lines** | A polyline. |

Switching an existing path to a type that sets its own handles asks first, because the handle lengths you set are lost. Mid-drawing the switch applies straight away, and any handles you had pulled are dropped. Switching to **Bezier handles** loses nothing. While drawing, the switch applies at once and drops any handles you pulled.

Each point also carries a continuity rule, shown by its shape: square for **Corner** (handles move independently), round for **Smooth** (handles stay in line) and round with a ring for **Symmetric** (in line and equal length). Set the rule for selected points and the curve updates at once.

![Two pen paths rendered straight from a link: a stroked S-curve and a closed filled blob](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fboxes%3D%5B%7B%22id%22%3A%22paper%22%2C%22kind%22%3A%22box%22%2C%22x%22%3A0%2C%22y%22%3A0%2C%22w%22%3A1080%2C%22h%22%3A1080%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%23ffffff%22%7D%2C%7B%22id%22%3A%22curve%22%2C%22kind%22%3A%22path%22%2C%22x%22%3A140%2C%22y%22%3A180%2C%22w%22%3A800%2C%22h%22%3A420%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%22%2C%22stroke%22%3A%22%234f84ba%22%2C%22strokeW%22%3A14%2C%22path%22%3A%221!cubic!0_.02!.85!!!.25!-.45!s_.5!.5!-.22!.32!.22!-.32!y_.98!.12!-.25!.45!!!s%22%7D%2C%7B%22id%22%3A%22blob%22%2C%22kind%22%3A%22path%22%2C%22x%22%3A340%2C%22y%22%3A620%2C%22w%22%3A400%2C%22h%22%3A320%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%23d1e7ff%22%2C%22stroke%22%3A%22%234f84ba%22%2C%22strokeW%22%3A6%2C%22fillRule%22%3A%22nonzero%22%2C%22path%22%3A%221!catmull-rom!1_.5!0_1!.42_.78!1_.22!1_0!.42%22%7D%5D&width=1440&height=900&dpi=192&waitMs=2600&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=pen-path-geometry)

A drawn path travels in a share link like any other box and renders the same from the command line.

<!--i:eti-blend-->
## Combine shapes

Select two or more shapes, right-click the canvas (two-finger tap on touch) and choose:

- **Union** merges them into one shape with the topmost one's paint.
- **Subtract** cuts everything above away from the bottom shape.
- **Intersect** keeps only the overlap.
- **Exclude** keeps everything except the overlap.

Three more work on a single shape. **Outline stroke…** turns a stroke into a filled outline of the same weight. **Offset path…** grows the outline outwards or, with a negative number, shrinks it inwards. **Simplify** rebuilds a path with fewer segments at the same outline.

![A crescent and a ring with a real hole, both produced by Subtract](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fboxes%3D%5B%7B%22id%22%3A%22paper%22%2C%22kind%22%3A%22box%22%2C%22x%22%3A0%2C%22y%22%3A0%2C%22w%22%3A1080%2C%22h%22%3A1080%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%23ffffff%22%7D%2C%7B%22id%22%3A%22crescent%22%2C%22kind%22%3A%22path%22%2C%22x%22%3A120%2C%22y%22%3A330%2C%22w%22%3A374%2C%22h%22%3A400%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%234f84ba%22%2C%22path%22%3A%221!cubic!1_.750491!.957645!-.128211!-.062578!-.065985!.027232!c_.534759!1!.076762!!-.295339!!c_0!.5!!.276142!!-.276142!c_.534759!0!-.295339!!.200102!!c_1.000984!.254923!-.09169!-.152161!-.021205!-.003239!c_.935829!.25!.022185!!-.221505!!c_.534759!.625!!-.207107!!.14459!c%22%7D%2C%7B%22id%22%3A%22ring%22%2C%22kind%22%3A%22path%22%2C%22x%22%3A580%2C%22y%22%3A330%2C%22w%22%3A400%2C%22h%22%3A400%2C%22shape%22%3A%22rect%22%2C%22bg%22%3A%22%234f84ba%22%2C%22fillRule%22%3A%22nonzero%22%2C%22path%22%3A%221!cubic!1_1!.5!!-.276142!!.276142!c_.5!1!.276142!!-.276142!!c_0!.5!!.276142!!-.276142!c_.5!0!-.276142!!.276142!!c*1!cubic!1_.5!.7!-.110457!!.110457!!c_.7!.5!!.110457!!-.110457!c_.5!.3!.110457!!-.110457!!c_.3!.5!!-.110457!!.110457!c%22%7D%5D%26w%3D1080%26h%3D1080&width=1440&height=900&dpi=192&waitMs=2600&cropSelector=%23tool-canvas&walker=1&format=svg&filename=path-ops-boolean-result)

The result is a new path of plain Bezier curves that you can edit with the pen. The original spline type does not carry over. The **Fill rule** control on the stroke panel decides whether overlapping contours fill (*non-zero*) or make holes (*even-odd*). The operations refuse rather than destroy: ask to intersect two shapes that don't overlap and nothing changes. The operations never destroy shapes: intersecting two shapes that do not overlap changes nothing. Text and image boxes have no outline, so the operations skip them.

<!--i:eti-image-->
## Trace an image

Select one image, right-click it and choose **Trace image…** to turn the picture into editable shapes. Pick a preset and press **Trace**:

- **Logo** finds a few flat colours and keeps crisp edges and true circles and lines. Logo refuses a picture with gradients or photo tones and says why.
- **Illustration** traces several colours as filled shapes, flat art or a posterised picture.
- **Line art** traces dark lines on a light page as black shapes.
- **Centreline** traces dark lines as single strokes whose weight you can change.

The shapes are added as a group above the image, and the image stays in place. Hide or delete the image to see only the paths. The trace runs on your device in a background job with a Cancel button, and nothing is uploaded. A 1500 pixel image usually takes one to several seconds; a busy photograph takes longer.

The trace follows what the box shows, so a cropped (Cover) image traces only the visible part. These limits apply:

- Images are scaled down to at most 1500 pixels on the long side before tracing, so edges are placed to a fraction of that size, not of the original.
- One trace makes at most 1,500 shapes and 60,000 points. A photograph usually goes past that limit; Lolly Design then says so and changes nothing. Try Logo or Line art, or a simpler picture.
- Gradients become bands of flat colour, and soft shadows become hard-edged shapes.
- Corner radius, a shape mask and an effect on the image box are not applied to the paths.
- The same picture and preset always give the same shapes.

<!--i:eti-hexagon-->
## Strokes

A box, a picture, a board and a pen path can each carry a stroke: a colour, a width and a style (solid, dashed or dotted). The stroke rows sit under **Fill** in the Inspector, and the **Stroke** button on the object bar opens them.

**Position** places the stroke on the outline: **Inside**, **Centre** or **Outside**. A box is stroked inside by default, so the box keeps the outer edge you drew. A pen path is stroked centred on its curve. With a centred or outside stroke, the fill, picture and text stay inside the stroke's inner edge, and the selection outline stays on the box's edge. An open path has no inside, so it is always stroked centred. A board's stroke always stays inside the page, because the page edge is the export edge.

**Stroke per side.** On a rectangle, a rounded box, a pill or a board, the toggle beside the width shows four widths: **Top**, **Right**, **Bottom** and **Left**. Set one side to 0 to hide that side, for a divider or an underline without a second shape. The toggle only shows or hides the four cells and never changes a value. While the sides differ, the width reads **Mixed**; type a width there to set all four sides. Every side shares the colour, position and style. Rounded corners curve with the widths beside them, as a CSS border does. Ellipses, circles and pen paths draw one width all round.

::: details How each format carries a stroke
| Format | Position | Per side |
|---|---|---|
| SVG, PDF, PNG and the other pictures | Exact. A pen path's inside or outside stroke is drawn twice as wide and clipped to one side of the outline. | A solid stroke is exact, as one shape between the stroke's outer and inner edges. A dashed or dotted one is drawn as dashes along each side in SVG and solid in PDF. |
| Penpot | Inside, centre and outside travel as Penpot's stroke alignment. A board is always `inner`. | Penpot 2.19 or later reads the four widths natively. Penpot 2.18 draws the top width all round, and Penpot 2.17 or earlier refuses a file that carries widths per side. |
| PowerPoint | PowerPoint draws a line centred on the shape's edge. Centre is exact. Outside moves the shape out by half the width, so PowerPoint's line is outside the box. Inside keeps the centred line older exports wrote. | The stroke becomes a separate shape (the ring between the outer and inner edges), over a shape with no line. |
| dotLottie | Lottie strokes are centred, so an outside box stroke or a pen path stroked inside or outside is refused with a message. | Refused with a message. |
:::

A translucent centred stroke shows the page through its inner half, not the fill, on the canvas and in every export. An imported Penpot file keeps each stroke's alignment and widths per side. A Figma file's `strokeAlign` and individual stroke weights come across too.

## Gradient text, text outlines and tiled pictures

**Gradient text.** A text layer's colour can be a gradient. Select the layer and press **Gradient** beside **Colour** in the Inspector's **Text** section. The gradient editor that a box's fill uses opens on the words: drag the stops on the canvas, and choose linear or radial, the blend and the stops in the panel. **No gradient** returns the layer to its flat colour. The gradient runs across the text block, which is as wide as the box and as tall as the lines with their padding, so a top-to-bottom gradient spans the lines exactly.

**Text outline.** **Outline** in the same section takes a colour and a width. **Outline position** places the outline **Outside** the letter, so the whole letter stays visible, or on the **Centre** of the letter's edge. Gradient text is always outlined outside, so the position is not offered there: the outline is drawn under the gradient and never crosses the letters. Gradient text that arrives a word, a line or a letter at a time on the timeline is the exception, and keeps one outline centred on the letter's edge.

A shadow on the words of a gradient layer is drawn behind the letters and their outline. With **Scale** on, the outline width and the tile width grow and shrink with the object.

**Tiled pictures.** **Image fit** has a fourth choice, **Tile**. The picture repeats across its box in place of being fitted. **Tile width** is the width of one repeat in px, and 0 uses the picture at its own size. **Tile direction** repeats the picture both ways, across only or down only. **Image position** places one repeat on that anchor and the others repeat from there. A video, a Lottie animation or an animated SVG does not tile and is contained.

::: details How each format carries them
| Format | Gradient text and outline | Tiled picture |
|---|---|---|
| PNG and the other pictures | As on the canvas. | As on the canvas. |
| SVG | A real linear or radial gradient on the outlined letters. The outline is a stroke on the same paths, drawn first and the gradient over the stroke. With **Convert paths** off the words stay live text with the same paint. | A real pattern holding the picture once. A vector picture stays vector. |
| PDF | The gradient is a vector shading clipped to the letters, and the outline is a vector stroke. | Each repeat is placed on the page. A vector picture is placed as a picture, as other pictures in a PDF are. |
| PowerPoint | A deck text run is one flat colour, so the layer is not written as a native deck element, as a box with a radial gradient is not. | Not written as a native deck element. |
| A terminal with no browser | The SVG above, drawn by the built-in renderer. | The SVG above. |
:::

A conic gradient on text is drawn on the canvas and in PNG. SVG draws the words in the layer's flat colour and the export log says so.

<!--i:eti-box-->
## 3D scenes and tools inside a design

A box can hold more than a picture. A 3D scene or a tool keeps a recipe, not a rendered image, so the box redraws at any size and moment the document asks for. An update to the source reaches every design that uses the source.

### 3D scenes

Choose **3D scene** from the rail's add menu and drag out a frame. Lolly 3D Studio opens on the new box, and your settings there return to the canvas. **Edit in 3D Studio** in the Inspector's **3D scene** section reopens the studio. [Place a scene in Lolly Design](/info/3d-studio.html#place-a-scene-in-lolly-design) covers posters, the timeline, export and sharing.

### Tools inside a design

Choose **Image** from the rail's add menu, drag out a frame and pick a tool on the picker's **Tools** tab. The tool fills the frame with its defaults, and the Inspector opens on a **Tool** section holding the tool's controls. Change a field and the box updates a moment later, as one undo step. **Image fit** and **Image position** work as for any picture, and **Replace with another tool or image** swaps the box's content.

**Tools that move** play inside the box. A looping illustration loops on the canvas, follows the playhead once the timeline is open and exports frame by frame to GIF, MP4 or WebM. When the tool states its loop length, the box gets a clip of that length, so a video holds whole loops. A clip you retimed keeps your timing. Turning the tool's motion off makes the box a still picture. A tool whose motion plays once, such as Quote, gives the box a clip as long as its entrance and its hold. The words are not there yet at the first instant of that clip, which is how kinetic text on the timeline behaves too. A still export draws the finished picture unless you moved the playhead, in which case it draws the moment you chose. **Speed**, **Trim in** and **Length** retime the picture as they retime any clip; its layers stay inside the picture. A video, a GIF, an APNG, an animated WebP and an SVG of the design keep this motion. PNG, JPG and PDF show the finished picture, as does the HTML export. A Lottie export refuses the box and says which one.

<!--i:eti-film-->
## Timeline (Sequence)

**Sequence** is Lolly Design's timeline, docked under the artboard. Every box can start at a moment, run for a length and animate in and out.

Lolly Design's **Video** template starts with a short sequence: two timed text cards on the sequence row and a procedural music bed under them.

![The Sequence timeline: the transport, the ruler, an overlay lane, the magnetic sequence row with its clips and seam chips and the Always on strip](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D11dZBb5swFADgX8MOiRYZB0J76GFpNO2wnbr7ZMwDrBg7s01C8usngmNwSqJszaT2aD8_G54_PUgJXRdK1iJ7CvAcpSHG6FMqG9BPQbwMkmWAMcsCjIP5lwDjUsp1O8DPAcZrJvpIKhsXaLpZ1I323mjXjcJHbCdKO4Ee7ISSxsvQJdmAO0cBNe6gtHDzQbKkkks101ARYRidaaBSZETtg2TlMgw0xuX8LBXANCN7PTVyWki3Kr-6b61yQmG4ay6FeWEHOL1K1E0TzgrhdqIgDCiXs_WjFcsyDi66A1aU_ZMuEPIOcwFNhHYRzgR8GySGs9CW0BDlFzWrVTe2qdCwftOcZP2TtJEfuovFyKZzIvor0fD7WKhVGzsXo2ALhH8UMxvFqmtiXmQFpmSimArYBfGzYHpKZcVEcS87-OHedpK72cHndmYWunu6rtxM-3wuwGqTXskacov-nhs15KNYG7HgWZtMvpNa0LJtUJNJi-2rYhnZ3ybtuNUVZuj9MotOrAbQFmPQbuB0uxwud4NX9-ycrmWIJw59Pg9h5AF6RGd-5vgWPhvG-2b5xs8bl5zvZ0ZK3tf_bd0pxu_lw2YDG2Jv6VRdj9Hi__WrKB7pV3OELuBKIRunReqM9f8d1tbnKPFsJVHs2Zqf9SaMLrSmASCjiNAbokD0lD0t_95Wxu-MVaQ4uT6WQ8ta0V46Z6lq9br1fVEOh7ypju-FFyjBC7fmVy0UaMm3YBcbVYMt-dhfTlUbe2BOuD6ujFd_AA&width=1440&height=900&dpi=192&waitMs=7000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A252px!important%7D&cropSelector=.tl-panel&format=svg&walker=1&tolerance=0.03&dark=1&filename=seq-studio-timeline)

There are two kinds of row:

- The **sequence row** is magnetic. Clips sit end to end, dragging one reorders the run and deleting one closes the gap. This is the spine.
- **Overlay lanes** are free. A lower-third, a logo or a caption floats over the spine at its own time, each in its own lane.
- Below them, **Always on** holds boxes with no timing, shown throughout. The `+` on a chip moves one onto a lane; **Make always on** sends it back.

While the timeline is open, Space and the arrow keys drive the playhead. A composition that already has timing opens the timeline automatically.

**Editing.** Drag a clip's middle to move it, drag near either end to trim it and press **Split at playhead** (or `S`) to cut it in two. Split needs a clip with a set **Length** and the playhead a little way inside the clip, so an open-ended clip such as the music bed cannot be split. **Snap to edges** is on by default and snaps to clip edges, the playhead and whole seconds. Hold Alt to drag without snapping. Every drag is one undo step, and the drag preview matches the result.

Select a clip and the inspector gives the same edits as numbers: **Length**, **Trim in** (how far into the source the clip starts), **Speed** from ×0.25 to ×4, **Animate in** and **Animate out** with their lengths and **Mute clip**. A clip on the magnetic row has no **Start** field, because the row sets the order.

**Transitions** are presets: Fade, Pop, Grow, Rise, Drop, the four Slides, Zoom in and out, Tilt, Swoop, Spin, Drift or **Cut (no animation)**. Distances scale with the object, so one preset works on a full-frame card and on a small badge. Between two clips on the sequence row, a **seam chip** chooses **Cut** or **Crossfade**. Open the chip again to set the **Length (ms)**, then press **Done**. In a crossfade, the first clip plays past the cut and fades out while the next fades in, in the preview and in the file.

**Sound.** An **Audio** clip is on the timeline with a waveform, trim and mute. The Video template's generated music bed is synthesised at export time, so its bar stays plain and silent until you render. Press the microphone to **record a voiceover** onto the timeline, with a count-in and a level meter. The take is saved as your own asset at the playhead. The camera button beside the microphone **records a video** the same way, cropped to the artboard, so a colleague can add a clip from a shared link. Select a clip with sound to open its strip under the timeline for volume, pan, EQ, pitch, normalising and effects such as **Voice cleanup**. [Sound](/info/sequence-editor.html#sound) in the sequence editor guide covers the strip. The export panel's **Audio track** is separate: one bed under the whole clip, with fade and ducking.

![The timeline with the music clip selected: its strip runs along the bottom with Speed, Fades, Volume, Pan, EQ, Pitch, Normalize volume and the Effect slot](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fbx%3Dt1%252Ctext%252C200%252C140%252C1500%252C220%252C0%252Crect%252C16%252C%252C100%252C%252Ccontain%252Cnormal%252CVoiceover%252520session%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252Cseq%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1%252C%252Cfalse%252C%252C60%252C%252C%252C1%257Ea1%252Caudio%252C200%252C500%252C400%252C80%252C0%252Crect%252C16%252C%252C100%252Czzfxm%25253A7%25253Alofi%252Ccontain%252Cnormal%252C%252C%25257Bcolor.semantic.text%25257D%252C48%252Ccenter%252Cmiddle%252C500%252Csans%252C1.12%252C0%252Ctrue%252Cfalse%252C%252C%252C8%252Cnone%252C00000055%252C0%252C0%252C10%252Ccenter%252Cfalse%252C%252C%252C0%252Cnonzero%252C0%252C3.3%252C0%252C1%252Cnone%252Cnone%252C400%252C400%252Cfalse%252C%252C%252Cround%252Cround%252C%252C0%252C0%252C0%252C0%252C%252C%252C%252C0%252Ctrue%252Cnone%252Cnone%252C%252Cfalse%252C%252C%252C%252C0%252C%252C%252Cfalse%252C%252C%252C%252C%252Cfalse%252Cfalse%252C%252C1.3%252C%252Cfalse%252C%252C60%252C%252C%252C1%26_sel%3Da1&width=1440&height=900&dpi=192&waitMs=5000&waitSelector=.tl-clip&css=.tl-panel%7Bheight%3A300px%21important%7D&cropSelector=.tl-panel&walker=1&format=svg&dark=1&filename=tl-audio-strip&drive=click%3Abutton%3Ahas-text%28%22Inspector%22%29)

**Rendering.** A motion export draws, decodes and encodes each frame at an exact time, so the file does not depend on your machine's speed. MP4 and WebM have no practical frame limit. The timeline's length sets the duration unless you type one. Content Credentials are stamped as on any other export. A still export gives the frame at the playhead, or a contact sheet from the **Frames** field; see [Stills from a timed composition](/info/exporting.html#stills-from-a-timed-composition). A sequence is capped at one hour. GIF and animated PNG hold every frame in memory, so they suit short clips. **Record live** is hidden here in favour of the frame-by-frame render.

**Keyframes, depth and a camera.** A transition animates a clip as the clip arrives and leaves. To pose a box within a clip (drift, fade, blur, lift it off the page and settle it back), select the clip and press **+Keyframe**: the diamond in the timeline's tools, the diamond on the canvas object bar or **Shift+K** with the timeline focused. The playhead's position decides which pose your next edit writes. The same keyframes give a timed composition a camera that pushes in, pans and pulls focus. An ease can be a [spring](/info/animating.html#springs) or a curve your design system defines, and dragging the handles on a position keyframe curves the [motion path](/info/animating.html#edit-the-motion-path) on the canvas. [Animating](/info/animating.html) is the full guide, and [The sequence editor](/info/sequence-editor.html) covers selection, onion skin, splitting, trimming and markers.

<!--i:eti-checklist-->
## Before you export

The **Before you export** card checks your document before you send the file. The card appears in the Inspector's **Document** section and in the export panel.

The card reads the saved layer structure, then checks the settled canvas for clipped text and flat-colour contrast. The card asks the font registry used for SVG and PDF outlining whether each text run has font bytes that can be embedded. Text that a [fallback font](/info/fallback-fonts.html) draws in the export counts as covered. A script with no fallback font, or a Chinese, Japanese or Korean character outside the sets those fonts hold, is still reported. Image and gradient backgrounds are listed as visual checks, with no made-up contrast score.

**Large type.** In the export panel, the card also reads headline text of 48 px and up from its real letter outlines. It says when two text boxes share an edge but their letters do not line up, when two letters in a line sit closer together or further apart than the rest of that line, and when the largest text on the page is hard to read at thumbnail size. These three are advice. They never stop an export, and a spacing you chose on purpose can stay.

**Print size.** A document measured in pixels exports a PDF page at 0.75 pt per pixel, which is 96 pixels to the inch. For a print piece, set **Units** under **Dimensions** in the Inspector's **Canvas** tab to `mm`, then set the size, and the PDF page comes out at that size ([Size and print units](/info/exporting.html#size-and-print-units)).

### Check a composition against the design system

The export panel's card also compares the composition with your design system, at the same design-system version the render uses. It checks authored colours, token aliases, font choices and image asset ids. A custom value may be intentional, and an image outside the declared brand assets is a review item, not a banned image.

Where a colour or font suggestion exists, its button changes that one layer, and **Undo** restores the original. An old suggestion never overwrites a locked or since-changed layer. The comparison leaves out gradients, effects, nested tool content, rights and subjective quality. No check blocks Download.

### House rules and the writing signal

The export panel's card also checks, layer by layer, the house rules in your design system, such as text weight and alignment, approved colour pairings or a logo per surface. Each finding shows the layer's name above the rule. A finding against a required rule is a warning, and one against an advisory rule is a note. A logo finding gives each logo's name from the catalog. A rule this build has no checker for is listed as not checked, never as followed. [Rules](/info/brand-studio.html#rules) lists the rules, and `lolly check` applies the same ones to a saved document. In a Lolly Work partner programme, the card also checks a partner company's marks against its [partner kit](/info/manage/partner-programmes.html#partner-kits), and says what it could not measure.

The same card shows the writing signal for the text the document draws: its band (none, weak, notable or strong), then Lolly Verify's sentence with the score out of 100 and up to three flagged phrases, each with the layer that holds them. **Open the text in Verify** takes that text to [Lolly Verify](/#/verify) for the full reading. [AI evidence in Lolly Verify](/info/verify-ai-evidence.html) explains what the score weighs. The score is a signal, not a verdict. The score counts patterns common in generated writing and cannot tell who wrote the words. Hidden layers are left out of both checks, and the card says how many.

Findings against required house rules and a strong writing signal count toward the card's "to fix" total. Advisory findings count as things to know. Findings never block: Download stays available, and there is nothing to dismiss or record as an exception. An agent working in the open document gets the same report through its site tools ([Agents in an open document](/info/open-document-agents.html)).

::: note Print checks need a feature flag
The print checks (bleed, resolution, ink coverage and plate counts) join the same card when you turn on **Settings → Feature flags → Print preflight**. In other tools, the card appears only with that flag on. [Export a file](/info/exporting.html) describes the print checks.
:::

<!--i:eti-monitor-->
## Presenting

A Lolly Design document made of artboards is a deck. Press **Present** in the top bar and each artboard becomes a full-screen slide, in the order the artboards sit on the canvas.

The button reads **Preview** until the document's **Design outcome** is **Slides**. The deck runs on a copy of the rendered artboards, so leaving returns you to where you were.

The arrow beside **Present** opens **Present from this slide**, **Speaker view**, **Present with camera**, **Narrate**, **Auto-advance slides**, **Loop the deck (kiosk)** and **Export slides as video**.

| Key | What it does |
|---|---|
| **Space**, `→`, **Page Down** | Next step or slide (or click the strip at the right edge) |
| `←`, **Page Up** | Back (or click the strip at the left edge) |
| **Home**, **End** | First or last slide |
| `O` | Overview: every artboard in your canvas arrangement; click one to open it |
| `S` | Speaker view: current slide, next slide, notes and a clock in a second window |
| `B` | Black screen; any key brings the slide back |
| `F` | Back to fullscreen |
| `K` | Pause or restart a kiosk deck |
| **Escape** | Go back one level: overview to deck, deck to editor |

A small control bar appears when you move the pointer and hides when you stop. If the browser blocks the speaker pop-up, speaker view opens as a panel over the deck. Notes belong to each artboard and never appear on the slide.

On a touch screen, swipe left for the next step or slide and right to go back. A **Slide** or **Fade** transition follows your finger and finishes when you let go. A **Cut**, **Morph** or **Fly between artboards** transition plays in full when you let go. A short, slow swipe changes nothing. Web page boxes, video controls, boxes that scroll and selected text keep their own gestures, so a swipe never starts on them. Vertical scrolling and pinch zoom work as usual. With reduced motion the slide still changes but does not follow your finger.

- **Reveal steps.** Right-click a box and choose **Reveal at step 1**, **2** or **3** instead of **Always visible**. The box appears when you advance to its step. Boxes sharing a number arrive together.
- **Kiosk.** Give an artboard a **Length** and the deck holds there for that long, then advances, with a thin progress bar. Add `kiosk` to the link to loop the deck at the end, for signage.
- **Sub-slide stacks.** Right-click an artboard and choose **Stack under the previous slide** to make it a step of that slide. The overview shows one card, and the inspector's **Stack** row says which slide the artboard belongs to.
- **Morph.** When consecutive slides both hold a box with the same **Morph match** name (such as `hero`), the transition moves, resizes and recolours that box instead of cutting. A deck-wide **Morph** transition does the same for every matched pair.
- **Narration.** Each artboard's **Speaker notes** can be read aloud. In the Inspector's **Document** section choose a **Voice**, optionally a second voice to **Blend with**, the **Speed** and a **Lead-in** and **Tail** in milliseconds. **Show captions when presenting** shows the words as they are spoken. The voice runs on your device. The same notes become the soundtrack of a video export, slide audio in a PowerPoint export and the narrated film in a [SCORM package](/info/create/exporting.html#scorm-course-packages).

The deck is also a link. `?present` opens the deck and `s=` picks the slide: a position, an artboard id or `id.step` for a build step. The address follows the current slide, so the link you send opens on that slide. [Reserved URL parameters](/info/url-parameters.html#what-happens-on-open) documents both.

**Present with camera** places your camera, a logo and a name caption over the slides, with private controls and saved scenes; see [Presenting with camera](/info/presenting.html). A **Web page** box can take the clicker during a talk when you turn on **Make interactive** in its inspector. At its **Focus on click** step, Up and Down control the page while Next continues the deck. [Live pages that take the clicker](/info/interactive-pages.html) covers focus styles, scroll stops and site approval.

<!--i:eti-map-pin-->
## Where to go next

- **[Text in Lolly Design](/info/text-composition.html)**: editing text on the canvas, flowing articles through frames and typography.
- **[Animating](/info/animating.html)**: keyframes, depth, the scene camera and Lift layers.
- **[Lolly Chart](/info/chart.html)**: a table drawn as a vector, statistical, 3-D or cinematic chart, which a box holds like any other tool.
- **[Import a design](/info/design-import.html)**: open Figma, Penpot, Illustrator, InDesign, Affinity and DXF files as editable boxes, and editing timelines as a sequence.
- **[Share a design with rules](/info/create-a-tool.html)**: turn a Lolly Design document into a tool with only the inputs you choose.
- **[Export a file](/info/exporting.html)**: formats, sizes, print units and video.
