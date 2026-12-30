# Profile

Wpisz imię, nazwisko i dane kontaktowe raz, a narzędzia wypełnią je za Ciebie: na wizytówce, w podpisie e-mail, na identyfikatorze lub certyfikacie. Profil zostaje na Twoim urządzeniu i nie potrzebujesz konta.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Co zawiera profil

Otwórz **Ustawienia → Preferencje → Twoje dane**, wypełnij wybrane pola i naciśnij **Zapisz profil**. Wszystkie pola są opcjonalne.

![Twoje dane w Ustawieniach](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Twoje dane** – imię i nazwisko, e-mail, telefon, miasto, kraj i portret.
- <!--i:sliders--> **Twoje preferencje** – motyw, wariant kolorystyczny, dostępność i [reszta Ustawień](/info/dashboard.html).
- <!--i:folder--> **Twoja praca** – zapisane sesje, przesłane obrazy i liczniki aktywności.

<!--i:eti-pen-->
## Jak narzędzia używają Twojego profilu

**Wypełnianie pól.** Narzędzie, które potrzebuje nazwiska, zaczyna od Twojego. Zmień wartość w narzędziu, a profil zostanie bez zmian.

**Podpis autora.** Włącz **Użyj moich danych, aby utworzyć**, aby Twoje imię i nazwisko oraz dane kontaktowe trafiały do eksportowanych plików i wsadów Lolly Batch. Przełącznik jest wyłączony, dopóki go nie włączysz. Przy wyłączonym w pliku nadal jest zapis, że powstał w Lolly.

<!--i:eti-users-->
## Ty, zespół lub rola

Profil może dotyczyć Ciebie, zespołu lub roli. Dla zespołu użyj wspólnej nazwy, grupowej skrzynki i logo, a potem wyślij wszystkim ten sam plik profilu. Dla roli, na przykład kierownika wydarzenia, wczytaj profil na czas wydarzenia, a potem wróć do własnego.

<!--i:eti-copy-->
## Zachowaj kilka, używaj jednego

Lolly używa jednego profilu naraz. Aby zmienić go na inny, otwórz **Ustawienia → Preferencje → Pamięć**:

::: steps
- <!--i:eti-download--> **Zapisz obecny** Naciśnij **Eksportuj moje dane** i nazwij plik `.zip` tak jak profil.
- <!--i:eti-trash--> **Wyczyść aplikację** Naciśnij **Wyczyść wszystkie moje dane**.
- <!--i:eti-upload--> **Wczytaj drugi** Naciśnij **Importuj dane…** i wybierz jego plik.
:::

::: warning Wyeksportuj, zanim wyczyścisz
**Wyczyść wszystkie moje dane** usuwa zapisaną pracę z tego urządzenia. Twoją kopią jest wyeksportowany plik.
:::

::: details Dwa profile naraz i import bez czyszczenia
Aby używać dwóch profili naraz, użyj drugiego profilu przeglądarki, konta użytkownika albo zainstalowanej kopii aplikacji webowej.

Jeśli importujesz bez czyszczenia, oba profile się łączą. Sesje i obrazy są dodawane, a gdy coś jest w obu, zostaje późniejszy zapis. Twoje dane zostają, a puste pola wypełniają się wartościami z pliku. Zawartość pliku opisuje [Przenieś pracę na inne urządzenie](/info/find-your-work.html#move-your-work-to-another-device).
:::

<!--i:eti-lock-->
## Prywatność

Profil jest zapisany na tym urządzeniu. Dane mogą je opuścić w kopii zapasowej lub kopii Sync, w treściach, które udostępniasz lub eksportujesz, i przy rejestracji do Content Credentials.

**Wyczyść wszystkie moje dane** czyści to urządzenie. Nie usuwa kopii u dostawcy pamięci ani w organizacji. Przeczytaj [Politykę prywatności](/info/privacy.html).

::: details Profile w organizacji, która korzysta z Lolly Work
Po zalogowaniu się do [Lolly organizacji](/info/organisation.html) jej zasady mogą wypełnić lub zablokować pola profilu. Zablokowane pole ma kłódkę.

Plik profilu zespołu nikomu nie daje członkostwa i nie zastępuje konta służbowego. **Użyj moich danych, aby utworzyć** steruje podpisem w Twoich eksportach. Logowanie, wspólna praca, telemetria i zapisy audytu [to osobne sprawy](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, system projektowy i możliwości

- **Profil** – Ty, Twój zespół lub Twoja rola.
- **System projektowy** – kolory, czcionki i logo, których używa każde narzędzie. Zobacz [Lolly Design System Setup](/info/brand-studio.html).
- **Możliwości** – funkcje i narzędzia w aplikacji.
- **Profil treści** – ustawienie budowania, które wybiera narzędzia i katalog wdrożenia. Zobacz [Słowniczek](/info/glossary.html).
- **`profile` w linku** – [profil kolorów](/info/url-parameters.html#print) eksportu.
- **Zweryfikowana tożsamość** – opcjonalny certyfikat, który łączy Twój e-mail z podpisanymi eksportami. O tym, czy jest osadzany, decyduje **Użyj moich danych, aby utworzyć**. Zobacz [Content Credentials](/info/content-credentials-identity.html).

Autorzy narzędzi mogą przeczytać o [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) i [`host.profile`](/info/host-api.html#host-profile).
:::
