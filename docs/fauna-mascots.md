# Keep a design consistent across edits

Change one part of a design in the tool that drew it, and the rest stays the same. In [Fauna Mascots](https://lolly.tools/t/fauna-mascots), a new gesture and new words turn a welcome sticker into a thank-you sticker with the same character, colours and smile. You can make every edit by hand, without an AI account.

## Try a handoff

1. Open the **Wave** example for either animal. Choose Lolly Demo and the Spearmint colourway if you use a different design system. Export an 800 × 800 SVG.
2. Set **Pose** to **Thumbs up**. Leave **Expression** on **Happy** so the face stays the same. Export again and save the editable design.
3. Reopen the design or pass the editable copy to a colleague. Change **Your words** to **Thank you!** and export once more. Compare the last two files. The paw should stay in place.

Each link opens that step in Lolly. Pick up where you left off.

### Koala

- ![Koala waving and saying Welcome aboard!](/examples/fauna-mascots/koala-1.svg) **[Wave](https://lolly.tools/t/fauna-mascots?animal=koala&pose=waving&expression=happy&say=Welcome%20aboard%21)**
- ![Koala giving a thumbs up and saying Welcome aboard!](/examples/fauna-mascots/koala-2.svg) **[Thumbs up](https://lolly.tools/t/fauna-mascots?animal=koala&pose=thumbs-up&expression=happy&say=Welcome%20aboard%21)**
- ![Koala giving a thumbs up and saying Thank you!](/examples/fauna-mascots/koala-3.svg) **[Thank you](https://lolly.tools/t/fauna-mascots?animal=koala&pose=thumbs-up&expression=happy&say=Thank%20you%21)**

### Spotted quoll

- ![Spotted quoll waving and saying Welcome aboard!](/examples/fauna-mascots/quoll-1.svg) **[Wave](https://lolly.tools/t/fauna-mascots?animal=quoll&pose=waving&expression=happy&say=Welcome%20aboard%21)**
- ![Spotted quoll giving a thumbs up and saying Welcome aboard!](/examples/fauna-mascots/quoll-2.svg) **[Thumbs up](https://lolly.tools/t/fauna-mascots?animal=quoll&pose=thumbs-up&expression=happy&say=Welcome%20aboard%21)**
- ![Spotted quoll giving a thumbs up and saying Thank you!](/examples/fauna-mascots/quoll-3.svg) **[Thank you](https://lolly.tools/t/fauna-mascots?animal=quoll&pose=thumbs-up&expression=happy&say=Thank%20you%21)**

Drag near an open eye to move both pupils, or drag a paw to turn the arm. **Undo** reverses one gesture. Try [Fully koalified](https://lolly.tools/t/fauna-mascots?animal=koala&pose=laptop&expression=happy&wear=glasses&pun=koalified&accent=stars) or [Quoll-tea time](https://lolly.tools/t/fauna-mascots?animal=quoll&pose=tea&expression=wink&pun=quoll-tea&wear=scarf). Switch colourways and watch the accessories change while the fur stays the same.

## One pose in two dimensions and three

Tako, a guest mascot from a neighbouring project, answers the support line. The team needs a sticker for print and a shaded character for a help page. Open the first example, then change **Medium** to **3D still** and set **Turn** to **-14**. The headset, smile and phone stay in place. Choose **Spring, Dark BG** from the [colourway](/info/colourways.html) swatches. Tako's head, body and all eight arms change together.

The two Spearmint examples use **Spearmint, Dark BG** for a bright green Tako. Choose **Spearmint, Light BG** for deep green.

- ![Tako wearing a headset and holding a phone, 2D in Spearmint](/examples/fauna-mascots/tako-phone.svg) **[2D in Spearmint](https://lolly.tools/t/fauna-mascots?animal=tako&pose=phone&expression=happy&medium=vector&_themes=%7B%22%22%3A%22dark%22%2C%22colourway%22%3A%22spearmint%22%7D)**
- ![Tako wearing a headset and holding a phone, 3D in Spearmint](/examples/fauna-mascots/tako-clay-spearmint.png) **[3D in Spearmint](https://lolly.tools/t/fauna-mascots?animal=tako&pose=phone&expression=happy&medium=clay&orbit=-14&_themes=%7B%22%22%3A%22dark%22%2C%22colourway%22%3A%22spearmint%22%7D)**
- ![Tako wearing a headset and holding a phone, 3D in Spring](/examples/fauna-mascots/tako-clay-spring.png) **[3D in Spring](https://lolly.tools/t/fauna-mascots?animal=tako&pose=phone&expression=happy&medium=clay&orbit=-14&_themes=%7B%22%22%3A%22dark%22%2C%22colourway%22%3A%22spring%22%7D)**

Use **2D** for scalable vector paths or a looping animation. In **3D still**, adjust **Turn** and **Camera height** to see the model from another angle. The export contains a 1000 × 1000 pixel image, even in an SVG. If a choice needs 2D, a note under **Medium** explains how to return to 3D. Save the editable design to change the pose later.

::: details What to check when a drawing becomes a model
Start with the silhouette. Turn the model until you can see where the arms meet the body. Can you still tell who is holding the phone? Check that the eyes point together, the microphone clears the smile and the hands stay visible against the body. Shrink the picture to the size people will see on a phone.

We also turned each of the three waving characters from -14° to 38° and back. The middle view changed and the first and last images matched pixel for pixel in our local run. Repeat the check with `verify-camera.mjs` in the download below.

For more examples of these decisions, see [how GitHub sculpted the Octocat](https://github.blog/news-insights/company-news/from-sticker-to-sculpture-the-making-of-the-octocat-figurine/), [Pentagram's work on Reddit](https://www.pentagram.com/work/reddit) and [Moth's characters for Discord](https://moth.studio/projects/discord). The examples above are exports from Fauna Mascots.
:::

## What stays consistent?

The tool defines how to draw the character. The design records the choices. If a colleague uses a different [AI assistant](/info/ai-agents.html), give them the saved design and ask for one change, such as “Change only the greeting to Thank you!” They can check the changed field before accepting. They do not need the original chat.

In one local test, **all six SVGs matched byte for byte** when we compared a series of edits with entering the final settings for each step directly. This checks whether the same inputs reproduce the same drawing. A person still needs to judge the expression, message and suitability for print.

[Download the example tool, SVGs, print proof, measurements and replay script](https://lolly.tools/examples/fauna-mascots/fauna-mascots.zip)

::: details How we tested the six exports
We used Fauna Mascots 1.1.0 with Lolly Demo, Spearmint and an 800 × 800 canvas. We passed saved inputs between steps, rendered each state through Lolly's local MCP server and compared the SVG bytes and decoded pixels with a fresh render. Each step differed from the one before. The first call took 1.69 seconds. The five subsequent calls took 227 to 349 ms each, including preview generation.

The script replays recorded choices. It makes no model calls and measures neither staff time nor tokens saved. The archive includes the inputs and instructions for repeating the test in a Lolly checkout. Different versions, fonts or design systems can change the output.
:::

## When is a shared tool worth making?

Count the time to build and approve the tool once. Then compare the staff time, model charges, retries and review needed for each **accepted** design. For example, if setup takes two hours and each approved sticker saves six minutes, the team recovers that time after 20 stickers. Those are example figures. Measure your own handoffs, including corrections.

For a managed team, [choose which parts people can edit](/info/create-a-tool.html). A brand manager might approve the artwork and colours while staff choose the gesture and words. Keep the approved version and an example export together. Before replacing the tool, replay the examples and review any differences. Follow your [organisation's rules](/info/adoption-governance.html) when deciding which content can go to an external assistant.
