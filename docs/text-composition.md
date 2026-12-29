# Text in Lolly Design

Set a headline, run a long article across pages or curve text around a badge in Lolly Design. The words stay editable.

<a id="text-in-design"></a>

![A heading and one article in two balanced columns](/t/url-shot?url=%2Fdesign%3Ftemplate%3Dpublishing-field-notes%26_sel%3Darticle&width=1200&height=840&dpi=96&waitMs=3000&format=svg&walker=1&chrome=1&filename=publishing-columns&try=1&waitSelector=svg%5Bdata-text-frame%3D%22article%22%5D&drive=press%3A0%3Bwait%3A600&css=.fc-toolbar-dock%7Bvisibility%3Ahidden%21important%7D)

::: steps
- <!--i:eti-type--> **Add text** In [Lolly Design](/#/tool/design), press **T** and click, or drag a frame.
- <!--i:eti-palette--> **Style the text** Use the text bar or the Inspector for font, size, weight and colour.
- <!--i:eti-link--> **[Continue on another page](#flow-an-article-through-frames)** Link frames for a long article.
- <!--i:eti-download--> **[Export](#share-and-export)** Fix any text that does not fit first.
:::

The examples on this page are templates. In the template picker, choose **Publishing**.

<!--i:eti-type-->
## Headings and paragraphs

Text you add with a click grows as you type. Text in a dragged frame wraps to the frame. Double-click to edit, press **Shift+Enter** for a line break and choose **Done** to finish. **Escape** cancels the edit.

For better line endings, set **Composition** to **Best paragraph** for body text or **Balanced heading** for a headline. **Avoid short last line** prevents a single word on the last line.

To try this, open a design and change the words.

::: try festival-poster city-guangzhou doors-post
:::

::: details Emoji, clean-up and focus
- **Emoji** come from a set such as Twemoji or Noto, so an export looks the same on every device. Choose the set in **Settings → Preferences → Emoji**. The export credits the emoji it uses. [Creative rights](/info/creative-rights.html)
- **Typography cleanup** shows changes to quotes and spaces before you apply them. Formatting never changes your words.
- **Focus text** dims the other artwork while you edit.
:::

<!--i:eti-link-->
## Flow an article through frames

Select a frame and choose **Continue text**. Drag a new frame or pick one that exists, and the article runs on into the next frame. If you resize a frame, the text moves to fit.

![One article in three linked frames across two pages](/t/url-shot?url=%2Fdesign%3Ftemplate%3Dpublishing-long-read%26_sel%3Dopening&width=1200&height=840&dpi=96&waitMs=3000&format=svg&walker=1&chrome=1&filename=publishing-linked-frames&cropSelector=.tool-stage&try=1&waitSelector=svg%5Bdata-text-frame%3D%22closing%22%5D&drive=press%3A0%3Bwait%3A600&css=.fc-toolbar-dock%7Bvisibility%3Ahidden%21important%7D)

::: details Delete, copy or place linked text
- If you delete a frame, the text stays. After the last frame goes, choose **Place text** to put the article back.
- **Delete story and frames** deletes the text too.
- A copy of a frame has only the text you can see. **Copy entire story** copies everything.
- A hidden frame keeps its part of the article.
- **More paragraph settings** has the smallest number of lines before and after a break, and can keep a paragraph with the next one.
:::

<!--i:eti-pen-tool-->
## Text on a path

Choose **Text on a circle** or **Text on a path** from the Add menu. For a path, draw a guide or use one you have selected.

![Text around a circle and along a curve](/t/url-shot?url=%2Fdesign%3Ftemplate%3Dpublishing-type-in-orbit%26_sel%3Dcircular-type&width=1200&height=840&dpi=96&waitMs=3000&format=svg&walker=1&chrome=1&filename=publishing-text-path&try=1&waitSelector=svg%5Bdata-text-frame%3D%22circular-type%22%5D&drive=press%3A0%3Bwait%3A600&css=.fc-toolbar-dock%7Bvisibility%3Ahidden%21important%7D)

**Path options** has the start, end and baseline, **Flip side** and **Fit to path**, which scales the text to the length of the path. A path takes one paragraph and one unbroken line.

<!--i:eti-sliders-->
## Typography and wrapping

**More character settings** has variable font controls and alternative letters. **More paragraph settings** has indents, tabs, drop capitals and hyphenation, which works offline in English, French, German and Spanish. Save a paragraph or character style to change every use at once.

To run text around an object, select the object and choose **Text wrap**. The text follows the box or the outline of the object. The text frame must be on the same artboard.

<!--i:eti-shapes-->
## Convert text or emoji to editable vectors

Select the text and choose **Convert to paths**. Leave **Keep editable copy** ticked to save a hidden copy of the words. Then **Ungroup** to edit single letters.

::: details Before you convert
- Turn off any animation that splits the text.
- In a linked frame, **Duplicate appearance** leaves the article as it was. **Detach and freeze visible text** takes the visible words out of the article.
- Artwork that shares one opacity or clip stays grouped, because the picture would change.
:::

<!--i:eti-download-->
## Share and export

Links and `.lolly` files keep the text and a record of each font. If a font is missing or has changed, Lolly shows a warning and does not use another one. Letters that your fonts do not have use a [fallback font](/info/fallback-fonts.html).

::: note Text that does not fit
Make the frame larger, continue the text or choose **Export visible text only**. The hidden words stay in the document.
:::

::: details PowerPoint, Penpot and dotLottie
PowerPoint and Penpot files get the text as vector artwork, so keep the Lolly document for changes to the words. dotLottie does not support text or sound, so use MP4 or WebM.
:::

::: details Collaboration, recovery and limits
- If two people edit the same text at once, their edits are not merged letter by letter. **Previous text** has recent copies until you close the document.
- If a change arrives while you type, Lolly keeps your draft for you to copy or download. Do that before you close the document.
- One article holds about 65,000 characters. A document holds 128 articles, 256 styles and 8 MB of text.
- If a share link gets too long, send a `.lolly` file.
- A font file with several fonts in one uses the first. For another, add a separate file.

[Technical limits](/info/build/text-composition-engine.html)
:::
