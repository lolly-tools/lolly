# Profiles

Type your name and contact details once, and tools fill them in: a business card, an email signature, a name badge or a certificate. Your profile stays on your device, and you need no account.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## What's in a profile

Open **Settings → Preferences → Your details**, fill in the fields you want and press **Save Profile**. Every field is optional.

![Your details in Settings](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Your details** - name, email, phone, city, country and a headshot.
- <!--i:sliders--> **Your preferences** - theme, colourway, accessibility and [the rest of Settings](/info/dashboard.html).
- <!--i:folder--> **Your work** - saved sessions, uploaded images and activity counts.

<!--i:eti-pen-->
## How tools use your profile

**To fill in fields.** A tool that needs your name starts with yours. Change the value in the tool, and your profile stays the same.

**To credit you.** Turn on **Use my details to create** to put your name and contact details in the files you export and on Lolly Batch runs. The switch is off until you turn it on. With the switch off, the file still has a record that it was made with Lolly.

<!--i:eti-users-->
## You, a team or a role

A profile can be for you, a team or a role. For a team, use its shared name, group inbox and logo, then send everyone the same profile file. For a role, such as event manager, load the profile for the event and go back to your own afterwards.

<!--i:eti-copy-->
## Keep several, use one

Lolly uses one profile at a time. To change to another, go to **Settings → Preferences → Storage**:

::: steps
- <!--i:eti-download--> **Save this one** Press **Export my data**, then name the `.zip` file after the profile.
- <!--i:eti-trash--> **Clear the app** Press **Clear all my data**.
- <!--i:eti-upload--> **Load the other** Press **Import data…** and choose its file.
:::

::: warning Export before you clear
**Clear all my data** removes your saved work from this device. The exported file is your copy.
:::

::: details Two profiles at once, and importing without clearing
To use two at once, use a second browser profile, user account or installed copy of the web app.

If you import without clearing, the two are merged. Sessions and images are added, and the later save is kept where both have one. Your own details stay, and empty fields take the file's values. [Move your work to another device](/info/find-your-work.html#move-your-work-to-another-device) lists what the file has.
:::

<!--i:eti-lock-->
## Privacy

Your profile is stored on this device. Your details can leave the device in a backup or Sync copy, in content you share or export, and when you enrol for Content Credentials.

**Clear all my data** clears this device. It does not erase copies at your storage provider or organisation. See the [Privacy Policy](/info/privacy.html).

::: details Profiles at an organisation using Lolly Work
When you sign in to an [organisation's Lolly](/info/organisation.html), its policy can fill in or lock profile fields. A locked field has a padlock.

A team profile file does not give anyone membership or replace a work account. **Use my details to create** controls the credit in your exports. Sign-in, shared work, telemetry and audit records [are separate](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profile, design system and capabilities

- **Profile** - you, your team or your role.
- **Design system** - the colours, fonts and logos every tool uses. See [Lolly Design System Setup](/info/brand-studio.html).
- **Capabilities** - the features and tools in the app.
- **Content profile** - a build setting that chooses the tools and catalogue of a deployment. See the [Glossary](/info/glossary.html).
- **`profile` in a link** - the [colour profile](/info/url-parameters.html#print) of an export.
- **Verified identity** - an optional certificate that connects your email to your signed exports. **Use my details to create** decides whether it is embedded. See [Content Credentials](/info/content-credentials-identity.html).

Tool authors can read about [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) and [`host.profile`](/info/host-api.html#host-profile).
:::
