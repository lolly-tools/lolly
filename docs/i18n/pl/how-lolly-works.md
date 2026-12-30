# Jak działa Lolly

Narzędzie Lolly zawiera reguły dla jednego rodzaju pliku: układ, typografię, kolory i to, które części inni mogą zmieniać. Pola wypełniasz Ty, ktoś z zespołu, skrypt albo agent AI, a każdy plik trzyma się tych reguł.

<!--i:eti-repeat-->
## Jedno narzędzie, Twoje reguły, wiele plików

Skonfiguruj narzędzie raz. Każdy plik ma potem tę samą typografię, kolory i odstępy, od jednej karty po arkusz pełen wierszy w kilkunastu językach.

![Narzędzie Wordmark ze słowem Form w polu tekstowym i gotowy różowy napis obok sterowania](/info/shots/aud-rules-in-the-tool.svg)

Osoba, która robi setny plik, wpisuje już tylko słowa, więc jest mniej do sprawdzania.

<!--i:eti-users-->
## Kto pracuje z narzędziem

Trzy role w organizacji pracują nad jedną kartą kampanii.

![Projektant ustala reguły w narzędziu raz; programista uruchamia je ze skryptu, a każdy może wypełnić jego pola; obie drogi prowadzą do gotowych plików](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Projektant ustala reguły.** Układa kartę w Lolly Design w typografii i kolorach marki, a potem wybiera, które pola pozostaną otwarte. Robi to raz.
- <!--i:code--> **Programista skaluje narzędzie.** To samo narzędzie działa w nocnym skrypcie przez wiersz poleceń. Co rano czeka nowy wykres lub nowa wersja językowa.
- <!--i:people--> **Wypełnić może każdy.** Handlowiec w samolocie, bez sieci i bez szkolenia z projektowania, otwiera narzędzie i robi kartę na jutrzejsze spotkanie.
:::

Nowy wykres programisty to render taki jak ten, utworzony z ciągu danych i kilku ustawień:

![Skumulowany wykres warstwowy z tytułem, trzy serie w chłodnych kolorach, z osiami, legendą i nagłówkiem](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Cztery drogi do pliku

Każda droga uruchamia ten sam silnik na tym samym narzędziu, więc plik ze skryptu odpowiada temu, co widzisz w podglądzie aplikacji.

Każda kontrolka poniżej powstała z wejścia zadeklarowanego w `tool.json`. Ty piszesz linię manifestu, host rysuje widżet, a ten sam model napędza CLI i URL.

- <!--i:people--> **W aplikacji, po jednym.** Otwórz narzędzie, wypełnij pola i naciśnij **Eksportuj**. Poprowadzi Cię [Zrób swój pierwszy plik](/info/make-something.html).
- <!--i:layers--> **W aplikacji, wiele naraz.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) przyjmuje wklejoną lub zaimportowaną tabelę i renderuje jeden gotowy plik na wiersz.
- <!--i:cpu--> **Ze skryptu lub przez agenta AI.** [CLI](/info/cli.html) uruchamia narzędzie bez interfejsu, a [serwer MCP](/info/mcp.html) pozwala agentowi znajdować i uruchamiać narzędzia. Link do narzędzia zawiera też jego dane wejściowe.
- <!--i:server--> **Przez serwer Twojej organizacji.** [Lolly Work](/info/organisation.html) renderuje na serwerze zgodnie z logowaniem i zasadami narzędzi Twojej organizacji, przechowuje zadania, które może wznowić, i trzyma wynik do pobrania lub zatwierdzonego dostarczenia.

Dostępna droga zależy od formatów narzędzia i możliwości hosta. Niektóre formaty wymagają przeglądarki, więc wiersz poleceń przekazuje je do warstwy przeglądarkowej. [Renderowanie z CLI](/info/cli-rendering.html) wylicza formaty i miejsca, w których są renderowane.

<!--i:eti-monitor-->
## Co działa gdzie

Tworzenie, edytowanie i eksportowanie odbywa się na Twoim urządzeniu, bez konta. Funkcja wymagająca serwera, na przykład Sync lub wysyłanie pliku do połączonej usługi, łączy się tylko wtedy, gdy jej używasz. W Lolly Work wspólne projekty, zespołowa edycja na żywo, zatwierdzenia i zadania serwerowe korzystają z serwera Twojej organizacji. [Co działa gdzie](/info/compare.html#what-runs-where) zestawia te dwie części.

<!--i:eti-graduation-cap-->
## Czytaj dalej

- [Utwórz swój pierwszy plik](/info/make-something.html), aby spróbować teraz.
- [Start](/info/quickstart.html), aby dodać własny system projektowy.
- [Automatyzuj](/info/builders.html), aby poznać wiersz poleceń, linki i agentów.
- [Architektura Lolly](/info/overview.html), dla współtwórców: silnik, powłoki i reguły, które je łączą.
