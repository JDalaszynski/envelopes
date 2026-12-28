# Strategia treści Envelopes: styczeń - czerwiec 2027

Stan na 22.12.2026. Prowadzi agent `redaktor-tresci`, aktualizuje przy `/przeglad-tresci`. Zasady i procedury: `tresci/system.md`. Historia do 22.12.2026: `content-plan.md` i `keywords.md`.

**Kierunek: przyprowadzać ludzi, którzy naprawdę szukają kopert, i prowadzić ich do konfiguratora.** Pozycja w kolejce musi zmieniać coś na tej drodze.

## 1. Stan

- **54 strony treści:** 16 sprzedażowych, 19 kolorów, 19 wpisów. Fundament jest zbudowany: każdy filar istnieje, każdy kolor ma stronę.
- **Przerwa.** Od 14.10 do 18.12.2026 sklep odpowiadał kodem 503. Google zdjął większość stron z wyników, a wyświetlenia spadły prawie do zera. To dziś ważniejsze niż jakikolwiek nowy temat.
- **Wyświetlenia bez kliknięć.** Przed przerwą najwięcej wyświetleń miały poradniki o adresowaniu, zaproszeniach, gramaturze i voucherach. Prawie nikt ich nie otwierał, bo opis obiecywał co innego, niż pytał człowiek. Opisy i tytuły tych stron zostały poprawione 22.12.2026.
- Liczby według strony są w panelu (Envelopes → Treści). Tu ich nie ma, bo repozytorium jest publiczne.

## 2. Gdzie jest popyt

Planer słów kluczowych, Polska, grudzień 2025 - listopad 2026, odczyt 22.12.2026, średnio miesięcznie:

| Temat | Popyt | Co mamy |
| :--- | :--- | :--- |
| Adresowanie koperty, jak zaadresować kopertę | 10-100 tys. | Wpis napisany od nowa 22.12 według zasad Poczty Polskiej |
| Jak podpisać kopertę | 1-10 tys. | Brak. Pierwsza pozycja w kolejce |
| Wymiary i rozmiary kopert, C5, C6 | 1-10 tys. | Wpis `/blog/wymiary-kopert` od 27.12, koperta C6 w sprzedaży od 28.12 |
| Koperta na pieniądze, koperty na zaproszenia, koperty ozdobne, format DL | 1-10 tys. | Są strony |
| Komunia, chrzest, ślub, wesele, 18 urodziny | po 100-1 tys. | Ślub i ogólna strona. Komunia i zaproszenia ślubne w kolejce |
| Druk kopert, nadruk na kopertach, koperty firmowe, koperty z logo | po 100-1 tys. | `/koperty-z-nadrukiem` |
| Voucher podarunkowy wzór, wymiary vouchera, opakowanie na voucher | po 100-1 tys. | Strona sprzedażowa. Wzór w kolejce |
| Kolory: czarne, czerwone, złote, zielone, różowe | po 100-1 tys. | Są strony |
| Koperty dla hoteli, kancelarii, restauracji i innych branż | poniżej 10 | 11 stron |

**Wniosek:** jedenaście stron branżowych celuje w frazy, których prawie nikt nie wpisuje. Zostają, bo pomagają przekonać klienta, który już wszedł, i bo asystenci AI pytani o konkretną branżę mają co zacytować. Kolejnych nie budujemy, dopóki nie zobaczymy popytu.

## 3. Kierunki

| # | Kierunek | Pozycje | Dlaczego teraz |
| :--- | :--- | :--- | :--- |
| K1 | **Powrót do Google:** ponowne zaindeksowanie 54 stron po przerwie | Zgłoszenia według dziennika, 7 dziennie | Bez tego żadna nowa strona nie ma znaczenia |
| K2 | **Pytania o kopertę:** podpis, wymiary, wzór vouchera | `jak-podpisac-koperte`, `wymiary-kopert`, `voucher-podarunkowy-wzor` | Największy popyt, jakiego dziś nie obsługujemy |
| K3 | **Okazje rodzinne:** komunia i chrzest, zaproszenia ślubne | `koperta-na-komunie-i-chrzest`, `koperty-na-zaproszenia-slubne` | Sezon zaproszeń trwa od stycznia, komunii od kwietnia |
| K4 | **Firma, która już wie, czego chce:** druk kopert, cena, nadruk na zamknięciu | zadania na filarach i stronach branżowych | Seria z nadrukiem to zamówienie, które wraca |
| K5 | **Święta 2027** | `koperty-swiateczne` | Publikacja od połowy sierpnia, bo strona potrzebuje kilku tygodni |
| K6 | **GEO i AEO:** odpowiedź pod nagłówkiem, tabela, jeden właściciel pytania | przy każdej pozycji | Asystent cytuje fragment, nie stronę |

Rytm: 1-2 nowe strony i 3-4 aktualizacje miesięcznie.

## 4. Decyzje do podjęcia

| # | Decyzja | Rekomendacja |
| :--- | :--- | :--- |
| D1 | Dziewięć stron branżowych z dawnego planu | Zostają wstrzymane. Każda wraca, gdy Search Console pokaże co najmniej 30 wyświetleń jej frazy w 90 dni albo gdy zapyta klient z tej branży |
| D2 | Pasek „Koperty Najwyższej Jakości” i „Faktura VAT do każdego zamówienia”, w stopce „w pełni profesjonalny wizerunek Twojej marki” | Zamienić na fakty: „19 kolorów w jednej cenie”, „Od 10 sztuk”, „Wizualizacja przed drukiem”. Obecne hasła są na każdej stronie i łamią zasady tonu |
| D3 | Wzór vouchera do pobrania | Jeden PDF z trzema bonami 99 × 210 mm na kartce A4 |
| D4 | Hurt powyżej 2 000 sztuk | Właściciel podaje maksymalny nakład, sposób dostawy i rozliczenia. Bez tego nie ma o czym pisać |
| D5 | Nazwa odcienia „Eko” | Zapytać prawnika. Unijne przepisy przeciw ogólnym hasłom ekologicznym mogą obejmować także nazwę towaru. Do tego czasu strona mówi wprost, że to nazwa papieru, a nie certyfikat |

## 5. Mierniki

| Miernik | Skąd | Kierunek |
| :--- | :--- | :--- |
| Strony w indeksie Google | Search Console, raport „Strony” | wszystkie 54 do końca stycznia |
| Klikalność poradników | `tresci/frazy.json` | w górę po zmianie opisów |
| Wejścia z treści do konfiguratora | GA4 | w górę |
| Frazy, na które Google pokazuje inną naszą stronę | `tresci/frazy.json` | w dół |

Liczby opublikowanych stron nie mierzymy. Pierwsza ocena: po 26.01.2027, gdy minie pełne okno 28 dni bez przerwy sklepu.
