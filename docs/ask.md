# Ask Lolly

Open Search and choose **Ask Lolly**.

- **Find an asset.** Try `show me the logo`. Choose a result to open its details. Ask searches the active design system and your uploads.
- **Start a new piece.** Try `make a QR code`. Open the matching tool to enter the details and export. To request a finished file in chat, [connect an agent](/info/mcp.html#connect-a-client).
- **Get help.** Try `how do I export a PNG?`. Choose **Open in docs** to read the full guide.

Questions leave your work unchanged. To [edit the open piece](#changing-what-is-open), give an instruction such as `make the heading blue`.

<!--i:eti-chat-->
## Asking a question

Type at least two characters in the field at the bottom. Press **Enter** to ask or **Shift-Enter** for a new line. The newest answer appears last.

![Ask Lolly, open and empty: the question field at the foot of the view, with the note that answers come from the docs](/t/url-shot?url=%2F%23%2Fask&width=1200&height=820&waitMs=2200&format=svg&walker=1&filename=ask-view)

After an export question, try `what about PDF?`. **Refining previous turn** shows when Ask uses the previous question. Choose **Ask fresh** to start again. Longer questions stand alone.

::: details How Ask ranks matches
Ask uses the first request word to order matches. A matching asset name on its own also brings assets to the top.

| You start with | What leads |
|---|---|
| *where*, *find*, *open*, *show*, *get*, *give*, *fetch*, *return*, *go to*, *goto*, *take*, *jump*, *navigate*, *switch* | matching assets and places in the app |
| *make*, *create*, *generate*, *build*, *design*, *convert*, *resize*, *compress*, *remove*, *strip*, *export*, *render*, *add* | the tools that match |
| questions such as *how do I* and *what is* | the documentation section, which is the default |

Ask looks for both guides and places in the app. It ignores common words such as *how*, *do* and *I*. Sections that match more words rank higher, with extra weight for headings. Matching ignores case and accents and finds parts of words. Check your spelling if nothing matches.

**Better matching** can find a guide that uses different words. After the first answer, Ask can offer an optional download and show its size. You can also get the **Ask matching model** under [Settings → Preferences → Available offline](/info/dashboard.html#available-offline). The model runs on this device and only reorders results. Answers still quote the guides.
:::

<!--i:eti-clipboard-->
## What comes back

Choose **Show more** to expand a long extract. Use **Open in docs** to jump to the cited heading, or **More in the docs** for up to four related sections. The app links take you straight to the matching place.

Tap an image to enlarge, zoom or pan. On a phone, pinch or double-tap to zoom. Press play to start audio or video. Links to other sites appear as plain text.

::: details Where the extract comes from
Ask reads the published page in the language available for your app. If the page is unavailable, Ask tries the English Markdown copy, then a short extract from the search index. The citation always points to the original section.
:::

<!--i:eti-pen-->
## Changing what is open

With a tool or a Design document open, type what to change, in Ask or in [Lolly Search](/info/search.html):

- `make the heading blue`
- `bigger title and hide the photo`
- `set the name to Ada Lovelace`

Lolly reports the change and offers **Undo** for the whole instruction. In Search, preview the change and press Enter to apply.

| To do this | Type |
|---|---|
| Refine a colour on the same field of the same piece | `darker` |
| Reverse the previous Ask edit | `undo that` |
| Reverse the latest change on the open piece | `undo` |

- **Colours** come from your design system first. In QR Code, try `set the ink to red`. If the palette has a close alternative, you can choose between that swatch and the standard red. Use an exact hex value to specify a shade.
- **Which one?** When your words fit more than one thing, Lolly asks and waits for your choice. In Design, select a layer first, then use *it* in your words.
- **Limits.** Locked or managed controls stay as set. For an out-of-range size or off-brand colour, choose from up to two valid alternatives. Lolly waits for your choice before applying the instruction in full.

Give instructions in English. Control and layer names can match your language. Unrecognised words change nothing. On devices with an allowed AI model, **AI suggestion** needs your approval. Choose **Apply** to use the suggestion.

::: details How Ask checks a suggestion
Ask checks the controls and options on the open piece. It can recognise an unambiguous label, a number written as text or a nearby brand colour. Review the proposed values before applying. If the piece changes while you wait, ask again to get a fresh suggestion.
:::

<!--i:eti-map-pin-->
## Where it lives

On desktop and iPad, Ask opens over your work. You can dock the window beside your work. On a phone, Ask opens as a full page. In the reader, use **On this page** for headings or **Pages** for another guide. Choose **Back** to return to the question or **Close documentation** to return to your work.

You can leave and come back to the conversation. Reloading clears the conversation.

::: details Open Ask with a link
Use `#/ask` to open Ask or `#/ask?q=how%20do%20I%20export%20a%20transparent%20png` to start with a question. Later questions stay out of the address.
:::

<!--i:eti-download-->
## Offline

Open a guide to cache its files or download **Guides & docs** under [Available offline](/info/dashboard.html#available-offline) for the full set with screenshots. Ask can still find places in the app when guide files are missing.

<!--i:eti-lock-->
## Privacy

Matching runs on your device. Ask fetches guide files by name and keeps your question out of the request. See the [Privacy Policy](/info/privacy.html).

---

**Related:** [Lolly Search](/info/search.html) for the bar that hands questions over. [Collaborating with agents](/info/collaborating-with-agents.html) when you want a local or cloud assistant to draft copy, fill a tool or co-edit an open design rather than quote these guides. [Using Lolly](/info/using.html) for the rest of the app. [Lolly Settings](/info/dashboard.html#available-offline) for taking the documentation offline first.
