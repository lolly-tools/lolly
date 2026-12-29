# Team projects

Keep a team's work in a shared folder, so a colleague can open the same poster and carry on. Work saved on a
laptop opens on a phone after you sign in.

::: try festival-poster ticket lineup-screen
:::

::: steps
- <!--i:eti-folder-plus--> **Make a project.** In **Projects**, open **Team projects** and choose **New project**.
- <!--i:eti-users--> **Choose who can edit.** Pick **Only people I add** or one of your groups.
- <!--i:eti-folder-shared--> **Save your work.** In a tool, choose **Share**, pick the project and press **Save to project**.
- <!--i:eti-link--> **Tell your team.** Press **Copy team link** and send the link.
:::

A **project** is a folder of saved sessions. A **session** is one tool with its inputs.

<!--i:eti-eye-->
## Who sees a project

You see a project when you own it, when someone added you, or when it is shared with one of your groups. A
private project has only its owner and the people added. Admins and owners see every project.

::: details Archive a project or give it to a new owner
**Archiving** hides a project from lists and from the save picker. A manager can use **Archive** and
**Restore** in the console's Projects view, or `PATCH /api/v1/projects/:id` with `{"archived": true}`.

**A new owner** is set by the current owner, or by someone with `project.manage`. The previous owner stays as a
manager, unless their account is disabled. Ending a partner programme can move its projects to the owning team,
archived and read-only ([End a partnership](partner-people.md#end-a-partnership)).
:::

::: details Which groups Lolly offers when you share a project
Lolly offers the groups you belong to, without the groups that make someone an admin or owner. With no group to
offer, you can only make private projects. The list is `sharing.groups` in `GET /api/v1/org-config`, and
`can['project.create']` controls **New project**.
:::

<!--i:eti-users-->
## People and roles

Each person has one role on a project. When several apply, the highest wins.

::: figure work-team-projects-roles
Each role adds to the one below
:::

| Role | Who gets it |
|---|---|
| owner | the person who made the project, or its new owner |
| manager | people added as manager, and admins and owners by default |
| editor | people added as editor, and members of the project's groups |
| commenter | people added as commenter, or a group given that role |
| viewer | people added as viewer. A project can turn off comments from viewers |

Open **People** in the project to change a role or remove someone. Anyone except the owner can leave. To add
people, [send an invite](invitations.md#invite-people-to-a-project).

::: details When a workspace role or a deny applies too
An account with the workspace `viewer` role cannot save, whatever its project role. A deny on `session.edit` or
`project.manage` also applies ([Roles and grants](permissions.md)). A viewer who tries to save gets
`403 READ_ONLY`. Someone who cannot see the project gets `403 FORBIDDEN`.
:::

::: details Roles in live editing
A viewer joins a live room and watches. An editor or higher can edit and invite others into the room. To make a
guest-edit link for a session, you must be an editor on its project. The guests lose their places when the
person who made the link leaves the project or becomes a viewer, or when the project becomes private.
:::

::: details Who can see who has access
Everyone on the project sees the owner and the people added. Managers also see each person's email, the open
invitations and access that comes from elsewhere:

- **People in the project's groups**, when the manager is in that group.
- **Admins and owners**, by name, when the manager is one too. Other managers see only a note that admins can
  open the project.
- **Everyone in the workspace**, as one line without names, when instance sharing is on.

Change this access in the project's share settings or in the directory. Someone with no name shows as the part
of their address before the "@". Disabled accounts and expired grants are left out, and the list stops at 200
people. Each row and field is in the [API reference](api.md#the-members-answer).
:::

<!--i:eti-folder-shared-->
## Saving from Lolly

**Save changes** writes an open team session back. You need to be an editor on the project. To delete a session,
you must have made it or be a manager.

::: note Images can stay on one device
When [shared files](#shared-files) are on, saving copies the images a session uses into the project. When they
are off, the images stay on your device, and Lolly warns you as you save.
:::

::: details When two people save the same session
Your save never overwrites a newer version. Lolly asks you to open that version, or to save yours as a copy. The
API answers `409 CONFLICT` with the newer version in `current`, and the audit log has `session.conflict` without
any input values.
:::

::: details Permissions and size limit
- Creating a session needs `session.create`, saving needs `session.edit` and deleting needs `session.delete`,
  each with editor on the project.
- An admin with a deny on `project.manage` cannot delete a colleague's session.
- A session can be up to 4 MiB. A larger one is refused with `413`.
- A deleted session does not come back from an old copy.
:::

<!--i:eti-images-->
## Shared files

Images and other uploads in a project are stored on your Lolly Work server, so every member gets the same files.

| Who | Can |
|---|---|
| viewer and up | list and download files |
| editor and up | upload and rename files, and delete their own uploads |
| manager and up | delete any file |

One file can be up to 25 MiB, one project has 128 MiB and the whole instance has 256 MiB. An admin can change
these limits in the [configuration](configuration.md#files-and-uploads).

::: warning Deleting a file can break a session
Lolly Work refuses to delete a file that a session still uses, and lists those sessions. A manager can still
delete the file with `?force=1`, and those sessions then open without the file.
:::

::: details Turn shared files on, and every limit
- Files need `policy.projectFiles.enabled` (on by default) and PostgreSQL. On the memory store they are always
  off, and the file routes answer `404`.
- `maxFileBytes`, `projectBudgetBytes` and `instanceBudgetBytes` set the limits. One file can never pass 4 GiB.
- One person can have 16 unfinished uploads, up to twice the largest file size in all. One person can download
  twice the instance budget each day.
- Each file counts at its size plus 4 KiB. Unfinished uploads count until they expire.
- The defaults suit a small hosted PostgreSQL, which stores the files too.
- Uploading also needs `session.create`, and renaming needs `session.edit`. Both need a project that is not
  archived. Service tokens cannot do either.
- A person's finished files block erasing their account, as their sessions do.
- The audit log has `project.file-upload`, `project.file-rename` and `project.file-delete`.
:::

::: details How an upload works
Lolly sends a file in parts of 1 MiB and checks each part and the whole file. A file is listed only when it is
finished. An unfinished upload expires 15 minutes after its last part, and 24 hours after the start at the
latest (`policy.projectFiles.uploadTtlHours`). See [Resumable uploads](resumable-uploads.md) and the [file
routes](api.md#project-files).
:::

::: details Shared subfolders
Subfolders have the same members as their project. Viewers can browse them. Editors can create and rename
folders, and move sessions and files between them. Links keep working after a move.
:::

<!--i:eti-chat-->
## Workspace threads, direct messages and presence

Write a comment thread on a project, a folder, a file or a session, or send a direct message to a colleague or
to one of your [agents](document-agents.md). You can see which colleagues are in the projects you share.

::: details Routes for threads and presence
- `GET` and `POST /api/v1/projects/:id/threads` list and open threads. Reply and resolve with
  `POST /api/v1/projects/:id/threads/:threadId`. A thread can also belong to a `campaign-cell`.
- `GET` and `POST /api/v1/me/threads` are direct messages.
- `GET /api/v1/projects/:id/activity` has the timeline when `policy.activity.mode` is on.
- `GET /ws/workspace` sends live updates, and `GET /api/v1/workspace/presence` is the polling route.

The [API reference](api.md#workspace-threads-direct-messages-and-activity) has the read marks and the socket.
:::

<!--i:eti-history-->
## Who changed what

Each project and session shows when it last changed and who changed it. **Open** goes to the session, and viewers
and commenters see **View**. **Back to project** returns you to the same folder.

The API fields are `updatedAt` and `updatedByName` ([projects and sessions](api.md#projects-and-sessions)).

<!--i:eti-link-->
## Team links

A team link opens a project or session for people who already have access. The link gives no access of its own.
Someone without access can
[request access](invitations.md#asking-for-access).

| Opens | Address |
|---|---|
| A project | `<app>/#/team/project/<projectId>` |
| A session | `<app>/#/team/<sessionId>` |
| A comment thread | `<app>/#/team/<sessionId>?thread=<threadId>` |

To move a project to another Lolly Work instance, first [preview the transfer](project-portability.md).
