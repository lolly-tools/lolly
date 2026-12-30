# Agenda screens and programmes

Make foyer screens, room schedules, an attendee page and calendar files from one programme table.

::: try lineup-screen foyer-sign studio-door-sign
:::

<!--i:eti-checklist-->
## Make your programme

::: steps
- <!--i:eti-sparkles--> **[Choose a starter](#start-from-a-starter)** Each one has a sample programme.
- <!--i:eti-table--> **[Add your sessions](#enter-the-programme)** Type them, or bring in a spreadsheet.
- <!--i:eti-monitor--> **[Choose a layout](#screens-that-rotate)** A screen, a list or a page for attendees.
- <!--i:eti-package--> **[Export](#the-event-kit)** One file, or a ZIP with everything.
:::

::: figure agenda-one-table
One table for every screen, page and file.
:::

<!--i:eti-file-plus-->
## Start from a starter

::: cards
- <!--i:eti-calendar--> **[Conference day](/t/agenda?template=conference-day)** An A4 timetable with a colour for each track.
- <!--i:eti-monitor--> **[Foyer screen](/t/agenda?template=foyer-screen)** Large start times on a tall screen.
- <!--i:eti-map-pin--> **[Room screen](/t/agenda?template=room-screen)** The session on now, and the next one.
- <!--i:eti-users--> **[Interactive programme](/t/agenda?template=interactive-programme)** A web page with search and calendar files.
- <!--i:eti-animation--> **[Animated overview](/t/agenda?template=animated-overview)** Sessions drop in as colour tickets.
- <!--i:eti-clock--> **[Starting soon](/t/agenda?template=starting-soon)** A countdown to the next session.
:::

There are also starters for a two-day event, a meetup, a keynote, a break, the event close and a wide ribbon screen.

<!--i:eti-table-->
## Enter the programme

![The Agenda sidebar, grouping its controls by what they change: content first, then style, then layout](/t/url-shot?url=%2F%23%2Ftool%2Fagenda&width=1440&height=900&waitMs=2600&format=svg&walker=1&cropSelector=.sidebar&filename=agenda-editor)

1. Open **Edit programme** and type into the grid, or paste cells from a spreadsheet.
2. For an Excel or CSV file, use **Import programme**, then **Review import**. Choose **Add sessions** or **Replace programme**.
3. Set the event's **Time zone**, so every screen uses the event's time.

**Shift times** moves one session or all of them. **Undo table edit** takes back the last change.

::: details Dates, times and checks
Dates are YYYY-MM-DD. A blank End means one hour. For a session that ends the next day, add an **End date**.

Wrong dates, repeated IDs and unclear daylight-saving times are listed as problems. Fix them before you export. Two sessions at once in a room or track, or for one speaker, give a warning. A cancelled session stays in the calendar and on the attendee page, and is not on the screens.
:::

::: details Import limits and session IDs
Paste a table, or choose an Excel, CSV or TSV file of up to 8 MB. A table can have 10,000 rows. Extra columns stay in the table.

Keep the **Session ID** when you change a session. With the **Event ID**, it connects the change to the calendar entry and link people already have. An older programme gets IDs the first time you edit the table.
:::

::: details Keyboard editing
Arrow keys select a cell. Enter or F2 starts editing. Enter saves and moves down, Shift+Enter moves up, Escape cancels and Alt+Enter adds a line. Shift and the arrows select several cells to copy, paste or delete. Tab leaves the grid.
:::

<!--i:eti-monitor-->
## Screens that rotate

Choose a **Layout**, then set **Room on this screen**, **Track on this screen** or **Day on this screen** to show a part of the programme. **Reading distance** sets the type size for a desk, a room or a hall. A long programme moves through several scenes.

| For | Layouts |
|---|---|
| The whole event | Programme overview, Timetable, Programme list, Track chapters |
| What is on now | Departures, Now and next, Session spotlight, Wide ribbon, Room wall |
| Before, between and after | Starting soon, Intermission, Event close |

::: details Check scenes and times
**Scenes and coverage** shows each scene, how long it stays, the smallest text and any problems. **Reference time** fixes one moment, and **Preview this time** shows the screens at that moment. **Scene order** takes session IDs.

Without a time zone, a screen uses its own clock. Text is never made smaller to fit more sessions on one screen.
:::

::: details Programme styles, backgrounds and motion
**Programme style** has ten designs, from **Swiss** rules to **Festival** tickets. Colours, fonts, corners and spacing come from your design system, and each track gets its own colour from your [colourway](/info/colourways.html). For direction signs to match, use **Signal** or **Orbit** here and in [Signage](/#/tool/wayfinding-signage).

**Motion** is **Calm**, **Editorial**, **Expressive**, **Broadcast**, **Cascade**, **Slide across** or **Still**. An exported loop has no jump. A device set to reduced motion shows no movement.

**Use only design system colours** is on by default and keeps the **Background** plain. Turn it off for patterns and blended colours. The design system's logo is on every screen until you choose an **Event logo**. To remove the logo, turn off **Design system logo**.
:::

<!--i:eti-users-->
## The attendee page

Choose the **Interactive page** layout and export HTML. People can search, filter, open a session, print and add sessions to their calendar. Put the file on any website. The file also works offline. Your programme text is not translated.

::: warning Export again after a change
An exported page, screen or video keeps the programme you exported.
:::

<!--i:eti-clock-->
## Video and its clocks

A video cannot follow the real time, so choose a **Video time**.

| Video time | The video shows |
|---|---|
| Evergreen programme | The programme, with nothing marked as on now |
| Snapshot at reference time | One moment |
| Rehearsal from reference time | The day moving on from that moment |

On a live screen, Space pauses and the arrow keys change scene.

<!--i:eti-file-->
## PowerPoint, PDF and print

PowerPoint and PDF use as many pages as the programme needs. **PowerPoint content** is **Editable text and shapes** or **Embedded video and readable slides**. Install your brand fonts on the computer that shows the slides.

::: details Video in PowerPoint
The slides include an MP4 that plays and loops, a still and readable pages. This was tested in PowerPoint for Mac, and not yet in Windows or on the web. A browser that cannot make H.264 video offers the editable version. You can also export MP4 or WebM alone.

A single picture that would need several pages is refused, and the message shows the reason.
:::

<!--i:eti-package-->
## The event kit

**Export ZIP** makes everything at once: the attendee page, a foyer screen, a screen for each room, a PDF, a poster and an ICS calendar. Tick **Include video in event kit** to add an MP4.

::: details Event kit limits
Up to 32 rooms, 32 MB of pictures and fonts in each HTML file and 256 MB for the kit. The kit's video can be ten minutes long, so export a longer one alone. The ZIP also has a contact sheet of scenes and a README. The PDF and the poster show the same moment.
:::

<!--i:eti-code-->
## Authoring contract

For tool authors who want an export like the attendee page.

::: details Portable presentations and the table editor
`render.portable: true` declares a tool's `presentation.js`. The loader fetches the script and verifies it with the other signed tool files. Trusted installed tools can export the script with their markup through `ExportOpts.portableDocument`. Remote and sideloaded tools cannot.

The presentation can put `__lollyPresentation` on a `[data-presentation]` element. Its `prepare(format, opts)` returns a function that restores live playback after an export, including one that failed. The per-canvas frame clock gives the same frames every time. Hooks do not use the DOM. From engine 1.216, export hooks also receive the current input model.

`tableEditor` is an additive hint in the input model. Fields have stable keys, saved column names, optional aliases, editors, paired dates and primary, required and identity flags. Labels can be translated without changing the saved headings. Any tool can use this editor.
:::
