# Share a design with rules

Turn a Lolly Design document into a small tool. You choose what people can change, and the rest of the design stays fixed. They fill in the fields and export a PNG, SVG or PDF.

These tools work the same way. Open one and change the words.

::: try business-card crew-certificate foyer-sign
:::

<!--i:eti-checklist-->
## From a design to a tool

::: steps
- <!--i:eti-upload--> **[Bring the design](#bring-the-design)** Draw it in Lolly Design, or drop a PDF or an `.ai` file.
- <!--i:eti-sliders--> **[Choose the inputs](#choose-the-inputs)** Pick the words and pictures people can change.
- <!--i:eti-eye--> **[Preview and share](#preview-and-share)** Try the form, then download one `.lolly` file.
- <!--i:eti-package--> **[Use the finished tool](#use-the-finished-tool)** People open the file and fill in the fields.
:::

<!--i:eti-upload-->
## Bring the design

- **A Lolly Design document.** Open the **File menu** and choose **Share with rules**.
- **A Canva PDF, or an Illustrator `.ai` file saved with PDF compatibility.** Drop the file onto Lolly, choose **Share with rules** and pick the pages.

::: details Fixing an imported PDF or Illustrator file
**Compare with source** shows the original page beside your copy, for files of 30 MB or less. The list of conversion notes has a **Review object** button for each problem. When you have checked the page, choose **Mark source reviewed**. The original file stays in your own saved document and is not in the tool you share.

- **Missing font.** Open **Review fonts** under **Source and fonts**. Choose a replacement, or press **Add font** to install the complete font. The font inside a PDF can lack letters that a new name needs.
- **Text in pieces.** Select the pieces on one artboard and choose **Combine as text**. The new text takes the style of the first piece.
- **Letters drawn as shapes.** Select the shapes and choose **Replace selected artwork with text**. Undo brings the shapes back.
- **Words inside a picture.** Remove the words in the app that made the picture. Text placed on top cannot hide the old words.
- **An `.ai` file that does not open.** Save the file again with PDF compatibility on, or export a PDF or an SVG.
- **Motion, linked tools and custom CSS.** Replace them with still artwork, because a shared tool exports stills only.
- **Colours.** CMYK colours are approximate on screen. Compare them, or use an RGB file.

**Replace source file** brings in a corrected PDF or `.ai` and keeps your rules. Confirm each artboard and each linked object, then apply. **Cancel** changes nothing. When you drop a new file instead, the rules start again.
:::

::: details Start from the design system
Choose the design system before you draw, then use its fonts, colours and templates. For imported artwork, **Apply design system** under **Source and fonts** shows the replacement fonts and lets you match each colour before you apply them. The tool you share keeps the look you finished with.
:::

<!--i:eti-sliders-->
## Choose the inputs

1. Select a text or a picture and press **Make editable for recipient** on the bar beside the selection.
2. Give the field a short label.
3. Press **Preview as recipient** beside **Share** and try the form with a long name.

![A field for a last name in Rules, with its label, default text and controls](/info/shots/design-rules-inputs.svg)

<!-- Regenerate this vector UI capture with LOLLY_DESIGN_TOOL_TEST_URL=http://127.0.0.1:5173 LOLLY_DESIGN_TOOL_SHOTS=1 node --test --test-name-pattern='designer UI' tests/design-tool.browser.test.ts. It requires authoring actions before capture. -->

Text that does not fit blocks the export. Lolly never cuts a name short or makes the text smaller than your minimum.

::: details Limits you can set for each field
Open **Rules** on a field to set these.

| Field | Limits |
| --- | --- |
| Text | Default, help, required, character limit, wrapping and maximum lines |
| Text size | Fixed, or shrink to fit with a minimum and a maximum. You can also give people a size control. |
| Typeface, weight and colour | A list of approved choices, starting from the colours of your design system |
| Image | Uploads or a list of approved pictures, with a minimum size in pixels and the allowed formats |
| Image placement | How far people can move and zoom the picture |
| Image fit | Fixed, or a choice of **Fill frame** and **Fit inside** |

**Choose from approved options** limits a field to a list. **Make fixed** takes the field away and keeps your value. **Control** switches between one line and several lines.
:::

::: details Find, select and link fields
- Hold Shift to select several objects. Alt-click selects an object under another one, or inside a group.
- **Find content** in **Tool setup** lists every text and image. **Editable areas** shows or hides the outlines.
- **Link selection** in a field's **Rules** uses the same field for a second object or artboard. **Unlink** separates one of them. **Find matching objects** suggests matches on other artboards.
- If you delete a linked object, link the field again before you share.
:::

<!--i:eti-eye-->
## Preview and share

1. Choose **Preview** and try new text, pictures and every layout.
2. Choose **Share .lolly**, name the tool, add instructions and pick the export formats.
3. **Check file** shows the artwork, the fields and the file size. Press an issue to go to the rule, the object or the font.
4. Download the file, then choose **Save Design master**.

::: note Keep your own copy
The shared file does not replace your Lolly Design document. Save the document again after you share, because it has the rules for the next version. Keep the `.lolly` file too, so that you can restore this version.
:::

::: details Checks, credits and versions
- **Sample controls** has **Test limits**, **Reset samples**, **Reset to theme** and **Use as defaults**. Only **Use as defaults** changes your design.
- Before the download, Lolly checks the rules, fonts, characters, pictures and text layout in every combination of choices.
- Credits for approved pictures go in the file. If a picture has terms that hold it back, the share dialog asks you to confirm that you have permission. Otherwise replace the picture.
- The file has its own colours and fonts, so another person's design system does not change the fixed artwork.
- **Try downloaded file** opens the file in a separate preview.
- New content makes a new version. People choose when to install the new one, and their saved work stays on the version they used. Lolly refuses a version number that was already used for other content.
:::

<!--i:eti-package-->
## Use the finished tool

People drop the `.lolly` file into Lolly, read the trust prompt and install the tool if they trust the sender. They edit the fields and press **Download**. The tool also works offline.

**Preview** hides the fields so the result fills the screen, and **Edit inputs** brings them back. **More** has other formats, saved variants and history. Nobody can edit the layers in the finished tool.

::: details Partner programmes, and the command line
On Lolly Work, a brand team can publish the `.lolly` file to a partner programme. Work builds the tool again from the file's data, so no code from the file runs. [Partner templates](/info/manage/partner-templates.html#publish-a-template)

From a terminal:

```sh
lolly run welcome.lolly --trust-tool --firstname=Sam --lastname=Rivera \
  --export=png --output=welcome.png
```

This needs Lolly's browser renderer and a current web build. `--trust-tool` accepts the tool for this run only, and your rules still apply.
:::

<!--i:eti-palette-->
## Themes, layouts and shared names

These are optional. Add them when one tool has to make several versions.

::: details Make themes and layouts
**Layouts.** With several artboards, choose **Add layout choice**. People pick a layout and the tool changes to that artboard and its size. Link each field to the matching objects on every artboard, so their words stay when the layout changes.

**Themes.** Choose **Add choice**, then **Edit options**:

1. Name the choice and its first option.
2. Choose an artboard, set field defaults or capture the look of selected objects.
3. Duplicate the option, then change its name, pictures, colours and type.
4. Choose **Add preview thumbnail** for a small picture of the option.

For each field, choose **Keep recipient content**, **Editable after choosing** or **Controlled by this choice**. Text that people changed stays when they switch options, except in a field the choice controls. To move or resize objects, go back to Lolly Design, then return to **Rules**.
:::

::: details Share common names across assets
Set **Common input** on a field to **First name**, **Last name**, **Organization**, **Headshot** or another meaning. In Lolly Batch, add the related tools and choose **Shared inputs** to type each value once for the whole set. You can use a different value for one output and link it again later.

- Choose **Recipient**, **Presenter** or **Shared person**, so two different people are never mixed up.
- The value comes from **Project brief or entered text**. Choose **The person using the tool** to fill the field from that person's own profile.
- For one object with a full name, choose **Build text from first and last name** and set the order.
- Each output keeps its own limits, so a long name can fit a slide and need a correction on a badge.
:::

::: details Arrange the reader experience
Choose **Sidebar** for a form beside the design, or **On-canvas** to edit by pressing the design itself. Drag the handles to set the order of the fields. With a keyboard, focus a handle and press Space, use Up and Down, then press Space to drop or Escape to cancel. **Rules** has move up and move down buttons too.
:::

::: details Rules shortcuts
| Shortcut | In Rules |
| --- | --- |
| Shift-E | Make the selected text or images editable |
| Shift-P | Switch between Rules and Preview |
| Cmd/Ctrl-Z | Undo. Preview samples have their own history. |
| Cmd/Ctrl-Shift-Z | Redo a rule change |
| Cmd/Ctrl-F | Find editable text and images |
| Shift-H | Show or hide the outlines of editable areas |
| ? | List the shortcuts |
| Escape | Close the overlay, leave Preview or clear the selection |
:::

<!--i:eti-users-->
## Ask a partner to update a headline and photo

On a Lolly Work instance with field requests on, a partner can edit chosen fields in a browser or on a phone. Their changes return to your team document.

1. Make the headline and the photo editable, and give each a clear label.
2. Open **Share** and choose **Request field edits**.
3. Tick the fields, choose **Review before applying** and press **Create field link**. Send the link.
4. When the partner answers, open **Review responses** and choose **Accept changes** or **Decline**.

::: details Team projects, direct edits and what a partner sees
- A new design goes in a team project first. Choose the project, name the document and press **Save to project**. For a design that is already there, press **Save fields to this design**. During a live collab, share the new rules in a project copy.
- **Apply to the shared document** lets the partner save without your review.
- An image field must allow uploads before a partner can replace the photo.
- The partner sees the current headline and photo, the allowed formats and any minimum size. They can leave a field as it is, and finish with **Send for review** or **Save changes**.
:::

<!--i:eti-copy-->
## Other starting points

You can share almost any still tool this way. In **Projects**, open the menu of a saved piece and choose **Share with rules**. The saved piece does not change.

| To give people | Choose |
|---|---|
| A design they can change completely | **Save as a template** |
| A tool with only the fields you chose | **Share with rules** |
| A finished picture or document | **Export** |

::: details Rules for a tool other than Lolly Design
1. Select the inputs that people can edit. **Find an input** searches the list, and **Show editable inputs only** hides the others.
2. Open **Settings** to name a field, lower a text limit, narrow a range of numbers or shorten a list of choices.
3. Drag the handles to set the order.
4. Choose a sidebar or an **Edit inputs** button, then **Preview** and **Share .lolly**.

For example, start from a business card. Let people change the name and the job title, and keep the logo and the colours fixed.

This works with text, links, dates, numbers, switches, lists, colours and still pictures. Tables, repeating groups and font choices stay fixed. Live tools and tools that need browser code show what has to change first. Use Lolly Design for text that shrinks to fit, linked fields and layout choices.

You can also start in an open tool, from **Save as** or from the Share dialog.
:::

<!--i:eti-graduation-cap-->
## Use it for training materials

Make a course cover with fields for the title, the presenters and a picture. Training teams can then make matching covers, badges and handouts. The `.lolly` file is a tool and not a course package. [Build a course](/info/training-creators.html) · [Deliver a course](/info/training-delivery.html)
