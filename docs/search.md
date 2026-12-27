<!--
Checked against shells/web/src/components/search-bar.ts, components/spotlight.ts,
lib/search/{match,registry}.ts, the providers under lib/search/providers/ and the
ROUTES table in main.ts. Two facts to keep in step with the code:
- providers/index.ts registers tools, utilities, projects, catalog, settings, docs
  and ask. The Places provider (providers/places.ts) is written but not registered,
  so the page says search does not list the app's own workbenches yet.
- providers/settings.ts indexes the category flags plus a hand-listed set of
  standalone flags, so the page says "the feature flags", not "every feature flag".
-->

# Lolly Search

<a id="search"></a>

Press **Ctrl-Space** and type two letters. Lolly shows the tools, saved work, assets and settings that match.

<!--i:eti-search-->
## Open search

On desktop or iPad, choose **Search** or press **Ctrl-K** (**Cmd-K** on Mac). On a phone, tap the search field at the foot of a browse screen. Type at least two characters for matches.

<!--
SHOT NOTE (srch-footer-closed): the bar `footerNav()` writes is
`[Open] [Settings] <search> [Verify] [Docs]` (components/footer-nav.ts).
Batch moved out of this bar to the Projects top bar.
-->

![the persistent search bar at rest: Open and Settings on the left, the search field with its magnifier icon and a Ctrl-Space hint chip, the Verify shortcut to Lolly Verify and Docs on the right](/t/url-shot?url=%2F%23%2F&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&walker=1&format=svg&cropSelector=.gallery-footer&dark=1&filename=srch-footer-closed)

::: cols
## The bar shows on

- The Tools gallery, Utilities, Assets and Projects
- Settings
- The guides you read inside the app

## The bar steps aside in

- A tool's own canvas, and Lolly Multi-edit
- Batch, Lolly Verify, Convert, Lolly Compare, Prepare for sharing, Lolly Rebrand and History
- The spreadsheet, Lolly Colour Lab, Unpack, Read and extract, Lolly Script audio and the component library
- Lolly Design System Setup and Ask Lolly, which has its own question field
:::

The keyboard shortcut also opens Spotlight inside a tool. Outside the app, the installed apps answer `lolly://` links from a launcher, a Shortcut or a terminal. On Linux, the GNOME Shell search provider and KRunner list Lolly's tools by name. See [The lolly:// scheme](/info/url-app-links.html#the-lolly-scheme).

<!--i:eti-grid-->
## What it finds

Choose [Ask Lolly](/info/ask.html) at the top of Spotlight to send your search as a question. Try `show me the logo` to see matching assets.

Below Ask, results are grouped by kind. The current view’s group comes first.

| Group | What it matches | Try typing |
|---|---|---|
| **Tools** and **Utilities** | Tool names, descriptions and tags. A name stays findable by its English word even when the app is in another language. | `qr`, `chart`, `pdf` |
| **Projects** | Your saved sessions, by name, file name and the tool that made them, and your folders by name. Not the text inside a session. | a file name you used |
| **Assets** | The design system's images, logos, audio and fonts, and your uploads, by name, id, tag, category and format. Not what is in the picture. | `logo`, `svg` |
| **Settings** | Every settings section, the four accessibility preferences and the feature flags, by name and by the words people search for. | `dark mode`, `calm`, `storage` |
| **Docs** | Every published page and heading of these guides, with the page you meant ahead of its own sections. | `export` |

Matching ignores case and accents, so `cafe` finds "Café". Search does not list the app's own workbenches yet, such as Lolly Verify, Convert, Unpack, the Lolly Colour Lab and the spreadsheet. Open them from the **Utilities** tab, or open Lolly Verify from the bar.

<!--i:eti-link-->
## What happens when you pick a result

On the Tools gallery, Utilities, Assets and Projects, the grid filters as you type. In Settings and the guides, the screen behind does not change. On every screen, the group for that screen comes first in the panel and shows more rows. The Tools, Utilities, Projects and Assets groups end with a **See all in …** row that opens a full results view.

**Folder-scoped search in Projects.** When you open Spotlight while browsing inside a project folder (`#/p/<folderId>` or a team project subfolder), Spotlight defaults to **In *Folder*** and shows a scope bar at the top with **In *Folder*** and **Search all projects**:

- Matches from that folder and its sub-folders lead under **In *Folder***, and **See all in *Folder*** keeps you inside that folder with the filter applied.
- Press **Search all projects** in the scope bar (or select the keyboard-reachable **Search all projects** row below the folder matches) to search every folder. When the current folder has no matches, Spotlight notes **No matches in *Folder*** and lists matches from **Other folders** below, each badged with its folder path even on narrow phone screens.

![Spotlight with Ask Lolly above the matching tools and guides for chart](/t/url-shot?url=%2F%23%2F&width=1440&height=820&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&waitSelector=.gallery-view%5Bdata-shots-settled%5D&drive=click%3A%5Bdata-spotlight-open%5D%3Bpress%3Ac%7Con%3D.spotlight-input%3Bpress%3Ah%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3At%3Bwait%3A900&walker=1&format=svg&cropSelector=.spotlight-panel&dark=1&filename=srch-spotlight-results)

Every result is a link you can bookmark or paste. A tool opens at `#/tool/<id>`, and `#/settings?tab=<device|brand|caps|activity>` opens Settings on that tab. A **Projects** result points at a saved slot on this device (`#/tool/<tool>?slot=…`), so that link works only on this device.

<!--i:eti-keyboard-->
## Keyboard

- **Ctrl-Space** jumps to the field. On a wide screen with a mouse or trackpad, a small `⌃␣` chip in the empty field shows the shortcut. Cmd-Space also works where the system allows, but macOS keeps Cmd-Space for Spotlight. Use Ctrl-Space.
- The **arrow keys** walk every row across every group.
- **Enter** opens the first match. If nothing matches, Enter asks Lolly.
- Press **↓** once to highlight **Ask Lolly**. **Enter** opens the highlighted row. **Cmd/Ctrl-Enter** opens the row in a new tab.
- **Escape** backs out a step at a time: it closes the panel, then clears what you typed, then leaves the field.

<!--i:eti-gauge-->
## Limits

- Search reads names, labels and tags, never contents.
- Results only navigate. Nothing in the panel deletes, renames or changes a setting. The one exception is an instruction typed with a tool or a Design document open, which [changes that piece](/info/ask.html#changing-what-is-open) when you press Enter.
- The Spotlight window offers shortcuts before you type. On a phone, the results above the search bar appear after two characters.
- Matching is by exact substring. Typos are not corrected.
- Search runs on your device, from data already there, except for **Docs**. The first search fetches this site's search index, the same file the site's own search uses. What you type is never part of that request. Offline, the Docs group is missing.

---

**Related:** [Your favourites](/info/favourites.html) for keeping the tools you use in view. [Using Lolly](/info/using.html) for the gallery, Projects and Assets that search reaches. [Lolly Settings](/info/dashboard.html) for the deep links behind each settings result.
