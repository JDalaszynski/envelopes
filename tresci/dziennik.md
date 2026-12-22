# Dziennik treści Envelopes

Prowadzi agent `redaktor-tresci`. Najnowsze wpisy na górze. Każdy wpis: data, co się zmieniło (adresy), dlaczego, zgłoszenia, kiedy ocenić. Bez liczb z GSC i GA4 według strony: repozytorium jest publiczne. Starsza historia: `content-plan.md`, „Dziennik wdrożeń”.

## 2026-12-22 - Nowy system treści, baza fraz i audyt całego serwisu

**Zlecenie właściciela:** nowy agent na wzór MałeNaklejki i Wraca na miejsce, baza fraz SEO, GEO i AEO, przegląd serwisu pod kątem kanibalizacji i błędów, zakładka w panelu, zgłoszenia do Google.

**System:** agent `redaktor-tresci`, komendy `/tresc`, `/frazy`, `/przeglad-tresci`, rejestr 54 stron, kolejka i zadania, baza 537 pozycji z jednym właścicielem na frazę, bramka `tresci:sprawdz` i skan `tresci:frazy`. Dotychczasowy strateg został briefem.

**Naprawione błędy:**

- Dwa linki na `/koperty-na-certyfikaty` prowadziły donikąd. Poprawione, a oba martwe adresy i pięć dawnych adresów wpisów mają stałe przekierowania.
- Wpis o adresowaniu koperty zawierał błędy (zapis numeru mieszkania, wielkość liter w nazwie miasta). Napisany od nowa na podstawie dokumentu Poczty Polskiej „Zasady poprawnego adresowania i oznakowania przesyłek listowych”.
- Na `/koperty-na-pieniadze` stały zwroty z wewnętrznego planu („w klastrze”, „zastosowanie B2B”). Karty okazji napisane od nowa, z poradą o kolorze i podpisie.
- Zdjęcia z przykładowym nadrukiem były opisane jako „realizacja” na sześciu stronach kolorów. Teraz: „przykładowy nadruk”.
- `/koperty/eko`: usunięte zdanie, że koperta „potwierdza deklarację” ekologiczną, dodane pytanie wyjaśniające, że Eko to nazwa papieru.

**Kanibalizacja:** frazy o cenie i cenniku kopert z nadrukiem wróciły do `/koperty-z-nadrukiem`, a wpis mówi o koszcie całego zamówienia z dostawą. Wpis o palecie odpowiada na „jaki kolor koperty wybrać”, a „koperty kolorowe” należą do strony głównej.

**Tytuły i opisy:** 19 stron kolorów, 14 wpisów, `/koperty-premium`, `/koperty-na-certyfikaty`, `/kontakt`, `/o-nas`, `/blog`. Powód: dużo wyświetleń przy małej klikalności i opisy, które nie mówiły, co jest na stronie.

**Skan po zmianach:** wszystkie strony mają opis i tytuł w normie, zostały braki fraz wspierających z małym popytem i pięć kolizji między filarami a stronami branżowymi (świadome, `tresci/system.md`, sekcja 11).

**Przeniesione z `content-plan.md`:** poz. 42, 55, 57, 59, 65 i R1 do kolejki, 54, 58, 62 i 66 jako zadania, 51-53, 56, 60, 63, 64, 67-69 wstrzymane z warunkiem powrotu, 70 i 71 wykonane w tym audycie.

**Wpisy:** przy zmienionych wpisach strona pokazuje obok daty publikacji także datę aktualizacji.

**Zgłoszenia:** 22.12.2026 w Search Console ruszyło „Sprawdź poprawkę” dla błędu serwera (5xx) z czasu przerwy: 83 adresy, wszystkie odpowiadają już kodem 200. Sprawdzanie obejmuje je zbiorczo i nie zużywa limitu 7 próśb. Wpis `/blog/szybka-realizacja-kopert-terminy-i-ekspres` jest w indeksie, prośba niepotrzebna.

**GSC do zgłoszenia od dnia promocji na produkcję** (najwyżej 7 dziennie, przed każdą prośbą sprawdzić, czy produkcja pokazuje nową treść):

1. `/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor`, `/koperty-na-pieniadze`, `/koperty-z-nadrukiem`, `/koperty-na-vouchery`, `/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl`, `/blog/gramatura-papieru-na-koperty`, `/blog/koperta-ozdobna-na-voucher-jaki-format-i-kolor`
2. `/koperty/czarny`, `/koperty-dl`, `/koperty-premium`, `/koperty-na-certyfikaty`, `/blog/koperty-na-pieniadze-na-slub-format-i-kolor`, `/blog/cena-kopert-z-nadrukiem-i-koszt-zamowienia`, `/blog/odroczony-termin-platnosci-przy-zamowieniu-kopert`
3. Pozostałe zmienione wpisy i strony kolorów, od tych z największą liczbą wyświetleń w panelu.

**IndexNow:** wszystkie zmienione adresy naraz, zaraz po promocji.

**Kiedy ocenić:** opisy i tytuły po 26.01.2027, pozycje po 22.03.2027.
