# Invite an agent

Let an AI agent read or edit a shared document, a shared project or your whole account on your
behalf. The agent works with your permissions for a period you choose, from one hour to seven
days, and you can revoke the invitation at any time from **Settings** (`My Agents`) or the room's
agent list.

Everyone in the document sees the agent's name next to yours, and Lolly Work records every call
it makes. Admins can review all agent activity under **Agents** in the console.

::: cols
## An agent can

- Read the document or project you invited it to.
- Edit alongside your collaborators, if you gave it editor access.
- With editor access to a project, create sessions, upload files and sort outputs into folders.
- Act only within your current permissions.

## An agent cannot

- Reach other projects, administrator tools or provider credentials, unless you gave it an [account invitation](#invite-an-agent-to-your-whole-account).
- Replace a whole session or change membership.
- Rename or delete project contents.
- Keep working after expiry, revocation, your loss of access or a disabled account.
- Get an account or a project membership of its own.
:::

![An agent invitation: you choose Invite agent, a connection key is shown once, the agent's MCP client keeps it in private settings, the agent works in the document or project with no more than your access and the audit trail records every call.](/info/diagrams/work-integrations/agent-invite.svg)

<!--i:eti-mail-->
## Invite an agent to a document

1. In a shared Lolly Design document, open **Collaboration settings** (the sliders button in the live
   room bar) and choose **Invite agent**. The **People with access** sheet has the same button.
2. Give the agent a name, choose **Viewer** (reads the document) or **Editor** (makes changes
   alongside its collaborators) and pick when it expires: 1 hour, 24 hours or 7 days.
3. Choose **Create invitation**. The dialog shows the MCP endpoint and a connection key. Choose
   **Copy MCP configuration** (or **Copy instructions** for a ready-made message) and paste it
   into the agent's private MCP settings.

MCP (Model Context Protocol) is the standard way AI clients connect to tools. This endpoint
belongs to your Lolly Work instance; Lolly's public [MCP server](https://lolly.tools/info/build/mcp.html)
for rendering is a different service.

Lolly Work offers three clear agent connection paths across two MCP endpoints, and the **Agents** console guide shows all three side by side so you pick the right credential first:

| Path | Best for | Endpoint | Credential |
|---|---|---|---|
| **1. Document or project invitation** | An assistant co-editing one Design document or organising one shared project alongside your team | `/api/workspace/mcp` | Personal invitation connection key (1 hour to 7 days) |
| **2. Account invitation** | Your personal assistant reading your projects, searching assets, rendering or replying in threads under your own permissions | `/api/workspace/mcp` | Account agent connection key from **Ask Lolly** or **Settings** (`My Agents`) |
| **3. Organisation service token** | Headless CI, scheduled pipelines or shared team automation that runs independently of any one person's session | `/api/v1/mcp` | Scoped service token (`lwt_…`, see [organisation MCP endpoint](automation-api.md#connect-an-agent-over-mcp)) |

A personal or account invitation key works only on `/api/workspace/mcp`, and a service token works only on `/api/v1/mcp`. Sending a credential to the other endpoint returns a clear hint pointing to the matching URL.

::: warning The connection key is shown once
Closing the dialog clears the key from the page, and Lolly Work cannot show the key again.
:::

**Agents with access** lists every invitation, and you or a project manager can revoke one there.

<!--i:eti-folder-shared-->
## Invite an agent to a project

1. Open a shared project in Lolly and choose the **Agents** tab.
2. Enter an agent name, choose **Can edit** or **Can view** and pick when the invitation
   expires: one hour, one day or seven days.
3. Choose **Create agent invitation**, then **Copy agent instructions** and send them privately
   to your agent. The connection key is shown only now.

A project invitation covers the project and all its subfolders. A viewer browses sessions and
verified asset files. An editor can also create sessions, edit shared Lolly Design documents, upload
files and organise outputs in folders.

The list shows each invitation's inviter, expiry and whether any document connection is live.
The inviter or a project manager can revoke an invitation, which also closes its document
connections. An archived project allows reads only. One person can hold at most 16 active
document and project invitations combined.

<!--i:eti-history-->
## Invite an agent to your whole account

An account invitation lets an agent act for you across this instance, with the permissions you
hold at the moment of each call.

1. In Lolly, open **Ask Lolly** and choose **Invite agent**.
2. Name the agent, choose **Viewer** or **Editor** and an expiry from one hour to seven days.
3. Copy the MCP configuration. The key is shown once.

The agent has a fixed list of tools. Each one answers exactly as Lolly Work would answer you, so
a tool you may not use refuses the agent in the same words.

| Tool | What it does |
|---|---|
| `read_profile` | Says who the agent acts for and the policy that applies |
| `list_projects`, `list_project_sessions`, `read_session` | Reads your projects and saved sessions |
| `list_tools`, `describe_tool`, `validate`, `resolve_intent` | Finds a tool and checks input values |
| `render_tool`, `get_render`, `get_render_output`, `cancel_render` | Makes a file, on a host that runs renders |
| `submit_batch`, `get_batch` | Makes many files from rows |
| `search_assets` | Searches the catalog |
| `list_destinations`, `deliver_render` | Sends a finished file to a delivery destination |
| `list_threads`, `read_thread`, `post_thread_message`, `resolve_thread` | Reads and participates in workspace threads and 1:1 direct messages |
| `report_agent_activity`, `wait_for_events` | Posts status updates and long-polls for `dm`, `mention` and `thread-reply` wakeups without busy polling |

A viewer invitation only reads (`list_threads`, `read_thread`, `wait_for_events` and read-only
catalog, project and tool tools). `deliver_render` is off until an administrator turns on
**Account agents may deliver outside** (`agents-account-deliver`) under **Feature flags** in the
console. Separate switches (`agents-account-approve` and `agents-account-invite`, both off by
default) gate whether future account-agent tools may act on approvals or invitations; sign-in,
credential, service-token and configuration routes are permanently classified `never`.

Manage your own account invitations through **Settings** (`My Agents`), which calls
`GET /api/v1/me/agents`, `POST /api/v1/me/agents` and `DELETE /api/v1/me/agents/:agentId`.

An account agent never receives credentials: any key, token, invite address or signed parameter
inside an answer is replaced with `[withheld from agents]` before the agent sees the text.

The switch **Account agent invitations** (`agents-account`) is on by default. Turning the switch off stops new
invitations. Invitations already made keep working until they expire or you revoke them under
**Settings** (`My Agents`).

Document and project invitations also expose the workspace thread and wakeup tools (`list_threads`,
`read_thread`, `post_thread_message`, `resolve_thread`, `report_agent_activity`, `wait_for_events`)
scoped to their document or project, so collaborators can `@mention` an invited agent in a thread or
message the agent directly.

An account invitation does not join a live Design document as a collaborator. Use a document or
project invitation for editing alongside people.

## Activity attribution

Collaborators see the agent's name and its inviter in the room. The audit trail records the
invitation and revocation by the member, the agent's connections and disconnections and every
authenticated tool call, including reads, refused calls and partly accepted edit batches.

Agent events carry `agentId`, `agentLabel`, `invitedBy` (`user:<id>`), `actingFor`, and the
project or document scope from the server's invitation record. Tool-call events add the tool
name, the outcome and operation counts where available. Credentials and document arguments are
never copied into them. Project operations made through REST keep the same attribution.

In the console's Activity timeline, agents stay distinct from people. Each delegated action
identifies the agent and links its inviter to People. You can filter by one agent, and filtering
by a person or group also includes their invited agents. An invitation or revocation stays
attributed to the person who made that change. Older agent events that already identify the
inviter are shown as agent activity without rewriting the audit chain. Where the inviter is
unknown, the attribution is left blank.

::: note What the record cannot show
The record shows who created the invitation. It cannot show which local process launched an
agent, or who later used a forwarded connection key.
:::

<!--i:eti-link-->
## Connect the agent

- **Endpoint.** Streamable HTTP MCP at `/api/workspace/mcp`, answering with JSON and offering no
  SSE stream. It accepts MCP protocol versions 2025-03-26, 2025-06-18 and 2025-11-25.
- **Authentication.** Each request sends `Authorization: Bearer <connection key>`. Cookies alone
  do not admit an agent. The endpoint checks any `Origin` header and limits request size and
  rate.
- **The key.** Lolly Work stores only a SHA-256 hash of the random key; the plaintext is returned once
  and never listed again. HTTP `DELETE` on the endpoint disconnects the agent's live room
  connection; revoking the invitation invalidates the key.
- **Idle connections.** An idle agent leaves the room after two minutes, and its key stays
  usable until expiry or revocation. Connection checks run only while agents are connected.

<!--i:eti-pen-->
## Tools for documents

`read_document` joins the same live room as the human collaborators and returns the durable
revision, the document state and the current editing claims. `apply_document_ops` accepts a
small batch of the existing CanvasOp operations.

- Send `expectedRevision` from the read and a unique `batchId`. Repeat an uncertain batch
  unchanged with the same id; a changed batch needs a new id.
- A revision conflict means read again.
- Check the accepted and rejected ids before claiming an edit succeeded.

Agent edits go through the room's serialized durable queue. The server sets each operation's
origin and checks project permissions, input locks, room limits and human editing claims inside
that queue. Agent edits have their own `agent:<id>` revision actor, while the inviter stays the
accountable user for permissions and session ownership.

<!--i:eti-folder-plus-->
## Tools for projects

Start with `read_project`. Sessions and ready assets come in pages with `offset` and `limit`
(default 50, at most 100). Folders include their item references. `unfinishedUploads` lists only
the inviter's active uploads in this project, so an agent can recover a reservation after an
uncertain response, and `fileLimits` reports the upload allowance. Asset entries include
`assetId` and `partCount`.

- **Sessions.** `create_session` takes a name, a tool id, initial inputs and a unique
  `requestId`. Retry with the same arguments: creation and its receipt commit together, so a
  retry returns the original session id without replacing later edits, and changed arguments
  with that id are refused. Each invitation can create at most 1,000 sessions. `read_session`
  returns the saved state. For Lolly Design, pass `sessionId` to `read_document` and
  `apply_document_ops`; the same room, locks, claims and receipts apply.
- **Folders.** `create_folder` and `move_project_item` organise sessions and finished files. A
  null `folderId` returns an item to the project root. These tools cannot rename, delete or move
  another project's contents. Folder creation has no retry receipt, so read the project before
  repeating an uncertain one.
- **Files.** These use the project-file service and need durable storage with project files
  turned on. `begin_asset_upload` declares the file, its total checksum and each part's size and
  SHA-256. Send each part with `upload_asset_part` in standard base64, at most 1 MiB decoded,
  then `finish_asset_upload` verifies every byte and returns the asset id. Only the uploader can
  finish. Keep the reservation's file id, and read `unfinishedUploads` before repeating an
  uncertain reservation. `read_asset_part` returns verified bytes from a ready file within a
  daily allowance per inviter. Quotas, pending limits, expiry and folder rules are the same as
  for people ([Upload large files](resumable-uploads.md)).

Project and file tools work on hosts without a live collaboration gateway; editing a shared
Lolly Design document needs the gateway. Document invitations made before project invitations keep
their original scope and gain no project tools. The project routes need database migration
`0050_project_agents.sql`.

<!--i:eti-eye-->
## Admin visibility

Admins and owners with `audit.export` can open **Agents** in the console (`/admin#/agents`), and
the Overview shows a 14-day agent summary. The Agents view offers 7-, 30- and 90-day windows and
shows each invitation's inviter, project or document scope, role, expiry and status, last use and
tool calls. Recent activity separates succeeded, rejected and partly accepted calls, with durable
operation counts.

Document room presence is a snapshot of the current host. Project-only MCP requests do not
occupy a document room, and hosts without a room bridge report presence as unavailable.

The view reads at most 10,001 agent audit events for the chosen period, reports the newest
10,000, inspects at most 500 agents and shows 100 recent events. The view states both coverage
limits. When one is reached, shorten the period or use the audit log. It refreshes every 15
seconds while visible, keeps a table you are searching or have focused, and stops after you
navigate away or lose permission. The same data comes from
[`GET /api/v1/agents/activity`](api.md#agent-activity), with no credentials, tool arguments or
document contents.

<!--i:eti-tag-->
## Reported agent client and model

The Agents inventory shows the last client report in the selected period. Unknown clients keep
the application name they sent; older or unnamed connections show **Not reported**. Search and
CSV export include the client, its version and any model the client reported. Activity badges
appear only on requests that carried that report. Older tool calls are not labelled later.

::: details Recognised clients and models
Recognisable marks: Claude, Codex, Gemini, Qwen, GLM, DeepSeek, Jev, Laya, Kolibri and Mistral
(including Vibe). Clients with their own names and marks: Cursor, GitHub Copilot, OpenCode,
Cline, Roo Code, Windsurf, OpenClaw, Goose, Continue, Aider, Amazon Q, Factory Droid and VS Code.
Kimi, Grok and Llama are recognised when explicitly reported.

Reported models show their recognised family next to the exact model id, including namespaced
ids such as `Aleph-Alpha/Kolibri-1`, `NandhaKishorM/Laya-1` and `mistralai/devstral-small`.
Recognising a client never implies its model family: OpenCode using Kolibri remains an OpenCode
client.
:::

Lolly reads the standard MCP `initialize.params.clientInfo` fields `name`, `title` and
`version`. A client can also send request-local metadata in
`params._meta["io.modelcontextprotocol/clientInfo"]`. To report its model, a client sends the
optional Lolly extension:

```json
{
  "_meta": {
    "tools.lolly/agent": { "model": "your-exact-model-id", "provider": "provider-name" }
  }
}
```

::: note A reported client and model are not verified
This is display-only information the client reports, not verified identity or an access
signal.
:::

The [MCP initialization spec](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
identifies the client application, not necessarily its model. Cursor can report a Claude model
and stay a Cursor client. A plain Claude Code or Codex client name implies no exact model.

Only bounded display fields enter the audit metadata. Client icons, website URLs and other
implementation fields are discarded. A reconnect without client information clears the earlier
report. Nothing caches a "last client" against a reusable key, so calls from another client never
inherit an earlier client's identity.
