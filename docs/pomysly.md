# Leilon — pomysły na rozwój miasta

Stan na 14 grudnia 2026 r. Nazwy cech i widoków odpowiadają angielskim etykietom w grze.

**Cel rozgrywki** — gracze powinni znać mieszkańców na tyle dobrze, żeby przy obsadzaniu budynków brać pod uwagę ich fach, charakter, relacje i koszt utrzymania. Ten sam pracownik może być dobrym wyborem podczas burzy, a gorszym przy wysokim morale.

## Pomysły do rozważenia

- [ ] **Gnomy i Inventive.** Osobna cecha rasowa dająca +10% wydajności przy produkcji materiałów. Dorosły gnom zużywałby 0,15 porcji dziennie. Obecnie gra stosuje domyślne wartości ludzi, czyli Versatile i 0,2 porcji. Propozycja czeka na decyzję.
- [ ] **Kolejne punkty zainteresowania na mapie.** Wykorzystać wzorzec Idol Island do pokazania graczom innych ważnych miejsc kampanii. Wystarczą nazwa, położenie i krótki opis. Konkretne lokalizacje pozostają do wyboru przez DM.

## Wdrożone pomysły

### Mieszkańcy i ich historie

- **Citizens.** Wyszukiwanie po imieniu, nazwisku, miejscu, roli i cechach. Rola wynika m.in. z przydziału do budynku. Kliknięcie nazwiska otwiera profil, a menu „…” udostępnia akcje z listy i profilu.
- **Zmiana miejsca pracy.** Gracz wybiera lokalizację z listy dla zwykłego mieszkańca zdolnego do pracy. Blokada miasta przez DM wyłącza zmianę przydziału. Nieobecni, również notable, nie zajmują miejsc.
- **Profil.** Widać status, lokalizację, dzienne wyżywienie i pensję, cechy, rodzinę oraz wspomnienia. Dla pracowników wykres umiejętności znajduje się po lewej, a lista fachów po prawej. Notable i osoby niezdolne do pracy nie mają sekcji doświadczenia.
- **Family & Connections.** DM ustala małżeństwa, rodziców, dzieci i rodzeństwo. Gracz może przechodzić między profilami krewnych. Więzy rodzinne wpływają na pracę i wyżywienie przez Family Oriented i Provider.
- **Memories.** Gracze poznają historię mieszkańca w jego profilu. [Codex kampanii przez MCP](campaign-mcp.md) może sprawdzać mieszkańców, dodawać wspomnienia i tworzyć postacie. Nowe osoby domyślnie trafiają do szkiców, z opcją bezpośredniej publikacji.
- **Quests.** Pełne imię i nazwisko lub jednoznaczne imię w tytule i opisie automatycznie otwiera profil po kliknięciu. Działa również w istniejących zadaniach i wymaganiach ulepszeń budynków. Wzmianki niejednoznaczne pozostają tekstem. Gracze nie dostają linków do szkiców ani ukrytych tożsamości.

### Fachy i doświadczenie

Każdy fach rozwija się oddzielnie. Przeniesienie do nowego budynku może więc oznaczać spadek wydajności. Poziom **Trained** odpowiada bazowej produkcji.

| Poziom | Dni doświadczenia od | Wydajność |
| --- | ---: | ---: |
| Novice | 0 | 90% |
| Trained | 5 | 100% |
| Skilled | 15 | 105% |
| Specialist | 30 | 110% |
| Master | 60 | 115% |

- Fachy obejmują budowę, rybołówstwo, wyrąb drewna i służbę w straży. Budowniczy zdobywa praktykę, gdy rzeczywiście trwa budowa.
- Domyślnie co 7 dni bez praktyki mieszkaniec traci dzień doświadczenia w danym fachu. Pochodzenie i pamięć mogą zmieniać ten okres.
- DM może skorygować doświadczenie konkretnego mieszkańca w panelu administracyjnym.

### Cechy indywidualne

Pula obejmuje **26 cech osobistych i 7 rasowych**. DM przypisuje cechy ręcznie lub losuje je dla wybranej osoby. Mieszkaniec może mieć do trzech cech osobistych. Ukryte cechy działają od razu. Gracze odkrywają je po 3, 7 i 14 dniach pracy, o ile DM nie ujawni ich wcześniej. Profil pokazuje postęp, a Gazette odnotowuje odkrycia.

#### Praca i zespół

| Cecha | Efekt |
| --- | --- |
| Hardworking | +5% wydajności. |
| Lazy | −5% wydajności. |
| Perfectionist | +10% wydajności od poziomu Skilled. |
| Team Player | +5% wydajności przy pełnej obsadzie zwykłych stanowisk. |
| Lone Wolf | +15% przy obłożeniu do 25%, +10% powyżej 25% do 50%, +5% powyżej 50% do 75%. Powyżej 75% bez premii. |
| Family Oriented | +10% wydajności przy pracy z bliskim krewnym. |
| Inspiring | Współpracownicy zyskują 3% wydajności. |
| Troublemaker | Współpracownicy tracą 3% wydajności. |
| Stubborn | Własna produkcja ignoruje kary i premie wynikające z morale. |

**Przykład obsady.** W budynku z 10 miejscami Lone Wolf dostaje +15% przy dwóch pracownikach, +10% przy pięciu i +5% przy siedmiu. Przy pełnej obsadzie premię otrzymuje Team Player. Do obłożenia liczą się zajęte zwykłe stanowiska. Notable i nieobecni nie zwiększają tej liczby.

#### Pensje i nauka

| Cecha | Efekt |
| --- | --- |
| Greedy | +20% pensji. Przy stawce 2 sztuk złota pracownik kosztuje 2,4 dziennie. |
| Frugal | −20% pensji. |
| Mercenary | +10% wydajności i +50% pensji. |
| Mentor | Współpracownicy zdobywają o 25% więcej doświadczenia. |
| Quick Learner | +25% doświadczenia. |
| Slow Learner | −25% doświadczenia. |
| Competitive | +25% doświadczenia przy pracy z kimś bardziej doświadczonym w tym fachu. |
| Good Memory | Dwukrotnie dłuższy okres do utraty doświadczenia. |
| Forgetful | O połowę krótszy okres do utraty doświadczenia, zaokrąglony w górę do pełnych dni. |

#### Żywność i zdrowie

| Cecha | Efekt |
| --- | --- |
| Light Eater | Zużywa połowę zwykłej porcji. |
| Glutton | Zużywa dwie zwykłe porcje. |
| Gourmand | +10% wydajności i +50% zużycia żywności. |
| Survivalist | Nie korzysta z miejskich zapasów żywności. |
| Skilled Cook | Współpracownicy zużywają o 10% mniej żywności. |
| Provider | Bliscy krewni obecni w mieście zużywają o 15% mniej żywności. |
| Clumsy | 1% ryzyka urazu za pełny dzień pracy. Przy 50% produkcji ryzyko wynosi 0,5%, przy 0% nie ma wypadku. |
| Sickly | Szansa wyleczenia w świątyni spada o 10 punktów procentowych. |

Wypadek następuje po zakończeniu pracy. Ranny zwalnia stanowisko, a kolejne dni uwzględniają zmianę obsady. DM widzi wynik w podglądzie przewijania czasu. Szansa wyleczenia na poziomach I, II i III świątyni wynosi odpowiednio 60%, 80% i 95%. Dla Sickly jest to 50%, 70% i 85%. Nieudane leczenie oznacza śmierć.

### Pochodzenie i wyżywienie

| Rasa | Cecha | Efekt | Porcje dziennie dla dorosłego |
| --- | --- | --- | ---: |
| Człowiek | Versatile | +10% doświadczenia w każdym fachu. | 0,20 |
| Krasnolud | Stonecunning | +10% wydajności przy budowie. | 0,25 |
| Elf | Elven Memory | Dwukrotnie dłuższy okres do utraty doświadczenia. | 0,15 |
| Półelf | Adaptable | +5% doświadczenia i utrata doświadczenia co 10 dni bez praktyki. | 0,20 |
| Niziołek | Lucky | Codziennie 5% szansy na podwojenie własnej produkcji żywności lub materiałów. | 0,15 |
| Jaszczurolud | Natural Hunter | +10% wydajności przy łowieniu ryb. | 0,25 |
| Diabelstwo | Hellish Resilience | Kara do własnej produkcji za niskie morale jest o połowę mniejsza. | 0,20 |

Dzieci otrzymują 50% bazowej porcji, a seniorzy 75%. Nieobecni nie korzystają z zapasów miasta. DM może zmienić cechę rasową pojedynczej osoby bez zmiany jej bazowej porcji.

### Ekonomia i prowadzenie sesji

- **Economy.** Produkcja budynków, wynagrodzenia, koszt jednostki zasobu, wolne miejsca, kompetencje załogi, kandydaci do pracy i wykres historii zasobów.
- **Budynki.** Podgląd produkcji z dokładnością do jednego miejsca po przecinku, pensje uwzględniające cechy załogi i przejście do profili notable.
- **Częściowy dzień produkcji.** DM wybiera procent produkcji pierwszego dnia, np. po burzy. Pensje i wyżywienie są rozliczane normalnie. Kolejne dni wracają do pełnej produkcji.
- **Panel DM.** Sortowanie po nazwisku pomaga odszukać rodziny. All obejmuje również zmarłych, a Living pokazuje żyjących. Zarządzanie cechami, doświadczeniem i rodziną odbywa się w panelu.

### Mapa i interfejs

- **Idol Island.** Punkt z opisem bez ulepszeń. Na komputerze ma podpis i złotą ramkę po zaznaczeniu, na telefonie może mieć ikonę.
- **Mapa i telefon.** Mapa dopasowuje się do rozmiaru okna. Na telefonie gracze mają nawigację między widokami i listę budynków.
- **Spójność widoków.** Citizens, Gazette, Quests i Economy korzystają ze wspólnej stylistyki. Ujednolicone filtry, ikony, statusy i okna szczegółów ułatwiają przechodzenie między nimi.
- **Logowanie.** Można podejrzeć wpisane hasło. Po poprawnym logowaniu ekran rozsuwa się na boki, odsłaniając miasto.

## Gdzie sprawdzić aktualne zasady

- [Katalog cech, modyfikatory i żywność](../lib/traits.ts)
- [Fachy, doświadczenie i obsada](../lib/trades.ts)
- [Rozliczanie zasobów](../lib/resources.ts) oraz [symulacja kolejnych dni](../lib/simulateTime.ts)
- [Rozpoznawanie postaci w zadaniach](../lib/quest-mentions.ts)
