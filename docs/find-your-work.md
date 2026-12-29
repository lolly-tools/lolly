# Find and recover your work

Your work stays in the browser or app where you made it. Find what you did in the table:

| What you did | Where to look |
|---|---|
| Pressed **Save as** or **Save** | [**Projects**](#find-something-you-saved) |
| Pressed **Download** | Your [downloads folder](#find-a-file-you-downloaded), and **Assets** |
| Did not save, in a [tool that saves as you work](#which-tools-save-as-you-work) | **Projects** and [**History**](#go-back-to-an-earlier-version) |
| Did not save, in another tool | The tab you worked in, until you close the tab |
| Deleted it in the app | [**Trash**](#get-back-something-you-deleted), for 30 days |

::: figure find-your-work-places
Where Lolly keeps your work
:::

With [Sync](/info/sync.html) on, your other devices have your work too.

::: details Find shared work in Lolly Work (optional)
Sign in to your organisation's Lolly and look in **Projects → Team projects**. You see the sessions you have access to, on any device. Signing in does not bring back your personal work.

In a [work collab](/info/collaborate.html#collabs-through-lolly-work-optional), wait for **Saved to work** before you leave. If a shared project is missing, check that you are in the right workspace, then ask its operator about access. Clearing browser data does not remove the copy on the organisation's server.
:::

<!--i:eti-search-->
## Find something you saved

1. Press **Home** at the top left of the tool.
2. Open the **Projects** tab, a folder icon on a phone.
3. Open the project's folder, or type in the search bar at the foot of the screen.

An item has the file name you typed, or its tool's name if you typed none. Opening an item brings back every setting.

If you cannot find an item:

- Look in [Trash](#get-back-something-you-deleted).
- Search in a folder covers that folder and its subfolders. Choose **Search all projects** to look in the rest.
- Another browser, a private window or another device starts empty. Use [Sync](/info/sync.html) or [move your work](#move-your-work-to-another-device).
- Check the account and workspace you have open.

::: details Working with Projects

- **Folders.** Put sessions in folders, and folders in folders. Drag a tile onto a folder or choose **Move to…**. A message then offers **Undo**.
- **View options**, the sliders button at the top right, has **Grid**, **Card** and **List**. Sort by name, date added, last modified, size or, in a folder, tool.
- **New asset** opens the picker. Choose **Templates** to start from a saved template.
- **Select several** on a desktop: tick tiles, drag a box around them or Shift-click. Then choose **Render selection**, **Move to…**, **New folder** or **Delete**.
- **Edit together** opens two to eight sessions side by side. **Edit as sheet** opens any selection as rows in the batch grid.
- **Render folder** exports every session in a folder and its subfolders as one `.zip`.
- **A tile's menu** has **Share link**, **Rename**, **Duplicate** and **Move to…**. Right-click the tile, or press **•••** on a phone. A link does not include pictures from your device. See [Sharing your work](/info/using.html#sharing-your-work).
- **View sessions** shows only the work made with some tools. Tick the tools in the gallery first.

![View options in Projects](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## If you closed the tab or left the tool

- **You closed the tab.** Unsaved work is gone, except in [tools that save as you work](#which-tools-save-as-you-work). Open that work from **Projects**.
- **You reloaded the page.** Your settings come back. In a tool that does not save as you work, pictures and files from your device are lost, and so is single-line text over 150 characters.
- **You pressed Home or the back button in the app.** Lolly asks about unsaved edits. **Save & leave** saves them and **Leave anyway** discards them.

::: warning Closing the tab does not ask first
Closing the tab, reloading and your browser's own Back button never ask. Press **Save as**, or **Save** in the export panel, before you leave a tool.
:::

**If you chose Leave anyway by mistake**, open the **History** page, find the edits under **Changes** and press **Open as a copy**. History keeps discarded edits for 30 days, only in tools that save as you work.

::: details Which tools save as you work
In the web app, every tool that makes a document saves as you work, such as Lolly Design, Lolly Chart, Text and QR Code. Your first change adds the work to **Projects**.

These do not save as you work:

- tools that work on a file you bring, such as Redact or Sign. Lolly never keeps a copy of that file.
- tools that record, such as Record and Lolly Screen Capture
- a tool with nothing to change, such as Countdown
- the desktop and mobile apps
- any tool while you work live with someone else

Opening the tool again from the home screen starts a new creation. Open the earlier one from **Projects**.

**3D and Lolly Darkroom** do not keep a file you load into them, such as a 3D model or a LUT. Keep the original, because the tool asks for that file again.

**With Sync on**, the work goes to your other devices. Its earlier versions stay on the device where they were made.

**In two tabs**, the last save is kept. The other work is under **Protected drafts** in History, with **Open draft as a copy**.
:::

::: details When you need to save by hand
A note beside the editing controls shows what to keep.

- **A tool that works on your file:** save your settings and keep the original file.
- **A recording tool, or a utility with no Save:** save or download the result before you leave.
- **A private collab you joined:** you have a temporary copy. Save your own before the session ends. The person who invited you keeps the document and its history.
:::

<!--i:eti-download-->
## Find a file you downloaded

Look in your browser's list of downloads. Lolly is not told where the browser put the file.

If no file appeared, press **Retry download**, under **Download**, before you leave the tool. In Chrome, Edge and other Chromium browsers, **Save file…** lets you choose a folder.

Lolly also keeps:

- **A copy of the file**, in **Assets** under **Your uploads**. A video or a file over 50 MB asks first, and a zip is not copied. To stop the copies, turn off **Save my renders to my library** in **Settings → Preferences → Your renders**.
- **The settings of your last 24 downloads**, under **Recent exports** in **Projects**. Pictures and files from your device are not included.

::: details In the desktop and mobile apps

- **Desktop:** files go to a **Lolly** folder in your **Downloads** folder. Press **Show in folder** under **Download**, or choose **Open Exports Folder** in the **Window** or **Exports** menu. A second file with the same name is saved as "name (1)".
- **iPhone and iPad:** pictures and videos go to **Photos**. Every file is also in the **Files** app, under **Lolly**. Lolly can add to Photos but cannot read your library. For other files, or without permission, the share sheet opens. To change the permission, open **Settings → Apps → Lolly → Photos** on your device.
- **Android:** the share menu opens. Choose where the file goes.

On iPhone, iPad and Android, a new file replaces an earlier one with the same name.
:::

<!--i:eti-history-->
## Go back to an earlier version

In [tools that save as you work](#which-tools-save-as-you-work):

1. Press **History**, the clock button beside **Undo** and **Redo**. On a phone, press **•••** first.
2. Find the version by its date and time.
3. Press **Open as a copy**. The copy is in **Projects**, and the work you had open stays the same.

To keep a version, press **Name version**, type a name and press **Keep milestone**.

In any tool, **Undo** steps back through your last 100 changes until you leave the tool or reload. With Sync on, [**Restore an earlier copy**](/info/sync.html#how-sync-keeps-your-work-safe) puts everything on the device back to an earlier day.

::: details The History panel and the History page
**The panel.** In Lolly Design, **History** is in the top bar. In tools without **Undo**, it is beside **Home**.

- **Automatic checkpoint** rows are taken as you work. **Saved version** rows are the times you saved.
- **Protected drafts** has your latest edits between checkpoints.
- **Lolly Compare** and **Check assets** help you choose a version.
- **All history on this device** shows every creation.

**The page.** In the web app, press the clock button at the top right of the home screen, or open `#/history`.

- **Recent** has your creations, with **Resume**.
- **Changes** has checkpoints, downloads and Convert results. A download has **Reopen settings**.
- **Milestones** has named versions.

In the desktop and mobile apps, the clock button opens **Your recent work**, with your latest saved sessions and exports.

**How long versions are kept.** Lolly keeps one automatic checkpoint a minute for the last hour, one an hour for the last day, one a day for 30 days, then one a week. Saved and named versions all stay. Deleting a creation moves its versions to **Trash**.

When History is full, Lolly first removes the oldest automatic checkpoints of creations you have not opened for 30 days. A save is still kept as the current work, and History shows a note if it could not keep that save as a version.
:::

<!--i:eti-folder-move-->
## Move your work to another device

| To | Use |
|---|---|
| Keep your devices the same | [Sync](/info/sync.html) |
| Move everything once | **Export my data**, below |
| Send one design or project | [A .lolly file](/info/using.html#the-lolly-file) |

1. On the old device, open **Settings → Preferences → Storage** and press **Export my data** under **Move to another device**. You get one `.zip` file.
2. Copy the file to the new device.
3. On the new device, press **Import data…** in the same place, choose the file and press **Import**.

Importing deletes nothing. Where both devices have an item, the later save is kept. Your details on the new device stay, and empty ones are filled in.

::: details What the backup file holds

- **In the file:** your profile, folders, Trash, templates and favourites; saved sessions; uploaded images, fonts and logos; copies of your downloads; design systems; preferences; Convert results; and version history from the web app.
- **Not in the file:** sign-ins, keys, the sync passphrase, the list of recent downloads, offline downloads and AI models.
- **Version history** is in this file only, not in Sync or a `.lolly` file. If the history is too large, the oldest automatic checkpoints are left out, and the export shows how many.
- **A Sync copy** also opens with **Import data…**. An encrypted copy needs your passphrase.
- **Export my data & render everything** adds a second zip, with every saved session as a finished file.
- **The terminal app** has a backup format of its own, which the other apps cannot read.

[Data transfer](/info/data-transfer.html) has the full format.
:::

<!--i:eti-globe-->
## If you clear your browser data

::: warning Clearing this site's data removes your work
Lolly cannot bring your work back. First press **Export my data** in **Settings → Preferences → Storage**, and keep the file somewhere else.
:::

You lose saved work, pictures, fonts, design systems, version history and offline downloads. You still have files you downloaded, an **Export my data** file, a [Sync](/info/sync.html) copy and links you shared.

![Storage in Settings, on a phone](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Clear all my data**, at the foot of Storage, asks you to type a word and turns off Sync. It then removes the same things from the browser, with your profile, settings, Trash, Convert results and AI models.

**When space is low**, the browser may clear Lolly's storage by itself. To ask the browser to keep your work, open **Settings → Preferences → Available offline** and press **Protect downloads**. If you see **Protected** there, the browser has agreed. If not, keep a recent export.

Clearing a web browser does not touch the desktop and mobile apps. [Settings](/info/dashboard.html#storage) has the buttons that free space.

::: details Where the desktop and mobile apps keep saved sessions
There is one file for each saved session, in a `saved-state` folder:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, or the same path under `$XDG_DATA_HOME`
- iPhone, iPad and Android: the app's own storage, which the Files app does not show

Pictures of the sessions are in `saved-state/previews/`. Uploaded pictures and design systems are in the app's internal storage. The terminal app and the command line [read the same folder](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Get back something you deleted

Press **Undo** in the message that follows a delete. Later, within 30 days:

1. Open **Trash** in **Projects**, in **Assets → Your uploads** or in **Settings → Preferences → Storage**.
2. Press **Restore** beside the item. It goes back to its folder.

Saved sessions, folders, uploads and fonts go to Trash, and a session keeps its version history there. **Delete forever** and **Empty Trash** remove items for good.

::: warning Some deletes are immediate
A design system, a logo or your profile photo does not go to Trash. The command line and the terminal app also delete at once.
:::

An **Export my data** file, or **Restore an earlier copy** in Sync, can bring back what Trash does not have.
