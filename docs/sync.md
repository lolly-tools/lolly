# Sync your devices

Keep your projects, design systems and settings the same on your computer, phone and tablet. Lolly copies them to one storage you choose, such as Dropbox, Google Drive or your own Nextcloud. You need no Lolly account.

![A computer and a phone or tablet each sync their local work directly with the shared backup copy in your chosen storage.](/info/diagrams/concepts/personal-sync.svg)

<!--i:eti-refresh-->
## Turn on sync

::: steps
- <!--i:eti-link--> **Find your storage** Search for its name or open **Settings → Preferences → Connected services**. Select the service.
- <!--i:eti-user-check--> **Check the account** For sync, tick **Stay connected** or **Remember this account** if offered. Sign in with the provider or use **Save & test**. Check the account shown before turning on sync.
- <!--i:eti-refresh--> **Turn on sync** In the same row, turn on **Keep my devices in step**. The first copy uploads at once.
- <!--i:eti-monitor--> **Repeat on each device** Connect the same storage there and turn on the same switch.
- <!--i:eti-circle-check--> **Check the row** The row shows when this device last synced. **Sync now** syncs at once.
:::

If the storage already has a copy from another device, the row asks what to do:

- **Bring it to this device** adds that data here and removes nothing. Where both have a project, the one saved later is kept.
- **Replace it with this device** makes this device the synced copy.

In a browser, the buttons have "this browser" in place of "this device".

<!--i:eti-map-pin-->
## Choose where to sync

| Storage | Browser | Desktop app | Mobile app |
|---|---|---|---|
| [iCloud](#icloud) | No | No | iPhone and iPad apps with iCloud sync enabled |
| [Dropbox](#dropbox) | Yes | Yes | Yes |
| [Google Drive](#google-drive) | Yes, with a sign-in each visit | If registered | If registered |
| [OneDrive](#onedrive) | If registered | If registered | If registered |
| [Nextcloud or WebDAV](#nextcloud-or-webdav) | If your server is approved. Not on lolly.tools | If your server is approved | If your server is approved |
| [S3-compatible bucket](#s3-compatible-bucket) | If your bucket is approved. Not on lolly.tools | If your bucket is approved | If your bucket is approved |
| [A file you move yourself](#a-file-you-move-yourself) | Yes | Yes | Yes |

**If registered** means that the site or app is registered with the provider. **Approved** means that the server's address is on a list. The person who runs a website sets its list, and an app's list is fixed when the app is built. **Connected services** lists the services your copy of Lolly can use, and the ones it cannot reach.

One service syncs at a time. If you turn the switch on in a second service, Lolly asks first. The copy in the first service stays and is no longer updated.

::: details Why there is a list
The list stops injected code from sending your work somewhere else. Your own Nextcloud, WebDAV or S3 address needs a Lolly that was set up for that address. [Configure connector origins](/info/connector-origins.html) shows how.
:::

::: details Send your exports there too
Turn on **Save every export here** in the storage's row, and each finished export is also sent there. [Export a file](/info/exporting.html#copy-share-or-send) covers sending one file.

**Through Share** means that the service receives exports through the Share menu. Sign in to the service's own app first. For iCloud Drive, choose **Save to Files**.
:::

::: cols
## What syncs

- Saved work and projects
- Your design systems, with fonts and logos
- Your uploaded images and the copies of your downloads
- File results from Convert
- Your profile, theme and layout

## What stays on each device

- Storage sign-ins, keys and passwords
- Sync settings and your passphrase
- The Lolly instance you connect to, and tools from a brand pack
- Catalog downloads and AI models
- The revision history of each session
:::

<!--i:eti-shield-check-->
## How sync keeps your work safe

Lolly uploads a few seconds after a change and when you leave the app. A change made offline waits for a connection.

If two devices both changed, sync stops and the row asks you to choose:

![Another device synced newer work while this device has changes too, so sync stops and asks you. Use the synced copy saves this device first; Keep this device keeps the copy it replaces.](/info/diagrams/concepts/sync-conflict.svg)

- **Use the synced copy** saves this device's changes to your storage, then updates this device.
- **Keep this device** makes this device the synced copy, and saves the copy it replaces first.

**Go back to an earlier copy.** Your storage keeps one copy a day for seven days. Each device also keeps its own copy from before its last apply or restore. Choose **Restore an earlier copy** in your storage's row.

::: details Apply changes from another device
When another device has synced newer changes, Lolly offers to apply them when it starts, when you come back to it or when you press **Sync now**. It first saves this device as **Before your last apply**. Items deleted on the other device are removed here too. Things you made here since the last sync are kept.

You can also download an earlier copy and open it in Lolly, or choose the copy in **Import data…**. An encrypted copy asks for your passphrase. [Data transfer](/info/data-transfer.html#import-rules) has the rules for how a copy joins the work on a device.
:::

<!--i:eti-lock-->
## Encryption is optional

In your storage's row, open **Passphrase (optional)** and enter a passphrase before you turn on **Keep my devices in step**. Your work is then encrypted on your device before the upload. Use the same passphrase on every device. The passphrase is never uploaded and never in a backup.

If sync is already on, press **Sync now** after you enter the passphrase. Earlier copies stay unencrypted until newer ones replace them.

::: warning If you lose the passphrase, nobody can open the synced copies
Lolly cannot recover them. Encryption is off until you turn it on.
:::

<a id="your-storage-is-the-only-server-involved"></a>
<!--i:eti-user-check-->
## Privacy

Your device talks to your storage directly. Your work is never sent to lolly.tools or any other server that Lolly runs, and you sign in on your provider's own page. [Privacy](/info/privacy.html) lists every request the app makes.

Personal sync does not back up [Lolly Work](/info/organisation.html). An organisation's team projects and shared assets are on its own server.

<!--i:eti-sliders-->
## Set up each kind of storage

::: details iCloud
On iPhone or iPad, open the **iCloud** row. Lolly uses the Apple Account on your device.

- **Files only** means this version supports manual exports. Choose **Save to Files → iCloud Drive**. Signing in again cannot turn on automatic sync.
- **Signed out** means you need to open the device's **Settings**, tap **Apple Account** and sign in. Return to Lolly and tap **Check again**.
- **Restricted** means the device or Apple Account limits iCloud access. Check restrictions in Settings or ask your administrator.
- **Unavailable** means Lolly could not reach iCloud. Check your connection and tap **Check again**.
- **Ready** means you can turn on **Keep my devices in step**. Check the last sync time to confirm a copy was saved. Lolly keeps that copy private, separate from the files you export.
:::

::: details Dropbox
Lolly can see only its own app folder in your Dropbox. If the site or app has no Dropbox app, use your own:

1. In the Dropbox App Console, create an app with **Scoped access** and **App folder** access.
2. Under **Permissions**, enable `files.content.write`, `files.content.read` and `account_info.read`. Submit the changes.
3. Add the redirect URI shown under **Get a Dropbox app key** in Lolly. The desktop app needs none.
4. Paste the **App key** into the Dropbox row and choose **Sign in with Dropbox**. In the mobile app, the field is under **Connect with your own Dropbox app**.
:::

::: details Google Drive
Lolly can see only the files it created in your Drive. In a browser the sign-in lasts for one visit, and automatic sync waits until you sign in again. On Android, Google Drive needs Google Play services on the phone.

On a Lolly site with no Google app, use your own:

1. In Google Cloud, create a project and turn on the Google Drive API.
2. Set the OAuth consent screen to External and add yourself as a test user.
3. Create an OAuth client of type **Web application**. Add the site as an authorised JavaScript origin and `<the Lolly site>/oauth-return.html` as an authorised redirect URI.
4. Paste the **Client ID** into the Google Drive row and connect.
:::

::: details OneDrive
Lolly can see only its own app folder in your OneDrive. You can use a personal, work or school account.

Microsoft serves the files from other addresses, which differ between accounts. A copy of Lolly without those addresses on its list can sign in and send small files, but cannot bring a synced copy down to a device.
:::

::: details Nextcloud or WebDAV
1. In Nextcloud, open **Settings → Security** and create an app password for Lolly. Do not use your account password.
2. In Lolly, enter the server address, your user name, the app password and a folder name, then press **Save & test**.

In the apps, the server needs an `https://` address on the public internet. A server that only your home network can reach does not work yet. In a browser, your server must also allow the Lolly site.
:::

::: details S3-compatible bucket
1. Create an access key that can read and write only the bucket and prefix for Lolly.
2. In Lolly, enter the endpoint, region, bucket, key and an optional prefix, then press **Save & test**.

In the apps, the endpoint needs an `https://` address on the public internet and the bucket needs no CORS rule. In a browser, the bucket needs a CORS rule for the Lolly site with the methods `GET`, `PUT` and `HEAD` and the headers `authorization`, `content-type`, `x-amz-content-sha256`, `x-amz-date`, `if-match` and `if-none-match`. The rule must expose `ETag` and `Last-Modified`.
:::

::: details A file you move yourself
Press **Export my data** on one device and **Import data…** on the other. This needs no network. See [Move your work to another device](/info/find-your-work.html#move-your-work-to-another-device).
:::

<!--i:eti-info-->
## Limits

- A synced copy can be up to 2 GB, or 256 MB from an app. One item can be up to 512 MB.
- Every upload sends the whole copy, so a large library is slow.
- Sync is for one person's devices. Two people can [work together](/info/collaborate.html) in a collab.
- If Android closes the app during a sign-in, start the sign-in again.

::: details Not available yet
iCloud sync in the iPhone and iPad app, a folder that another app keeps in step, such as Syncthing, and sync between two devices on one network with no storage.
:::

::: details For people who host Lolly or build the apps
Register an app with each provider.

- **Dropbox:** add the redirect addresses under [Dropbox](#dropbox). Set `VITE_DROPBOX_CLIENT_ID`, and `VITE_DROPBOX_MOBILE=1` once the mobile redirect is added.
- **Google:** a **Web application** client for the site (`VITE_GOOGLE_CLIENT_ID`), a **Desktop app** client (`VITE_GOOGLE_DESKTOP_CLIENT_ID` and its secret, which Google treats as not confidential for installed apps) and an **iOS** client for bundle id `tools.lolly.mobile` (`VITE_GOOGLE_IOS_CLIENT_ID`).
- **Google on Android:** an **Android** client for package `tools.lolly.mobile` with the SHA-1 fingerprint of each signing certificate: debug, release and the Play App Signing key if you use one. Set `VITE_GOOGLE_ANDROID_SIGN_IN=1`. The sign-in uses Google's Play services library, which is not open source. For F-Droid or a de-Googled phone, set the Gradle property `lollyGooglePlayServices=false`, and that build has no Google Drive.
- **Microsoft (Entra):** one registration with the scopes `Files.ReadWrite.AppFolder`, `User.Read` and `offline_access`, open to personal and work or school accounts. Under **Single-page application**, add `<site>/oauth-return.html` (`VITE_MS_CLIENT_ID`). Under **Mobile and desktop applications**, add `http://localhost/oauth-return` for the desktop apps (`VITE_MS_DESKTOP_CLIENT_ID`) and `tools.lolly.mobile:/oauth2redirect` for the mobile apps (`VITE_MS_MOBILE_CLIENT_ID`).
- **OneDrive file addresses:** OneDrive sync, on a site or in an app build, needs the origins that Microsoft serves the files from. For personal accounts these can include hosts under `*.files.1drv.com` and `my.microsoftpersonalcontent.com`. For work or school accounts, add your tenant's SharePoint host. Set `VITE_CONNECTOR_ORIGINS` to the exact HTTPS origins, with no wildcards, then follow [Configure connector origins](/info/connector-origins.html).
:::
