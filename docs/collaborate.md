# Working together

Two people can edit the same piece at the same time, each on their own device. In a **private collab** the two devices connect directly, with no account. A **work collab** goes through your organisation's Lolly Work.

![Two people, one session. On the same network, a private collab. With the same cloud storage connected, a private collab over shared cloud. In an organisation that runs Lolly Work, a work collab.](/info/diagrams/concepts/collab-ways.svg)

<!--i:eti-users-->
## Start a private collab

Both devices need the same tool, and the same network or hotspot.

::: steps
- <!--i:eti-users--> **Start** In the tool, press **Share**, open **Private collab** and press **Start a collab**.
- <!--i:eti-mail--> **[Send the invite](#send-the-invite)** Type a name, press **Create the invite** and send the link, the QR code or the code.
- <!--i:eti-chat--> **[Get the reply back](#get-the-reply-back)** The other device makes a reply. Open the reply link, or paste the code and press **Connect**.
- <!--i:eti-shield-check--> **[Compare the plates](#check-the-plates)** Read the six characters out loud. They must match.
:::

![The Share dialog's Private collab section, opened - Start a collab, Join with a code and an info button that says what a private collab is](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools&width=1100&height=900&dpi=192&waitMs=2600&drive=click%3A%23render-fab%3Bclick%3A%5Bdata-action%3D%22copy-url%22%5D%3Bclick%3Adetails%5Bdata-share-section%3D%22registry%3Ashare-private-collab%22%5D%3Esummary%3Bwait%3A900&css=details%5Bdata-share-section%5D%7Bbackground%3Ahsl%28var%28--card%29%29%21important%7D&cropSelector=details%5Bdata-share-section%3D%22registry%3Ashare-private-collab%22%5D&walker=1&format=svg&dark=1&filename=collab-share-section)

<!--
SHOT NOTE (collab-share-section): three clicks. #render-fab opens the export panel (the Share
button sits in it, off screen until the panel opens), then Share, then the Private collab
fold, which starts closed. Widening the frame does not help; the panel is the cause.
-->

::: warning Anyone with the invite can join and edit
Send an invite only to the person you want in the piece.
:::

The session is saved on the device that sent the invite, and its History has the changes of both people. The other device has a working copy that ends with the collab. To keep a copy there, open **History** and choose **Open as a copy**.

Pieces to try with someone:

::: try photo-poster build-week number-slide
:::

::: details Name yourself
The name you type is the only thing about you that the other person gets. The joining device suggests the first name in its own details, which you can change or clear. An empty name appears as **Host** or **Invitee**.
:::

::: details Send the invite
- **Link.** Send it in any message. The joining device must be able to open the address.
- **QR code.** Point the phone's camera app at the code on the **Invite link** tab, or press **Scan a code** on the join screen. **Scan a code** is in browsers that can read a QR code, which today means Chrome, Edge and other Chromium browsers.
- **Code.** On the other device, choose **Join with a code** and paste the code. Use this when a message changes the link.
- **Over shared cloud.** When both of you have the same S3 bucket, WebDAV server, Google Drive or Dropbox connected, choose **Over shared cloud** and enter the same **Session code**. One person presses **Host** and the other **Join**. The invite and the reply go through the storage. Your edits go straight between the devices.
- **Nearby devices.** The desktop app lists other desktop apps on the network that pressed **Make this device visible**. Choose one to send the invite.

An invite works for ten minutes. The screen then makes a new one, twice, and stops. **Make a new invite** starts again.
:::

::: details Get the reply back
Nothing connects until the reply reaches the device that sent the invite. The joining device shows the reply as a link and a code. Open the link on the inviting device, or paste the code into **Paste the reply code here** and press **Connect**.

If a reply opens in the wrong window, or on a device with several invites waiting, the screen explains where to paste the code.
:::

::: details Turn private collab off or on
Private collab is on, with a **beta** label. The switch is in **Settings → Preferences → Additional options**. An invite opened on a device with the feature off offers to turn the feature on.
:::

<!--i:eti-shield-check-->
## Check the plates

When the devices connect, both screens show the same six characters. If they match, nobody is between your devices.

![The Connected screen with the six-character plate across it, and the line saying both screens show the same plate when the connection is private](/info/shots/collab-plate.svg)

<!--
DRILL-ASSISTED SHOT (collab-plate): written by tests/collab-private.browser.test.ts under
LOLLY_BROWSER_DRILLS=1 LOLLY_DRILL_DOCS=1, at the connected step, through the shell's walker.
One screen, not two: the acceptor's Connected screen is torn down by its own live mount in the
task that painted it, so no moment shows both.
-->

::: details How the plate check protects you
The invite has a fingerprint of the inviting device, and the reply has one of the joining device. Each device works out the plate from both. Someone between the devices would need certificates of their own, and those give different plates.

Compare again after each new pairing. The plate leaves out 0, O, 1, I, L, B and U, and a screen reader reads it one character at a time.
:::

<!--i:eti-pen-->
## Editing together

The people in the collab are in a pill over the canvas, with a dot for the connection. Press the pill for the list.

![The roster open under the pill - Ada tagged You and Host, and Grace below her](/info/shots/collab-pill-roster.svg)

<!--
DRILL-ASSISTED SHOT (collab-pill-roster): two live participants, milestone 15-A-pill in
tests/collab-private.browser.test.ts. The roster opens with an in-page stack.click(),
because Playwright refuses the real press on the fixed pill as outside the viewport.
-->

- The control that the other person is using has a coloured ring with their name.
- Undo changes only your own edits.
- When two people type in the same field at the same moment, the last edit stays. The two are not merged.
- Rings and pointers are never in an exported file.

::: details Pointers, dropped connections and different versions
**Pointers.** In Lolly Design and other tools with a freeform canvas you see the other person's pointer. Clear **Show pointers** in **Collaboration settings** to hide pointers on your canvas. Others still see yours.

**Dropped connections.** The pill shows **Reconnecting**, and a short drop recovers without help. After a longer one, make a new invite.

**Different versions.** A small difference in the tool gives a message that some fields may not match. With a larger difference the pill shows **Observing** and edits are not sent.
:::

<!--i:eti-package-->
## Send a session

Press **Send this session** on the pill to give the other person their own copy. Nothing is sent until they press **Accept**, and either of you can cancel.

![Both devices at the same moment: on the left the sender waiting to be let in, on the right the card naming what is offered, who it is from and Decline beside Accept](/info/shots/collab-beam-consent.svg)

<!--
DRILL-ASSISTED SHOT (collab-beam-consent): the drill's BEAM milestone offers, shows the card
and declines, so nothing transfers. Sender's card on the left, receiver's on the right, both
walked live. "Send this session" renders only while the bulk channel is open.
-->

The copy arrives as a new session with the sender's name and replaces nothing. Your uploads, recordings and captures go with it, with their Content Credentials intact. Catalog items are not sent. The other device uses its own, and the transfer lists any that are missing.

<!--i:eti-unlink-->
## With no internet

A private collab works with no internet. Two devices on one Wi-Fi network, router or wired switch are enough. With no network, turn on a phone's hotspot and connect the other device to the phone.

To open an invite link offline, the joining device needs Lolly installed or already open. A code needs only the app.

Across two different networks, a private collab usually does not connect. Use one shared network, a hotspot or a [work collab](#collabs-through-lolly-work-optional).

<!--i:eti-help-->
## If it does not connect

| The screen shows | What to do |
|---|---|
| **This network blocks direct connections** | Guest, hotel and office Wi-Fi often do this. Use a hotspot or another network. |
| **Nothing came back in time** | The reply is usually still on the other screen. Make a new invite. |
| **The connection dropped** | Make a new invite. Your work is safe on your device. |
| **This device does not have that tool** | Add the tool to the joining device, then make a new invite. |
| **The two versions of that tool do not match** | Update both devices. |
| **This device could not open the connection** | Reload the page and try again. |
| **This link carries no invite** or **This invite could not be read** | Ask for a new invite. Use the code when a message breaks the link. |

<a id="work-collabs-with-lolly-work-optional"></a>
<!--i:eti-building-->
## Collabs through Lolly Work (optional)

With [Lolly Work](/info/organisation.html) people can edit together from different networks. The session is saved on your organisation's server, and the organisation decides who can open or edit the session.

1. Open your organisation's Lolly address and sign in.
2. Open **Projects → Team projects** and choose the shared session. The pill shows **Live**.
3. To ask a colleague to join now, press **Invite someone** on the pill and type their name.
4. Wait for **Saved to work** before you leave.

To accept an invitation, press **Open the collab** in your inbox. **View only** means you can watch and not edit. If **Team projects** or the pill is missing, ask the person who runs Lolly Work at your organisation.

**Invite agent** in **Collaboration settings** adds an [AI agent](/info/collaborating-with-agents.html) where your organisation allows agents.

::: details Comments, mentions and links
**Comments.** Open **Collaboration settings** on the pill and choose **Comments**. **Pin a comment** marks an object or a point. Anyone who can open the document can read and reply. **Resolve thread** closes a thread and **Reopen thread** opens it again.

**Find feedback.** Filter by **Open threads**, **Resolved threads**, **Unread** or **Involving me**. **Show comment location** moves the canvas to the pin. Alt+Up and Alt+Down step through the threads. **Hide pins** clears the pins from your canvas only. A dot marks unread replies, and **Mark all as read** clears the dots.

**Mentions.** Type @ to choose a colleague who can already open the document. A mention does not give access. The person gets a notice in their inbox with an **Open thread** button. Your organisation can turn mentions or notices off.

**Links to a thread.** **Copy link to thread** gives an address for people with access. Anyone else sees **Ask for access**, and the thread opens after a manager approves.

**Interrupted edits.** If the connection drops during an edit, the unsent part is saved as a copy on this device for 30 days. **Open recovery copy** opens the copy and **Download recovery copy** saves a file.
:::

::: details Following, presenting and versions
**What others can see.** While you are connected, everyone in the document can see your artboard, your view and zoom, your selection, your pointer, whether you are presenting and whom you follow. Closing the document stops this.

**Follow someone.** Press a person's picture in the bar to see their view as they move. **Stop following**, or Escape, returns you to your own view. Moving the canvas or choosing something also stops following. The bar shows who follows you under **Followers**.

**Present.** When someone presents, **Follow presentation** shows you each slide. If two people present, the one who joined first is shown. Guests cannot present.

**Versions.** **History** lists the versions kept with the document, with the date, the reason and the editors.

- **Save version** (editors) keeps the document as it is now.
- **Preview** shows a version, and **Open as a copy** makes your own document from one.
- **Restore this version** (editors) changes the document for everyone, after a question. **Undo restore** is available for 30 seconds. Locked settings, and settings in use at that moment, stay as they are.
- **Delete version** (managers) removes a version for everyone.

Deleting the document deletes all its versions. An older instance shows recent checkpoints, which you can open as a copy but not restore.
:::

<!--i:eti-link-->
## Next

- [Collaborating with agents](/info/collaborating-with-agents.html): work with an AI model in an open design.
- [Sync your devices](/info/sync.html): keep your own devices the same.
- [Privacy](/info/privacy.html): what is stored, and where.
