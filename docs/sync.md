# Sync your devices

Keep your projects, brand and settings the same on your computer, phone and tablet. Lolly copies your work only to one place you choose. You need no Lolly account.

<!--i:eti-folder-shared-->
## Your storage is the only server involved

The place you choose can be a cloud drive (Dropbox, Google Drive or OneDrive), your own Nextcloud or WebDAV server or your own S3 bucket. The app on each device talks to that storage directly.

![A computer and a phone or tablet each sync their local work directly with the shared backup copy in your chosen storage.](/info/diagrams/concepts/personal-sync.svg)

- **No Lolly server.** Your work is never sent to lolly.tools, to a Lolly relay or to any other server that Lolly runs. The desktop and mobile apps sync without any Lolly-hosted page, including during sign-in.
- **Sign-in stays between you and your provider.** Dropbox, Google and Microsoft show their own sign-in page, and the answer comes back to the app on your device.
- **Personal sync is not Lolly Work.** [Lolly Work](/info/organisation.html) holds an organisation's team projects, shared assets and work collabs on its own server. Personal sync backs up your own library to your storage and does not back up that server.

The [Privacy](/info/privacy.html) page lists every network request the app makes.

The storage you connect can take your exports too. Turn on **Save every export here**, and each finished export is also sent there. [Export a file](/info/exporting.html#how-export-works) covers share links and sending one file with **Send to**.

<!--i:eti-refresh-->
## Turn on sync

::: timeline
- <!--i:sliders--> Open **Settings → Preferences → Connected services**. Under **Storage and sync**, open your storage's row.
- <!--i:link--> Connect. If there is a **Stay connected** box, tick the box first, because sync needs a sign-in that lasts. You can also press **Stay connected** in the row later.
- <!--i:convert--> In the same row, turn on **Keep my devices in step**. The first copy uploads straight away.
- <!--i:monitor--> On each of your other devices, connect the same storage and turn on the same switch. Each device signs in to your storage by itself.
:::

The row then shows when this device last synced. **Sync now** sends your changes at once, and brings newer work from another device. When the row says **Not synced** or **Sync paused**, open the row to see why.

If your storage already holds a copy from another device, the row asks what to do before it syncs.

- **Bring it to this device** adds that data here and removes nothing. This device keeps its folders, favourites, templates and settings and gains the ones it did not have. Where a project is on both, the copy saved more recently is kept.
- **Replace it with this device** makes this device the synced copy.

In a browser, these buttons and the ones further down say "this browser" instead of "this device".

**One service syncs at a time.** If you turn the switch on in a second service, Lolly asks first, then syncs there. The copy in the first service stays, and this device stops updating that copy. Turn on the second service on your other devices too. A different account, bucket or folder of the same service counts as a new place, so Lolly asks before it uses a copy there.

::: cols
## What syncs

- saved sessions and projects, including work a tool filed in **Projects** as you worked;
- your design systems, with their uploaded fonts and logos, including one added from a Lolly instance such as your organisation's (a locked one stays locked);
- your uploaded images and the copies of your downloads that Lolly keeps;
- Convert's file results;
- your profile and your preferences (theme, layout).

## What stays on each device

- sign-ins, keys and app passwords for your storage;
- your sync settings and your passphrase;
- the Lolly instance the app is connected to, and tools installed by a brand pack (a design system you added from a `.lolly` file does sync);
- downloaded catalog files and on-device AI models;
- the revision history of each session.
:::

<!--i:eti-shield-check-->
## How sync keeps your work safe

**Changes go up by themselves.** Lolly uploads a few seconds after you change something, and again when you leave the app. Offline, the change waits until you are back online. Your storage's row shows when changes are waiting.

**Nothing is overwritten by surprise.** Before each upload, Lolly checks the copy in your storage. If another device changed that copy and this device has changes of its own, automatic sync stops and the row asks you to choose.

![Another device synced newer work while this device has changes too, so sync stops and asks you. Use the synced copy saves this device first; Keep this device keeps the copy it replaces.](/info/diagrams/concepts/sync-conflict.svg)

- **Use the synced copy** updates this device, and saves this device's own changes to your storage first.
- **Keep this device** makes this device the synced copy, and saves the copy it replaces first. If another device has synced again in the meantime, nothing is replaced and Lolly asks once more.

**Applying a newer copy can be undone.** When another device has synced newer changes, Lolly offers to apply them when it starts, when you come back to it, or when you press **Sync now**. Before applying them, Lolly saves this device as **Before your last apply**. Items deleted on the other device are removed here too, and things you made on this device since it last synced are kept.

**You can go back to an earlier copy.** Your storage keeps one copy a day for the last seven days. Each device also keeps its own copies from before its last apply, its last restore and the last time it replaced the synced copy. **Restore an earlier copy**, in your storage's row, goes back to one of them. Your provider's own version history can keep more. You can also download one of these copies and open the copy in Lolly, or pick the copy in **Import data…**. The copy is added to the device like a backup. An encrypted copy asks for your passphrase.

[Data transfer](/info/data-transfer.html#import-rules) has the rules for how a copy meets the work already on a device.

<!--i:eti-lock-->
## Encryption is optional

Turn on encryption when you do not trust the place you sync to.

- In your storage's row, open **Passphrase (optional)** and enter a passphrase before you turn on **Keep my devices in step**. Your work is then encrypted on your device before upload, and your storage cannot read the copies.
- If sync is already on, press **Sync now** after you enter the passphrase. Earlier copies stay unencrypted until newer ones replace them.
- Every device needs the same passphrase.
- The passphrase stays on the device. It is never uploaded and never in a backup.

::: warning If you lose the passphrase, nobody can open the synced copies
Lolly cannot recover them, so encryption is off by default.
:::

<!--i:eti-map-pin-->
## Choose where to sync

**Connected services** offers the storage that your copy of Lolly can use, and ends with a line that lists the services it cannot reach.

Lolly may contact only a list of approved addresses, so that injected code cannot send your work somewhere else. A website's list is set by the person who runs the site. An app's list is fixed when the app is built. The addresses for Nextcloud, WebDAV and S3 differ from person to person, so these need a Lolly set up for them. [Configure connector origins](/info/connector-origins.html) shows how.

::: details Which storage works where
| Storage | Browser | Desktop app | Mobile app |
|---|---|---|---|
| Dropbox | Yes, with the site's Dropbox app or your own | Yes, with the app's Dropbox app or your own | Yes, with the app's Dropbox app or your own |
| Google Drive | Yes, with the site's Google app or your own; you sign in once per visit | When the app includes a Google app | When the app includes a Google app; on Android, also needs Google Play services on the phone |
| OneDrive | When the site includes a Microsoft app and approves [OneDrive's file addresses](#onedrive) | When the app includes a Microsoft app and approves those addresses | When the app includes a Microsoft app for phones and approves those addresses |
| Nextcloud or WebDAV | When your server's address is on the site's list. Not on lolly.tools | When the app was built with your server's address | When the app was built with your server's address |
| S3-compatible bucket | When your bucket's address is on the site's list. Not on lolly.tools | When the app was built with your bucket's address | When the app was built with your bucket's address |
| A file you move yourself | Yes | Yes | Yes |
:::

In the mobile app, a service with the tag **Through Share** cannot sign in, so it cannot sync there. It can still take a file: when you export, choose the service in your device's Share menu. The service's own app must be on the device.

::: note Not available yet
- iCloud sync in the iPhone and iPad app;
- a folder that another app keeps in step, such as Syncthing or a cloud drive's own app;
- sync straight to your other device on the same network, with no storage in between.

To put an export in iCloud Drive, choose **Save to Files** in the Share menu, then **iCloud Drive**.
:::

<!--i:eti-sliders-->
## Set up each kind of storage

### Dropbox

Lolly can see only its own app folder in your Dropbox.

::: details Use your own Dropbox app
If the site or app has no Dropbox app of its own, use yours:

1. In the Dropbox App Console, create an app with **Scoped access** and **App folder** access.
2. Add the redirect URI for where you use Lolly: in a browser, `<the Lolly site>/oauth-return.html`; in the mobile app, `tools.lolly.mobile:/oauth2redirect`; in the desktop app, nothing.
3. In Lolly, paste the app's **App key** into the Dropbox row and connect. In the mobile app, the field is under **Connect with your own Dropbox app** in that row.
:::

### Google Drive

Lolly can see only the files it created in your Drive.

- **In a browser,** the sign-in lasts for one visit. Sync works as soon as you sign in, and automatic sync pauses until you sign in again on your next visit.
- **On Android,** Google does not accept a browser sign-in from apps. The app asks Google Play services on your phone, which hands the answer to the app. You agree once. After that, the app gets access without asking. A phone without Google Play services, such as a de-Googled phone, cannot use Google Drive. Choose another storage there.

::: details Use your own Google app
On a Lolly site with no Google app, use your own:

1. In Google Cloud, create a project and turn on the Google Drive API.
2. Set the OAuth consent screen to External and add yourself as a test user.
3. Create an OAuth client of type **Web application**. Add the site as an authorised JavaScript origin, and `<the Lolly site>/oauth-return.html` as an authorised redirect URI.
4. Paste its **Client ID** into the Google Drive row and connect.
:::

### OneDrive

Lolly can see only its own app folder in your OneDrive. You can sign in with a personal account or a work or school account.

Microsoft serves the files themselves from other addresses, which differ between accounts. A copy of Lolly without those addresses on its list can sign in and send small files, but cannot bring a synced copy down to a device.

### Nextcloud or WebDAV

1. In Nextcloud, open **Settings → Security** and create an app password for Lolly. Do not use your account password.
2. In Lolly, enter the server address, your user name, the app password and a folder name, then press **Save & test**.

If there is no **Nextcloud / WebDAV** row, see [Choose where to sync](#choose-where-to-sync).

- **In the apps,** the server must have an `https://` address on the public internet. A server that only your home network can reach does not work yet.
- **In a browser,** your server must also allow the Lolly site (CORS).

### S3-compatible bucket

1. Create an access key that can read and write only the bucket and prefix you want Lolly to use.
2. In Lolly, enter the endpoint, region, bucket, key and an optional prefix, then press **Save & test**.

If there is no **S3 bucket** row, see [Choose where to sync](#choose-where-to-sync).

- **In the apps,** the endpoint must have an `https://` address on the public internet. The bucket needs no CORS rule.
- **In a browser,** the bucket needs a CORS rule that allows the site with the methods `GET`, `PUT` and `HEAD` and the headers `authorization`, `content-type`, `x-amz-content-sha256`, `x-amz-date`, `if-match` and `if-none-match`. The rule must also expose `ETag` and `Last-Modified`.

### A file you move yourself

Open **Settings → Preferences → Storage → Move to another device** and press **Export my data**. Move the file to your other device and press **Import data…** there. This works everywhere and needs no network. [Move your work to another device](/info/find-your-work.html#move-your-work-to-another-device) has the steps and what the file holds.

<!--i:eti-gauge-->
## Limits

- **Size.** Lolly refuses, with a message, a synced copy larger than 2 GB (256 MB when sent from an app) and a single item larger than 512 MB. Every upload sends the whole copy, so a large library uploads slowly.
- **One person.** Sync keeps one person's devices in step. For two people working on the same thing, see [Working together](/info/collaborate.html).
- **Android sign-in.** If Android closes the app while a sign-in page is open, start the sign-in again.

::: details For people who host Lolly or build the apps
Each provider needs a registration before its sign-in can work. None of these registrations is a server. Each one only tells the provider which return addresses to trust. The sign-in answer comes back to the Lolly site in a browser, to the app itself on the desktop, to `tools.lolly.mobile:/oauth2redirect` in the mobile app and through Google Play services for Google Drive on Android.

- **Dropbox:** one app. Add `<site>/oauth-return.html` for the web and `tools.lolly.mobile:/oauth2redirect` for the mobile apps (the desktop apps need nothing). Build values: `VITE_DROPBOX_CLIENT_ID`, and `VITE_DROPBOX_MOBILE=1` once the mobile redirect is added.
- **Google:** a **Web application** client for the site (`VITE_GOOGLE_CLIENT_ID`), a **Desktop app** client for the desktop apps (`VITE_GOOGLE_DESKTOP_CLIENT_ID` and its secret, which Google treats as not confidential for installed apps) and an **iOS** client for bundle id `tools.lolly.mobile` (`VITE_GOOGLE_IOS_CLIENT_ID`). For Android, an **Android** client for package `tools.lolly.mobile` with the SHA-1 fingerprint of each signing certificate (debug, release and, if you use it, the Play App Signing key). No client id goes into the build, only `VITE_GOOGLE_ANDROID_SIGN_IN=1`. The Android sign-in uses Google's Play services library, which is not open source. A build for de-Googled phones or F-Droid sets the Gradle property `lollyGooglePlayServices=false`, and Google Drive is then unavailable in that build.
- **Microsoft (Entra):** one app registration, with the scopes `Files.ReadWrite.AppFolder`, `User.Read` and `offline_access`, open to personal and work or school accounts. Under **Single-page application**, add `<site>/oauth-return.html` (`VITE_MS_CLIENT_ID`). Under **Mobile and desktop applications**, add `http://localhost/oauth-return` for the desktop apps (`VITE_MS_DESKTOP_CLIENT_ID`) and `tools.lolly.mobile:/oauth2redirect` for the mobile apps (`VITE_MS_MOBILE_CLIENT_ID`).
- **OneDrive file addresses:** for OneDrive sync, a site and an app build both need the origins that Microsoft serves the files from. For personal accounts these can include hosts under `*.files.1drv.com` and `my.microsoftpersonalcontent.com`; for work or school accounts, your tenant's SharePoint host. Set `VITE_CONNECTOR_ORIGINS` to the exact HTTPS origins your accounts use, then follow [Configure connector origins](/info/connector-origins.html). Wildcards are not accepted in that setting.
:::
