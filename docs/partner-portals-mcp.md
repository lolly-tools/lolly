# Co-branded partner portals and agent tokens

Give each partner company its own co-branded workspace, and give its AI agents a token with the same limits. A token can make 120 calls a minute and 2,000 renders a day until you change the limits.

![A price sheet with a partner's own logo, open in Lolly](/info/shots/work/partner-template-tool.svg)

## With and without Lolly Work

| Need | Lolly | Lolly Work partner programme |
| --- | --- | --- |
| What you send | A `.lolly` design system file, a template (**Share with rules**) or a brand page | A workspace for each programme and company |
| Partner logos and details | Placed by hand from Assets | Stored for each company and filled into templates |
| Partner logo rules | Checked by hand | Checked by Lolly Design from the partner kit |
| Ending access | Files already sent do not change | Sign-in, links and agent tokens stop at once |
| AI agents | Brand skills, with the open or local MCP server | A token for one programme and one company |
| Usage counts | On the device | Calls, renders, refusals and approval requests for each token, with no input values |

[Working with partners](/info/create/partners.html) covers co-branding without Lolly Work. [Run a partner programme](/info/manage/run-a-partner-programme.html) covers Lolly Work.

## Give an agent a token

An admin opens the programme's or company's page and creates the token under **Agent tokens**. The secret starts with `lwt_` and is shown once. The agent connects to `/api/v1/mcp` on your server.

- **Scopes.** `render` and `catalog.read` are on. You can add `documents`, `files` and `approvals.request`. A programme token cannot have `delivery` or `audit.read`.
- **What the agent can read.** `lolly-work://me`, `lolly-work://brand` (public brand skills only), `lolly-work://partner/company`, `lolly-work://partner/kit` and `lolly-work://partner/templates`. The same reads are at `GET /api/v1/context/*`.
- **Finding a template.** `resolve_intent` matches published templates by purpose, and counts the company's stored logos and details as already supplied.

[Partners' agents](/info/manage/partner-agents.html) has every scope, limit and usage report.

## Questions

### How is a partner token different from a personal invitation?

A partner token is for one programme and, if you choose, one company. A [personal invitation](/info/work-document-agents.html) to a document, project or account uses `/api/workspace/mcp` and has one signed-in person's access.

### Can one partner's agent read another company's logos or templates?

No. The agent gets only the company and programme on its token. Its files record the company and programme, without the agent's name or contact details.

### What happens to agent tokens when a partnership ends?

They stop at once, and so do the links they made.

### Is there a monthly limit?

Only when an admin sets one, for a token or for the programme.
