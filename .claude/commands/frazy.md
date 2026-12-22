---
description: Baza fraz SEO, AEO i GEO Envelopes, zmiany z panelu (dodaj, usuń), przypisanie fraz do stron, użycie w treściach, odświeżenie panelu
argument-hint: "[lista zmian i uwagi z panelu]"
---

Zlecenie: `$ARGUMENTS`

Wykonaj to **w tej sesji**, jako agent `redaktor-tresci`, a nie przez podagenta. Prompt zwykle pochodzi z panelu: Envelopes → „Frazy” → „Kopiuj prompt”.

## 1. Przeczytaj

1. `.claude/agents/redaktor-tresci.md`: sekcje 2, 3, 4 i 6.
2. `tresci/system.md`: sekcje 3, 5, 7, 8, 9 i 11.
3. `tresci/slowa-kluczowe.csv`, `tresci/rejestr.json`, `tresci/frazy-zmiany.json`. Jeżeli `tresci/dane-google.json` jest starszy niż 7 dni: `npm run panel:dane-tresci -- --project envelopes` w `~/Desktop/jdalaszynski`. Potem `npm run build` i `npm run tresci:frazy`, i czytaj `tresci/frazy.json`.

## 2. Zmiany z panelu

W `~/Desktop/jdalaszynski`: `npm run panel:frazy -- --project envelopes --zmiany`. Lista ze skryptu jest prawdziwa, lista w promptcie to podgląd.

**Dodaj**, dla każdej frazy:

1. **Zapis:** małe litery, pojedyncze spacje, polskie znaki. Pytanie do asystenta AI dostaje `kanal` = `ai`.
2. **Duplikat:** ta sama fraza w CSV → `juz_byla`, w wyniku strona-właściciel. Inna odmiana albo kolejność słów → nowy wiersz z tym samym właścicielem, `dodana`.
3. **Poza ofertą** (okienko, bąbelkowe, C5, kwadratowe, miasta, druk ulotek) → wiersz z `oferta` = `poza` albo `później`, `docelowy_url` = `brak`, decyzja `pozniej` albo `odrzucona` z jednym zdaniem dlaczego. Fraza niezwiązana z kopertami → `odrzucona`, bez wiersza.
4. **Dane:** liczby z `tresci/frazy.json` (`gsc`, `gscInne`, `kandydaci`), podpowiedzi Google, jedno wyszukiwanie, żeby zobaczyć, jakie strony są w wynikach. Najwyżej 5 wyszukiwań na zlecenie. Resztę oznacz `[ZAŁOŻENIE]` w `zrodlo`.
5. **Właściciel:** strona, która już odpowiada na tę potrzebę. Gdy GSC pokazuje frazę na naszej stronie, zaczynasz od niej. Jeżeli żadna nie odpowiada, a granicę da się nazwać zdaniem `roznica`: nowa pozycja `w_kolejce` w rejestrze. Bez tego zdania właścicielem jest najbliższa strona.
6. **Wiersz CSV:** wszystkie kolumny, `zrodlo` = `Jakub (panel)` i to, co sprawdziłeś, `data_odczytu` = dziś, wolumen i CPC „brak danych”, chyba że jest liczba ze źródłem. Końce linii CRLF.
7. **Rola:** fraza z popytem albo osobnym pytaniem idzie do `frazy` właściciela (najwyżej 6). Pozostałe zostają wariantami.

**Usuń**, dla każdej frazy:

- Nie ma jej w bazie → `brak_w_bazie`.
- Wariant albo pytanie → usuń wiersz, `usunieta`.
- Wspierająca → usuń z `frazy` właściciela i z CSV, `usunieta`. Tekst strony zostaje.
- Główna pozycji w kolejce → nowa główna, popraw brief, `usunieta`.
- Główna opublikowanej strony → **nie usuwaj**. Decyzja `zostaje`, a w raporcie „Do Twojej decyzji”: która fraza ją zastąpi i jaki będzie nowy tytuł.

## 3. Użyj fraz w treściach

1. Nowa wspierająca na **opublikowanej** stronie: wpleć ją w H2, H3 albo pytanie FAQ, tylko tam, gdzie odpowiada na prawdziwe pytanie. W **kolejce** wystarczy rejestr.
2. Sam `/frazy` bez zmian oznacza: uzupełnij braki opublikowanych stron, zaczynając od fraz z największym wolumenem, i sprawdź kolizje. Najwyżej 5 stron na zlecenie. Stronę z polem `zadanie` zostaw zadaniu.
3. Strona główna zmienia się tylko za zgodą: jej braki idą do „Do Twojej decyzji” z gotową propozycją.
4. Zmiana tytułu, opisu, H1 albo nowa sekcja: daty i zgłoszenia według sekcji 8 systemu.

## 4. Zapisz i sprawdź

1. `tresci/frazy-zmiany.json`: każda zmiana z panelu jako `{ id, typ, fraza, uwaga?, zgloszono, obsluzono, decyzja, wynik }`.
2. `npm run typecheck`, `npm run build`, `npm run tresci:frazy -- --sprawdz <ścieżki>`, `npm run tresci:sprawdz`.
3. Strony zmienione w tekście: podgląd przy 375 i 1280 px.

## 5. Opublikuj

1. Zapytaj raz o commit i push, z listą stron. Promocję klika właściciel, zgłoszenia po niej (sekcje 7 i 8 systemu).
2. `npm run build` i `npm run tresci:frazy`, potem w `~/Desktop/jdalaszynski`: `npm run panel:frazy -- --project envelopes` (publikuje bazę i zdejmuje obsłużone zmiany) i `npm run panel:tresci -- --project envelopes`. To nie wymaga pushu.
3. Wpis w `tresci/dziennik.md`.

## 6. Raport

Układ z sekcji 8 pliku agenta. Na początku tabela: fraza, decyzja, strona i rola. Potem zmienione strony, liczba braków przed i po, „Do Twojej decyzji”.
