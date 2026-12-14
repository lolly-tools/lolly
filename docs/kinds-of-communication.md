# One brand, several kinds of communication

This page is for a brand manager with one master brand that speaks in several ways: a community campaign one week, an offer the next, a formal notice after that. Each kind keeps some things fixed and leaves others open. The page shows what Lolly holds for each kind today, and what it does not do yet.

The examples use Harbour Shire Water, an invented water utility. Your own kinds may differ: start from the job in front of you.

<!--i:eti-help-->
## Which kinds do you have?

| If you make | Read |
| --- | --- |
| Community, family or sponsorship campaigns under the master brand | [Brand and family campaigns](#brand-and-family-campaigns) |
| Offers with a price, dates and a legal line | [Product and offer campaigns](#product-and-offer-campaigns) |
| Notices with set wording, such as a restriction or a planned-works notice | [Policy and regulatory notices](#policy-and-regulatory-notices) |
| Pieces for one branch, town or event | [Local and branch pieces](#local-and-branch-pieces) |
| Pieces with a partner's or a co-funder's mark | [Partner and co-funded pieces](#partner-and-co-funded-pieces) |
| A cause with its own name or lockup beside the master brand | [Cause and advocacy campaigns](#cause-and-advocacy-campaigns) |
| A form another body publishes under its own name, which you fill in | [A notice in another body's form](#a-notice-in-another-body-s-form) |

<!--i:eti-box-->
## The building blocks

Every kind below is made from the same few blocks.

| Block | What it holds | Where |
| --- | --- | --- |
| **Colourway** | A lead colour, chosen for each piece | [Colourways](/info/colourways.html) |
| **Campaign group** | A theme group of kind `campaign`, with dates on each option, chosen in each tool | [What a theme group means](/info/design-tokens.html#what-a-theme-group-means) |
| **Logo identity** | A named set of marks beside the main logo, such as a campaign lockup | **Logos** room, **+ Add another logo** |
| **House rules** | Rules Lolly Design checks before export, such as approved colour pairs and the logo for each ground | [Rules](/info/brand-studio.html#rules) |
| **A design shared with rules** | A finished design in which only the inputs you choose can change, each with its limits | [Share a design with rules](/info/create-a-tool.html) |

On a Lolly Work instance there are more. The input rules, approvals and watermark are off until an administrator turns them on:

| Block | What it does | Where |
| --- | --- | --- |
| **A rule on one input** | Locks an input, hides it or limits it to approved choices, for each group | [Per-input access](/info/manage/governance.html#per-input-access) |
| **Approvals** | An ordered chain of steps, each approved by the groups you choose | [Approvals](/info/manage/approvals.html) |
| **A watermark until approval** | A PREVIEW mark on server renders until a matching export is approved | [A watermark that follows approval](/info/manage/governance.html#a-watermark-that-follows-approval) |
| **The audit log** | An append-only record of approvals, policy changes and other governed actions | [Audit log](/info/operate/audit.html) |
| **Groups from your sign-in** | The groups your sign-in provider already holds, used in input rules and approval steps | [Enterprise identity](/info/operate/enterprise-identity.html) |

<!--i:eti-sparkles-->
## Brand and family campaigns

A campaign that speaks to the community, such as a conservation message or a sponsorship. The master brand leads, and the campaign may have a lockup or a look of its own.

**What to do today:**

1. When only the lead colour changes, give the campaign a colourway. When more changes, declare a campaign group with dates in the token file ([Seasons and campaigns](/info/brand-architectures.html#seasons-and-campaigns)), or declare each programme as a `members` entry so one template serves every programme with `$member`, `?member=auto` and `{member.line}` instead of keeping a separate template per programme.
2. Add the campaign lockup as a custom mark, or as a logo identity of its own.
3. Make each piece the campaign needs in Lolly Design with the lockup placed, and share the piece with rules. Leave the headline and the picture open.

**Not yet:** nothing applies a campaign's dates to new work. **Until then:** people choose the campaign in each tool's **Design system** section while the campaign runs.

<!--i:eti-tag-->
## Product and offer campaigns

An offer with a price, dates and a legal line, in several sizes or many versions.

**What to do today:**

1. Make the offer in Lolly Design and share it with rules. Make the offer, the price, the dates and the picture inputs, and keep the legal line as fixed artwork.
2. Give each text input a character limit and a maximum number of lines.
3. Draw an artboard for each size and choose **Add layout choice**, so people pick a size and keep their content ([Make themes and layouts](/info/create-a-tool.html#make-themes-and-layouts)).
4. For many offers at once, fill one row per offer in Batch and render them together ([Make many versions of one design](/info/batch.html#make-many-versions-of-one-design)).

A design system's `companion` rule can require companion fields or lines whenever a trigger field is filled (such as dates whenever a price is present), and `lolly check` reports every missing field or line on documents that declare named fields.

<!--i:eti-stamp-->
## Policy and regulatory notices

A notice whose wording, order of information, mark and colours stay fixed, such as a water restriction notice or a planned-works notice. Only named fields change: the area, the level, the date.

**What to do today:**

1. Build the notice once in Lolly Design, with the approved wording as fixed text.
2. Share the notice with rules and open only the named fields ([Choose the inputs](/info/create-a-tool.html#choose-the-inputs)).
3. On Lolly Work, lock or hide every other input for the groups who fill the notice in. If you want a review before a file goes out, set an approval chain and the watermark until approval.

A design system's rules can require a line on a kind of piece, such as a contact line on every notice. Lolly Design offers **Insert required line** in the add menu to place a required line with its wording and minimum size floor, **Share with rules** keeps required-line layers fixed, `lolly check` and Lolly Design's **Before you export** report a piece of that kind without the line, and **Rules** in Design System Setup lists the line beside its kind.

<!--i:eti-map-pin-->
## Local and branch pieces

Everything stays fixed except the place, the local partner or the event.

**What to do today:**

1. Share the piece with rules and open only those fields.
2. For every branch at once, fill one row per branch in Batch.
3. On Lolly Work, give each branch's group its own rule on the place field, such as a list of that branch's towns ([Per-input access](/info/manage/governance.html#per-input-access)).

For a reusable list, add a member for each branch in the design system. Store its address in `fields.address` and use `{member.address}` in a Design template’s text. Select the branch with `--member=<id>` when rendering the template, or supply a `member` column for a batch.

<!--i:eti-link-->
## Partner and co-funded pieces

A partner's or a co-funder's mark beside yours, and an acknowledgement line.

**What to do today:**

1. Place the partner's mark as a picture, or add a local folder of marks with a compact `kit.json` via `lolly kit add <folder>` and bind one collaboration template by id (`$relation` or `--relation=<id>`). [Working with partners](/info/partners.html) has the steps, and Lolly Logo Wall sets several partners' marks in tiers or builds a family strip directly with `--logos-from=members`.
2. Keep the acknowledgement line as fixed artwork in the template, or declare a `relations` record with a `required-line` rule (`markRequired: true`) so `lolly check` verifies both the words and the partner's mark on an allowed ground.
3. On Lolly Work, a [partner programme](/info/manage/run-a-partner-programme.html) lets partners make pieces from your templates, with their own logo and details filled in.

Outside a Lolly Work partner programme, partner kits can be added with `lolly kit add` or loaded as local `partner-kit` assets so `lolly check` and the app measure each partner mark against the partner's stated rules and clear space.

<!--i:eti-award-->
## Cause and advocacy campaigns

A cause the organisation stands for, with its own name, lockup or look beside the master brand.

**What to do today:**

1. Choose the smallest block that holds the cause: a colourway and a logo identity, or a design system of its own when the cause has its own files, rules and written standards ([A colourway, a logo identity, or a design system of its own](/info/brand-architectures.html#a-colourway-a-logo-identity-or-a-design-system-of-its-own)).
2. Make the cause's own templates, with its lockup placed as fixed artwork.

A design system's rules can keep a mark to some kinds of communication. When a piece states its kind, the app's asset picker dims and refuses marks restricted to other kinds, and `lolly check` reports any disallowed mark.

<!--i:eti-file-->
## A notice in another body's form

A form that another body publishes under its own name and layout, which you fill in and send out.

**What to do today:**

1. Drop the form's PDF into Lolly Design and choose **Share with rules**, or rebuild the form in Lolly Design ([Bring the design](/info/create-a-tool.html#bring-the-design)).
2. Open only the form's own fields. The shared file carries the form's colours, fonts and images, so your design system does not restyle the fixed artwork.

A design system can record such a form as a kind with `issuer` in its token file, and a rules tool carrying `issuer` locks its theme and colourway, scales in proportion only and refuses another orientation while leaving the form's fields open.

<!--i:eti-table-->
## What is fixed and what varies

Write one row for each kind you make. Each **Fixed** cell becomes fixed artwork in the template, and each **Open** cell becomes an input. Harbour Shire Water's rows, as an example:

| Kind | Fixed | Open |
| --- | --- | --- |
| Community campaign | The campaign lockup, the face, the layout | The colourway, the picture, the headline |
| Water restriction notice | The wording, the order of information, the mark, the colours | The level, the area, the start date |
| Branch piece | Everything in the notice or campaign it comes from | The town and the event |

<!--i:eti-pen-->
## Wording that is prescribed

Some pieces must use words that someone else set or approved, such as a health alert or a safety notice. Lolly lays the words out. People write the words and approve them.

- Paste the approved wording into the template as fixed text, so every piece keeps the words as approved.
- A text field that shrinks to fit never cuts the words short. A field that cannot fit blocks the export.

<!--i:eti-folder-shared-->
## Beside your own systems

Lolly works beside the systems your organisation already has.

- **Assets.** A digital asset management system can stay the source of record, with Lolly Work connecting part of the library to Lolly tools ([Use Lolly with your existing DAM](/info/manage/use-with-dam.html)).
- **Groups.** Lolly Work reads the groups your sign-in provider already holds ([Enterprise identity](/info/operate/enterprise-identity.html)).
- **Approvals.** How you review work, and who does it, stays yours. A Lolly Work approval chain is there when you want one.
- **Finished files.** Lolly Work can send a finished export to storage your organisation owns ([Organisation delivery](/info/manage/organisation-delivery.html)).

<!--i:eti-hammer-->
## From standards to checked rules

- Write candidate rules in JSON. Run `lolly system rules draft rules.json --source=standards.pdf --dry-run` to check the rules and their quoted sources before adding them to the token file. Keep other guidance in a brand skill. See [What the tokens can say](/info/brand-pack.html#what-the-tokens-can-say).
- To choose a piece's kind in the app, open the tool's **Design system** section and pick a declared kind from **Kind**; the choice travels with saved sessions and links (`_comm`, [URL parameters](/info/url-parameters.html)).
