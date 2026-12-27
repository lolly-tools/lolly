# Ask Lolly

Ask Lolly answers a question with the matching section of these guides, quoted word for word, with its page cited and an **Open in docs** link to that section. Nothing is generated: the answer is found and quoted on your device.

Under the quoted section are the places in the app that match the question: a tool, a utility, a saved project, a catalogue asset, a setting or a page of the app. Each row only navigates. Nothing in an answer changes a setting, opens a file or acts for you. An [instruction](#changing-what-is-open) is different: with a tool or a Design document open, words such as `make the heading blue` change that piece and offer **Undo**.

<!--i:eti-chat-->
## Asking a question

Type into the question field at the foot of the view and press Enter. Anything shorter than two characters is ignored. Answers stack above the field, newest last.

![Ask Lolly, open and empty: the question field at the foot of the view, with the note that answers come from the docs](/t/url-shot?url=%2F%23%2Fask&width=1200&height=820&waitMs=2200&format=svg&walker=1&filename=ask-view)

::: note Follow-ups stay local
Short follow-ups such as `what about PDF?` after an export question, or `darker` after a colour edit, refine the previous turn in place and show **Refining previous turn · Ask fresh** so you can clear it with one tap. A colour follow-up applies only to the same field on the same piece. Say `undo that` for the previous Ask edit, or `undo` for the latest change on the open piece. Longer questions stand alone. Reloading clears the conversation.
:::

The first word of your question decides what leads the answer:

| You start with | What leads |
|---|---|
| *where*, *find*, *open*, *show*, *go to*, *goto*, *take*, *jump*, *navigate*, *switch* | the places in the app that match |
| *make*, *create*, *generate*, *build*, *design*, *convert*, *resize*, *compress*, *remove*, *strip*, *export*, *render*, *add* | the tools that match |
| anything else - including *how do I* and *what is* | the documentation section, which is the default |

Both halves are always retrieved, so a misread question only reorders the answer.

Matching drops common question words (*how*, *do*, *I*, *the*, *my*). It ranks a section by how many of your other words it covers, then by where they matched: a heading counts for more than body text. Matching is by substring, ignoring case and accents, so a typo is not corrected. When nothing matches, Ask says so and points at the documentation index.

**Better matching** is optional. After your first answer, Ask can offer a small matching model, with its download size. The model matches a question to a guide that uses different words for the same thing. It downloads only when you agree, runs on this device and changes only which sections rank first. The answer is still the documentation's own words. You can also download it as **Ask matching model** under **Settings → Preferences → Available offline** ([Available offline](/info/dashboard.html#available-offline)).

<!--i:eti-clipboard-->
## What comes back

An answer card has a fixed order:

1. **The section itself**, with its paragraphs, lists, tables, code, images, charts and figures. Tap a picture or its enlarge button to inspect it with zoom and pan; on a phone, pinch or double-tap to zoom. Audio and video have playback controls and never start automatically. In-app and documentation links stay live; a link to another site shows as plain text. A long section ends in **Show more**, which opens the rest in place.
2. **The citation** - *Page › Heading* - and the **Open in docs** link to that exact section.
3. **More in the docs** - up to four other sections that matched, as links.
4. **The in-app rows**, under the same group headings Search uses.

The answer comes from the published documentation page in the language available for your app. Screenshots, diagrams and captions are the same ones that page shows. If the page is unavailable, Ask tries its English Markdown twin, then the short extract from the search index. The citation and **Open in docs** link still point at the source section.

<!--i:eti-pen-->
## Changing what is open

With a tool or a Design document open, type what to change, in Ask or in [Lolly Search](/info/search.html):

- `make the heading blue`
- `bigger title and hide the photo`
- `set the name to Ada Lovelace`
- `undo`

Lolly makes the change, says what changed and shows **Undo**. One Undo reverses the whole instruction. In Search you see the change first and press Enter to apply.

- **Colours** come from your design system first, then the standard colour names. A small misspelling still matches.
- **Which one?** When your words fit more than one thing, Lolly asks and waits for your choice. In Design, select a layer first, then use *it* in your words.
- **No.** A locked or managed control stays as set. An out-of-range size or off-brand colour offers up to two valid choices, such as `Use 800` or the nearest design-system colour, and changes nothing until you pick one. An instruction applies in full or not at all.

No AI model is needed. The instructions are read as English; the names of controls and layers match in the language you use. Words Lolly cannot read change nothing. If your device has its own AI model and AI use is allowed, Ask may offer an **AI suggestion**, which changes nothing until you choose **Apply**.

A question such as *how do I change the colour?* is still answered from these guides, and never changes your work.

<!--i:eti-map-pin-->
## Where it lives

The route is `#/ask`. It has no tab and no tile in the Utilities grid. You reach the view from the search bar or by its address.

- <!--i:search--> **From search.** Choose **Ask Lolly** below the search results. On desktop and iPad, the answer opens over your work. Follow a citation in the same window, dock the window beside your work, or close it to return. On a phone, Ask opens as a full page.
- <!--i:link--> **From a link.** `#/ask?q=how%20do%20I%20export%20a%20transparent%20png` opens the view with that question already asked. The hash only seeds the first question. Questions you type afterwards are answered in place and never change the address.

In the sidebar or floating reader, open the contents menu. **On this page** jumps to a heading. **Pages** opens another guide in the section. Choose **Back** to return to your question or **Close documentation** to return to your work.

Press **Enter** to ask or **Shift-Enter** for another line. On the full page, use the back button to return.

Answers stay for this session: they are still there if you leave and come back, and a reload clears them. Nothing is written to storage, so there is no history to manage.

<!--i:eti-download-->
## Offline

Answers use the documentation site's search index, published pages and media files, fetched by name. Ask works with no connection once those files are cached. Reading the guides in the app caches them. **Guides & docs** under [Available offline](/info/dashboard.html#available-offline) takes the whole site, screenshots included, in one download.

Without these files the documentation half of an answer does not appear, and no error shows. The in-app rows still appear, because they match against data already on the device.

<!--i:eti-lock-->
## Privacy

Your question never leaves the device. Matching runs locally against files fetched by name, so what you typed is not part of any request. No server sees your question, no account has it and no record remains after you reload. The [Privacy Policy](/info/privacy.html) lists everything the app fetches or sends.

---

**Related:** [Lolly Search](/info/search.html) for the bar that hands questions over. [Collaborating with agents](/info/collaborating-with-agents.html) when you want a local or cloud assistant to draft copy, fill a tool or co-edit an open design rather than quote these guides. [Using Lolly](/info/using.html) for the rest of the app. [Lolly Settings](/info/dashboard.html#available-offline) for taking the documentation offline first.
