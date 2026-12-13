# Instrukcje dla agentów

## Wdrożenia wymagają wyraźnego polecenia użytkownika

- Nie wykonuj wdrożeń z własnej inicjatywy. Każde wydanie na produkcję wymaga wyraźnego polecenia użytkownika dotyczącego tego wydania.
- Wcześniejsza zgoda na zakończone wdrożenie nie upoważnia do wdrażania kolejnych zmian, także w tej samej rozmowie.
- Zgłoszenie błędu, wskazanie brakującej funkcji, prośba o implementację, testy lub commit nie stanowią zgody na wdrożenie. Dotyczy to również uwag do funkcji już dostępnej na produkcji.
- Domyślnie zakończ pracę na zmianach w kodzie, lokalnych sprawdzeniach i podsumowaniu wyniku. Poczekaj na osobne polecenie wdrożenia.
- Ta zasada obejmuje również ponowne wdrożenie, rollback, publikację wydania, restart produkcyjnej usługi oraz zmiany konfiguracji i migracje produkcyjnej bazy. Nie wykonuj tych operacji samodzielnie jako sposobu naprawy zgłoszonego problemu.
- Wyraźne polecenie wdrożenia upoważnia do niezbędnych kroków przygotowania i weryfikacji tego konkretnego wydania, w tym testów, kopii zapasowej i jego migracji. Nie rozszerzaj go na późniejsze zadania lub kolejne poprawki po zakończeniu wydania.
