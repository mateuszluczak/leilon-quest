# Leilon — audyt ekonomii budynków, 15.12.2026

## Po zmianach

Ceny i czas bazowy budowy zostały zachowane. Poniżej podsumowanie nowych zasad. Dalsza część dokumentu od sekcji „Audyt przed zmianami” opisuje stan wyjściowy.

| Zmiana | Wynik |
|---|---|
| Market III | Kurs 1,25. Sprzedaż 35 F daje 28 G, które wystarczy na 22 M. Pięciu drwali III wytwarza 30 M bezpośrednio. |
| Farma | Przychód 3 / 6 / 10 G, pasza niezależna od morale. Miejsca dla pomocników 0 / 2 / 4. Pełna obsada Trained przy morale 0 daje po płacach 3 G i −2 F / 4 G i 6 F / 6 G i 13 F. |
| Stocznia | 2 / 4 / 6 miejsc. Pełna obsada Trained przy morale 0 daje po płacach 8 / 20 / 36 G i zużywa 4 / 8 / 12 M. Arkusz zakłada pełny zapas. Przy niedoborze na początku dnia przychód i nauka maleją proporcjonalnie, płace pozostają pełne. Materiały wyprodukowane dziś mogą zostać wykorzystane jutro. |
| Crafting | Wspólne doświadczenie z pracy w tawernie, kuźni i stoczni. W tawernie zwiększa przychód od pomocników. |
| Kuźnia | Pomocnik Trained +4 M. Pełna obsada Trained przy morale 0 daje 5 / 14 / 26 M za 0 / 1 / 2 G. |
| Koszary | Siłę straży mnożymy przez 80 / (40 + liczba obecnych). Przy 40 mieszkańcach pozostaje bez zmian. Palisada zachowuje stałą premię. Pierwsze pięć efektywnych etatów daje po 16 punktów, kolejne pięć po 2, dalsze po 1,8. Limity 80 / 90 / 99. Liczy się ostatnia rozliczona warta. Do pierwszego rozliczenia wyświetlana jest prognoza. Cechy zależne od obsady liczą miejsca w grupach po pięciu. |
| Głód | Brak żywności przy rozliczeniu dnia daje −20 morale kolejnego dnia. Dokładne zużycie ostatniej porcji jest bezpieczne. |
| Dług | Pierwszy dzień na minusie daje −10, kolejne pogłębiają karę o 5 do −40. Pełna spłata zeruje licznik. |
| Cmentarz | −5 za każdą brakującą mogiłę, do −40. |
| Domy | Kara rośnie proporcjonalnie do udziału osób bez domu wśród obecnych mieszkańców. Przy 25% osiąga limit zależny od poziomu obozu. Wynik zaokrąglamy w górę do pełnego punktu. Przy 40 obecnych, 30 miejscach i obozie I kara wynosi −15. |

Przed wprowadzeniem progu 25% w powtórzonej próbie 30-dniowej na lokalnym zapisie bez dodatkowych działań DM morale początkowe wzrosło z −35 do −26. Przy 2 rybakach, 2 strażnikach, bez drwali i budowniczych skarbiec kończy z 100,2 G zamiast 17,4 G, 116,4 M i 195,9 F. Przy pierwotnej obsadzie 3 / 10 / 6 i dwóch strażnikach nadal grozi spirala długu. Po 30 dniach skarbiec ma −681,15 G. To symulacja bez sprzedaży i bez zmiany przydziałów.

[CSV do Excela](balans-budynkow.csv) zawiera 1707 wariantów. Dla obsady przekraczającej dawny limit farmy lub stoczni kolumny porównawcze są puste. Ustaw separator średnik, przecinek dziesiętny i kodowanie UTF-8. Filtruj po poziomie, liczbie pracowników, morale efektywnym i stażu. Staż 0, 5 i 60 oznacza Novice, Trained i Master. Puste pole oznacza brak wpływu specjalizacji na dany wariant. Bezpieczeństwo w arkuszu zakłada 40 obecnych mieszkańców. Morale w arkuszu jest już końcowe. Nie dodawaj ponownie premii z tawerny ani świątyni. Pierwsze kolumny zawierają aktualne wyniki, pięć ostatnich pozwala porównać je z poprzednimi. Wartość przy 1 do 1 jest tylko wspólną miarą porównawczą. Aktualny Market III pobiera marżę. Kolumna „Efekty bazowe” opisuje plan budynku, a kolumny G, M i F pokazują wynik wyliczony przez silnik.

## Audyt przed zmianami

### Co gracz mógł wykorzystać

1. **Głód nie działa przy zwykłym upływie czasu.** Silnik ogranicza zapas żywności do zera, a kara −20 wymaga wartości ujemnej. W symulacji 35 ludzi bez żywności i produkcji przez 30 dni brakowało łącznie 210 porcji. Dzień 31 zaczęli z morale 0. Można sprzedać zapasy i nie utrzymywać produkcji. Zapisywałbym brakujące porcje z ostatniego dnia i naliczał −20 następnego dnia, jeśli nie starczyło posiłków. Dokładne zużycie ostatniej porcji nie powinno być karane.
2. **Cmentarz opłaca się zostawić w ruinie.** Przy 10 zmarłych symulacja daje 0 / −40 / 0 morale dla ruin / I / II. Warunek wymaga dodatniej pojemności i liczy karę już po zajęciu ostatniego miejsca. Obniżanie poziomu kontroluje DM, ale gracze mogą zwyczajnie odłożyć odbudowę. Proponuję liczyć osoby bez grobu, również przy zerowej pojemności. Na przykład −5 za każdą, maksymalnie −40. Dla 10 grobów i 10 zmarłych kara wyniosłaby 0.
3. **Market III usuwa różnice między zasobami.** Kupno i natychmiastowa odsprzedaż nie daje zysku. Problemem jest brak strat i dziennego limitu przy wymianie 1 do 1. Na III poziomie rybak daje 7 F za 1 G, drwal 6 M za 1 G, pomocnik kowala 2 M za 1 G. Rybak może sfinansować więcej materiałów niż drwal. Przy kursie II sprzedaż 15 F daje 10 G, za które kupimy 6 M. Przy III te same 15 F daje 15 M. Gracz ma też powód odkładać sprzedaż do ukończenia III. Proponuję zacząć od kursu III 1,25 zamiast 1. Wtedy 35 F daje 28 G i 22 M, a pięciu drwali daje 30 M bezpośrednio. Alternatywą jest wspólny dzienny limit wymiany 1 do 1, zależny od daty w grze, z gorszym kursem nadwyżki.
4. **Koszary karzą za rozbudowę.** Pięciu strażników daje 80 / 45 / 33 bezpieczeństwa bez palisady. Wzór dzieli obsadę przez coraz większą pojemność. Doświadczenie strażników nie wpływa na wynik. Ponieważ bezpieczeństwo jest rozstrzygane przy stole, można też przesunąć ludzi do służby tylko na czas sprawdzenia, jeśli DM nie zablokował miasta. Proponuję zachować pierwsze 5 miejsc po 16 punktów, kolejne 5 po 2 i ostatnie 5 po 1,8. Liczyć efektywną obsadę, ograniczać patrol do 80 / 90 / 99 i brać do wydarzeń ostatnią opłaconą wartę. Przy obecnym limicie 99 pełne koszary III nie korzystają z palisady.
5. **Dług ma stałą cenę.** Przy −1 i −1000 G kara wynosi identyczne −10 morale. Można pracować na kredyt, gromadzić materiały i spłacić zaległości jedną sprzedażą. Dług nadal blokuje zakupy i budowę wymagającą złota. Rozważyłbym rosnącą karę po kilku kolejnych dniach zaległości, z ostrzeżeniem przed jej wejściem.
6. **Przestój zależy od usługi.** Podczas rozbudowy produkcja i płace danego budynku ustają, ale Market nadal handluje po starym kursie, a Temple nadal pozwala DM leczyć. Mieszkania i groby zachowują pojemność. Warto jawnie opisać dostępne usługi, szczególnie handel. Przy 0% produkcji nadal przybywa doświadczenia, chociaż wypadki i odkrywanie cech są pomijane.

### Ile daje każda inwestycja

G oznacza złoto, M materiały, F żywność. Koszt w kolejnych kolumnach to G / M / dni za pojedynczy etap bez rabatów. Wyniki dzienne zakładają domyślne stawki, morale 0, brak cech, brak dodatkowych notabli, pełny dzień i pracowników Trained. Wyżywienie mieszkańców pomijam przy porównaniu stanowisk, ponieważ jedzą także bez pracy. Gildia musi wcześniej osiągnąć odpowiedni poziom.

| Budynek | I | II | III | Wynik dzienny lub funkcja I → II → III |
|---|---:|---:|---:|---|
| Fishery | 100/45/3 | 200/90/5 | 400/180/6 | 3 / 5 / 7 F na osobę, 5 / 10 / 15 miejsc |
| Lumberyard | 100/90/2 | 200/180/3 | 400/360/5 | 2 / 4 / 6 M na osobę, 10 / 15 / 20 miejsc |
| Pinchwit Farm | 60/30/2 | 120/60/3 | 240/120/5 | −2 / −4 / −7 F, pomocnik +5 F |
| Smithy | 60/75/3 | 120/150/3 | 240/300/5 | 5 / 10 / 18 M, pomocnik +2 M, III enchantments |
| Tavern | 80/38/2 | 160/75/3 | 320/150/5 | 6 / 10 / 16 G, pomocnik +2 G, morale 0 / +10 / +20, III ekspedycje |
| Market | 120/60/2 | 240/120/3 | 480/240/5 | 8 / 15 / 25 G oraz 3 / 5 / 8 F, kurs 2 / 1,5 / 1 |
| Temple | 90/53/3 | 180/105/5 | 360/210/6 | 2 / 4 / 7 F, morale 0 / +10 / +20, leczenie 60 / 80 / 95% |
| Barge Yard | 100/80/3 | 200/160/4 | 400/320/6 | 6 / 12 / 20 G, II kontrakty |
| Builders' Guild | 80/45/2 | 160/90/3 | 320/180/5 | 10 / 15 / 20 miejsc, limit poziomu pozostałych budynków |
| Barracks | 100/90/3 | 200/180/5 | 400/360/6 | 5 / 10 / 15 miejsc, patrol maks. 80 / 90 / 99 |
| Palisade | 160/480/0 | 320/960/0 | — | +5 / +10 bezpieczeństwa łącznie |
| Residential | 120/60/5 | 240/120/6 | 480/240/8 | 30 / 50 / 75 miejsc |
| Settlers’ Camp | 40/45/2 | 100/120/3 | 200/240/5 | przy braku mieszkań −15 / −10 / −5 morale, ruiny −20 |
| Graveyard | 60/60/2 | 120/120/3 | 240/240/5 | 10 / 20 / 35 grobów |
| Aubrey’s Shoppe | 100/50/2 | 200/100/4 | 400/200/6 | 3 / 6 / 9 przedmiotów, od II skup magicznych przedmiotów przy stole |
| Tower of Talivar | 320/180/5 | 640/360/5 | 1280/720/6 | 1 / 2 / 3 miejsca na dekrety |

**Zwrot bezpośredni** liczę jako koszt etapu podzielony przez przyrost dziennego wyniku po płacach. Dla porównania przyjmuję 1 G = 1 M = 1 F, jak na Market III. To wycena porównawcza nawet dla samego Marketu. Zakładam pełną obsadę przed i po, wolnych ludzi na nowe miejsca i pomijam czas budowy, koszt gildii, zmiany morale i usługi. To nie jest prognoza płynności w pierwszych dniach gry.

| Budynek | Wartość dzienna I / II / III | Dni zwrotu I / II / III |
|---|---:|---:|
| Fishery | 10 / 40 / 90 | 14,5 / 9,7 / 11,6 |
| Lumberyard | 10 / 45 / 100 | 19 / 10,9 / 13,8 |
| Market | 11 / 20 / 33 | 16,4 / 40 / 55,4 |
| Smithy | 5 / 11 / 20 | 27 / 45 / 60 |
| Tavern | 6 / 11 / 18 | 19,7 / 47 / 67,1 |
| Barge Yard | 6 / 12 / 20 | 30 / 60 / 90 |
| Temple | 2 / 4 / 7 | 71,5 / 142,5 / 190 |
| Pinchwit Farm | −2 / 0 / 1 | brak / 90 / 360 |

**Liczba ludzi zmienia ranking.** Fishery II → III z tymi samymi 10 rybakami daje tylko +20 dziennie. Sześć dni przestoju to utracone 240 netto przy założeniu, że nie pracują gdzie indziej. Od decyzji do zwrotu mija 6 + (580 + 240) / 20 = 47 dni. Przy pięciu dodatkowych osobach po otwarciu wychodzi 22,4 dnia. Dla Lumberyard II → III przy 15 drwalach analogicznie wychodzi 37,8 dnia. Płace załogi remontowanego budynku nie są pobierane.

### Kogo zatrudniać

- **Fishery i Lumberyard.** Przy Market III zysk z kolejnego przeszkolonego pracownika to 2 / 4 / 6 oraz 1 / 3 / 5 dziennie. Na Market I drwal I sprzedający całość wychodzi na zero, a przy ujemnym morale przynosi stratę. Nadal ma sens, jeśli materiały zużywa się lokalnie. Rybak III na poziomie Novice / Trained / Master produkuje 6,3 / 7 / 8,05 F. Mistrz z premią cech i rasy na limicie +25% osiąga 10,0625 F, a przy morale +40 już 14,0875 F przed płacą. Stubborn nie dostaje dodatniego mnożnika.
- **Pomocnicy.** Farma, kuźnia i tawerna mają 0 / 1 / 2 miejsca. Pomocnik nie rozwija osobnej profesji. Na III dwa etaty w kuźni dają 4 M za 2 G, w tartaku 12 M za 2 G. W tawernie przy morale −50 pomocnik za 1 G wychodzi na zero. Gdy brakuje ludzi, pomocnicy zwykle są ostatnim wyborem. Notable w tych trzech budynkach jest już uwzględniony w podstawie. W Fishery i Lumberyard zdrowy, obecny notable może produkować bez pensji i poza zwykłym limitem. Jego przydział kontroluje DM.
- **Farma.** Przy pełnej obsadzie III daje 3 F za 2 G. Dwaj rybacy III dają 14 F za 2 G. Opis wspomina o sprzedaży kóz, ale silnik nie nalicza przychodu. Dodatkowo morale +40 podnosi koszt pustej farmy III z 7 do 9,8 F. Oddzieliłbym paszę od mnożnika morale i przetestował automatyczną sprzedaż stada za 3 / 6 / 10 G dziennie, jeśli DM nie rozlicza jej przy stole. Przy morale 0 dałoby to z pełną obsadą 1 / 6 / 11 netto. Premia za upgrade II i III wyniosłaby po 5, a zwrot 36 i 72 dni.
- **Budowniczowie.** Każdy efektywny etat daje 2% rabatu na materiały, złoto i czas, poza samą gildią i palisadą. Zaokrąglenia są istotne. Projekt pięciodniowy trwa 5 dni przy pięciu, 4 przy sześciu i 3 przy dwudziestu przeszkolonych osobach. Na Tower III dwudziestu oszczędza 512 G i 288 M, skraca czas z 6 do 4 dni i kosztuje 80 G pensji. Przy małym projekcie rabat może być mniejszy niż utracona produkcja. W bezczynnej gildii nadal płaci się pensje i nie zdobywa doświadczenia. Warto pokazywać koszt utraconej pracy obok rabatu.
- **Morale.** Przy 200 jednostkach dziennej produkcji objętej mnożnikiem kolejne +10 morale daje +20 dziennie do osiągnięcia limitu. Wtedy Temple II zyskuje więcej na morale niż na jedzeniu. Nie obniżałbym ceny świątyni na podstawie samego zwrotu z F. Nieudane leczenie oznacza śmierć.
- **Obóz i domy.** Jeden brakujący dom daje taką samą karę jak brak 50 miejsc. Przy 76 mieszkańcach i maksymalnych domach nadal jest kara. Domy II za 360 jednostek usuwają cały problem przy 31–50 osobach. Przy 51+ osobach ten sam etap nie zmienia morale wcale. Warto uzależnić karę od odsetka osób bez miejsca.
- **Decyzje fabularne.** Wieża kosztuje łącznie 2240 G i 1260 M. Bez wartości dekretów przy stole jej automatyczny zwrot jest zerowy. Analogicznie nie wyceniam ekspedycji, kontraktów, enchantów ani handlu u Aubrey. Przy horyzoncie 30 dni sam etap Tower III bez rabatu potrzebuje korzyści wartej około 67 jednostek dziennie po ukończeniu, aby się zwrócić.

### Próby 30-dniowe

**Miasto modelowe.** 35 dorosłych ludzi bez cech, po 5 dni stażu, 15 rybaków i 20 drwali, profesje włączone, domy, gildia, Market, Fishery i Lumberyard III. Początkowo po 1000 każdego zasobu, bez burzy, bez wymian i bez nowych inwestycji. Silnik nalicza szkolenie i zużycie 7 F dziennie. Tabela pokazuje zmianę zasobów.

| Wariant | G | M | F | Suma przy 1 do 1 |
|---|---:|---:|---:|---:|
| Morale 0 | −300 | +3762 | +3321,75 | +6783,75 |
| Dodatkowo Tavern III i Temple III bez pomocników, morale +40 | +672 | +5266,8 | +5028,45 | +10967,25 |

Różnica obejmuje także produkcję samych budynków. Przy zerowym morale trzeba regularnie sprzedawać część nadwyżki, żeby pokryć pensje po wyczerpaniu złota.

**Lokalny zapis z 1491-08-13.** To osobna próba, bez odczytu produkcji. Profesje wyłączone, 47 żywych osób, morale −35, rynek w ruinie, brak budowy. Lokalnie pensja budowniczego wynosi 2 G, Smithy I daje 2 M zamiast 5. Na starcie 20,4 G, 72 M i 150 F. Poniżej stany końcowe po 30 dniach przy braku działań DM. We wszystkich wariantach zostaje dwóch strażników i dotychczasowi notable.

| Rybacy / drwale / budowniczowie | G w pierwszym dniu, zmiana | G po 30 dniach | M po 30 dniach | F po 30 dniach |
|---|---:|---:|---:|---:|
| 3 / 10 / 6 | −23,1 | −690 | 437,2 | 210,5 |
| 3 / 10 / 0 | −11,1 | −329,4 | 439,4 | 212,5 |
| 2 / 0 / 0 | −0,1 | 17,4 | 111 | 171 |
| 1 / 0 / 0 | +0,9 | 47,4 | 111 | 73,5 |

Nawet wariant oszczędny nie sfinansuje szybko odbudowy Marketu za 120 G. Przy takim starcie złoto z przygód albo jednorazowe zlecenie jest bardzo ważne. Po odblokowaniu handlu ekonomia działa w drugą stronę.

## Jak sprawdzić poprawki

1. Przy 0 F i niezaspokojonym popycie kolejny dzień powinien mieć karę. Przy dokładnie wystarczającej produkcji kara powinna zniknąć. Porównać 30 przejść po jednym dniu z jednym skokiem o 30 dni.
2. Dla 0, 9, 10, 11 i 36 zmarłych odbudowa lub rozbudowa cmentarza nigdy nie powinna pogarszać morale.
3. Przy niezmienionym składzie ulepszenie koszar nie powinno obniżyć bezpieczeństwa. Sprawdzić również pustą załogę, mistrzów i oba poziomy palisady.
4. Porównać produkcję bezpośrednią z wymianą dla 1, 5 i 15 pracowników. Sprawdzić, czy rozbijanie transakcji nie zwiększa zysku. Zachować opłacalność wymiany nadwyżek i przewagę specjalisty w docelowym zasobie.

Źródła obliczeń to lokalne moduły [planów](../lib/game-data.ts), [załóg](../lib/trades.ts), [cech](../lib/traits.ts), [produkcji](../lib/resources.ts), [upływu czasu](../lib/simulateTime.ts), [handlu](../app/api/market/route.ts) i [ulepszeń](../app/api/admin/buildings/route.ts). CSV korzysta z domyślnych planów oraz funkcji withWorkforce i calculateDailyRates. Symulacje wykonano przez simulateTime na kopiach stanu w pamięci. Propozycje zmian są hipotezami do testów.
