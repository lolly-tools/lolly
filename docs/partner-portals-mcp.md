# Co-Branded Partner Portals and Partner MCP Tokens

A Lolly Work partner programme turns one brand system into a governed co-branded portal where each reseller or distributor sees only approved tools, assets, templates, and its own company logos. Partners work in the browser or through scoped `lwt_...` service tokens on `/api/v1/mcp`, with default limits of 120 calls per minute and 2,000 renders per day.

## Standalone co-branding vs. governed partner portal

| Need | Standalone Lolly (`partners`) | Lolly Work Partner Programme (`run-a-partner-programme`) |
| --- | --- | --- |
| Primary artifact | `.lolly` design-system file, reusable template (**Share with rules**), or brand page | Hosted portal scoped per programme and per partner company |
| Partner logos and details | Placed manually from Assets or custom marks | Stored per company with light/dark logos and auto-filled into templates |
| Partner mark rule checks | Lead brand rules checked; partner clear space checked manually | Partner kit stores partner mark rules checked by Lolly Design |
| Access revocation | File copies do not update after export | Ending a company or programme ends sign-in, links, and agent tokens immediately |
| AI agent access | Manual brand skills and open/local MCP | Scoped `lwt_...` service token on `POST /api/v1/mcp` locked to one programme and company |
| Audit and usage counts | Local device only | Per-token usage CSV, calls, renders, refusals, and approval requests with zero input values stored |

## How governed partner MCP tokens work

In a Lolly Work partner programme, an administrator holding `programme.manage` mints a service token (`lwt_...`) on the programme or company page under **Agent tokens**. The server pins the `automation` role plus the programme, company, and `partner` groups automatically, and prints the secret once.

- **Allowed scopes:** `render` and `catalog.read` by default; `documents`, `files`, and `approvals.request` are opt-in. `delivery` and `audit.read` are refused for programme tokens so partner agents cannot reach internal destinations or staff names.
- **Default limits:** 120 calls per minute and 2,000 renders per UTC day, customizable per token or per programme.
- **Scoped MCP resources:** `lolly-work://me`, `lolly-work://brand` (public brand skills only), `lolly-work://partner/company`, `lolly-work://partner/kit`, and `lolly-work://partner/templates` (also available under `GET /api/v1/context/*`).
- **Intent lookup:** Calling `resolve_intent` matches published templates by purpose and treats company-supplied logos and details as already provided.

## Start here

- [Run a partner programme](/info/manage/run-a-partner-programme.html) - overview of programmes, companies, templates, and what partners see.
- [Partners' agents](/info/manage/partner-agents.html) - minting `lwt_...` tokens, scopes, limits, usage CSVs, and MCP resources.
- [Working with partners](/info/create/partners.html) - standalone co-branding without Lolly Work using `.lolly` files, brand pages, and Logo Wall.
- [Co-branding and partner kits](/info/manage/partner-co-branding.html) - light/dark logos, clear space, minimum sizes, and partner export records.
- [MCP Server](/info/build/mcp.html) - full comparison of `lolly.tools/api/mcp`, `/live/mcp`, local `stdio`, and Lolly Work `/api/v1/mcp`.

## Questions

### How is a Lolly Work partner MCP token different from a personal invitation?

A partner MCP token is a scoped `lwt_...` service token used on `POST /api/v1/mcp`, pinned to one programme and optionally one partner company. Personal document, project, or account invitations use `/api/workspace/mcp` instead and follow one signed-in person's access.

### Which scopes can a partner agent token hold?

Partner tokens default to `render` and `catalog.read`, with `documents`, `files`, and `approvals.request` optional. `delivery` and `audit.read` are always refused on programme tokens.

### Can one partner's agent read another partner company's logos or templates?

No. `lolly-work://partner/company`, `lolly-work://partner/kit`, and `lolly-work://partner/templates` return only the company and programme bound to the token, and exports record the company and programme rather than the agent or contact details.

### What happens to active partner agent tokens when a partnership ends?

Ending the programme or the company revokes its tokens immediately and stops previously created links from working.

### What are the default rate and render limits on partner agent tokens?

By default, every programme token allows 120 calls per minute and 2,000 renders per UTC day, with no monthly cap unless an administrator configures one per token or per programme.
