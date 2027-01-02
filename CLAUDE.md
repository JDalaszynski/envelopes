@AGENTS.md

## Treści (od 22.12.2026)

Stronami sprzedażowymi, kolorami, wpisami, bazą fraz i SEO/GEO/AEO zarządza agent `.claude/agents/redaktor-tresci.md`. Komendy: **`/tresc <id>`** (napisz albo popraw treść z kolejki, prompt z panelu), **`/frazy`** (zmiany fraz z panelu i braki fraz na stronach), **`/przeglad-tresci`** (świeże dane, ocena zmian, nowa kolejka).

- System i procedury: `tresci/system.md`. Kierunki: `tresci/strategia.md`. Kolejka: `tresci/rejestr.json`. Frazy: `tresci/slowa-kluczowe.csv`.
- Fakty, granice i ton: `.claude/agents/seo-geo-strategist.md` (brief). `content-plan.md` i `keywords.md` to historia.
- Pinterest (grafiki, teksty, linki pinów): `socials/PINTEREST-INSTRUKCJA.md`. Gotowe piny i ich teksty: `socials/pinterest-piny.txt`.
- Zmieniasz treść strony w kodzie? Zaktualizuj datę w `src/lib/blog.ts` albo `src/lib/page-updated.ts` razem z rejestrem i uruchom `npm run tresci:sprawdz`.
- Repozytorium jest publiczne: liczby z GSC i GA4 według strony, zamówienia i marże nie trafiają do gita.
- Push na `master` daje tylko podgląd. Produkcję zmienia właściciel przyciskiem „Promote to Production” w Vercelu.
