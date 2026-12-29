# Diagrams

Show how a team fits together, what happens next or how the parts connect. Open one of these and type your own labels.

::: try crew-chart build-week signal-path
:::

To start small, [open a three-step process](/#/tool/diagram-builder?source=text&diagramType=process&flowDir=right&look=minimal&dsl=Draft%20-%3E%20Review%20-%3E%20Publish) and replace **Draft**, **Review** and **Publish** with your own steps.

<!--i:eti-pen-->
## Start with cards or text

In [Diagrams](/#/tool/diagram-builder), choose **Diagram type**, then **Build from**.

- **Cards** give you a row for each item. Add a **Label** and an optional **Detail**. Under **Connections**, choose the two ends. Select a line on the canvas to edit its connection.
- **Diagram text** works well for a quick sketch. Type `App -> Gateway -> Service` on one line. Add `Gateway -> Cache` on the next to show a branch.
- **Table / CSV** takes rows from a spreadsheet. For an existing diagram, choose Mermaid, DOT / Graphviz or Pikchr and check the preview. Each importer reads a subset of the language.

For an org chart or mind map, drag one card onto the middle of another to make a child. Drop above or below to make a sibling.

<!--i:eti-palette-->
## Change the look without changing the story

Try the same process three ways. Each link opens an editable example.

| Look | Good for |
|---|---|
| [Minimal](/#/tool/diagram-builder?source=text&diagramType=process&flowDir=right&look=minimal&dsl=App%20-%3E%20Gateway%20-%3E%20Service) | Technical notes with plain connections. |
| [Stack](/#/tool/diagram-builder?source=text&diagramType=process&flowDir=right&look=stack&dsl=App%20-%3E%20Gateway%20-%3E%20Service) | An architecture slide with raised tiles and pipes. |
| [Circuit](/#/tool/diagram-builder?source=text&diagramType=process&flowDir=right&look=circuit&linkMotion=1&dsl=App%20-%3E%20Gateway%20-%3E%20Service) | A demo where a pulse traces the route. |

Choose **Look** first. Then try a **Line finish** such as Double rail, Rough ink, Twisted rope or Growing vine. **Card material** and **Card shading** change the surface and depth separately. **Reset look** keeps your cards and words.

Choose an **Illustration** on a card, or pick an **Image** from Assets to use your own SVG icon. Set the [colourway](/info/colourways.html) for the piece. If the design system supplies light and dark colours, use **Mode** beside the colourway.

<!--i:eti-download-->
## Share a still or show the flow

For a document, export an SVG or PDF. For a screen, turn on **Pulse connections** and check the direction in the preview. Export MP4 or WebM to keep the pulse. The labels and arrowheads stay still so your audience can follow the route.
