# Invite people and handle requests

Send one link to a whole team, or a personal link to each person. Lolly Work sends no email, so you copy
the link and send it yourself.

![The People page in the console: names, roles and groups](shots/people-directory.svg)

::: steps
- <!--i:eti-users--> **Open People.** In the console, or on a project in Lolly.
- <!--i:eti-link--> **Create the link.** Choose the groups or the project role.
- <!--i:eti-mail--> **Send the link.** **Copy message** gives you text to paste in chat or email.
- <!--i:eti-badge-check--> **They sign in.** The workspace or the project opens.
:::

<!--i:eti-grid-->
## Ways to invite

::: cards
- <!--i:eti-users--> **[One link for many people](#one-link-for-many-people)** For a whole team. Each person makes their own account.
- <!--i:eti-mail--> **[A workspace invitation](#invite-people-to-the-workspace)** For one address, with the groups you choose. Admins and owners can send one.
- <!--i:eti-folder-shared--> **[A project invite](#invite-people-to-a-project)** For one address, with a role on the project. The project's managers can send one.
:::

People from a partner company join through a [partner programme](partner-programmes.md#add-people).

::: details Commands, permissions and existing accounts
- **Workspace invitation:** `lw invite add`, or `POST /api/v1/invitations` ([API](api.md#invitations)).
  Holders of `user.invite` can send one: admins and owners by default. Someone with an account joins the
  ticked groups at once.
- **Project invite:** `POST /api/v1/projects/:id/invite` ([API](api.md#projects-and-sessions)). Managers of
  the project can send one, within the [invite policy](#invite-policy). Someone with an account joins the
  project at once.
- An address has one active invitation at most. Every project that invites the address is added to that
  invitation.
:::

::: details Which account an address belongs to
An account has an address when one of these is true:

- the sign-in provider verified the address;
- the address came from a source the operator trusts: the reverse proxy, or a provider set to
  `emailVerification: "trusted"`;
- the account accepted an invitation for the address;
- the account was provisioned and nobody has signed in to it yet.

In every other case the address gets an invitation, and a verified sign-in must accept the invitation.
:::

<!--i:eti-users-->
## One link for many people

Send one link to a group chat or a calendar event. Invite links come with the release after %work{version}.

::: steps
- <!--i:eti-users--> **Open People in the console.** Find the **Invite link** card.
- <!--i:eti-sliders--> **Set the limits.** Choose **Expires in** and, if you want, **Maximum accounts**.
- <!--i:eti-link--> **Press Create link.** Paste the link in your team's chat.
:::

| Limit | How it works |
|---|---|
| End date | 7 days unless you choose another date, and at most 366 days |
| Maximum | 1 to 10,000 new accounts, or no limit |
| Changes | A new end date or maximum keeps the same address |
| **Turn off** | The link stops at once. People who joined keep their accounts |

Under **Name and groups**, choose the groups that everyone who joins gets.

::: warning Email and password sign-in does not work through an invite link
An invite link needs a sign-in that verifies an address, such as Google, GitHub or your own OpenID Connect
provider. Invite everyone else by email.
:::

::: details Who can make an invite link
Anyone who may invite new people under the [invite policy](#invite-policy): admins and owners by default. To
let a brand manager make links, give them `user.invite` ([roles and grants](permissions.md)). A person with
`user.invite` sees and changes every link, and anyone else only their own. Where every member may invite, a
link from someone without `user.invite` lasts at most `policy.invites.maxTtlHours`.
:::

::: details What an invite link checks each time
- With a list in `policy.invites.domains`, the sign-in address must be at one of those domains. A second
  address on a GitHub account does not count here.
- A link cannot give a group with a role above author, a group with wider permissions or a partner
  programme's group. Invite those people by email.
- Changing a link needs the same rights over its groups as making one.
- A link pauses while its maker is disabled or may no longer invite people or give its groups, and while
  `idp.admission.invitations` is `false`.
- Someone who already has an account is signed in and takes no place. Opening the page takes no place.
- Each person who joins has an accepted invitation, marked **Invite link** in the Invitations table. Revoke
  the invitation to stop that person signing in. They cannot come back through the link.
- [Erasing an account](account-lifecycle.md) deletes that invitation, so the person can join again while the
  link works. The place they took stays taken.
:::

### Invite people to a tool

::: try crew-avatar business-card crew-chart
:::

In Lolly on your workspace, open a piece, choose **Share**, then **Invite new people**. The link opens the
same tool and settings after the person has made an account. A tool that only some groups may use cannot be
shared this way.

To let people try the tool first, make a [guest link](sharing.md#guest-links-in-a-browser) and tick
**Allow visitors to create an account**. The account stays after the guest link ends.

<!--i:eti-building-->
## Invite people to the workspace

In the console, open **People** and choose **Invite people**. Enter the addresses, tick the groups each
person joins and choose when the invitation ends, up to 366 days. Then copy the message for each person.

::: warning Revoking an invitation does not end an open session
Revoking blocks the next sign-in. To end the session too, disable the person.
:::

::: details What an invitation does at sign-in
- A pending invitation admits a verified email until its end date. An expired or revoked invitation admits
  nobody. An unverified email never uses an invitation.
- The first sign-in accepts the invitation and adds its groups, once. If an admin later removes a group, the
  next sign-in does not add the group back.
- An account older than the invitation keeps its own groups.
- An accepted invitation admits that email until someone revokes the invitation. Then only a listed address
  or domain admits the person ([who may sign in](identity.md#who-may-sign-in)).
- With no `idp.admission` block everyone is admitted, and an invited person still gets the groups.
- With `idp.admission.invitations` set to `false`, sign-in ignores invitations.
- To change the groups or the end date, revoke the invitation and invite again.
- Erasing an account deletes its invitations, so nothing admits the erased address.
:::

::: details Who may give which groups
- Adding groups needs `grant.edit` as well as `user.invite`. Each group must be a local group.
- Nobody can give a group with a role above their own. Only an owner can give an owner group, or a group
  with an owner-only permission.
- An address with an account joins the groups at once, except your own account, a disabled account and, for
  anyone but an owner, an owner's account.
- Only an owner can add a provider group or role group that is not a local group yet. An owner adds a second
  owner this way when the provider sends no groups.
- Only an owner can revoke an accepted invitation that belongs to an owner.
:::

<!--i:eti-folder-shared-->
## Invite people to a project

In Lolly, open the project's **People** and go to **Invite by email**. Enter the addresses, choose Viewer,
Commenter, Editor or Manager, then send each new person their link with **Copy invite message**.

Someone who has an account joins at once and gets a notice in their inbox. Inviting again with a higher role
raises the role. To lower a role, change the role in the members list
([Team projects](team-projects.md#people-and-roles)).

::: details Refusal reasons
- `invalid-email`: the address is not an email address.
- `account-disabled`: the account is disabled. Shown only to people with `user.invite`.
- `invites-not-allowed`: the invite policy does not let you invite new people.
- `domain-not-allowed`: the policy does not list the address's domain.
- `invitations-off`: `idp.admission.invitations` is `false`.
- `invitation-accepted`: the invitation was already used. People without `user.invite` see `unavailable`.
- `invitation-changed`: someone changed the invitation at the same moment. Try again.
:::

::: details Limits and offboarding
- Without `user.invite`, a person may invite 100 addresses an hour (`429 RATE_LIMITED`) and is never told that
  an account is disabled.
- A person may send 200 "shared with you" notices a day. After that, people are added without a notice.
- A project on an invitation applies only while the person who added the project still has an account, manages
  the project and may invite people. Offboarding a manager therefore stops their pending invitations
  (audited as `invite.project.skip`).
:::

<!--i:eti-link-->
## Personal links

Each pending invitation has a personal link. The link alone admits nobody: the person signs in with the
invited address. The page shows who invited them, the project and role, part of the address, the end date
and the sign-in buttons.

| Action | Result |
|---|---|
| **Copy link**, **Copy message** | the same working link, for as long as the invitation is open |
| **New link** | every earlier link stops. Use this when a link went to the wrong person |
| **Invite again** | a new invitation and link for an address whose invitation ended |
| **Revoke** | the project comes off the invitation, or in the console the whole invitation ends |

### Setting a password from the link

For people who use [email and password](identity.md#email-and-password), an admin or owner can tick
**Let them set a password from the invite link**. One link is then enough.

::: warning Send a password-setting link privately
Until a password is set, anyone with the link can set one. Send the link to the person, never to a shared
channel.
:::

::: details When a link can set a password
All of these must be true when the person presses **Set a password**:

- a `password` entry is configured;
- the invitation is pending and has not ended;
- the address has no password yet;
- the person who copied the link could issue a sign-in link for the address.

A link that a project manager copied works for the invitation and leaves out **Set a password**. The form
works for one hour. The tick starts on when every address is at a domain in `policy.invites.passwordDomains`.
:::

::: details New link and Invite again
Each invitation gets at most 10 new links a day. **Invite again** in the console keeps the projects and
groups and needs `user.invite`. On a project it keeps that project, and needs a manager who may invite new
people. An expired invitation stays in the project's list for 30 days.
:::

::: details What the invite page shows in each state
- **Signed in with the invited address:** a button to join the project, or **Accept invitation** for the
  workspace.
- **Signed in as another account:** the sign-in buttons and [Use this account
  instead?](#using-another-account)
- **Accepted by the reader:** "You are already in" and a button to open the project.
- **Accepted by someone else, or signed out:** "This invitation was already used".
- **Ended:** "This invitation has ended", with who to ask for a new link.
- **Revoked, replaced or unknown:** "This link no longer works".

The page has no script and no preview tags, never shows the full address and hides other projects on the
invitation. A chat preview or mail scanner does not mark the invitation opened. Inside another app's browser,
where Google sign-in can fail, a hint asks the person to open the link in Safari or Chrome. Add your own line
to the page with `instance.inviteNote`.
:::

::: details GitHub addresses
For invitations, a GitHub sign-in counts every verified address on the account, up to 10. A person invited at
work can use a personal GitHub account that has the work address. Everything else uses the primary address
only: the `emails` and `domains` lists, the address on the account and joining an existing person by email.
:::

::: details When a pending invitation leaves a project's list
When a person joins or owns a project, the project comes off any pending invitation for an address they have. A
project-made invitation with nothing left on it is revoked. An invitation made in the console stays open, and
so does one for an account that has not signed in yet. An invitation with a higher role than the person
has stays in the list, and their next sign-in with that address raises the role. Revoke it if you do not want
that.
:::

<!--i:eti-sliders-->
## Invite policy

`policy.invites` in the instance configuration sets who may invite **new** people: `owners`, `admins` (the
default) or `members`. It also sets the allowed email domains, how long a project invitation stays open and
which project roles people may give. [Every key and default](configuration.md#invitations-requests-and-sharing)
is in the configuration guide.

The console has no form for this policy. Edit the configuration and redeploy.

<!--i:eti-chat-->
## Requests

People can ask for a way in. Admins answer under **Access requests** on the console's People page. Managers
answer a project request under **Asking for access** in the project's People panel, or from their inbox.

| Request | Who answers |
|---|---|
| [Open or edit a project](#asking-for-access) | the project's owner and managers |
| [Join the workspace](#asking-to-join) | everyone who may invite new people |
| [Use another account](#using-another-account) | the same people, and the project's managers when the account exists |

Project requests are on by default (`policy.requests.project`). Requests to join are off until you turn on
`policy.requests.join`. A request expires after 14 days (`policy.requests.ttlDays`).

::: details Asking to join
With `policy.requests.join` on, a person who signed in without an invitation sees **Ask to join** with an optional note of
up to 280 characters. The request uses the address the sign-in verified. A disabled account, an unverified email and a
directory mismatch never get the form.

- **Approve** writes an invitation, so the person gets in at the next sign-in. You get a message to send
  them. The address must be at an allowed domain.
- **Decline** shows on the person's page for 7 days, and the form is hidden until then.
- A person can use **Withdraw request**. Inviting the address closes the request.
- The limits are one open request for each address, 3 in 30 days, and `policy.requests.joinOpenMax` open
  requests on the instance. Past a limit the page looks the same and nothing is stored.
:::

::: details Using another account
Only the invited address can accept an invitation. Someone signed in with another account can ask to use that
account instead. Approve only if you know that the address belongs to the invited person.

- **The account exists.** Approving adds the account to the projects you manage on the invitation, and to the
  groups if you have `grant.edit`.
- **No account yet.** Approving revokes the old invitation and writes one for the new address with the same
  projects and end date, and the groups if you may give them.
- The invitation must still be pending. Each invitation takes 3 of these requests a day.
:::

::: details Asking for access
The refusal page of a project or session has **Ask for access**: **Can view** or **Can edit**, with a note of
up to 280 characters. A viewer can choose **Ask to edit** in Share or in the People panel. The answer never
shows whether the project exists.

- If no owner or manager has an active account, admins and owners answer.
- **Approve** gives the role asked for, or another role you may give. The person gets a notice with **Open**.
- When two people answer, the first answer counts and the second person sees who answered.
- Access from elsewhere, such as an invite, closes the request.
- The limits are one open request for each person and project, and 20 a day for each person.
:::

<!--i:eti-megaphone-->
## Notices

People see invitations, requests and answers in their Lolly inbox. This release sends no email, even with
`notify.people.email` on ([emailing people notices](configuration.md#emailing-people-notices)).

::: details Every notice
<a id="how-lolly-fetches-and-shows-notices"></a>

- `access-request`: the people who may answer see who asks, for what, the note and **Review**.
- `access-answer`: the person who asked sees the access given with **Open**, or that the request was not
  approved.
- `invite-accepted`: up to 5 people who invited someone see that the person accepted.
- `invite-skipped`: the invited person sees that a project invitation no longer works.
- `welcome`: the invited person sees the inviter, the project and the role.
- `comment-mention`: the person mentioned sees the start of the message and **Open thread**.
- `comment-reply`: the people in the thread see the newest reply, or the number of new replies.

A request notice goes away when the request is answered, withdrawn or expires. An answer or acceptance stays
for 30 days at most. A notice is hidden once the person can no longer see its project. Lolly checks for
notices every 60 seconds while its tab is visible. The [API reference](api.md#approvals-and-inbox) has the
fields and how comment notices update.
:::

::: details Audit actions for invitations and requests
- `invite.create`, `invite.link`, `invite.open`, `invite.wrong-account`, `invite.revoke`, `invite.accept`,
  `invite.project.skip` and `invite.project.remove`, with subject `invitation:<id>`.
- `access.request`, `access.request.held`, `access.approve`, `access.decline`, `access.withdraw` and
  `access.supersede`. A note is recorded only as its length.
- `invite.create` and `invite.accept` have a `via` field that shows how. `invite.accept` adds
  `createdGroups` when the sign-in made local groups, and `groupsNotApplied` when the account kept its own.

The [API reference](api.md#invite-links-and-access-requests) has the payloads.
:::
