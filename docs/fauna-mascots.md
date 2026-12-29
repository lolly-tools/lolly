# Keep a design consistent across edits

A colleague needs a thank-you sticker. You already have a welcome sticker with the right character, colours and smile. In [Fauna Mascots](https://lolly.tools/t/fauna-mascots), change the gesture and the words. The same tool draws both versions. You can make every edit by hand, without an AI account.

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

## What stays consistent?

The tool defines how to draw the character. The design records the choices. If a colleague uses a different [AI assistant](/info/ai-agents.html), give them the saved design and ask for one change, such as “Change only the greeting to Thank you!” They can check the changed field before accepting. They do not need the original chat.

In one local test, **all six SVGs matched byte for byte** when we compared a series of edits with entering the final settings for each step directly. This checks whether the same inputs reproduce the same drawing. A person still needs to judge the expression, message and suitability for print.

[Download the example tool, SVGs, print proof, measurements and replay script](https://lolly.tools/examples/fauna-mascots/fauna-mascots.zip)

::: details How we tested the six exports
We used Fauna Mascots 1.0.0 with Lolly Demo, Spearmint and an 800 × 800 canvas. We passed saved inputs between steps, rendered each state through Lolly's local MCP server and compared the SVG bytes and decoded pixels with a fresh render. Each step differed from the one before. The first call took 810 ms. The five subsequent calls took 344 to 371 ms each, including preview generation.

The script replays recorded choices. It makes no model calls and measures neither staff time nor tokens saved. The archive includes the inputs and instructions for repeating the test in a Lolly checkout. Different versions, fonts or design systems can change the output.
:::

## When is a shared tool worth making?

Count the time to build and approve the tool once. Then compare the staff time, model charges, retries and review needed for each **accepted** design. For example, if setup takes two hours and each approved sticker saves six minutes, the team recovers that time after 20 stickers. Those are example figures. Measure your own handoffs, including corrections.

For a managed team, [choose which parts people can edit](/info/create-a-tool.html). A brand manager might approve the artwork and colours while staff choose the gesture and words. Keep the approved version and an example export together. Before replacing the tool, replay the examples and review any differences. Follow your [organisation's rules](/info/adoption-governance.html) when deciding which content can go to an external assistant.
