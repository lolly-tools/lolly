# Porównanie Lolly, narzędzie po narzędziu

Lolly tworzy gotowe pliki zgodne z Twoją marką, na Twoim własnym urządzeniu. Może zastąpić niektóre aplikacje do projektowania, a z innymi współpracuje. Każda strona poniżej zaczyna się od tego, co drugi produkt robi lepiej.

_Ostatnio sprawdzono: 28 września 2026._

<!--i:eti-grid-->
## Porównaj według produktu

- [Lolly i Canva](/info/compare-canva.html) – szablony, codzienne projektowanie i wspólna produkcja dla marki.
- [Lolly i Adobe](/info/compare-adobe.html) – edycja, konwersja, profesjonalny wynik i Content Credentials.
- [Lolly i Figma](/info/compare-figma.html) – projektowanie, współpraca na żywo i powtarzalna produkcja materiałów.
- [Lolly i Penpot](/info/compare-penpot.html) – projektowanie open source, wspólne tokeny i praca w organizacji.
- [Lolly i portale marki](/info/compare-brand-portals.html) – zatwierdzone biblioteki, zablokowane szablony, tożsamość, przegląd i raporty.
- [Lolly i API renderujące](/info/compare-render-apis.html) – automatyczne generowanie na Twoim urządzeniu, w CI lub na własnym serwerze oraz [jak się przenieść](/info/work-move-from-render-api.html) z Bannerbear lub Placid.
- [Lolly i internetowe konwertery plików](/info/compare-converters.html) – konwersja formatów na Twoim własnym urządzeniu.
- [Porównanie projektowych MCP dla AI](/info/create/compare-ai-design-mcps.html) – formaty plików, hosting, dostęp agentów i licencje w Lolly Tools i IMG.LY CoDesign.

[Jak wypada Lolly](/info/positioning.html) przedstawia porównanie poszczególnych możliwości. Każde porównanie ma datę. Twierdzenie, które przestało odpowiadać któremukolwiek z produktów, wymaga korekty.

<!--i:eti-map-pin-->
## Co gdzie działa

Każde porównanie obejmuje dwie części jednego projektu z otwartym kodem. **Lolly** to silnik, aplikacje i narzędzia. **Lolly Work** to serwer organizacji, utrzymywany w [repozytorium lolly-work](https://github.com/lolly-tools/lolly-work). Oba są na licencji MPL-2.0, a organizacja decyduje, które usługi Lolly Work włączyć.

::: cols
## Na Twoim urządzeniu: Lolly

- Bez konta przy samodzielnym użyciu
- Tworzenie, edycja, konwersja i eksport
- Działa offline po zapisaniu potrzebnych narzędzi i zasobów
- Content Credentials podpisywane na urządzeniu
- Prywatne sesje współpracy między dwoma urządzeniami, bez serwera

## Na serwerze Twojej organizacji: Lolly Work

- Logowanie jednokrotne, aprowizacja SCIM, role i polityki
- Współdzielone katalogi, projekty zespołu i służbowe sesje współpracy
- Zatwierdzenia, raportowanie użycia i zapisy audytu
- Renderowanie na serwerze, wznawialne zadania i zatwierdzone dostarczanie
- Podpisywanie na serwerze z tożsamością organizacji
:::

Samodzielne użycie zachowuje pliki na urządzeniu. Wybór współdzielonych projektów, służbowej sesji współpracy, renderu serwerowego lub dostarczania wysyła dane potrzebne tej funkcji na serwer Twojej organizacji.

<!--i:eti-info-->
## Założenia każdego porównania

Te ograniczenia dotyczą każdej strony w tym zestawie:

- **Współpraca zespołowa w Lolly Work działa dziś na jednym węźle serwera.** Jej skala i historia działania różnią się od produktów hostowanych obecnych na rynku od dawna. Obecne ograniczenia opisuje [stan i plan rozwoju Lolly Work](/info/work-status.html).
- **[Publiczne demo](/info/start/what-lolly-work-does-today.html#try-the-demo) jest tymczasowe.** Trwałe wdrożenie w organizacji wymaga stałego magazynu danych i operatora. Jedno i drugie opisuje [Instalacja Lolly Work](/info/work-install.html).
- **Nie ma opłat licencyjnych za użytkownika** ani za Lolly, ani za Lolly Work na własnym serwerze. Hosting, przechowywanie danych i obsługa nadal kosztują.
- **Podpis to jeszcze nie zaufany podpisujący.** Weryfikator pokazuje podpisującego jako zaufanego tylko wtedy, gdy ufa certyfikatowi, którym podpisano plik. Jak to działa, wyjaśnia [Tożsamość w Content Credentials](/info/content-credentials-identity.html).
