# Profily

Napiš jméno a kontaktní údaje jednou a nástroje je vyplní za tebe: na vizitce, v e-mailovém podpisu, na jmenovce i na certifikátu. Profil zůstává na tvém zařízení a účet nepotřebuješ.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Co profil obsahuje

Otevři **Nastavení → Předvolby → Tvoje údaje**, vyplň pole, která chceš, a stiskni **Uložit profil**. Žádné pole není povinné.

![Tvoje údaje v Nastavení](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Tvoje údaje** – jméno, e-mail, telefon, město, země a portrét.
- <!--i:sliders--> **Tvoje předvolby** – motiv, barevná varianta, přístupnost a [zbytek Nastavení](/info/dashboard.html).
- <!--i:folder--> **Tvoje práce** – uložené relace, nahrané obrázky a počítadla aktivity.

<!--i:eti-pen-->
## Jak nástroje používají tvůj profil

**Vyplňování polí.** Nástroj, který potřebuje jméno, začne s tvým. Když ho v nástroji změníš, profil zůstane stejný.

**Uvedení autora.** Zapni **Použít moje údaje k tvorbě** a tvoje jméno a kontakty se vloží do souborů, které exportuješ, i do dávek v Lolly Batch. Přepínač je vypnutý, dokud ho nezapneš. I s vypnutým přepínačem si soubor nese záznam, že vznikl v Lolly.

<!--i:eti-users-->
## Ty, tým nebo role

Profil může patřit tobě, týmu nebo roli. Pro tým použij společný název, skupinovou schránku a logo a pošli všem stejný soubor profilu. Pro roli, třeba manažera akce, si na dobu akce načti její profil a potom se vrať ke svému.

<!--i:eti-copy-->
## Uchovávej více profilů, používej jeden

Lolly používá vždy jeden profil. Na jiný přejdeš v části **Nastavení → Předvolby → Úložiště**:

::: steps
- <!--i:eti-download--> **Ulož ten současný** Stiskni **Exportovat moje data** a pojmenuj soubor `.zip` podle profilu.
- <!--i:eti-trash--> **Vyprázdni aplikaci** Stiskni **Vymazat všechna moje data**.
- <!--i:eti-upload--> **Načti ten druhý** Stiskni **Importovat data…** a vyber jeho soubor.
:::

::: warning Než začneš mazat, exportuj
**Vymazat všechna moje data** odstraní tvou uloženou práci z tohoto zařízení. Exportovaný soubor je tvoje kopie.
:::

::: details Dva profily najednou a import bez vymazání
Pokud chceš používat dva profily najednou, použij druhý profil prohlížeče, jiný uživatelský účet nebo nainstalovanou kopii webové aplikace.

Když importuješ bez vymazání, oba profily se sloučí. Relace a obrázky se přidají, a pokud je někde jedna uložená práce v obou, zůstane ta novější. Tvoje vlastní údaje se nezmění a prázdná pole se doplní ze souboru. Co soubor obsahuje, uvádí [Přesuň svou práci do jiného zařízení](/info/find-your-work.html#move-your-work-to-another-device).
:::

<!--i:eti-lock-->
## Soukromí

Profil je uložený na tomto zařízení. Údaje ho mohou opustit v záloze nebo kopii Sync, v obsahu, který sdílíš nebo exportuješ, a při registraci pro Content Credentials.

**Vymazat všechna moje data** vyčistí toto zařízení. Kopie u poskytovatele úložiště nebo v tvé organizaci nesmaže. Viz [Zásady ochrany soukromí](/info/privacy.html).

::: details Profily v organizaci, která používá Lolly Work
Když se přihlásíš do [Lolly své organizace](/info/organisation.html), mohou její pravidla pole profilu vyplnit nebo zamknout. Zamčené pole má visací zámek.

Soubor s profilem týmu nikomu nedává členství ani nenahrazuje pracovní účet. **Použít moje údaje k tvorbě** řídí uvedení autora v exportech. Přihlašování, sdílená práce, telemetrie a auditní záznamy [s tím nesouvisejí](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, designový systém a schopnosti

- **Profil** – ty, tvůj tým nebo tvoje role.
- **Designový systém** – barvy, písma a loga, která používají všechny nástroje. Viz [Lolly Design System Setup](/info/brand-studio.html).
- **Schopnosti** – funkce a nástroje v aplikaci.
- **Obsahový profil** – nastavení sestavení, které určuje nástroje a katalog nasazení. Viz [Slovníček](/info/glossary.html).
- **`profile` v odkazu** – [barevný profil](/info/url-parameters.html#print) exportu.
- **Ověřená identita** – volitelný certifikát, který spojuje tvůj e-mail s tvými podepsanými exporty. Zda se vloží, určuje **Použít moje údaje k tvorbě**. Viz [Content Credentials](/info/content-credentials-identity.html).

Autoři nástrojů si mohou přečíst o [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) a [`host.profile`](/info/host-api.html#host-profile).
:::
