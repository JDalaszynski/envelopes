---
description: Przegląd treści Envelopes, świeże dane z GSC i GA4, ocena zmian, nowa kolejka i strategia, publikacja do panelu
argument-hint: "[na czym się skupić]"
---

Argumenty: `$ARGUMENTS`

Wykonaj to **w tej sesji**, jako agent `redaktor-tresci`, a nie przez podagenta.

**Przegląd nie zmienia stron serwisu.** Zmienia rejestr, bazę fraz, strategię i dziennik. Strony zmienia `/tresc <id>`.

## 1. Przeczytaj

`.claude/agents/redaktor-tresci.md` w całości, `tresci/system.md` (sekcje 2, 9, 11 i 12), `tresci/strategia.md`, ostatnie wpisy `tresci/dziennik.md`.

## 2. Dane

1. W `~/Desktop/jdalaszynski`: `npm run panel:dane-tresci -- --project envelopes`.
2. Tutaj: `npm run build`, `npm run tresci:frazy`.
3. W `~/Desktop/jdalaszynski`: `npm run panel:queue -- --all`, rekomendacje stratega przyjęte przez właściciela (tylko odczyt).

Czego brakuje, nazwij wprost i pracuj na tym, co jest.

## 3. Ocena zmian

Dla każdej zmiany z dziennika od poprzedniego przeglądu: czy minął horyzont z sekcji 9 systemu. Jeżeli tak, porównaj okna 28-dniowe i zapisz werdykt: zadziałało, bez zmian albo gorzej. Jeżeli nie, „za wcześnie na ocenę” z datą. Nie porównuj z okresem przerwy sklepu (14.10-18.12.2026).

## 4. Kolejka

1. **Zadania poprawy** z sygnałów (`uwagi` w `tresci/frazy.json`) i z rekomendacji stratega. Jedno na stronę, `powod` opisowo, bez liczb według strony: repozytorium jest publiczne.
2. **Nowe strony** tylko z warunkami z sekcji 12 systemu. Bez zdania `roznica` pozycja nie wchodzi.
3. **Wstrzymane:** sprawdź `warunek` każdej. Spełniony przenosi pozycję do `w_kolejce`.
4. **Porządek:** zadania bez powodu usuń, z wpisem w dzienniku. Ustal jedną kolejność z uwzględnieniem okien sezonowych.
5. **Baza fraz:** kandydaci z GSC z jasnym właścicielem trafiają do CSV. Frazy, na które Google pokazuje inną stronę: decyzja w dzienniku.

## 5. Strategia

Zaktualizuj `tresci/strategia.md` i blok `strategie` w rejestrze: stan, diagnoza, kierunki, decyzje, mierniki. Zalecenia o wyszukiwarkach AI i danych strukturalnych sprawdź w bieżących źródłach, z datą odczytu.

## 6. Zapisz i opublikuj

1. `npm run tresci:sprawdz`, wpis w dzienniku: data, okno danych, zadania dodane i usunięte.
2. W `~/Desktop/jdalaszynski`: `npm run panel:tresci -- --project envelopes` i `npm run panel:frazy -- --project envelopes`.
3. Commit i push rejestru, bazy, strategii i dziennika po zgodzie właściciela.

## 7. Raport

Układ z sekcji 8 pliku agenta: stan w dwóch zdaniach, oceny zmian, trzy pierwsze pozycje kolejki z powodem, „Do Twojej decyzji”, „Nie sprawdzono”.
