---
description: Napisz treść z kolejki albo wykonaj zadanie poprawy opublikowanej strony Envelopes, od briefu do zgłoszenia w Google
argument-hint: "<id z tresci/rejestr.json> [uwagi]"
---

Zlecenie: `$ARGUMENTS`

Wykonaj to **w tej sesji**, jako agent `redaktor-tresci`, a nie przez podagenta. Tylko główna sesja może pytać właściciela i używać Claude in Chrome do GSC. Prompt zwykle pochodzi z panelu: Envelopes → „Treści” → „Kopiuj prompt”.

## 1. Przeczytaj

1. `.claude/agents/redaktor-tresci.md` w całości.
2. `tresci/system.md` w całości: szablony, standard, procedura, publikacja, zgłoszenia, pomiar.
3. `.claude/agents/seo-geo-strategist.md`, pkt 2-6 i 10.1: fakty, granice, metadane, zdjęcia, ton.
4. Pozycję o tym `id` w `tresci/rejestr.json`.

## 2. Zlecenie

Pierwsze słowo to `id`, reszta to brief z panelu i uwagi właściciela. **Uwagi właściciela mają pierwszeństwo przed briefem z rejestru**, ale nie przed sekcjami 2 i 3 pliku agenta.

- **`w_kolejce`:** napisz stronę według `tresci/system.md`, sekcja 6. Pozycja z `okno`, gdy dziś jest przed `okno.od`: nie pisz, podaj datę i następną pozycję.
- **`wstrzymane`:** nie pisz. Powiedz, na co czeka (`warunek`), i zakończ.
- **`opublikowane` z polem `zadanie`:** jeżeli dziś jest przed `zadanie.od`, podaj datę i zakończ. W przeciwnym razie odśwież liczby strony i wykonaj `teza`. Gdy powód zadania już nie istnieje, nie zmieniaj strony, usuń zadanie i zapisz to w dzienniku.
- **`opublikowane` bez zadania:** zmień stronę według uwag. Bez uwag niczego nie zmieniaj, podaj stan strony: liczby, sygnały, braki fraz, zgłoszenia.
- **Brak `id` albo nieznane:** niczego nie zmieniaj, podaj kolejkę (kolejność, `id`, tytuł, status) i wskaż następną pozycję.

## 3. Publikacja

Po zielonych `npm run typecheck`, `npm run build`, `npm run tresci:frazy -- --sprawdz <ścieżka>` i `npm run tresci:sprawdz` zrób commit i push. Zgodą jest zdanie „Możesz zrobić commit i push” w promptcie z panelu albo takie samo słowo właściciela. Bez niej pokaż stronę i zapytaj **raz**. Przed pushem `git log origin/master..HEAD`: jadą tylko Twoje commity. Push daje podgląd, a promocję na produkcję klika właściciel. Po promocji: `npm run tresci:zglos -- --czekaj [--nowa] --gsc <ścieżka>`, GSC, dziennik i panel (`npm run panel:tresci -- --project envelopes`, z `--obsluzone <id>`, gdy prompt podał identyfikatory decyzji).

Raport kończy się adresem strony, stanem zgłoszeń i datą, kiedy ocenić efekt.
