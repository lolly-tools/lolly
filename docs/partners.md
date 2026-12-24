# Working with partners

Many pieces carry two brands, such as a sponsor's logo on an event poster, a reseller's offer under the maker's name, a joint announcement or a case study written with a supplier. This page is for both sides.

On this page, the **lead brand** is the brand whose design system a piece is made in, and the **partner** is the other brand on the piece. Either side can make the piece. [Brand architectures](/info/brand-architectures.html#co-branding) compares co-branding with other brand arrangements.

<!--i:eti-info-->
## How Lolly handles two brands today

- **One design system draws each piece.** The lead brand's colours, type and house rules apply. The partner's mark goes in as artwork: a picture from Assets, or a custom mark kept in a design system.
- **A brand travels as a file.** A design-system file (`.lolly`) carries tokens, fonts and logos. A reusable tool made with **Share with rules** carries one finished layout with the inputs you allow. Brand skills travel as files of their own.
- **A brand can also have an address.** A [brand page](/info/brand-page.html) publishes logos, colours, type and rules for a partner to read, with tokens and skills for their tools.
- **Lolly checks the lead brand's rules only.** Lolly does not know the partner's rules, such as clear space or minimum size, so check those against the partner's guidelines. In a Lolly Work partner programme, a company's partner kit holds its rules, and Lolly Design checks the company's marks against the kit.
- **A whole programme of partners runs on Lolly Work.** When resellers, distributors or other partners make pieces in your brand on your Lolly Work, a partner programme gives each partner company only the tools, files and templates you choose. The programme keeps the company's logos and details, fills them into your templates and records the company in each file. [Co-Branded Partner Portals and Partner MCP Tokens](/info/manage/partner-portals-mcp.html) is the quick comparison; [Run a partner programme](/info/manage/run-a-partner-programme.html) is the full guide for the team that runs one.

<!--i:eti-folder-shared-->
## Share your brand with a partner

### Choose what to send

| Send | How | The partner gets | Suits |
| --- | --- | --- | --- |
| A design-system file | **Export** in the bar at the top of [Lolly Design System Setup](/info/brand-studio.html#move-a-brand-between-devices) | Your tokens, fonts, logos and theme preference, as a design system they can switch to | A partner who makes many pieces in your brand |
| A reusable tool | In Lolly Design, **Share with rules** ([Share a design with rules](/info/create-a-tool.html)) | One finished layout with the inputs you allow, such as their name and their logo. The file carries the resolved colours, fonts and images, so their own design system cannot restyle the fixed artwork | A co-branded flyer, badge or banner that each partner fills in |
| Brand skills | The **Skills** room: **Download skill (.zip)** or **Copy as one file** | Your written standards, for their people and their agents | Either of the above, when an agent does some of the work |
| A brand page | **Publish a brand page** in Lolly Design System Setup, or `lolly system publish`, writes a folder you host ([Brand pages](/info/brand-page.html)) | Your current logos, colours, type and rules at one address, with tokens and skills for their tools. Logos and font files appear when their rights allow, and the page lists what it held back | Sharing with people you do not send files to |
| Tokens | **Tokens (.json)** in the studio's **More** menu | The plain design-tokens document, with no fonts or logos | A partner's own design tools or build |

![Lolly Design System Setup on Lolly Demo, open at the Skills room: Export in the bar, the More menu open on Tokens (.json), and Download skill (.zip) and Copy as one file beside the chosen skill](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dskills&width=1200&height=900&dpi=192&waitMs=1800&waitSelector=.skills-reader-actions&drive=click%3A%5Bdata-ds-more%5D%3Bwait%3A500&format=svg&walker=1&dark=1&filename=partners-send)

::: warning Your fonts travel in the file
Fonts you added travel inside a design-system file, so check that their licences let you pass the files on.
:::

A reusable tool asks you to confirm before it includes an image whose licence holds it back ([Preview and share](/info/create-a-tool.html#preview-and-share)).

### Make a co-branded template

A reusable tool keeps every partner's pieces in your layout. A partner changes only what you allow.

1. In Lolly Design, make the piece in your design system. Draw an image box where the partner's logo goes, and leave the space around the box that the layout needs.
2. Choose **Share with rules** from the File menu. Select the image box and choose **Make editable**. In its **Rules**, allow replacement uploads, set a minimum pixel size and the upload formats you accept (SVG where you can). Set the box's **Image fit** to **Contain (fit inside)** to keep a wide or tall logo inside the box.
3. Make the partner's name or offer editable too, with a character limit.
4. Press **Preview** and try a very wide logo, a very tall one and a long name.
5. Choose **Share .lolly**, and write instructions for the partner: which version of their logo to upload, such as the full-colour horizontal logo for a light background.

![Share with rules on a co-branded event card: the partner's logo box is selected and editable, and its Rules allow image uploads of at least 480 by 110 pixels, in PNG or SVG](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fboxes%3D%255B%257B%2522id%2522%253A%2522board%2522%252C%2522name%2522%253A%2522Build%2520day%2520card%2522%252C%2522kind%2522%253A%2522frame%2522%252C%2522x%2522%253A0%252C%2522y%2522%253A0%252C%2522w%2522%253A1600%252C%2522h%2522%253A900%252C%2522shape%2522%253A%2522rect%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.sugar%257D%2522%252C%2522clipChildren%2522%253Atrue%257D%252C%257B%2522id%2522%253A%2522dot-large%2522%252C%2522name%2522%253A%2522Large%2520circle%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A1040%252C%2522y%2522%253A70%252C%2522w%2522%253A480%252C%2522h%2522%253A480%252C%2522shape%2522%253A%2522circle%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.pandanus%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522dot-small%2522%252C%2522name%2522%253A%2522Small%2520circle%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A1330%252C%2522y%2522%253A380%252C%2522w%2522%253A240%252C%2522h%2522%253A240%252C%2522shape%2522%253A%2522circle%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.green-apple%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522band%2522%252C%2522name%2522%253A%2522Partner%2520band%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A0%252C%2522y%2522%253A680%252C%2522w%2522%253A1600%252C%2522h%2522%253A220%252C%2522shape%2522%253A%2522rect%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.avocado%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522lolly%2522%252C%2522name%2522%253A%2522Lolly%2520logo%2522%252C%2522kind%2522%253A%2522image%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A96%252C%2522w%2522%253A260%252C%2522h%2522%253A90%252C%2522image%2522%253A%2522lolly%2Flogo%2Fhorizontal%2522%252C%2522fit%2522%253A%2522contain%2522%252C%2522imgpos%2522%253A%2522left%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522headline%2522%252C%2522name%2522%253A%2522Headline%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A260%252C%2522w%2522%253A880%252C%2522h%2522%253A180%252C%2522text%2522%253A%2522Build%2520day%25202026%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.liquorice%257D%2522%252C%2522fontSize%2522%253A120%252C%2522weight%2522%253A%2522700%2522%252C%2522font%2522%253A%2522display%2522%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522sub%2522%252C%2522name%2522%253A%2522Subtitle%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A450%252C%2522w%2522%253A880%252C%2522h%2522%253A90%252C%2522text%2522%253A%2522Twelve%2520hours%2520of%2520making%252C%2520with%2520friends%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.basalt%257D%2522%252C%2522fontSize%2522%253A48%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522with%2522%252C%2522name%2522%253A%2522In%2520partnership%2520with%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A750%252C%2522w%2522%253A400%252C%2522h%2522%253A80%252C%2522text%2522%253A%2522In%2520partnership%2520with%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.basalt%257D%2522%252C%2522fontSize%2522%253A34%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522partner%2522%252C%2522name%2522%253A%2522Partner%2520logo%2522%252C%2522kind%2522%253A%2522image%2522%252C%2522x%2522%253A500%252C%2522y%2522%253A735%252C%2522w%2522%253A480%252C%2522h%2522%253A110%252C%2522image%2522%253A%2522%2Ftools%2Flogo-wall%2Fassets%2Fpartner-name.svg%2522%252C%2522fit%2522%253A%2522contain%2522%252C%2522frame%2522%253A%2522board%2522%257D%255D%26w%3D1600%26h%3D900&width=1280&height=1000&dpi=192&waitMs=3000&drive=click%3Abutton%5Baria-label%3D%22File%20menu%22%5D%3Bwait%3A500%3Bclick%3Atext%3DShare%20with%20rules%3Bwait%3A2500%3Bclick%3A%23tool-canvas%20%5Bdata-box-id%3D%22partner%22%5D%3Bclick%3Abutton%3Ahas-text%28%22Make%20editable%22%29%3Bwait%3A1200%3Bclick%3A.dr-input%20.dr-advanced%20%3E%20summary%3Bpress%3AControlOrMeta%2BA%7Con%3D%5Bdata-rule%3D%22image%3AminWidth%22%5D%3Bpress%3A4%3Bpress%3A8%3Bpress%3A0%3Bpress%3AControlOrMeta%2BA%7Con%3D%5Bdata-rule%3D%22image%3AminHeight%22%5D%3Bpress%3A1%3Bpress%3A1%3Bpress%3A0%3Bclick%3A%5Bdata-rule%3D%22image-format%3Ajpeg%22%5D%3Bclick%3A%5Bdata-rule%3D%22image-format%3Awebp%22%5D%3Bclick%3A%5Bdata-rule%3D%22image-format%3Aavif%22%5D&format=svg&walker=1&dark=1&filename=partners-template-rules)

The partner drops the file into Lolly, reviews the trust prompt, fills in the inputs and downloads the formats you allowed ([Use the finished tool](/info/create-a-tool.html#use-the-finished-tool)). Lolly keeps the logo inside the box you drew. Lolly does not read the partner's clear-space rule, so the logo gets only the space you leave around the box.

### Hand your brand skills to an agent

Skills guide people and agents. Lolly checks the house rules.

- In Lolly Design System Setup, open the **Skills** room (`#/start?area=skills`), choose a skill and press **Download skill (.zip)**. The folder's catalog links point at your Lolly, and its `lolly.json` records where the copy came from. **Copy as one file** puts the same text on the clipboard for a chat window.
- From a terminal, `lolly system skill <name> --into=<dir>` writes the same folder ([In a folder for a local agent tool](/info/brand-skills.html#in-a-folder-for-a-local-agent-tool)).
- Your own machine lists skills marked `internal` as well as `public` ones, so choose which to send ([Public and internal skills](/info/brand-skills.html#public-and-internal-skills)).
- For a design system without skills of its own, Lolly writes a baseline from its tokens and house rules, and the room lists the baseline.
- A copy does not update itself. When you publish a new revision of a skill, send the folder again.

<!--i:eti-download-->
## Work in a brand you were given

For the partner who receives a design-system file. When the lead brand runs a partner programme on its own Lolly Work, you sign in there instead: your home opens on your company card and the templates published to you ([What partners see](/info/manage/run-a-partner-programme.html#what-partners-see)).

1. **Open the file.** Drop the file on Lolly or press **Open**; **Add from…** in Lolly Design System Setup takes the file too. The preview lists what the file holds before anything is written. A design-system file adds a separate design system under the lead brand's name and makes it active. Your own design system stays on the device. A file that instead connects the app to the lead brand's own Lolly lists the effects on your whole device first; [Use Lolly at your organisation](/info/organisation.html) covers that kind of file.
2. **Look round the brand.** In Lolly Design System Setup, the **Board** shows what the design system holds, **Logos** has its marks and **Rules** lists the house rules Lolly checks. **Skills** shows the baseline Lolly writes from the tokens and rules; the lead brand's own skills arrive as separate files, if they send them.
3. **Switch between brands.** **Settings → Preferences → Design systems** switches the design system for the whole device, and **Settings → Design system** has a strip of covers to switch from. Finish one brand's piece before you switch.
4. **Place your own mark.** Upload your logo to **Assets**, where it is offered in every design system, or add it as a **custom mark** in the lead brand's design system (**Logos** room, **Custom marks**), where it travels in that design system's file. A design system that shows a lock is read-only, so use Assets there. [Place a partner's mark](#place-a-partner-s-mark) has the checks.
5. **Check before you export.** In Lolly Design, the export panel's **Before you export** card lists findings against the lead brand's house rules, layer by layer ([Before you export](/info/design.html#before-you-export)). The **Design system** card shows the design system the file records.
6. **Send the work back.** Send the exported file, or the editable design as a `.lolly` ([Sharing your work](/info/using.html#sharing-your-work)). A design opens in whichever design system is active, so the lead brand opens yours with their own design system active.

::: note A design-system file does not update
A design-system file is a copy of the brand on the day of export. Nothing updates the copy.
:::

When the lead brand sends a newer file, open the file the same way. Then check which design system is active in **Settings → Preferences → Design systems**, and remove the older copy there when you no longer need that copy.

![Design systems in Settings: Lolly Demo is active, Lolly Starter has a Use button that switches the whole device, and Open or import a file takes a design-system file](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddesign-systems-section&width=1440&height=1200&dpi=192&waitMs=2400&cropSelector=%23design-systems-section&format=svg&walker=1&dark=1&filename=partners-design-systems)

<!--i:eti-image-->
## Place a partner's mark

| Way | Steps | Best for |
| --- | --- | --- |
| A picture in Assets | Drop the file on the upload area in **Assets**, then choose it in a tool's image field, or in Lolly Design with **Image** from the rail's add menu | One-off pieces. An upload belongs to the device, so it is offered whichever design system is active |
| A custom mark | **Logos** room, **Custom marks**: type a name for the mark, then **Choose file…** | A partner you work with often. The mark belongs to the design system and travels in its file |
| A finished lockup | Make the lockup from both marks in your drawing tool, then add it as a custom mark | A "with" or "in partnership with" lockup used again and again |

::: check Before you export, check the mark
- **The right file.** Use the file the partner supplied, an SVG where there is one. A logo copied from a web page or a slide blurs when printed.
- **The right version for the background.** Use a reverse or a one-colour version on a dark or busy background, when the partner's guidelines offer one.
- **Proportions.** Set the image box's **Image fit** to **Contain (fit inside)**, and the mark is never stretched.
- **Clear space and size.** Leave the space the partner's guidelines ask for around the mark, and keep the mark above their minimum size. Lolly measures neither.
- **Which brand leads.** Size the two marks to follow both brands' guidelines on which one leads.
- **Rights.** Lolly shows the licence recorded for a catalogue asset. A file you upload yourself has no licence record, and its details read *Licence not recorded*, so keep the partner's permission to use their mark with your own records ([Creative rights and credits](/info/creative-rights.html)).
:::

![Before you export on a co-branded card: the design system is Lolly Demo, the partner's logo is noted as an image outside the design system's assets, and the four house rules have nothing to note](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fboxes%3D%255B%257B%2522id%2522%253A%2522board%2522%252C%2522name%2522%253A%2522Build%2520day%2520card%2522%252C%2522kind%2522%253A%2522frame%2522%252C%2522x%2522%253A0%252C%2522y%2522%253A0%252C%2522w%2522%253A1600%252C%2522h%2522%253A900%252C%2522shape%2522%253A%2522rect%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.sugar%257D%2522%252C%2522clipChildren%2522%253Atrue%257D%252C%257B%2522id%2522%253A%2522dot-large%2522%252C%2522name%2522%253A%2522Large%2520circle%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A1040%252C%2522y%2522%253A70%252C%2522w%2522%253A480%252C%2522h%2522%253A480%252C%2522shape%2522%253A%2522circle%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.pandanus%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522dot-small%2522%252C%2522name%2522%253A%2522Small%2520circle%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A1330%252C%2522y%2522%253A380%252C%2522w%2522%253A240%252C%2522h%2522%253A240%252C%2522shape%2522%253A%2522circle%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.green-apple%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522band%2522%252C%2522name%2522%253A%2522Partner%2520band%2522%252C%2522kind%2522%253A%2522box%2522%252C%2522x%2522%253A0%252C%2522y%2522%253A680%252C%2522w%2522%253A1600%252C%2522h%2522%253A220%252C%2522shape%2522%253A%2522rect%2522%252C%2522bg%2522%253A%2522%257Bcolor.brand.avocado%257D%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522lolly%2522%252C%2522name%2522%253A%2522Lolly%2520logo%2522%252C%2522kind%2522%253A%2522image%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A96%252C%2522w%2522%253A260%252C%2522h%2522%253A90%252C%2522image%2522%253A%2522lolly%2Flogo%2Fhorizontal%2522%252C%2522fit%2522%253A%2522contain%2522%252C%2522imgpos%2522%253A%2522left%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522headline%2522%252C%2522name%2522%253A%2522Headline%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A260%252C%2522w%2522%253A880%252C%2522h%2522%253A180%252C%2522text%2522%253A%2522Build%2520day%25202026%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.liquorice%257D%2522%252C%2522fontSize%2522%253A120%252C%2522weight%2522%253A%2522700%2522%252C%2522font%2522%253A%2522display%2522%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522sub%2522%252C%2522name%2522%253A%2522Subtitle%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A450%252C%2522w%2522%253A880%252C%2522h%2522%253A90%252C%2522text%2522%253A%2522Twelve%2520hours%2520of%2520making%252C%2520with%2520friends%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.basalt%257D%2522%252C%2522fontSize%2522%253A48%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522with%2522%252C%2522name%2522%253A%2522In%2520partnership%2520with%2522%252C%2522kind%2522%253A%2522text%2522%252C%2522x%2522%253A120%252C%2522y%2522%253A750%252C%2522w%2522%253A400%252C%2522h%2522%253A80%252C%2522text%2522%253A%2522In%2520partnership%2520with%2522%252C%2522fg%2522%253A%2522%257Bcolor.brand.basalt%257D%2522%252C%2522fontSize%2522%253A34%252C%2522align%2522%253A%2522left%2522%252C%2522valign%2522%253A%2522middle%2522%252C%2522frame%2522%253A%2522board%2522%257D%252C%257B%2522id%2522%253A%2522partner%2522%252C%2522name%2522%253A%2522Partner%2520logo%2522%252C%2522kind%2522%253A%2522image%2522%252C%2522x%2522%253A500%252C%2522y%2522%253A735%252C%2522w%2522%253A480%252C%2522h%2522%253A110%252C%2522image%2522%253A%2522%2Ftools%2Flogo-wall%2Fassets%2Fpartner-name.svg%2522%252C%2522fit%2522%253A%2522contain%2522%252C%2522frame%2522%253A%2522board%2522%257D%255D%26w%3D1600%26h%3D900&width=1440&height=1000&dpi=192&waitMs=3000&drive=click%3A.edge-dock-tab%3Ahas-text%28%22Export%22%29%3Bwait%3A2500%3Bclick%3A%5Bdata-action%3D%22preflight-open%22%5D%3Bwait%3A1200&cropSelector=.preflight-modal&format=svg&walker=1&dark=1&filename=partners-before-export)

An export's [design-system record](/info/exporting.html#the-design-system-record) gives the lead brand's design system and colourway. It does not record the partner's brand, except in a Lolly Work partner programme, where it also gives the partner company and programme the piece was made for.

### Give each brand's skills to an agent

When an agent does the work, give the agent both brands' skills as they are, and tell the agent which brand leads. Each brand's skills keep their own names and ids. Lolly does not merge two brands' skills or decide which brand wins.

<!--i:eti-grid-->
## Sponsor and event logo walls

The [Lolly Logo Wall](/#/tool/logo-wall) tool arranges logos into an even grid for a sponsor board, a partner slide or a press backdrop. At an event the host is usually the lead brand: the wall is made in the host's design system, and each sponsor's logo sits on the wall as artwork.

![A sponsor wall in three tiers on dark green, every logo drawn in white: two Gold partners, three Silver partners and five Community partners, each tier under its own heading and each lower tier a step smaller](/t/url-shot?url=%2F%23%2Ftool%2Flogo-wall%3Flogos%3D%255B%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fyour-logo.svg%2522%252C%2522tier%2522%253A%2522Gold%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Flogo-here.svg%2522%252C%2522tier%2522%253A%2522Gold%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fcompany.svg%2522%252C%2522tier%2522%253A%2522Silver%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fsponsor.svg%2522%252C%2522tier%2522%253A%2522Silver%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fbrand-name.svg%2522%252C%2522tier%2522%253A%2522Silver%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fsample-co.svg%2522%252C%2522tier%2522%253A%2522Community%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fexample.svg%2522%252C%2522tier%2522%253A%2522Community%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Florem-ipsum.svg%2522%252C%2522tier%2522%253A%2522Community%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fplaceholder.svg%2522%252C%2522tier%2522%253A%2522Community%2520partners%2522%257D%252C%257B%2522logo%2522%253A%2522%252Ftools%252Flogo-wall%252Fassets%252Fpartner-name.svg%2522%252C%2522tier%2522%253A%2522Community%2520partners%2522%257D%255D%26columns%3D3%26gap%3D64%26padding%3D96%26background%3D033633%26headingColor%3Dffffff%26vectorizeAll%3Dtrue%26inkColor%3Dffffff%26transparentBg%3Dfalse&width=1440&height=900&dpi=192&waitMs=4000&cropSelector=%23tool-canvas&format=svg&walker=1&filename=partners-logo-wall&try=1)

1. Open Lolly Logo Wall and drop the logos on **Logos**. Each logo gets its own set of controls.
2. Give each logo a **Tier**, such as "Gold partners". Each tier gets its own rows, in the order the tiers first appear, under its own heading; **Tier headings** turns the headings off. With **Tier sizes** on **Step down**, each lower tier fits one more logo per row, so higher tiers read larger. **Presence** and **Size %** adjust one logo within its tier.
3. Leave **Balance sizes** on. Lolly Logo Wall sizes each logo by its optical weight, so a heavy logo shrinks and a light one grows and each tier reads evenly.
4. **Trim margins** crops each logo to its artwork. Turn the option off when a logo's file already includes the clear space its owner asks for.
5. **Remove white backgrounds** clears the white box that a logo copied from a slide often arrives in.
6. Set **Columns**, spacing and padding under **Layout**. The **Background** starts as your design system's surface colour.
7. For a one-colour wall, turn on **Render all as vector** and choose the **Ink colour**, or set one logo's **Filter** to **Greyscale**. Use a one-colour version only where each sponsor's guidelines allow one.
8. For a press backdrop, choose **Grid**, **Brick** or **Checker** under **Step & repeat**, and set the number of **Rows**.

**A pair or a strip.** **Arrangement**, under **Layout**, has two more choices beside **Wall**.

- **Pair** sets two logos side by side for a piece you make with one partner, and stacks the two on a square or tall canvas. **Joiner** chooses a thin **Rule**, a **Cross** or **None** between the marks. **Presence** sets their heights against each other, and each logo keeps half its height clear of the joiner. **Backing plate** places a padded plate behind a mark when its allowed grounds exclude the current background colour, preserving clear space around the plate. **Caption** adds a line beneath, such as "In partnership".
- **Strip** sets every logo at one height in a line, for the foot of a poster or a page. When one line would draw the logos too small, the strip takes two or more even lines, and **Divider** turns the rules between them off.

When a logo would be too small to read, a notice under **Arrangement** says so, and an export from a terminal is refused with the height the logo would have been drawn at.

Export the wall as PNG, SVG, PDF or a CMYK PDF for print. Set another size and shape in the export panel, such as a tall 1080 x 1920 story or an A4 page, and the canvas lays the wall out again to fill that shape, with fewer or more logos in each row. The export matches the canvas. To put the wall on a poster, choose **Image** from the rail's add menu in Lolly Design, draw a frame and pick Lolly Logo Wall on the picker's **Tools** tab ([Tools inside a design](/info/design.html#tools-inside-a-design)). For captions between the logos, a **Dynamic layout** set to **grid** in Lolly Design holds one image box per logo ([Layout in Lolly Design](/info/design-layout.html#dynamic-layouts)).

In a terminal, `lolly run logo-wall logos/*.png --output=wall.svg` builds the wall from a folder of pictures, and a CSV with `logo` and `tier` columns builds a tiered wall. SVG and PNG need no browser ([A sponsor wall with tiers](/info/cli-rendering.html#a-sponsor-wall-with-tiers)).

When a sponsor publishes a [brand page](/info/brand-page.html), `lolly run logo-wall --logos-from=<address or folder>` takes their current logo for the surface and prints what their page says about use. Repeat the flag for each sponsor.

Lolly Logo Wall does not know any sponsor's rules. Tiers and Presence set sizes relative to each other, not a sponsor's minimum size, and nothing checks the clear space between neighbours. Check the finished wall against each sponsor's guidelines at the size it will be printed or shown.

**Placement sheets for cloth and objects.** Lolly Design includes two specification templates, **Garment placement sheet** and **Object placement sheet**. Each pairs clean technical outlines with labelled placement zones held at exact millimetre dimensions across A4 and A3 sheet sizes, guest slots for partner marks, a print method choice for full-colour or one-colour marks, and a zone table. Views sit side by side on landscape sheets and stack on portrait sheets, while the outlines scale to fit and print their scale ratio.

<!--i:eti-hammer-->
## What Lolly does not do yet

- A piece is drawn in one design system. The partner's colours, type and rules are not a design system inside the piece, and the partner's mark is a picture.
- Outside a Lolly Work partner programme, partner rules are not held or checked in the app: clear space, minimum size and allowed treatments such as one colour or reverse.
- A partner kit, a light pack that holds a partner's logos, colours and rules for use inside another brand's work, reaches the app only through a Lolly Work partner programme. Elsewhere, the kit's check runs from a terminal: `lolly check --kit=<file>` measures a Lolly Design document's partner marks ([Check the recreation](/info/cli-decks.html#check-the-recreation)).
- Lolly does not generate a lockup from two marks for a "with", "in partnership with" or "by" arrangement. Add a finished lockup as a custom mark.
- One design system is active for the whole device, so two brands cannot be open side by side.
- A design-system file exported from the app does not carry brand skills, so send those as files of their own.
- A logo taken from a brand page is a picture in its row, and the row does not remember the page. Nothing shows who published a page, so check the address yourself.
- The hosted web app cannot fetch another brand's page, because its Content Security Policy allows named hosts only. Take the logo in a terminal, or save the file and add the file in **Assets**.

<!--i:eti-map-pin-->
## Where to go next

- **[Brand architectures](/info/brand-architectures.html)**: co-branding, white label and the other arrangements, with what to do in Lolly for each.
- **[Run a partner programme](/info/manage/run-a-partner-programme.html)**: what partners get on your Lolly Work, and how to set up and run a programme.
- **[Share a design with rules](/info/create-a-tool.html)**: reusable tools with a fixed layout and the inputs you choose.
- **[Brand skills](/info/brand-skills.html)**: how skills are written, read and handed to an agent.
- **[Lolly Design System Setup](/info/brand-studio.html)**: logos, custom marks, and moving a design system between devices.
- **[Brand pages](/info/brand-page.html)**: publish your brand at one address, and take a partner's logo from theirs.
- **[Creative rights and credits](/info/creative-rights.html)**: what Lolly records about the works it draws.
