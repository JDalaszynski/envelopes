import { COLORS, COLOR_MAP, DL_COLORS, type EnvelopeColor } from './catalog';

/**
 * Treść stron kolorów `/koperty/[kolor]` (content-plan.md, Faza 3).
 *
 * **Ten plik jest listą opublikowanych stron.** Klucze mapy zasilają
 * `generateStaticParams`, sitemapę, linkowanie z palety na `/` oraz — docelowo —
 * warianty w feedzie produktowym. Nie ma osobnego rejestru „które kolory mają
 * stronę": kolor ma stronę wtedy i tylko wtedy, gdy ma tu wpis z treścią.
 * Dzięki temu nie da się opublikować adresu bez tekstu ani zgłosić do
 * wyszukiwarek strony, której nie ma.
 *
 * **Dlaczego treść nie jest generowana z szablonu.** Dziewiętnaście stron
 * zbudowanych z jednego zdania z podmienioną nazwą koloru to dziewiętnaście
 * stron cienkich — Google traktuje je jako powielenie tej samej treści, a model
 * językowy nie ma z nich czego zacytować. Każdy kolor dostaje więc własny opis
 * charakteru, własną sekcję o nadruku i własne FAQ. Parametry (wymiary,
 * gramatura, cena, terminy) są **czytane z katalogu i cennika** — tu wchodzi
 * wyłącznie to, co dla danego odcienia jest naprawdę inne.
 */

/**
 * **Reguła adresowania: kolor ma adres, format jest wariantem na stronie.**
 *
 * `/koperty/czarny` opisuje kopertę w tym kolorze w każdym formacie, w którym
 * da się ją zamówić. Formatem wiodącym jest DL (tytuł, H1, zdjęcie w hero),
 * a C6 i K4 mają na tej samej stronie własne sekcje, zamiast rozmnażać adresy na
 * `czarny-dl`, `czarny-c6` i `czarny-k4`.
 *
 * Powód jest wyszukiwarkowy: zapytania idą albo po kolorze („czarne koperty"),
 * albo po formacie („koperty c6 wymiary"), rzadko po obu naraz. Dziewiętnaście
 * kolorów razy trzy formaty to 57 stron różniących się jednym wierszem tabeli,
 * konkurujących ze sobą o tę samą frazę kolorystyczną — czyli treść cienka
 * i kanibalizacja z definicji. Format jest wariantem zakupowym, tak samo jak
 * w konfiguratorze; kolor jest tematem strony.
 *
 * **Uruchomienie C6 (28 grudnia 2026).** Strona koloru bierze formaty
 * z `formatsForColor()` i dla każdego pokazuje wymiary, cenę i wybór przy
 * koszyku, a w danych strukturalnych osobny `Product`. Feed ma pozycje
 * `ENV-C6-<KOLOR>` z adresem `?format=C6`. Cztery odcienie (Jeansowy, Matcha,
 * Szarobrązowy, Srebrna Perłowa) nie mają C6 i ich strony go nie pokazują —
 * decyduje `unavailableIn` w `catalog.ts`.
 *
 * **K4** działa tak samo: siedemnaście odcieni, sekcja `#format-k4`, pozycje
 * `ENV-K4-<KOLOR>` w feedzie. `phrase` i H1 trzymają „DL", bo pod tą frazą
 * strony są w wynikach wyszukiwania. Wyjątkiem jest `granatowa-perlowa`: odcień
 * jest tylko w K4, więc strona ma „K4" w tytule i K4 jako format wiodący.
 *
 * Gdyby kiedyś Search Console pokazała realny wolumen na „kolor + format",
 * furtką jest podstrona `/koperty/czarny/c6`: strona koloru staje się hubem,
 * a istniejący adres zostaje nietknięty i **nie wymaga przekierowania**.
 */

/**
 * **Podział pytań FAQ między kolorami — reguła antykanibalizacyjna.**
 *
 * Pytanie „czy ten kolor kosztuje więcej" jest realne przy każdym odcieniu,
 * ale powtórzone na dziewiętnastu stronach daje dziewiętnaście prawie
 * identycznych bloków `FAQPage` — dokładnie ten rodzaj powielenia, którego
 * unikamy przez adres kolorowy zamiast kolorowo-formatowego. Pytanie cenowe
 * dostaje więc **jedną stronę-właściciela: `zloty`**, bo tam parytet ceny jest
 * tematem strony (wykończenie metaliczne bez dopłaty), a nie dopiskiem.
 * Pozostałe kolory pytają o to, co dla nich naprawdę różne: czytelność
 * nadruku, pisanie ręczne, most nazewniczy, porównanie z sąsiednim odcieniem.
 */
export interface ColorPageFaqItem {
  question: string;
  answer: string;
}

export interface ColorPageSection {
  heading: string;
  paragraphs: string[];
}

/**
 * Odnośnik z karty „Dla kogo" do strony branżowej albo filara, który rozwija
 * ten sam scenariusz (pkt 5.4 briefu SEO — linki przychodzące do nowych stron).
 * Anchor jest frazą główną strony docelowej.
 *
 * Dokładamy go wyłącznie tam, gdzie karta i strona docelowa mówią o tej samej
 * branży **i** gdzie ten odcień jest na stronie docelowej rekomendowany albo
 * pokazany na zdjęciu. Link z karty „Hotele i restauracje" na złotej kopercie
 * do LP restauracyjnej prowadziłby na stronę, która Złotego nie poleca.
 */
export interface ColorPageAudienceLink {
  href: string;
  anchor: string;
}

export interface ColorPageContent {
  /** `title` bez marki — szablon z `layout.tsx` dokleja „| Envelopes". Do 60 znaków łącznie. */
  title: string;
  /** 140–155 znaków. Bez kwot — decyzja właściciela z 17 sierpnia 2026. */
  description: string;
  /**
   * Odmieniona nazwa produktu — „czarne koperty DL" i „czarne koperty".
   *
   * Nazwa katalogowa jest przymiotnikiem w mianowniku liczby pojedynczej
   * („Czarny", „Szara", „Ecru") i **nie da się jej wstawić do zdania**:
   * „koperty czarny" jest błędem, a rodzaj gramatyczny bywa różny w obrębie
   * palety. Formy podajemy więc wprost, raz na kolor, i szablon używa ich
   * w nagłówkach, w przycisku koszyka, w okruszkach i w anchorach linków
   * przychodzących. Obie w mianowniku — dla liczby mnogiej niemęskoosobowej
   * jest identyczny z biernikiem („zamów czarne koperty DL").
   */
  phrase: string;
  phraseShort: string;
  eyebrow: string;
  h1: string;
  /** Blok odpowiedzi GEO — pierwszy akapit pod H1, cytowalny bez kontekstu. */
  lead: string;
  /**
   * Pierwsza pozycja paska faktów — cecha papieru, którą ta strona uznaje za
   * swój najmocniejszy argument. Domyślnie barwienie w masie, bo dla odcieni
   * matowych to właśnie ono różnicuje dostawców.
   *
   * Pole jest opcjonalne, bo pojawił się odcień, dla którego domyślna wartość
   * była myląca: **Złoty ma w katalogu `finish: 'metaliczne'`**, a pasek faktów
   * z hasłem „barwiony w masie" na pierwszym miejscu mówił o tym papierze
   * najmniej istotną rzecz i przykrywał to, co jest tam sednem oferty —
   * połysk metaliczny w cenie odcienia matowego.
   */
  paperUsp?: { title: string; note: string };
  /**
   * Kadry aranżacyjne z `showcase.ts` pokazujące ten odcień (nazwy plików).
   *
   * Pusta tablica jest dozwolona i oznacza dokładnie jedno: dla tego odcienia
   * nie ma jeszcze zdjęcia aranżacyjnego. Strona pomija wtedy siatkę kadrów
   * zamiast pokazywać kadr w innym kolorze — podmiana byłaby wprowadzaniem
   * w błąd co do wyglądu papieru, a pusta siatka błędem układu.
   */
  shotFiles: string[];
  character: ColorPageSection;
  printing: ColorPageSection;
  audience: {
    heading: string;
    intro: string;
    items: { name: string; text: string; link?: ColorPageAudienceLink }[];
  };
  caution: ColorPageSection;
  faq: ColorPageFaqItem[];
  /** Obraz wyróżniający z `public/images/og/`. */
  ogImageSlug: string;
  ogImageAlt: string;
}

export const COLOR_PAGES: Record<string, ColorPageContent> = {
  czarny: {
    title: 'Czarne koperty DL z nadrukiem logo',
    description:
      'Czarne koperty DL z papieru barwionego w masie: czerń na wylot, także na zgięciu klapki i na krawędzi. Jasne logo albo adresy drukujemy od 10 sztuk.',
    phrase: 'czarne koperty DL',
    phraseShort: 'czarne koperty',
    eyebrow: 'Kolor · Czarny',
    h1: 'Czarne koperty DL 110 × 220 mm',
    lead: 'Czarna koperta DL jest zrobiona z papieru barwionego w masie — czarnego na wylot, także na zgięciu i na krawędzi po rozcięciu. Logo drukujemy na niej jasnym kolorem, a dane odbiorcy tym samym drukiem, bo długopis nie zostawia na czarnym papierze czytelnego śladu.',
    shotFiles: ['czarna-koperta-dl-nadruk-zaproszenie', 'czarna-koperta-dl-personalizacja-imienna'],
    character: {
      heading: 'Czym czarny papier barwiony w masie różni się od zadrukowanego na czarno',
      paragraphs: [
        'Różnicę widać dopiero w dłoni, i to na krawędzi. Arkusz barwiony powierzchniowo ma pod warstwą farby jasny rdzeń, więc każde zagięcie i każde cięcie odsłania biały prążek. Nasz papier jest barwiony w masie: pigment idzie przez całą grubość arkusza, więc zagięta klapka i rozcięty bok zostają czarne.',
        'To jest cała przewaga tego odcienia i jednocześnie powód, dla którego czerń najbardziej różnicuje dostawców. Koperta, która po otwarciu pokazuje jasny środek, wygląda na przefarbowaną — przy zaproszeniu na galę albo przy piśmie z kancelarii to widać od razu.',
        'W rozmowie ten kolor bywa nazywany grafitowym. W katalogu, w konfiguratorze i na fakturze występuje jako Czarny — to ten sam odcień, nie dwa różne produkty.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na czarnej kopercie',
      paragraphs: [
        'Na ciemnych kopertach drukujemy jasnym kolorem — o czytelności logo decyduje kontrast, nie sam odcień papieru. Nadruk kosztuje tyle samo na czerni co na bieli, bo cena zależy wyłącznie od formatu.',
        'Przed drukiem przygotowujemy wizualizację i pokazujemy ją na tym konkretnym odcieniu. Do produkcji trafia wyłącznie wersja zaakceptowana, więc nie trzeba zgadywać, jak jasny element zachowa się na czarnym tle.',
        'Logo o bardzo drobnych detalach w ciemnych barwach na czerni zniknie — w takim wypadku podpowiadamy jaśniejszy odcień z palety albo uproszczenie znaku do jednej barwy. To rozmowa na etapie wizualizacji, nie po druku.',
      ],
    },
    audience: {
      heading: 'Kto zamawia czarne koperty',
      intro:
        'Czerń wybierają branże, w których koperta ma sygnalizować powagę albo wysoką półkę — zanim jeszcze zostanie otwarta.',
      items: [
        {
          name: 'Kancelarie prawne i notarialne',
          text: 'Pisma procesowe, akty i umowy. Czarna koperta z jasnym nadrukiem nazwy kancelarii wyróżnia korespondencję w stosie kopert białych, a barwiona krawędź trzyma poziom przy dokumentach, które klient przechowuje latami.',
          link: { href: '/koperty-dla-kancelarii', anchor: 'Koperty dla kancelarii' },
        },
        {
          name: 'Studia tatuażu i barbershopy',
          text: 'Vouchery na sesję i karty podarunkowe. To branża, w której czerń jest kolorem podstawowym identyfikacji, a bon w białej kopercie wygląda jak rachunek.',
          link: {
            href: '/koperty-dla-salonow-fryzjerskich',
            anchor: 'Koperty na bony do salonu fryzjerskiego',
          },
        },
        {
          name: 'Marki modowe i sklepy premium',
          text: 'Bilecik do zamówienia, kod rabatowy, podziękowanie w paczce. Czarna koperta DL mieści kartę o wymiarach jednej trzeciej A4 i wchodzi płasko na wierzch zamówienia.',
        },
        {
          name: 'Agencje kreatywne i eventowe',
          text: 'Zaproszenia na premiery, gale i pokazy. Jedno jasne słowo na czerni działa tu tak samo jak pełne logo — kadr z takim nadrukiem pokazujemy wyżej.',
          link: {
            href: '/koperty-dla-agencji-eventowych',
            anchor: 'Koperty na zaproszenia firmowe',
          },
        },
        {
          name: 'Gabinety i kliniki z ofertą premium',
          text: 'Vouchery na zabiegi i korespondencja do stałych pacjentów. Czerń trzyma dystans, którego jasne odcienie w tej roli nie dają.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy czarna koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy adres ma być wypisany ręcznie. Długopis i cienkopis nie zostawiają na czarnym papierze czytelnego śladu, a jasny marker rozlewa się na powierzchni barwionej w masie. Przy wysyłce imiennej rozwiązaniem jest personalizacja, czyli nadruk danych odbiorcy razem z resztą zamówienia.',
        'Gdy przesyłka jedzie luzem w większej partii. Ślady palców i otarcia widać na czerni wyraźniej niż na papierze jasnym — przy transporcie zbiorczym warto przełożyć koperty kartonem, tak jak wysyłamy je z magazynu.',
      ],
    },
    faq: [
      {
        question: 'Czy czarna koperta jest czarna także na zgięciu i na krawędzi?',
        answer:
          'Tak. Papier jest barwiony w masie, więc pigment sięga przez całą grubość arkusza — zagięta klapka i rozcięty bok zostają czarne, bez jasnego prążka pod spodem.',
      },
      {
        question: 'Jakim kolorem drukujecie logo na czarnej kopercie?',
        answer:
          'Jasnym — na ciemnym papierze o czytelności decyduje kontrast. Przed drukiem przygotowujemy wizualizację na tym odcieniu i do produkcji trafia wyłącznie wersja zaakceptowana przez Państwa.',
      },
      {
        question: 'Czy koperta grafitowa to ten sam produkt co czarna?',
        answer:
          'Tak. W rozmowie ten odcień bywa nazywany grafitowym, ale w katalogu, w konfiguratorze i na fakturze występuje jako Czarny. To jeden papier i jedna karta produktu, nie dwa warianty do wyboru.',
      },
      {
        question: 'Czy na czarnej kopercie da się napisać adres ręcznie?',
        answer:
          'Nie polecamy — długopis jest na czarnym papierze nieczytelny. Dane odbiorcy drukujemy w ramach personalizacji: każda koperta z serii dostaje inne imię, nazwisko albo pełny adres, bez dopłaty za zmienny druk.',
      },
    ],
    ogImageSlug: 'koperty-czarne',
    ogImageAlt:
      'Dwie czarne koperty ozdobne DL na ciemnym drewnie, na wierzchniej biały nadruk słowa „Zaproszenie"',
  },

  granatowy: {
    title: 'Granatowe koperty DL z nadrukiem logo',
    description:
      'Granatowe koperty DL 110 × 220 mm, barwione w masie. Logo w bieli, kremie albo srebrze drukujemy od 10 sztuk, a Państwo akceptują wizualizację.',
    phrase: 'granatowe koperty DL',
    phraseShort: 'granatowe koperty',
    eyebrow: 'Kolor · Granatowy',
    h1: 'Granatowe koperty DL 110 × 220 mm',
    lead: 'Granatowa koperta DL jest zrobiona z papieru barwionego w masie — granatowego na wylot, także na zgięciu klapki i na krawędzi po rozcięciu. Logo drukujemy na niej jasnym kolorem: bielą, kremem albo srebrem. Granat czyta się jako kolor instytucjonalny, dlatego zamawiają go kancelarie, uczelnie i instytucje kultury.',
    shotFiles: [
      'granatowa-koperta-dl-nadruk-logo-kancelarii',
      'granatowa-koperta-dl-nadruk-logo-orkiestry',
    ],
    character: {
      heading: 'Czym granat różni się od czerni i od jaśniejszych błękitów',
      paragraphs: [
        'Granat jest ciemny, ale nie neutralny. Ma w sobie błękit, który przy świetle dziennym widać na całej powierzchni koperty, a przy żarówce przygasa niemal do czerni. Czerń wygląda tak samo w każdym oświetleniu — i to jest cała różnica w odbiorze: granat czyta się jako kolor, czerń jako jego brak.',
        'Od Niebieskiego i Błękitnej dzieli go kontrast. Na granacie jasny nadruk zachowuje pełną czytelność, a na średnim błękicie biel zaczyna się z papierem zlewać. Gdy logo ma zostać rozpoznane z odległości wyciągniętej ręki, to rozstrzyga wybór odcienia.',
        'Papier jest barwiony w masie, więc pigment sięga przez całą grubość arkusza. Zagięta klapka i rozcięty bok zostają granatowe, bez jasnego prążka, który na arkuszu barwionym powierzchniowo odsłania się przy każdym cięciu.',
        'W rozmowie ten odcień bywa nazywany navy, marynarskim albo ciemnoniebieskim. W katalogu, w konfiguratorze i na fakturze występuje jako Granatowy — to ten sam papier, nie trzy różne produkty.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na granatowej kopercie',
      paragraphs: [
        'Na granacie pracują trzy kolory nadruku: biel, krem i srebro. Każdy z nich daje na tym papierze pełny kontrast, a wybór między nimi zmienia temperaturę całości — biel wygląda technicznie, krem cieplej, srebro najbardziej oficjalnie.',
        'Logo wielobarwne sprowadzamy przed drukiem do jednej barwy. Ciemne elementy znaku — grafit, brąz, butelkowa zieleń — na granacie przestają być widoczne, więc grafik pokazuje na wizualizacji, jak znak wygląda po przejściu na jeden jasny kolor.',
        'Wizualizację przygotowujemy na tym konkretnym odcieniu i czekamy na Państwa akceptację. Termin realizacji liczymy dopiero od niej, a kolejne wersje po Państwa uwagach są bez dopłaty.',
      ],
    },
    audience: {
      heading: 'Kto zamawia granatowe koperty',
      intro:
        'Granat jest kolorem instytucji. Wybierają go nadawcy, którzy chcą, żeby koperta wyglądała poważnie, ale nie żałobnie.',
      items: [
        {
          name: 'Kancelarie prawne i notarialne',
          text: 'Pisma procesowe, akty i umowy. Granat jest w tej branży kolorem konwencjonalnym, więc koperta nie zwraca na siebie uwagi kosztem treści — a nazwa kancelarii w bieli zostaje widoczna w stosie korespondencji.',
          link: { href: '/koperty-dla-kancelarii', anchor: 'Koperty dla kancelarii' },
        },
        {
          name: 'Instytucje kultury i orkiestry',
          text: 'Zaproszenia na koncert, karnety abonamentowe i pisma do mecenasów. Kadr wyżej pokazuje taki nadruk: jeden znak i nazwa zespołu, bez dodatków.',
          link: {
            href: '/koperty-dla-agencji-eventowych',
            anchor: 'Koperty na zaproszenia firmowe',
          },
        },
        {
          name: 'Uczelnie i szkoły wyższe',
          text: 'Listy gratulacyjne, korespondencja rektoratu i zaproszenia na inaugurację. Granat mieści się w większości identyfikacji akademickich, więc koperta nie kłóci się z papierem firmowym.',
          link: { href: '/koperty-na-certyfikaty', anchor: 'Koperty na certyfikaty' },
        },
        {
          name: 'Korporacje i działy HR',
          text: 'Listy do kandydatów, umowy i pakiety powitalne dla nowych pracowników. Ten sam odcień działa w komunikacji wewnętrznej i zewnętrznej, więc jeden nakład obsługuje oba obiegi.',
        },
        {
          name: 'Biura nieruchomości i doradcy finansowi',
          text: 'Umowy, teczki ofertowe i korespondencja do klienta prywatnego. Granat jest w tych branżach kolorem oczekiwanym — koperta nie wnosi do rozmowy niczego, czego klient by się nie spodziewał.',
          link: { href: '/koperty-dla-nieruchomosci', anchor: 'Koperty dla biur nieruchomości' },
        },
      ],
    },
    caution: {
      heading: 'Kiedy granatowa koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy adres ma być wypisany ręcznie. Na granatowym papierze długopis jest nieczytelny, a cienkopis niewiele lepszy. Przy wysyłce imiennej rozwiązaniem jest personalizacja — dane odbiorcy drukujemy tym samym jasnym kolorem co logo, razem z resztą zamówienia.',
        'Gdy logo jest wielobarwne i nie ma wersji jednobarwnej. Sprowadzenie znaku do jednej jasnej barwy zmienia jego wygląd, a nie każda marka na to pozwala. W takim wypadku podpowiadamy odcień jasny, na którym logo drukuje się w oryginalnych kolorach.',
      ],
    },
    faq: [
      {
        question: 'Czy granatowa koperta jest granatowa także na zgięciu i na krawędzi?',
        answer:
          'Tak. Papier jest barwiony w masie, więc pigment sięga przez całą grubość arkusza — zagięta klapka i rozcięty bok zostają granatowe, bez jasnego prążka pod spodem.',
      },
      {
        question: 'Jakim kolorem drukujecie logo na granatowej kopercie?',
        answer:
          'Jasnym: bielą, kremem albo srebrem. Znak wielobarwny sprowadzamy przed drukiem do jednej barwy i pokazujemy efekt na wizualizacji, zanim zamówienie trafi do produkcji.',
      },
      {
        question: 'Czym granatowa koperta różni się od czarnej?',
        answer:
          'Odcieniem i odbiorem. Granat ma w sobie błękit, więc przy świetle dziennym czyta się jako kolor, a czerń jako jego brak. Kontrast dla jasnego nadruku obie dają porównywalny, a papier w obu wypadkach jest barwiony w masie.',
      },
      {
        question: 'Czy na granatowej kopercie da się wydrukować adres odbiorcy?',
        answer:
          'Tak, to usługa personalizacji: każda koperta z serii dostaje inne dane, wydrukowane tym samym jasnym kolorem co logo. Listę odbiorców przekazują Państwo w arkuszu, którego szablon i walidację opisaliśmy na stronie kopert personalizowanych.',
      },
    ],
    ogImageSlug: 'koperty-granatowe',
    ogImageAlt:
      'Granatowa koperta ozdobna DL z białym nadrukiem logo kancelarii prawnej, na ciemnym drewnianym blacie',
  },

  zloty: {
    title: 'Złote koperty DL z nadrukiem logo',
    description:
      'Złote koperty DL z papieru metalicznego, w cenie odcieni matowych. Ciemne logo jest na nich najczytelniejsze. Wkładkę do 105 × 215 mm mieszczą płasko.',
    phrase: 'złote koperty DL',
    phraseShort: 'złote koperty',
    eyebrow: 'Kolor · Złoty',
    h1: 'Złote koperty DL 110 × 220 mm',
    lead: 'Złota koperta DL jest zrobiona z papieru o metalicznym wykończeniu — powierzchnia odbija światło i zmienia jasność razem z kątem patrzenia. Logo drukujemy na niej kolorem ciemnym, najczęściej czernią, bo jasny znak na złocie przestaje być widoczny. Wykończenie metaliczne nie podnosi ceny: złota koperta kosztuje tyle samo co biała.',
    paperUsp: {
      title: 'Wykończenie metaliczne',
      note: 'Połysk na całej powierzchni arkusza, także na klapce — bez dopłaty',
    },
    shotFiles: ['zlota-koperta-dl-nadruk-logo-studia-tatuazu'],
    character: {
      heading: 'Czym złota koperta różni się od koperty ze złoceniem',
      paragraphs: [
        'Złocenie to osobna technika zdobienia: folię wgrzewa się w papier punktowo, w miejscu znaku. Nasza złota koperta to papier — metaliczne wykończenie obejmuje całą powierzchnię, a nie samo logo. Zapytanie „złote koperty" oznacza raz jedno, raz drugie, więc mówimy wprost, co Państwo dostają.',
        'Złocenia logo nie wykonujemy. Znak na złotej kopercie drukujemy, tak samo jak na każdym innym odcieniu z palety, i jest to jedyna technika, jaką na tym papierze stosujemy.',
        'Połysk zmienia się z kątem patrzenia. Ta sama koperta w świetle padającym z boku jest wyraźnie jaśniejsza niż położona płasko pod lampą — na zdjęciu widać to jako różnicę jasności między klapką a przednią ścianką, choć papier jest jeden.',
      ],
    },
    printing: {
      heading: 'Nadruk logo na złotej kopercie',
      paragraphs: [
        'Na złocie drukujemy kolorem ciemnym. Czerń daje pełny kontrast i tak wygląda kadr niżej: znak i nazwa w jednej barwie, bez cieniowania. Granat, brąz i butelkowa zieleń też się na tym papierze bronią.',
        'Nadruk jasny na złocie odpada. Biel traci kontrast przy pierwszym odbiciu światła, a złoto na złocie znika całkowicie — jeśli znak Państwa marki jest złoty, na wizualizacji pokażemy jego wersję ciemną i dopiero ona idzie do druku.',
        'Wizualizację przygotowuje grafik na tym odcieniu i przesyła ją do akceptacji. Zdjęcie nie odda połysku dokładnie, bo ten zależy od światła w pomieszczeniu — wizualizacja rozstrzyga układ i barwę nadruku, a nie stopień odblasku.',
      ],
    },
    audience: {
      heading: 'Kto zamawia złote koperty',
      intro:
        'Złoto zamawiają nadawcy, dla których koperta jest częścią prezentu, a nie opakowaniem korespondencji.',
      items: [
        {
          name: 'Organizatorzy gal i eventów',
          text: 'Zaproszenia na bal, galę i jubileusz firmy. Złota koperta ustawia rangę wydarzenia, zanim adresat wyjmie z niej kartę.',
          link: {
            href: '/koperty-dla-agencji-eventowych',
            anchor: 'Koperty na zaproszenia firmowe',
          },
        },
        {
          name: 'Studia tatuażu i barbershopy',
          text: 'Vouchery na sesję i karty podarunkowe. Czerń na złocie to zestawienie, które ta branża stosuje na co dzień — kadr wyżej pokazuje taki bon.',
        },
        {
          name: 'Hotele i restauracje',
          text: 'Karty powitalne, bony na kolację i vouchery pobytowe. Koperta wręczana do ręki działa inaczej niż wysyłana pocztą: gość ogląda ją z bliska, w świetle sali.',
          link: { href: '/koperty-dla-hoteli', anchor: 'Koperty firmowe dla hotelu' },
        },
        {
          name: 'Salony kosmetyczne i kliniki medycyny estetycznej',
          text: 'Bony na zabiegi, najczęściej przed świętami i Dniem Matki. Koperta jest tu opakowaniem prezentu i zastępuje pudełko.',
        },
        {
          name: 'Marki premium i sklepy jubilerskie',
          text: 'Bilecik do zamówienia, kod rabatowy, podziękowanie dołączone do paczki. Złoto trzyma poziom opakowania, w którym jedzie.',
        },
        {
          name: 'Wesela i przyjęcia rodzinne',
          text: 'Koperty na pieniądze i podziękowania dla gości. Format DL mieści banknot najwyższego nominału płasko, bez składania.',
          link: { href: '/koperty-na-pieniadze', anchor: 'Koperty na pieniądze' },
        },
      ],
    },
    caution: {
      heading: 'Kiedy złota koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy koperta ma iść pocztą jako korespondencja firmowa. Złoto czyta się jako opakowanie prezentu, więc pismo urzędowe w takiej kopercie wygląda na materiał reklamowy i bywa odkładane bez otwierania.',
        'Gdy adres ma być wypisany ręcznie. Metaliczna powierzchnia nie przyjmuje tuszu równomiernie — długopis zostawia przerywany ślad, a pisak się rozlewa. Dane odbiorcy drukujemy wtedy w ramach personalizacji.',
        'Gdy logo jest złote albo bardzo jasne. Znak w kolorze zbliżonym do papieru znika, a przejście na czerń zmienia identyfikację marki — nie każda firma się na to zgadza.',
      ],
    },
    faq: [
      {
        question: 'Czy złota koperta ma metaliczny połysk na całej powierzchni?',
        answer:
          'Tak. Wykończenie obejmuje cały arkusz, więc połyskuje zarówno przednia ścianka, jak i klapka. Intensywność zależy od kąta, pod jakim pada światło.',
      },
      {
        question: 'Czy złote koperty kosztują więcej niż białe?',
        answer: `Nie. Cena zależy wyłącznie od formatu — wszystkie ${DL_COLORS.length} odcieni kosztuje tyle samo, łącznie z wykończeniami metalicznymi i perłowymi. Dopłata za nadruk i za personalizację również nie zmienia się z kolorem papieru.`,
      },
      {
        question: 'Czym złota koperta różni się od koperty ze złoceniem?',
        answer:
          'Złocenie to folia wgrzewana punktowo w miejscu znaku; złota koperta to papier o metalicznym wykończeniu na całej powierzchni. Złocenia nie wykonujemy — logo na złotej kopercie drukujemy.',
      },
      {
        question: 'Jakim kolorem drukować logo na złotej kopercie?',
        answer:
          'Ciemnym. Czerń daje pełny kontrast, dobrze wychodzą też granat, brąz i butelkowa zieleń. Nadruk jasny i nadruk złoty na tym papierze zanikają.',
      },
    ],
    ogImageSlug: 'koperty-zlote',
    ogImageAlt:
      'Złota koperta ozdobna DL z metalicznym połyskiem i czarnym nadrukiem logo studia tatuażu, na ciemnym blacie',
  },

  ecru: {
    title: 'Beżowe koperty ecru DL z nadrukiem logo',
    description:
      'Beżowe koperty DL w odcieniu ecru, czyli kremowej, złamanej bieli. Przyjmują nadruk w każdym kolorze, a adres da się na nich wypisać długopisem.',
    phrase: 'koperty ecru DL',
    phraseShort: 'koperty ecru',
    eyebrow: 'Kolor · Ecru',
    h1: 'Beżowe koperty ecru DL 110 × 220 mm',
    lead: 'Ecru to w naszym katalogu odcień beżowy — ciepła, złamana biel bez żółtego przebarwienia. Na kopercie ecru czytelny jest nadruk w każdym kolorze, łącznie z logo wielobarwnym, a adres da się wypisać zwykłym długopisem. Papier jest barwiony w masie, więc zgięta klapka i rozcięta krawędź zostają w tym samym odcieniu.',
    shotFiles: [],
    character: {
      heading: 'Czym ecru różni się od bieli i od papieru perłowego',
      paragraphs: [
        'Ecru jest cieplejsze od bieli i spokojniejsze od kremu. Obok koperty białej różnicę widać od razu — biel wygląda przy nim technicznie, jak arkusz wyjęty z ryzy do drukarki. Samo ecru, bez punktu odniesienia, czyta się po prostu jako papier lepszego gatunku.',
        'Od Białej Perłowej dzieli je powierzchnia. Perła odbija światło i zmienia jasność z kątem patrzenia, ecru jest matowe i wygląda tak samo w każdym oświetleniu. Przy zdjęciach do sklepu i przy skanowaniu dokumentów to jest zaleta, a nie brak.',
        'Zapytania trafiają tu pod kilkoma nazwami: koperty beżowe, kremowe, w kolorze kości słoniowej. W katalogu, w konfiguratorze i na fakturze ten papier występuje jako Ecru — to jeden odcień, nie cztery różne produkty.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na kopercie ecru',
      paragraphs: [
        'Na ecru drukujemy w dowolnym kolorze. Znak ciemny ma pełny kontrast, a logo wielobarwne nie wymaga sprowadzania do jednej barwy — to główna praktyczna różnica względem ciemnych odcieni z palety, na których każdy nadruk musi być jasny.',
        'Uwagi wymagają wyłącznie barwy bardzo jasne. Żółć, jasny beż i pastelowy róż zbliżają się na tym papierze do koloru tła i tracą czytelność; grafik pokazuje to na wizualizacji, zanim zamówienie trafi do druku.',
        'Adres na kopercie ecru można wypisać ręcznie. Papier jest matowy i nie odpycha tuszu, więc długopis i cienkopis zostawiają czysty ślad — przy krótkiej liście personalizacja nie jest konieczna, przy długiej jest po prostu szybsza.',
      ],
    },
    audience: {
      heading: 'Kto zamawia koperty ecru',
      intro:
        'Ecru wybierają nadawcy, dla których koperta ma być ciepła i neutralna jednocześnie — widoczna, ale bez deklaracji.',
      items: [
        {
          name: 'Pary młode i organizatorzy wesel',
          text: 'Podziękowania dla gości, koperty na pieniądze i karty do stołów. Format DL mieści banknot płasko, a kartę o wymiarze jednej trzeciej arkusza bez zaginania rogów.',
        },
        {
          name: 'Hotele, pensjonaty i domy gościnne',
          text: 'Karty powitalne zostawiane w pokoju, rachunki i vouchery pobytowe. Ecru pasuje do wnętrz z drewnem i lnem, w których ten segment się urządza.',
          link: { href: '/koperty-dla-hoteli', anchor: 'Koperty firmowe dla hotelu' },
        },
        {
          name: 'Kliniki, gabinety i pracownie zdrowia',
          text: 'Bony na zabiegi i korespondencja do pacjentów. Ciepły odcień łagodzi kontekst medyczny, który biel raczej podkreśla.',
        },
        {
          name: 'Kwiaciarnie i pracownie rękodzieła',
          text: 'Bileciki do bukietów, podziękowania i karty podarunkowe. Na ecru pismo odręczne wygląda tak, jak ma wyglądać — jak odręczne, a nie jak niedodrukowane.',
        },
        {
          name: 'Biura, które nie chcą bieli',
          text: 'Pisma, umowy i oferty. Ten sam obieg dokumentów co na kopercie białej, tylko koperta nie wygląda na wyjętą z ryzy papieru do drukarki.',
          link: { href: '/koperty-dla-biur-rachunkowych', anchor: 'Koperty dla biur rachunkowych' },
        },
      ],
    },
    caution: {
      heading: 'Kiedy koperta ecru nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy nadruk ma być jasny albo pastelowy. Barwy zbliżone do koloru papieru tracą na ecru kontrast — jeśli identyfikacja marki stoi na pastelach, lepiej sięgnąć po odcień ciemny i drukować w kontrze.',
        'Gdy koperta ma dopełniać materiały drukowane na papierze śnieżnobiałym. Ecru położone obok czystej bieli wygląda na przybrudzone, choć samo w sobie takie nie jest — złe wrażenie robi wtedy zestawienie, a nie odcień.',
      ],
    },
    faq: [
      {
        question: 'Czy ecru to to samo co beżowy?',
        answer:
          'Tak. Ecru jest naszą nazwą katalogową odcienia beżowego — ciepłej, złamanej bieli. Pod tym samym kolorem klienci szukają też kopert kremowych i w kolorze kości słoniowej.',
      },
      {
        question: 'Czy na kopercie ecru można wypisać adres ręcznie?',
        answer:
          'Tak. Papier jest matowy i przyjmuje długopis oraz cienkopis, więc przy krótkiej liście nie trzeba zamawiać personalizacji. Przy długiej nadruk danych odbiorcy jest po prostu szybszy i równiejszy.',
      },
      {
        question: 'Czym koperta ecru różni się od białej?',
        answer:
          'Temperaturą odcienia. Ecru jest ciepłą, złamaną bielą, więc obok papieru śnieżnobiałego wygląda wyraźnie cieplej. Format, gramatura i dostępny nadruk są w obu wypadkach takie same.',
      },
      {
        question: 'Jakim kolorem drukujecie logo na kopercie ecru?',
        answer:
          'Dowolnym, łącznie z logo wielobarwnym — ecru nie wymusza sprowadzania znaku do jednej barwy. Ostrożności wymagają wyłącznie barwy bardzo jasne, które zbliżają się do koloru papieru.',
      },
    ],
    ogImageSlug: 'koperty-ecru',
    ogImageAlt:
      'Zbliżenie na kopertę ozdobną DL w odcieniu ecru — przednia ścianka z klapką, na jasnym tle',
  },

  bialy: {
    title: 'Białe koperty DL z nadrukiem logo',
    description:
      'Białe koperty DL bez okienka i bez szarego poddruku. Cały front zostaje pod logo w pełnym kolorze, adres albo pismo odręczne. Zamówienie od 10 sztuk.',
    phrase: 'białe koperty DL',
    phraseShort: 'białe koperty',
    eyebrow: 'Kolor · Biały',
    h1: 'Białe koperty DL 110 × 220 mm',
    lead: 'Biała koperta DL w wersji ozdobnej jest zrobiona z gładkiego, jednolitego papieru bez okienka adresowego — przednia ścianka zostaje pełną płaszczyzną. Daje maksymalny kontrast dla każdego koloru nadruku, od czerni po pastele, łącznie z logo wielobarwnym. Adres można na niej wypisać zwykłym długopisem albo piórem.',
    paperUsp: {
      title: 'Bez okienka adresowego',
      note: 'Przednia ścianka jest pełną płaszczyzną papieru, a nie ramką wokół folii',
    },
    shotFiles: [],
    character: {
      heading: 'Czym biała koperta ozdobna różni się od standardowej koperty biurowej',
      paragraphs: [
        'Standardowa koperta pocztowa jest cieńsza, ma okienko foliowe i wzór maskujący nadrukowany w środku. Biała koperta ozdobna DL to papier grubszy i jednolity: przednia ścianka nie ma okienka, a klapka biegnie wzdłuż dłuższego boku.',
        'Od Białej Perłowej odróżnia ją całkowicie matowa powierzchnia. Nie odbija światła i nie zmienia odcienia pod kątem, dzięki czemu dokumenty czyta się bez odblasków, a skanowanie i fotografowanie przesyłki nie tworzy jasnych plam.',
        'Czysta biel stanowi najbardziej neutralne tło w poligrafii. W zestawieniu z kolorowym papierem firmowym lub kartą okolicznościową nie narzuca własnej tonacji i pozwala wybrzmieć zawartości.',
      ],
    },
    printing: {
      heading: 'Nadruk logo firmowego i adresowanie na białej kopercie',
      paragraphs: [
        'Biały papier przyjmuje każdy kolor nadruku bez zniekształceń barwnych. Kolorowe logotypy, drobne detale graficzne oraz wielobarwne herby drukujemy bezpośrednio w oryginalnych barwach marki, bez konieczności upraszczania znaku do jednej barwy.',
        'Na białej kopercie można bez przeszkód pisać odręcznie. Papier nie ma powłoki śliskiej, więc tusz z długopisu, pióra czy cienkopisu schnie natychmiast i nie rozmazuje się przy dotknięciu.',
        'Przed uruchomieniem druku przesyłamy cyfrową wizualizację z naniesionym projektem. Produkcja rusza dopiero po Państwa jednoznacznej akceptacji pliku.',
      ],
    },
    audience: {
      heading: 'Kto zamawia białe koperty ozdobne',
      intro:
        'Biel wybierają instytucje i firmy stawiające na klasyczną estetykę, oficjalny obieg dokumentów lub pełne odwzorowanie kolorystyki własnego znaku.',
      items: [
        {
          name: 'Kancelarie prawne i notariusze',
          text: 'Korespondencja urzędowa, odpisy aktów i pisma przewodnie. Biel jest tu konwencją, więc koperta nie zwraca na siebie uwagi kosztem treści, którą niesie.',
        },
        {
          name: 'Biura rachunkowe i audytorskie',
          text: 'Sprawozdania finansowe, deklaracje i raporty roczne dla zarządów. Format DL mieści arkusz A4 złożony na trzy, a brak okienka zapewnia pełną dyskrecję korespondencji.',
          link: { href: '/koperty-dla-biur-rachunkowych', anchor: 'Koperty dla biur rachunkowych' },
        },
        {
          name: 'Firmy szkoleniowe i uczelnie',
          text: 'Certyfikaty ukończenia kursów, zaświadczenia i listy gratulacyjne. Na białym tle wielobarwne herby i logotypy patronów drukujemy w oryginalnych barwach, bez sprowadzania znaku do jednej.',
          link: { href: '/koperty-na-certyfikaty', anchor: 'Koperty na certyfikaty' },
        },
        {
          name: 'Agencje marketingowe i PR',
          text: 'Wysyłki prasowe, zaproszenia z wielokolorowym brandingiem i karty powitalne. Biel pozwala na precyzyjne odwzorowanie kolorów Pantone i pełnej palety CMYK.',
        },
        {
          name: 'Gabinety lekarskie i kliniki',
          text: 'Wyniki badań, zalecenia lekarskie i oficjalne zaświadczenia. Biel kojarzy się z czystością, a tekst w każdym kolorze jest na niej czytelny.',
          link: { href: '/koperty-dla-klinik', anchor: 'Koperty na vouchery dla kliniki' },
        },
      ],
    },
    caution: {
      heading: 'Kiedy biała koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy przesyłka ma wyraźnie wyróżnić się w stosie poczty przychodzącej na biurko odbiorcy. Standardowa biel może zlać się ze zwykłą korespondencją pocztową — wtedy lepszy efekt daje odcień kontrastowy, jak Granatowy, Matcha czy Złoty.',
        'Gdy identyfikacja wizualna marki opiera się na ciepłych, naturalnych odcieniach ziemi i drewna. W takim zestawieniu chłodna biel bywa zbyt surowa i warto rozważyć ciepły odcień Ecru lub papier Eko.',
      ],
    },
    faq: [
      {
        question: 'Czy biała koperta DL ma okienko adresowe?',
        answer:
          'Nie. Przednia ścianka jest pełną płaszczyzną papieru, więc nadruk i dane odbiorcy rozkładamy na całej jej powierzchni. Koperta pocztowa oddaje część tego pola na foliowe okno i na ramkę wokół niego.',
      },
      {
        question: 'Czym biała koperta ozdobna różni się od Białej Perłowej?',
        answer:
          'Powierzchnią. Biała koperta jest matowa i wygląda tak samo w każdym oświetleniu, a Biała Perłowa ma poświatę, która zmienia jasność razem z kątem padania światła.',
      },
      {
        question: 'Czy na białej kopercie można wydrukować wielokolorowe logo?',
        answer:
          'Tak. Białe podłoże pozwala na druk w pełnym kolorze bez przekłamywania odcieni znaku. Na ciemnych papierach zalecamy nadruk jednobarwny, natomiast na bieli drukujemy pełną paletę barw.',
      },
      {
        question: 'Czy na białej kopercie można wypisać adres ręcznie?',
        answer:
          'Tak. Papier jest matowy i nie ma śliskiej powłoki, więc tusz długopisu, pióra wiecznego i pisaka schnie od razu i nie rozmazuje się pod palcem.',
      },
    ],
    ogImageSlug: 'koperty-biale',
    ogImageAlt:
      'Dwie białe koperty ozdobne DL bez nadruku — przednia od strony klapki, druga ustawiona płasko za nią',
  },

  matcha: {
    title: 'Koperty matcha DL z nadrukiem logo',
    description:
      'Koperty matcha to pastelowa, szałwiowa zieleń na papierze 120 g/m². Dobrze widać na nich ciemne logo i białe napisy na zaproszeniach oraz bonach.',
    phrase: 'koperty matcha DL',
    phraseShort: 'koperty matcha',
    eyebrow: 'Kolor · Matcha',
    h1: 'Koperty matcha DL 110 × 220 mm',
    lead: 'Koperta DL w kolorze Matcha to pastelowa, szałwiowa zieleń wykonana z papieru barwionego w masie. Kolor jest jednolity w całym przekroju arkusza, także na zagięciach klapki i na rozciętych krawędziach. Na tym tle czytają się zarówno nadruki ciemne — butelkowa zieleń, grafit i czerń — jak i biel przy napisach okolicznościowych.',
    paperUsp: {
      /* Tytuł nie powtarza gramatury: sąsiedni kafelek paska faktów pokazuje ją
         z `catalog.ts`, więc dwa razy z rzędu stała ta sama liczba. */
      title: 'Grubszy arkusz',
      note: 'Papier sztywniejszy od podstawowej palety, barwiony w masie na całej grubości',
    },
    shotFiles: [
      'matcha-koperta-dl-nadruk-podziekowania',
      'matcha-koperta-dl-nadruk-wyrazy-uznania',
    ],
    character: {
      heading: 'Charakter odcienia Matcha — pastelowa zieleń szałwiowa',
      paragraphs: [
        'Matcha to zgaszona, naturalna zieleń o pastelowym, szałwiowym tonie. W odróżnieniu od jaskrawych zieleni biurowych prezentuje się spokojnie i nowocześnie, budząc bezpośrednie skojarzenia z naturą, roślinnością i estetyką organiczną.',
        'Arkusz jest wyraźnie sztywniejszy od podstawowej palety, więc koperta trzyma kształt w przesyłce zbiorczej i nie faluje w dłoni. Papier jest barwiony w masie, więc po złożeniu klapki oraz na rozciętych krawędziach nie pojawiają się białe przebarwienia.',
        'W zapytaniach klientów ten kolor bywa określany jako szałwiowy, pistacjowy, oliwkowy lub jasnozielony zgaszony. W naszym katalogu i konfiguratorze figuruje pod nazwą Matcha — to jeden, unikalny odcień papieru.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i personalizacja na kopercie matcha',
      paragraphs: [
        'Na odcieniu Matcha doskonale prezentują się ciemne nadruki: głęboka butelkowa zieleń, czerń, ciemny grafit oraz czekoladowy brąz. Taki zestaw tworzy subtelny, organiczny kontrast czytelny z dużej odległości.',
        'Równie efektownie wygląda nadruk biały lub kremowy, zwłaszcza przy krojach odręcznych i dedykacjach okolicznościowych — kadr z białym nadrukiem prezentujemy w galerii poniżej.',
        'Wizualizację przygotowujemy bezpłatnie na dokładnym tle koloru Matcha, dzięki czemu przed rozpoczęciem druku widzą Państwo rzeczywisty kontrast i układ elementów na kopercie.',
      ],
    },
    audience: {
      heading: 'Kto zamawia koperty w odcieniu Matcha',
      intro:
        'Kolor Matcha jest chętnie wybierany przez marki promujące zrównoważony rozwój, branżę beauty oraz organizatorów uroczystości w stylu botanicznym.',
      items: [
        {
          name: 'Marki ekologiczne i kosmetyki naturalne',
          text: 'Podziękowania za zakupy, karty ze składem produktów i certyfikaty autentyczności. Szałwiowa zieleń naturalnie współgra z filozofią eko i minimalistycznym brandingiem.',
          link: { href: '/koperty-na-certyfikaty', anchor: 'Koperty na certyfikaty' },
        },
        {
          name: 'Salony wellness, SPA i gabinety masażu',
          text: 'Bony podarunkowe i zaproszenia na zabiegi relaksacyjne. Spokojny, pastelowy odcień wprowadza klienta w atmosferę wyciszenia i pielęgnacji.',
        },
        {
          name: 'Kawiarnie, cukiernie i pracownie rzemieślnicze',
          text: 'Karty podarunkowe, vouchery na warsztaty kulinarne i bileciki degustacyjne. Format DL idealnie mieści bon podłużny lub zaproszenie na event.',
        },
        {
          name: 'Pracownie florystyczne i dekoratorzy',
          text: 'Bileciki do bukietów, podziękowania dla klientów oraz zaproszenia na warsztaty florystyczne. Odcień Matcha harmonizuje z zielenią roślin i naturalnym papierem.',
        },
        {
          name: 'Przyjęcia i śluby w stylu boho lub greenery',
          text: 'Koperty na podziękowania dla gości, karty menu i wkładki informacyjne. Zgaszona zieleń stanowi wiodący motyw przyjęć ogrodowych i rustykalnych.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy odcień Matcha nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo firmy zawiera bardzo jasne, pastelowe żółcie lub jasne szarości. Elementy o niskim kontraście mogą zlewać się z zielonym tłem — w takiej sytuacji rekomendujemy zastosowanie ciemniejszej wersji znaku.',
        'Gdy identyfikacja marki wymaga ściśle zdefiniowanego, chłodnego błękitu korporacyjnego. Zieleń Matcha ma ciepły, organiczny charakter, który może gryźć się z rygorystycznym błękitnym manualem identyfikacji.',
      ],
    },
    faq: [
      {
        question: 'Czy kolor Matcha to to samo co zieleń szałwiowa lub pistacjowa?',
        answer:
          'Tak. Matcha to nasza katalogowa nazwa dla pastelowej, zgaszonej zieleni szałwiowej. Klienci poszukujący kopert pistacjowych lub oliwkowych wybierają właśnie ten odcień.',
      },
      {
        question: 'Czy papier w kolorze Matcha jest barwiony w masie?',
        answer:
          'Tak. Pigment znajduje się w całej strukturze arkusza, dzięki czemu zgięcia klapki i krawędzie boczne zachowują jednolity, zielony kolor.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej wygląda na kopertach Matcha?',
        answer:
          'Najlepszy kontrast daje nadruk w kolorze butelkowej zieleni, grafitowym lub czarnym. Bardzo elegancko prezentuje się także nadruk biały, szczególnie przy napisach okolicznościowych.',
      },
      {
        question: 'Czym Matcha różni się od Zielonego i Butelkowej Zieleni?',
        answer:
          'Nasyceniem, a w praktyce doborem nadruku. Matcha jest pastelowa i zgaszona, Zielony wyraźnie jaśniejszy, a Butelkowa Zieleń na tyle ciemna, że przyjmuje wyłącznie nadruk jasny. Na Matchy pracuje i ciemny, i jasny.',
      },
    ],
    ogImageSlug: 'koperty-matcha',
    ogImageAlt:
      'Dwie koperty DL w kolorze Matcha z ciemnozielonym nadrukiem słowa „Dziękujemy” na drewnianym blacie',
  },

  'blekit-lupkowy': {
    title: 'Koperty błękit łupkowy DL z nadrukiem logo',
    description:
      'Koperty DL w stalowym, przygaszonym błękicie, w konfiguratorze jako Jeansowy. Papier 120 g/m², czytelny nadruk biały, srebrny i czarny, od 10 sztuk.',
    phrase: 'koperty DL w kolorze błękitu łupkowego',
    phraseShort: 'koperty w kolorze błękitu łupkowego',
    eyebrow: 'Kolor · Błękit Łupkowy',
    h1: 'Koperty błękit łupkowy DL 110 × 220 mm',
    lead: 'Koperta DL w kolorze błękitu łupkowego to zgaszony, stalowy błękit z papieru barwionego w masie. W katalogu, w konfiguratorze i na fakturze ten odcień występuje pod nazwą Jeansowy. Jest wyraźnie jaśniejszy od granatu i spokojniejszy od pastelowego błękitu, a jako podłoże przyjmuje zarówno nadruk biały i srebrny, jak i grafitowy oraz czarny.',
    paperUsp: {
      title: 'Sztywny papier',
      note: 'Arkusz grubszy od podstawowej palety — stalowy błękit na całym przekroju',
    },
    shotFiles: ['blekit-lupkowy-koperta-dl-nadruk-na-chrzest'],
    character: {
      heading: 'Czym błękit łupkowy różni się od granatu i jasnego błękitu',
      paragraphs: [
        'Błękit łupkowy, nazwany w naszym katalogu Jeansowym, to odcień pośredni o stalowo-szarym zabarwieniu. Jest znacznie jaśniejszy od ciemnego granatu, ale bardziej stonowany i dostojny niż klasyczna, pastelowa błękitna koperta.',
        'Papier jest barwiony w masie, a arkusz wyraźnie grubszy od podstawowej palety. Sztywność czuć w dłoni przy wyjmowaniu koperty z paczki, a pigment sięgający przez cały przekrój sprawia, że krawędzie po rozcięciu i zagięcia klapki zachowują jednolity, szaroniebieski ton.',
        'W zapytaniach użytkowników odcień ten występuje jako błękit łupkowy, stalowy błękit, jeansowy, gołębi błękit lub slate blue. W konfiguratorze i na fakturze oznaczony jest jako Jeansowy — to dokładnie ten sam papier.',
      ],
    },
    printing: {
      heading: 'Nadruk logo firmowego i personalizacja na błękicie łupkowym',
      paragraphs: [
        'Na stalowoniebieskim tle świetnie pracują dwa kierunki kolorystyczne: kontrastowy nadruk biały (oraz srebrny) lub klasyczny nadruk czarny i grafitowy. Oba warianty zapewniają nienaganną czytelność tekstu i znaków graficznych.',
        'Biały nadruk nadaje przesyłce lekkości i świeżości — doskonale sprawdza się przy zaproszeniach okolicznościowych i voucherach, co prezentuje kadr w galerii poniżej.',
        'Ciemny nadruk podkreśla formalny, techniczny profil korespondencji, chętnie wybierany przez biura inżynieryjne, pracownie architektoniczne i firmy konsultingowe.',
      ],
    },
    audience: {
      heading: 'Kto zamawia koperty w kolorze błękitu łupkowego',
      intro:
        'Zgaszony błękit łupkowy wybierają nadawcy szukający koloru eleganckiego, nowoczesnego i neutralnego biznesowo.',
      items: [
        {
          name: 'Biura architektoniczne i projektowe',
          text: 'Oferty koncepcyjne, umowy projektowe i dokumentacja dla inwestorów. Stalowy odcień nawiązuje do rysunku technicznego i nowoczesnych materiałów konstrukcyjnych.',
        },
        {
          name: 'Hotele, resorty i apartamenty nadmorskie',
          text: 'Vouchery pobytowe, karty powitalne i materiały informacyjne dla gości. Kolor harmonizuje z motywami marynistycznymi bez popadania w dosłowność.',
          link: { href: '/koperty-dla-hoteli', anchor: 'Koperty firmowe dla hotelu' },
        },
        {
          name: 'Agencje doradcze i firmy technologiczne',
          text: 'Korespondencja z kluczowymi klientami, raporty analityczne i zaproszenia na konferencje branżowe. Stonowany błękit buduje zaufanie i poczucie stabilności.',
        },
        {
          name: 'Uroczystości rodzinne i jubileusze',
          text: 'Zaproszenia na chrzest, komunię czy rocznice. Zdjęcie wyżej pokazuje przykładowy biały nadruk okolicznościowy na jasnych deskach.',
        },
        {
          name: 'Kliniki medyczne i stomatologia estetyczna',
          text: 'Bony na zabiegi i pakiety powitalne. Błękit łupkowy pasuje do gabinetów, które unikają szpitalnej bieli.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy błękit łupkowy nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo marki jest utrzymane w średnich odcieniach błękitu lub szarości. Znaki o tonacji zbliżonej do koloru podłoża stracą kontrast — w takim wypadku grafik na wizualizacji zaproponuje wersję białą lub czarną.',
        'Gdy przesyłka ma mieć charakter ciepły, rustykalny lub eko. W takich projektach lepiej sprawdzają się odcienie ziemiste: Taupe, Eko lub Matcha.',
      ],
    },
    faq: [
      {
        question: 'Czy błękit łupkowy i jeansowy to ten sam kolor koperty?',
        answer:
          'Tak. Jeansowy to nasza oficjalna nazwa katalogowa odcienia błękitu łupkowego (slate blue / stalowoniebieski). Na stronie, w konfiguratorze i na fakturze to ten sam produkt.',
      },
      {
        question: 'Czym błękit łupkowy różni się od koperty granatowej?',
        answer:
          'Jasnością i wydźwiękiem. Granat jest ciemny i czyta się jako kolor urzędowy, a błękit łupkowy pozostaje wyraźnie jaśniejszy i bardziej stalowy. Granat wymaga nadruku jasnego, na błękicie łupkowym sprawdza się także czerń i grafit.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej sprawdza się na błękicie łupkowym?',
        answer:
          'Zarówno nadruk biały (dający świeży, wyrazisty kontrast), jak i czarny lub grafitowy (o charakterze formalnym) gwarantują doskonałą czytelność na tym papierze.',
      },
      {
        question: 'Czy na kopercie w kolorze błękitu łupkowego można zamówić adresowanie imienne?',
        answer:
          'Tak. W ramach usługi personalizacji na każdej kopercie drukujemy inne dane odbiorcy białym lub ciemnym kolorem, zgodnie z przekazanym arkuszem.',
      },
    ],
    ogImageSlug: 'koperty-blekit-lupkowy',
    ogImageAlt:
      'Trzy koperty DL w kolorze błękitu łupkowego ułożone jedna na drugiej, matowy stalowy papier na jasnych deskach',
  },

  taupe: {
    title: 'Koperty taupe DL z nadrukiem logo',
    description:
      'Koperty taupe, czyli szarobrązowe, z najgrubszego papieru w ofercie: 140 g/m². Do teczek ofertowych, voucherów i pism, z białym albo czarnym logo.',
    phrase: 'koperty taupe DL',
    phraseShort: 'koperty taupe',
    eyebrow: 'Kolor · Taupe',
    h1: 'Koperty taupe DL 110 × 220 mm',
    lead: 'Koperta DL w odcieniu taupe to szarobrązowy, ciepły i ziemisty kolor wykonany z najgrubszego papieru w ofercie o gramaturze 140 g/m². W katalogu i konfiguratorze występuje pod nazwą Szarobrązowy. Papier jest barwiony w masie, więc krawędzie i zagięcia klapki zachowują jednolity ton. Przyjmuje zarówno kontrastowy nadruk biały, jak i elegancką czerń.',
    paperUsp: {
      title: 'Najgrubszy papier w katalogu',
      note: 'Sztywność wyczuwalna w dłoni przy wyjmowaniu koperty, barwienie w masie',
    },
    shotFiles: ['taupe-koperta-dl-nadruk-logo-salonu-spa'],
    character: {
      heading: 'Czym odcień taupe różni się od szarości i klasycznego brązu',
      paragraphs: [
        'Taupe to zbalansowany odcień łączący chłodną szarość z ciepłym brązem i beżem. W odróżnieniu od surowego grafitu ma organiczny, naturalny ton, a w porównaniu z ciemnym brązem pozostaje lekki i neutralny. W świetle dziennym ujawnia ciepłe, ziemiste nuty, które przy sztucznym oświetleniu nabierają głębszego, eleganckiego wyrazu.',
        'Papier o gramaturze 140 g/m² to najgrubszy arkusz w całym naszym katalogu. Koperta jest przez to wyraźnie sztywniejsza od pozostałych i trudniej ją zagnieść w teczce albo w torebce. Papier jest barwiony w masie — pigment sięga w głąb struktury, więc zagięcia klapki oraz rozcięte krawędzie nie odsłaniają jasnego rdzenia.',
        'W zapytaniach klientów odcień ten bywa nazywany taupe, szarobrązowym, ciemnym beżem, greige lub ciepłym szarym. W naszym konfiguratorze, katalogu i na fakturze występuje pod nazwą Szarobrązowy — to dokładnie ten sam odcień papieru.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na kopercie taupe',
      paragraphs: [
        'Na szarobrązowym tle znakomicie pracują dwa kierunki kolorystyczne: świeży nadruk biały lub kremowy oraz głęboka czerń, ciemny grafit i czekoladowy brąz. Zastosowanie bieli nadaje projektowi lekkości, co widać na kadrze z logo salonu SPA poniżej.',
        'Ciemny nadruk daje kopercie formalny, minimalistyczny wygląd. Pasuje do pism kancelarii i do dokumentów, które agencja nieruchomości wręcza przy podpisaniu umowy.',
        'Wizualizację przygotowujemy bezpłatnie na rzeczywistym tle odcienia taupe przed uruchomieniem maszyn. Produkcja rusza dopiero po jednoznacznej akceptacji projektu przez Państwa.',
      ],
    },
    audience: {
      heading: 'Kto zamawia koperty w odcieniu taupe',
      intro:
        'Taupe wybierają nadawcy, którym zależy na najgrubszym papierze z palety i na kolorze spokojniejszym od czerni.',
      items: [
        {
          name: 'Kancelarie prawne i doradcy podatkowi',
          text: 'Umowy, opinie prawne i pisma zarządcze. Gramatura 140 g/m² daje poczucie solidności i bezpieczeństwa ważnych dokumentów.',
          link: { href: '/koperty-dla-kancelarii', anchor: 'Koperty dla kancelarii' },
        },
        {
          name: 'Agencje nieruchomości premium i deweloperzy',
          text: 'Prezentacje inwestycji, akty notarialne i vouchery dla nabywców. Ziemisty odcień pasuje do materiałów pokazujących drewno, beton i kamień.',
          link: { href: '/koperty-dla-nieruchomosci', anchor: 'Koperty dla biur nieruchomości' },
        },
        {
          name: 'Salony SPA, kliniki beauty i medycyna estetyczna',
          text: 'Karty podarunkowe i zaproszenia na zabiegi. Zdjęcie wyżej pokazuje przykładowy biały nadruk logo salonu wellness.',
          link: { href: '/koperty-dla-salonow-spa', anchor: 'Koperty na bony podarunkowe' },
        },
        {
          name: 'Studia architektury i projektowania wnętrz',
          text: 'Oferty projektowe, próbki materiałowe i korespondencja do klientów indywidualnych. Odcień greige to standard współczesnego designu.',
        },
        {
          name: 'Marki modowe i biżuteria autorska',
          text: 'Bileciki z podziękowaniem za zakup i certyfikaty autentyczności dołączane do paczek z zamówieniem.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy odcień taupe nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo marki zawiera średnie, zgaszone odcienie brązu lub szarości o niskim kontraście względem podłoża. W takiej sytuacji nasz grafik na wizualizacji zaproponuje wersję w bieli lub głębokiej czerni.',
        'Gdy przesyłka wymaga ekspresyjnych, jaskrawych kolorów neonowych. Naturalna, ziemista tonacja taupe najlepiej prezentuje się z kolorami stonowanymi lub w zdecydowanym kontraście.',
      ],
    },
    faq: [
      {
        question: 'Czy koperta taupe i szarobrązowa to ten sam produkt?',
        answer:
          'Tak. Szarobrązowy to oficjalna nazwa katalogowa odcienia taupe (greige / ciepły szary). W konfiguratorze, w katalogu i na fakturze jest to dokładnie ten sam papier.',
      },
      {
        question: 'Czym wyróżnia się gramatura 140 g/m² w kopercie taupe?',
        answer:
          'To najgrubszy papier w całej naszej ofercie. Koperta jest wyraźnie sztywniejsza w dłoni od pozostałych odcieni z palety i nie faluje w przesyłce zbiorczej.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej wygląda na kopercie taupe?',
        answer:
          'Najwyższy kontrast i elegancję daje nadruk biały lub kremowy (dający świeży efekt) oraz głęboka czerń i ciemny brąz (do oficjalnej korespondencji biznesowej).',
      },
      {
        question: 'Czy na kopertach taupe można zamówić personalizację imienną?',
        answer:
          'Tak. W ramach usługi personalizacji na każdej kopercie drukujemy inne dane odbiorcy lub pełny adres pocztowy, wybranym jasnym lub ciemnym kolorem.',
      },
    ],
    ogImageSlug: 'koperty-taupe',
    ogImageAlt:
      'Koperta DL w odcieniu taupe z białym nadrukiem logo salonu SPA, na jasnym drewnianym blacie',
  },

  szara: {
    title: 'Szare koperty DL z nadrukiem logo',
    description:
      'Szare koperty DL w neutralnym, popielatym odcieniu. Czytelny jest na nich nadruk czarny i biały, a dane odbiorcy można też wypisać zwykłym długopisem.',
    phrase: 'szare koperty DL',
    phraseShort: 'szare koperty',
    eyebrow: 'Kolor · Szary',
    h1: 'Szare koperty DL 110 × 220 mm',
    lead: 'Szara koperta DL jest zrobiona z neutralnego, popielatego papieru barwionego w masie — jednolicie szarego na całej grubości, także na zagięciu klapki i krawędziach. Przyjmuje nadruk ciemny, kontrastową biel oraz pismo odręczne, więc jest stonowaną alternatywą dla bieli tam, gdzie koperta ma wyglądać nowocześnie, a nie biurowo.',
    shotFiles: [],
    character: {
      heading: 'Czym szary papier barwiony w masie różni się od bieli i odcienia taupe',
      paragraphs: [
        'Szary to odcień neutralny i architektoniczny. W zestawieniu z czystą bielą wygląda spokojniej i nowocześniej, nie budząc skojarzeń z masowym papierem biurowym. W odróżnieniu od Taupe nie zawiera nut brązu ani beżu, pozostając chłodnym, minimalistycznym tłem dla korespondencji.',
        'Papier jest barwiony w masie: pigment sięga w głąb struktury arkusza, więc zagięcie klapki i rozcięty bok zachowują jednolity popielaty odcień, bez jasnego rdzenia widocznego na papierach barwionych powierzchniowo.',
        'W rozmowach i zapytaniach odcień ten bywa nazywany popielatym, jasnoszarym lub jasnografitowym. W katalogu, konfiguratorze i na fakturze występuje pod nazwą Szara — to ten sam papier i jedna karta produktu.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i pisanie odręczne na szarej kopercie',
      paragraphs: [
        'Na szarym papierze doskonale prezentują się dwa kierunki: głęboka czerń i ciemny grafit (nadające korespondencji oficjalny, techniczny profil) oraz czysta biel (tworząca nowoczesny, subtelny kontrast na zaproszeniach i voucherach).',
        'Można na niej bez przeszkód pisać odręcznie. Matowa powierzchnia chłonie tusz długopisu, pióra wiecznego oraz cienkopisu bez rozmazywania, co pozwala na ręczne wypisanie dedykacji przy mniejszych nakładach.',
        'Przed drukiem grafik przygotowuje bezpłatną cyfrową wizualizację na tle odcienia Szarego. Zamówienie trafia do produkcji dopiero po Państwa jednoznacznej akceptacji projektu.',
      ],
    },
    audience: {
      heading: 'Kto zamawia szare koperty',
      intro:
        'Szarość wybierają marki i instytucje poszukujące nowoczesnego minimalizmu, powagi oraz eleganckiej alternatywy dla standardowej bieli.',
      items: [
        {
          name: 'Pracownie architektoniczne i biura sprzedaży inwestycji',
          text: 'Koncepcje architektoniczne, umowy i dokumentacja dla inwestorów, a po stronie dewelopera — komplet wręczany nabywcy przy odbiorze lokalu. Popielaty odcień nawiązuje do estetyki betonu, stali i rysunku technicznego.',
          link: { href: '/koperty-dla-nieruchomosci', anchor: 'Koperty dla biur nieruchomości' },
        },
        {
          name: 'Firmy technologiczne i startupy',
          text: 'Pakiety powitalne dla pracowników, zaproszenia na prezentacje produktowe i korespondencja B2B. Chłodny szary podkreśla nowoczesny profil marki.',
        },
        {
          name: 'Kancelarie prawne i doradcy biznesowi',
          text: 'Opinie prawne, memoranda i raporty zarządcze. Szara koperta wyróżnia się w stosie poczty, zachowując pełną dyskrecję i oficjalną powagę.',
        },
        {
          name: 'Studia wzornictwa i salony meblowe',
          text: 'Katalogi miniaturowe, próbki materiałów i zaproszenia na targi designu. Neutralne tło nie narzuca tonacji prezentowanym projektom.',
        },
        {
          name: 'Agencje brandingowe i kreatywne',
          text: 'Korespondencja z kluczowymi klientami i karty podarunkowe. Szary kolor doskonale komponuje się z minimalistyczną typografią.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy szara koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo marki zawiera średnie szarości o jasności zbliżonej do koloru papieru. Elementy o niskim kontraście mogą zlewać się z tłem — w takim wypadku grafik na wizualizacji zaproponuje wersję czarną lub białą.',
        'Gdy przesyłka wymaga ciepłej, organicznej stylistyki w klimacie boho lub vintage. W takich projektach znacznie lepiej sprawdza się ciepły odcień Ecru, Taupe lub papier Eko.',
      ],
    },
    faq: [
      {
        question: 'Czy szara koperta jest jednolicie szara także na zgięciu i krawędzi?',
        answer:
          'Tak. Pigment wchodzi w masę papieru na etapie produkcji arkusza, a nie w powłokę nałożoną na wierzch. Zagięta klapka i rozcięty bok zachowują ten sam popielaty odcień, bez jasnych prążków na krawędzi.',
      },
      {
        question: 'Czym szara koperta różni się od odcienia Taupe (Szarobrązowego)?',
        answer:
          'Temperaturą barwy. Szary to czysty, neutralny popiel bez domieszek, natomiast Taupe łączy szarość z ciepłym brązem i beżem oraz ma wyższą gramaturę (140 g/m² wobec 115 g/m²).',
      },
      {
        question: 'Jaki kolor nadruku najlepiej wygląda na szarej kopercie?',
        answer:
          'Najwyższy kontrast zapewnia głęboka czerń, ciemny grafit oraz czysta biel. Dobrze prezentują się także nasycone kolory firmowe, takie jak granat czy butelkowa zieleń.',
      },
      {
        question: 'Czy na szarej kopercie można wypisać adres ręcznie?',
        answer:
          'Tak. Papier jest całkowicie matowy i naturalnie chłonie tusz z pióra, długopisu oraz cienkopisu, nie powodując rozmazywania.',
      },
    ],
    ogImageSlug: 'koperty-szare',
    ogImageAlt:
      'Szara koperta ozdobna DL z papieru barwionego w masie bez okienka adresowego',
  },

  niebieski: {
    title: 'Niebieskie koperty DL z nadrukiem logo',
    description:
      'Niebieskie koperty DL w nasyconym, chabrowym odcieniu, barwione w masie. Najlepiej wyglądają z jasnym logo i z imieniem odbiorcy z Państwa listy.',
    phrase: 'niebieskie koperty DL',
    phraseShort: 'niebieskie koperty',
    eyebrow: 'Kolor · Niebieski',
    h1: 'Niebieskie koperty DL 110 × 220 mm',
    lead: 'Niebieska koperta DL jest wykonana z papieru barwionego w masie o nasyconym, klasycznym odcieniu chabrowo-kobaltowym. Barwienie w masie zapewnia jednolity kolor na zgięciu klapki i krawędziach. Jako ciemny odcień najlepiej prezentuje się z jasnym nadrukiem logo — bielą, srebrem i kremem — oraz z personalizacją imienną.',
    shotFiles: ['niebieska-koperta-dl-personalizacja-odreczna'],
    character: {
      heading: 'Czym odcień Niebieski różni się od Granatowego i Błękitu Łupkowego',
      paragraphs: [
        'Niebieski to kolor czysty, nasycony i wyrazisty — klasyczny kobalt i chaber. Jest wyraźnie jaśniejszy i bardziej dynamiczny niż głęboki, niemal czarny Granatowy, a jednocześnie bardziej żywy niż stalowo-szary, zgaszony Błękit Łupkowy.',
        'Papier jest barwiony w masie, co oznacza, że pigment przenika cały przekrój arkusza. Przy otwieraniu koperty, zaginaniu klapki czy rozcinaniu krawędzi nie pojawiają się białe przetarcia charakterystyczne dla papierów zadrukowywanych powierzchniowo.',
        'W zapytaniach klientów odcień ten funkcjonuje jako chabrowy, kobaltowy, szafirowy lub royal blue. W naszym katalogu, konfiguratorze i na fakturze występuje pod nazwą Niebieski — to ten sam produkt.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i personalizacja na niebieskiej kopercie',
      paragraphs: [
        'Na nasyconym niebieskim tle optymalny kontrast zapewnia nadruk jasny: biel, srebro oraz ciepły krem. Jasny znak pozostaje doskonale czytelny nawet przy drobnych detalach logotypu i cienkich liniach kroju pisma.',
        'Zdjęcie wyżej pokazuje przykładową personalizację: imię wydrukowane jasnym kolorem, krojem przypominającym pismo. Na ciemnym tle drukujemy zmienne dane odbiorców w ramach jednej serii, bez konieczności ręcznego wypisywania.',
        'Logotypy wielobarwne zawierające ciemne elementy nasz grafik bezpłatnie adaptuje do wersji jednobarwnej jasnej, przedstawiając wizualizację do akceptacji przed uruchomieniem maszyn.',
      ],
    },
    audience: {
      heading: 'Kto zamawia niebieskie koperty',
      intro:
        'Niebieski jest w identyfikacji wielu banków, uczelni i firm technologicznych, dlatego koperta w tym odcieniu często po prostu pasuje do logo nadawcy.',
      items: [
        {
          name: 'Instytucje finansowe, fintech i ubezpieczenia',
          text: 'Korespondencja do zarządów, oferty dla kluczowych partnerów i pakiety polis. Klasyczny błękit korporacyjny buduje poczucie stabilności i bezpieczeństwa.',
        },
        {
          name: 'Uczelnie, szkoły wyższe i centra szkoleniowe',
          text: 'Listy gratulacyjne, certyfikaty ukończenia kursów i zaproszenia na inauguracje. Nasycony odcień harmonizuje z tradycyjną symboliką akademicką.',
        },
        {
          name: 'Agencje eventowe i marketingowe',
          text: 'Zaproszenia na gale, konferencje branżowe i wydarzenia firmowe. Żywy kobalt wyróżnia się w korespondencji i przyciąga uwagę adresata.',
        },
        {
          name: 'Uroczystości rodzinne i okolicznościowe',
          text: 'Zaproszenia na jubileusze, rocznice i gale prywatne. Kadr wyżej przedstawia wykorzystanie jasnego nadruku imiennego na tym odcieniu.',
        },
        {
          name: 'Placówki medyczne i diagnostyczne',
          text: 'Wyniki badań specjalistycznych, programy profilaktyczne i pakiety dla pacjentów. Kolor kojarzony z nowoczesną medycyną i spokojem.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy niebieska koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy adres ma być wypisywany ręcznie standardowym długopisem. Ciemny wkład długopisu lub cienkopisu traci kontrast na nasyconym niebieskim papierze — do wysyłek imiennych polecamy personalizację drukiem.',
        'Gdy logo firmy zawiera wyłącznie ciemne barwy (grafit, czerń, ciemny brąz) i marka nie dopuszcza wersji w jasnym kolorze. W takiej sytuacji lepiej sprawdzi się odcień Błękitny lub Biały.',
      ],
    },
    faq: [
      {
        question: 'Czym kolor Niebieski różni się od Granatowego?',
        answer:
          'Jasnością i nasyceniem. Granat jest bardzo ciemny i oficjalny, zbliżając się w sztucznym świetle do czerni. Niebieski zachowuje wyrazisty, nasycony odcień kobaltowy w każdym oświetleniu.',
      },
      {
        question: 'Jakim kolorem drukujecie logo na niebieskiej kopercie?',
        answer:
          'Jasnym: bielą, srebrem lub kremem. Taki nadruk gwarantuje pełny kontrast i czytelność znaków firmowych oraz napisów okolicznościowych.',
      },
      {
        question: 'Czy na niebieskiej kopercie można zamówić nadruk adresów odbiorców?',
        answer:
          'Tak. W ramach personalizacji drukujemy na każdej kopercie inne imię, nazwisko lub pełny adres jasnym kolorem, zgodnie z przekazaną listą.',
      },
      {
        question: 'Czy niebieska koperta jest barwiona w masie?',
        answer:
          'Tak. Papier jest barwiony w masie na całej grubości, dzięki czemu zagięcie klapki oraz rozcięte krawędzie zachowują nasycony niebieski kolor.',
      },
    ],
    ogImageSlug: 'koperty-niebieskie',
    ogImageAlt:
      'Niebieska koperta DL z białym nadrukiem imiennym na drewnianym blacie',
  },

  jasnoniebieska: {
    title: 'Błękitne koperty DL z nadrukiem logo',
    description:
      'Błękitne koperty DL w jasnym, pastelowym odcieniu baby blue. Pasują do zaproszeń na chrzest i korespondencji gabinetów, z ciemnym logo lub adresem.',
    phrase: 'błękitne koperty DL',
    phraseShort: 'błękitne koperty',
    eyebrow: 'Kolor · Błękitny',
    h1: 'Błękitne koperty DL 110 × 220 mm',
    lead: 'Błękitna koperta DL jest wykonana z jasnego, pastelowego papieru barwionego w masie o delikatnej tonacji baby blue. W katalogu i konfiguratorze występuje pod nazwą Błękitna. Barwienie w masie chroni krawędzie przed białymi prążkami. Jasne tło idealnie przyjmuje ciemny nadruk logo — granat, grafit i czerń — oraz pismo odręczne.',
    shotFiles: [],
    character: {
      heading: 'Czym odcień Błękitny różni się od Błękitu Łupkowego i Niebieskiego',
      paragraphs: [
        'Błękitna koperta to odcień jasny, pastelowy i świetlisty — popularny baby blue. W odróżnieniu od Błękitu Łupkowego (Jeansowego) nie zawiera szarych, stalowych domieszek, a w zestawieniu z odcieniem Niebieskim jest wielokrotnie jaśniejsza i subtelniejsza.',
        'Papier jest barwiony w masie, co gwarantuje jednolity odcień na całej grubości arkusza. Zagięcie klapki oraz krawędzie po rozcięciu zachowują czysty pastelowy błękit, bez przebarwień.',
        'W wyszukiwaniach i rozmowach odcień ten bywa nazywany błękitnym, jasnoniebieskim, pastelowym błękitem, baby blue lub błękitem paryskim jasnym. W konfiguratorze i katalogu oznaczony jest jako Błękitna — to jeden, spójny produkt.',
      ],
    },
    printing: {
      heading: 'Nadruk logo firmowego i adresowanie na błękitnej kopercie',
      paragraphs: [
        'Na jasnobłękitnym tle najczystszy i najbardziej wyrazisty kontrast dają ciemne kolory nadruku: głęboki granat, czerń, ciemny grafit oraz nasycony kobalt. Doskonale czytają się także herby i logotypy wielobarwne.',
        'Koperta błękitna znakomicie nadaje się do pisania ręcznego. Matowy papier natychmiast chłonie tusz z długopisu, pióra oraz pisaka, dzięki czemu adresowanie odręczne lub dopisanie życzeń jest w pełni komfortowe.',
        'Przed uruchomieniem druku przygotowujemy bezpłatną wizualizację na rzeczywistym tle koloru Błękitnego, dzięki czemu dokładnie oceniają Państwo czytelność i układ elementów.',
      ],
    },
    audience: {
      heading: 'Kto zamawia błękitne koperty',
      intro:
        'Pastelowy błękit wybierają marki i osoby poszukujące świeżości, lekkości, spokoju oraz łagodnej elegancji.',
      items: [
        {
          name: 'Kliniki stomatologiczne, medyczne i laboratoria',
          text: 'Bony na zabiegi, pakiety profilaktyczne i oficjalna korespondencja. Jasny błękit kojarzy się z czystością i spokojem.',
          link: { href: '/koperty-dla-klinik', anchor: 'Koperty na vouchery dla kliniki' },
        },
        {
          name: 'Salony kosmetyczne, wellness i gabinety masażu',
          text: 'Karty podarunkowe i zaproszenia na zabiegi pielęgnacyjne. Delikatna pastelowa tonacja wprowadza klienta w relaksujący nastrój.',
        },
        {
          name: 'Uroczystości rodzinne, chrzciny i baby shower',
          text: 'Zaproszenia na chrzest, powitanie dziecka i podziękowania dla gości. Klasyczny błękit stanowi tradycyjny motyw uroczystości dziecięcych.',
        },
        {
          name: 'Agencje HR i działy personalne',
          text: 'Listy powitalne dla nowych pracowników, bony nagrodowe i zaproszenia na integracje. Kolor wprowadza przyjazną, otwartą atmosferę.',
        },
        {
          name: 'Hotele i apartamenty nadmorskie',
          text: 'Vouchery pobytowe, karty powitalne i materiały informacyjne. Kolorystyka naturalnie nawiązuje do wody, nieba i wypoczynku.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy błękitna koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy nadruk ma być wykonany w kolorze białym lub w bardzo jasnych pastelach. Na jasnym błękicie biały nadruk traci kontrast i staje się nieczytelny — w takim przypadku rekomendujemy odcień Niebieski lub Granatowy.',
        'Gdy identyfikacja marki opiera się na barwach ziemistych i ciepłych (beże, brązy, ciepła zieleń). Wówczas bardziej harmonijny efekt dadzą koperty Ecru, Matcha lub Taupe.',
      ],
    },
    faq: [
      {
        question: 'Czy Błękitna i jasnoniebieska to ten sam kolor koperty?',
        answer:
          'Tak. Błękitna to nasza oficjalna nazwa katalogowa odcienia jasnoniebieskiego (pastelowy błękit / baby blue). Na stronie, w konfiguratorze i na fakturze jest to dokładnie ten sam produkt.',
      },
      {
        question: 'Czym koperta Błękitna różni się od Błękitu Łupkowego (Jeansowego)?',
        answer:
          'Odcieniem i charakterem. Błękitna to czysty, jasny pastel, natomiast Błękit Łupkowy (Jeansowy) ma odcień ciemniejszy, zgaszony i stalowo-szary.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej sprawdza się na błękitnym papierze?',
        answer:
          'Najlepszy kontrast zapewnia nadruk w kolorze granatowym, czarnym, grafitowym lub ciemnoniebieskim. Znak wielobarwny również zachowuje pełną czytelność.',
      },
      {
        question: 'Czy na błękitnej kopercie można pisać ręcznie?',
        answer:
          'Tak. Matowy papier doskonale przyjmuje tusz długopisu, pióra wiecznego i cienkopisu, nie powodując rozmazywania.',
      },
    ],
    ogImageSlug: 'koperty-blekitne',
    ogImageAlt:
      'Błękitna koperta ozdobna DL z pastelowego papieru barwionego w masie bez okienka adresowego',
  },

  ciemnozielony: {
    title: 'Ciemnozielone koperty DL z nadrukiem logo',
    description:
      'Ciemnozielone koperty DL w kolorze butelkowej zieleni, barwione w masie. Logo drukujemy na nich bielą, złotem, kremem albo srebrem, od 10 sztuk.',
    phrase: 'ciemnozielone koperty DL',
    phraseShort: 'ciemnozielone koperty',
    eyebrow: 'Kolor · Butelkowa Zieleń',
    h1: 'Ciemnozielone koperty DL 110 × 220 mm',
    lead: 'Ciemnozielona koperta DL jest wykonana z papieru barwionego w masie o głębokim, szlachetnym odcieniu butelkowej zieleni. W katalogu, konfiguratorze i na fakturze występuje jako Butelkowa Zieleń. Barwienie w masie sprawia, że krawędzie i zagięcia zachowują ciemną barwę. Jako ciemny odcień najlepiej komponuje się z jasnym nadrukiem logo — bielą, złotem, kremem i srebrem.',
    shotFiles: ['ciemnozielona-koperta-dl-miejsce-na-logo'],
    character: {
      heading: 'Czym Butelkowa Zieleń różni się od Matchy i odcienia Zielonego',
      paragraphs: [
        'Butelkowa Zieleń to najciemniejszy odcień zieleni w naszej palecie — głęboki, leśny i dostojny. W zestawieniu z pastelową, zgaszoną Matchą jest wielokrotnie ciemniejsza, a w odróżnieniu od jasnego, trawiastego Zielonego jest odcieniem oficjalnym: pasuje do pism i dyplomów, nie do wiosennych zaproszeń.',
        'Papier jest barwiony w masie: pigment nasyca całą strukturę arkusza. Zagięcie klapki, rozcięty bok i wewnętrzne krawędzie pozostają głęboko zielone, bez jasnego rdzenia, który odsłania się na papierach barwionych wyłącznie powierzchniowo.',
        'W zapytaniach klientów odcień ten funkcjonuje jako butelkowa zieleń, ciemnozielony, zieleń leśna, szmaragdowy, ciemny szmaragd lub bottle green. W katalogu, konfiguratorze i na fakturze występuje pod nazwą Butelkowa Zieleń — to ten sam papier i jedna karta produktu.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i personalizacja na ciemnozielonej kopercie',
      paragraphs: [
        'Na głębokim, ciemnozielonym tle najwyższy kontrast i czytelność dają jasne barwy nadruku: czysta biel, metaliczne srebro, ciepły krem oraz złoty. Jasny znak jest doskonale widoczny nawet przy drobnej typografii i detalach sygnetu.',
        'Podobnie jak na innych ciemnych odcieniach, w przypadku wysyłki imiennej rekomendujemy personalizację drukiem. Zmienne dane odbiorców nanosi się tym samym jasnym kolorem co logo, co eliminuje problem nieczytelnego pisma odręcznego.',
        'Przed uruchomieniem druku nasz grafik przygotowuje bezpłatną wizualizację cyfrową na tle Butelkowej Zieleni. Zamówienie trafia do produkcji wyłącznie po Państwa jednoznacznej akceptacji projektu.',
        'Kadr poniżej pokazuje samo pole nadruku na przedniej ściance — bez konkretnego logo, żeby było widać, ile miejsca zajmuje znak na tym odcieniu.',
      ],
    },
    audience: {
      heading: 'Kto zamawia ciemnozielone koperty',
      intro:
        'Głęboką zieleń zamawiają nadawcy, u których kolor ma związek z tym, co robią: z lasem, ogrodem, wnętrzem albo wieloletnią tradycją firmy.',
      items: [
        {
          name: 'Nadleśnictwa, instytucje ochrony środowiska i parki narodowe',
          text: 'Oficjalna korespondencja, dyplomy, podziękowania i zaproszenia na wydarzenia przyrodnicze. Leśna zieleń to naturalny wybór instytucjonalny.',
        },
        {
          name: 'Jubilerzy i domy mody',
          text: 'Karty gwarancyjne, certyfikaty autentyczności kamieni szlachetnych i vouchery prezentowe. Złoty albo kremowy znak ma na butelkowej zieleni pełny kontrast.',
        },
        {
          name: 'Hotele i resorty w otoczeniu natury',
          text: 'Listy powitalne w pokoju, zaproszenia na pobyty degustacyjne i pakiety wypoczynkowe w obiektach spa położonych w górach lub w lasach.',
          link: { href: '/koperty-dla-hoteli', anchor: 'Koperty firmowe dla hotelu' },
        },
        {
          name: 'Winnice, destylarnie i marki kraftowe',
          text: 'Karty menu na kolacje degustacyjne, vouchery podarunkowe i zaproszenia na premiery roczników. Szlachetny odcień doskonale pasuje do tradycji rzemieślniczych.',
        },
        {
          name: 'Kancelarie prawne i doradcy majątkowi',
          text: 'Korespondencja dla klientów private banking i family office. Głęboka zieleń kojarzy się ze stabilnością, bezpieczeństwem i powagą kapitału.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy ciemnozielona koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo marki zawiera wyłącznie ciemne barwy (czerń, ciemny grafit, granat) i nie dopuszcza wersji monochromatycznej jasnej. Na ciemnozielonym tle ciemny znak straci czytelność — w takiej sytuacji doradzamy wybór jasnego odcienia z palety, np. Ecru, Matcha lub Biały.',
        'Gdy adresy na kopertach mają być wypisywane ręcznie standardowym długopisem lub ciemnym atramentem. Ciemny wkład jest na butelkowej zieleni słabo widoczny — polecamy skorzystanie z naszej usługi personalizacji.',
      ],
    },
    faq: [
      {
        question: 'Czy Butelkowa Zieleń i ciemnozielona to ten sam kolor koperty?',
        answer:
          'Tak. Butelkowa Zieleń to oficjalna nazwa katalogowa naszego ciemnozielonego odcienia. W konfiguratorze, w wycenie i na fakturze jest to dokładnie ten sam produkt z papieru barwionego w masie.',
      },
      {
        question: 'Czym Butelkowa Zieleń różni się od odcienia Matcha?',
        answer:
          'Nasyceniem i tonacją. Butelkowa Zieleń to bardzo ciemna, głęboka leśna zieleń wymagająca jasnego nadruku. Matcha jest pastelowa, zgaszona i oliwkowo-szałwiowa, przyjmując zarówno nadruk ciemny, jak i jasny.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej wygląda na butelkowej zieleni?',
        answer:
          'Najlepszy kontrast zapewnia nadruk biały, kremowy, srebrny lub jasnobeżowy. Jasne elementy są ostre i wyraziste na głębokim leśnym tle.',
      },
      {
        question: 'Czy ciemnozielona koperta jest barwiona w masie?',
        answer:
          'Tak. Papier jest barwiony w masie na całej grubości, co oznacza brak białych krawędzi i przetarć na zgięciu klapki czy brzegach koperty.',
      },
    ],
    ogImageSlug: 'koperty-ciemnozielone',
    ogImageAlt:
      'Ciemnozielona koperta ozdobna DL z papieru barwionego w masie w odcieniu butelkowej zieleni',
  },

  jasnozielony: {
    title: 'Zielone koperty DL z nadrukiem logo',
    description:
      'Zielone koperty DL w jasnym, trawiastym odcieniu, barwione w masie. Czytelne jest na nich ciemne logo, a adres da się wypisać piórem lub długopisem.',
    phrase: 'zielone koperty DL',
    phraseShort: 'zielone koperty',
    eyebrow: 'Kolor · Zielony',
    h1: 'Zielone koperty DL 110 × 220 mm',
    lead: 'Zielona koperta DL jest wykonana z papieru barwionego w masie o świeżym, jasnym, trawiastym odcieniu. W katalogu i konfiguratorze występuje pod nazwą Zielony. Barwienie w masie zabezpiecza krawędzie i zagięcia przed białymi przetarciami. Jasne tło zapewnia znakomity kontrast pod ciemny nadruk logo, grafikę firmową oraz odręczne pismo.',
    shotFiles: [],
    character: {
      heading: 'Czym odcień Zielony różni się od Butelkowej Zieleni i Matchy',
      paragraphs: [
        'Zielony to odcień jasny, żywy i świeży — klasyczna wiosenna i trawiasta zieleń. W odróżnieniu od głębokiej Butelkowej Zieleni jest wielokrotnie jaśniejszy i przyjmuje nadruki w ciemnych barwach. Z kolei w porównaniu do zgaszonej, szałwiowej Matchy ma cieplejszą, bardziej nasyconą i naturalną tonację roślinną.',
        'Papier jest barwiony w masie, co gwarantuje pełną jednolitość koloru w całym przekroju arkusza. Rozcięte krawędzie i linia zagięcia klapki zachowują czysty zielony odcień, bez jasnego rdzenia.',
        'W zapytaniach klientów kolor ten określany bywa jako zielony, jasnozielony, zieleń trawiasta, soczysta zieleń, pistacjowy jasny lub light green. W konfiguratorze, katalogu i na fakturze występuje pod nazwą Zielony — to ten sam papier i produkt.',
      ],
    },
    printing: {
      heading: 'Nadruk logo firmowego i pisanie odręczne na zielonej kopercie',
      paragraphs: [
        'Na jasnym zielonym tle optymalną czytelność zapewniają ciemne kolory nadruku: głęboka czerń, ciemny grafit, butelkowa zieleń, brąz oraz granat. Świetnie prezentują się także logotypy wielobarwne o zrównoważonym nasyceniu.',
        'Papier o matowej fakturze idealnie przyjmuje atrament i tusz. Można na nim pisać piórem wiecznym, długopisem czy cienkopisem bez obawy o rozmazywanie, co czyni go wygodnym wyborem do ręcznie adresowanej korespondencji.',
        'Przed rozpoczęciem produkcji grafik przygotowuje bezpłatną wizualizację na odcieniu Zielonym. Druk uruchamiamy po Państwa jednoznacznej akceptacji projektu.',
      ],
    },
    audience: {
      heading: 'Kto zamawia zielone koperty',
      intro:
        'Świeża jasna zieleń to barwa natury, odnowy, energii i ekologii, chętnie wybierana przez branże związane ze środowiskiem, zdrowiem i florystyką.',
      items: [
        {
          name: 'Pracownie florystyczne i studia architektury krajobrazu',
          text: 'Bony na aranżacje roślinne, zaproszenia na warsztaty florystyczne i oferty projektów ogrodów. Kolor harmonizuje z motywami botanicznymi.',
        },
        {
          name: 'Marki produktów ekologicznych i żywności bio',
          text: 'Vouchery do eko-sklepów, materiały informacyjne i korespondencja marketingowa. Jasna zieleń wzmacnia przekaz o naturalnym pochodzeniu produktów.',
        },
        {
          name: 'Gospodarstwa agroturystyczne i zagrody edukacyjne',
          text: 'Zaproszenia na pobyty weekendowe, warsztaty i imprezy plenerowe. Odcień trawiasty idealnie oddaje wiejski, relaksujący klimat.',
        },
        {
          name: 'Organizacje proekologiczne i fundacje',
          text: 'Podziękowania dla darczyńców, raporty z projektów środowiskowych i zaproszenia na konferencje naukowe poświęcone ekologii.',
        },
        {
          name: 'Szkoły jogi, pilatesu i studia zdrowego stylu życia',
          text: 'Karnety prezentowe, vouchery na sesje relaksacyjne i zaproszenia na warsztaty wyjazdowe w duchu mindfulness.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy zielona koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy nadruk ma być wykonany wyłącznie w kolorze białym lub w bardzo jasnych pastelach. Na jasnym zielonym tle biały znak traci kontrast — wtedy doradzamy odcień ciemny: Butelkową Zieleń, Granatowy albo Niebieski.',
        'Gdy identyfikacja marki jest surowa, chłodna i techniczna — zbudowana wokół betonu, stali i szkła. Wówczas lepiej sprawdzi się odcień Szary, Czarny lub Błękit Łupkowy.',
      ],
    },
    faq: [
      {
        question: 'Czy Zielony i jasnozielona to ta sama koperta?',
        answer:
          'Tak. Zielony to nazwa katalogowa naszego jasnego, trawiastego odcienia zieleni. W konfiguratorze i na fakturze występuje pod nazwą Zielony.',
      },
      {
        question: 'Czym koperta Zielona różni się od Butelkowej Zieleni?',
        answer:
          'Jasnością i charakterem. Zielony to jasny, żywy odcień trawiasty pod ciemny nadruk, podczas gdy Butelkowa Zieleń jest bardzo ciemna i leśna, wymagając jasnego nadruku.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej sprawdza się na zielonej kopercie?',
        answer:
          'Najwyższy kontrast gwarantuje czerń, ciemny grafit, butelkowa zieleń, brąz i granat. Dobrze czytają się także herby i wielokolorowe logotypy.',
      },
      {
        question: 'Czy na jasnozielonej kopercie można pisać ręcznie?',
        answer:
          'Tak. Matowy papier znakomicie wchłania tusz z długopisu, pióra i cienkopisu, nie pozostawiając smug.',
      },
    ],
    ogImageSlug: 'koperty-zielone',
    ogImageAlt:
      'Jasnozielona koperta ozdobna DL z papieru barwionego w masie bez okienka adresowego',
  },

  czerwony: {
    title: 'Czerwone koperty DL z nadrukiem logo',
    description:
      'Czerwone koperty DL w głębokim, karminowym odcieniu: na vouchery do restauracji i życzenia świąteczne. Logo w czerni, bieli albo złocie, od 10 sztuk.',
    phrase: 'czerwone koperty DL',
    phraseShort: 'czerwone koperty',
    eyebrow: 'Kolor · Czerwony',
    h1: 'Czerwone koperty DL 110 × 220 mm',
    lead: 'Czerwona koperta DL jest wykonana z papieru barwionego w masie o głębokim, nasyconym odcieniu karminowo-bordowym. W katalogu i konfiguratorze występuje pod nazwą Czerwony. Barwienie w masie zapobiega jasnym krawędziom. Jako mocny, wyrazisty odcień doskonale współpracuje z ciemnym nadrukiem logo — czernią i grafitem — oraz jasnym drukiem okolicznościowym.',
    shotFiles: ['czerwona-koperta-dl-nadruk-logo-restauracji'],
    character: {
      heading: 'Czym odcień Czerwony różni się od Różowej i ciepłych brązów',
      paragraphs: [
        'Czerwony to odcień nasycony, dostojny i głęboki — dojrzały karmin z nutą szlachetnego bordo, daleki od jaskrawej, krzykliwej czerwieni reklamowej. W zestawieniu z pastelową, pudrową Różową ma nieporównywalnie większą siłę wyrazu, a w odróżnieniu od ziemistych brązów wnosi energię i uroczysty charakter.',
        'Papier jest barwiony w masie: głęboki pigment przenika całą strukturę arkusza. Zagięcie klapki, rozcięte boki i wnętrze koperty zachowują jednolity karminowy ton, bez białych pęknięć i jasnego rdzenia.',
        'W zapytaniach klientów odcień ten bywa określany jako czerwony, karminowy, bordowy, ciemnoczerwony, wiśniowy lub rubinowy. W katalogu, konfiguratorze i na fakturze funkcjonuje jako Czerwony — to ten sam produkt.',
      ],
    },
    printing: {
      heading: 'Nadruk logo restauracji i voucherów na czerwonej kopercie',
      paragraphs: [
        'Zdjęcie wyżej pokazuje przykładowy czarny nadruk logo restauracji. Na nasyconym czerwonym tle głęboka czerń i ciemny grafit dają mocny, wyrazisty kontrast, idealny pod vouchery gastronomiczne i karty podarunkowe.',
        'Na czerwonym papierze znakomicie prezentuje się także nadruk jasny — czysta biel, srebro oraz złoty metalik — szczególnie na zaproszeniach świątecznych, jubileuszowych i karnawałowych.',
        'Przed rozpoczęciem druku nasz grafik przygotowuje bezpłatną cyfrową wizualizację na odcieniu Czerwonym, co pozwala precyzyjnie ocenić kontrast i kompozycję przed produkcją.',
      ],
    },
    audience: {
      heading: 'Kto zamawia czerwone koperty',
      intro:
        'Czerwień to kolor emocji, pasji, świętowania i kulinarnej energii, chętnie wybierany przez restauracje, branżę rozrywkową i na wysyłki świąteczne.',
      items: [
        {
          name: 'Restauracje fine dining, winiarnie i bistra',
          text: 'Vouchery na kolacje degustacyjne, zaproszenia na wieczory tematyczne i karty podarunkowe. Kadr wyżej ilustruje zastosowanie czarnego logo na tym odcieniu.',
          link: { href: '/koperty-dla-restauracji', anchor: 'Koperty na vouchery do restauracji' },
        },
        {
          name: 'Kampanie świąteczne i wysyłki bożonarodzeniowe',
          text: 'Firmowe kartki świąteczne, życzenia dla partnerów i bony podarunkowe. Czerwień stanowi nieodłączny element tradycji zimowej korespondencji.',
        },
        {
          name: 'Teatry, filharmonie i instytucje kultury',
          text: 'Zaproszenia na premiery teatralne, gale jubileuszowe i bilety VIP. Karminowy odcień nawiązuje do kurtyny teatralnej i uroczystego nastroju.',
        },
        {
          name: 'Salony kosmetyczne, brafitting i marki zmysłowe',
          text: 'Karty podarunkowe na walentynki, pakiety zabiegów i zaproszenia na dni otwarte. Kolor przyciąga uwagę i podkreśla emocjonalny wymiar prezentu.',
        },
        {
          name: 'Agencje eventowe i organizatorzy gal',
          text: 'Zaproszenia na gale rozdania nagród, imprezy charytatywne i eventy sylwestrowe. Czerwień natychmiast wyróżnia przesyłkę w rękach gościa.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy czerwona koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy koperta ma służyć do rutynowej korespondencji urzędowej lub prawnej. Czerwień jest barwą silnie emocjonalną — do pism sądowych, notarialnych i faktur polecamy Granatowy, Szary, Taupe lub Czarny.',
        'Gdy logo marki zawiera średnie czerwienie lub pomarańcze o barwie zbliżonej do papieru. Elementy te zleją się z tłem — w takiej sytuacji grafik zaproponuje wersję czarną lub białą.',
      ],
    },
    faq: [
      {
        question: 'Czy koperta Czerwona to jasna czerwień czy bordo?',
        answer:
          'To szlachetny, nasycony karmin z delikatną nutą bordo. Nie jest to jaskrawa, krzykliwa czerwień, lecz elegancki, głęboki odcień barwiony w masie.',
      },
      {
        question: 'Jaki kolor nadruku najlepiej wygląda na czerwonej kopercie?',
        answer:
          'Doskonały kontrast daje głęboka czerń (tak jak na kadrze z logo restauracji) oraz czysta biel i złoto na zaproszeniach okolicznościowych i świątecznych.',
      },
      {
        question: 'Czy czerwone koperty sprawdzają się na bony podarunkowe i vouchery?',
        answer:
          'Tak. To jeden z najchętniej wybieranych odcieni na vouchery restauracyjne, zaproszenia na kolacje oraz prezenty świąteczne i walentynkowe.',
      },
      {
        question: 'Czy czerwona koperta jest barwiona w masie?',
        answer:
          'Tak. Pigment nasyca cały arkusz, dzięki czemu zagięcie klapki i krawędzie nie ujawniają białych przetarć.',
      },
    ],
    ogImageSlug: 'koperty-czerwone',
    ogImageAlt:
      'Czerwona koperta ozdobna DL z czarnym nadrukiem logo restauracji na drewnianym blacie',
  },

  rozowa: {
    title: 'Różowe koperty DL z nadrukiem logo',
    description:
      'Różowe koperty DL w przygaszonym odcieniu, barwione w masie. Na bileciki do kwiatów, bony i zaproszenia, z ciemnym logo albo imieniem od 10 sztuk.',
    phrase: 'różowe koperty DL',
    phraseShort: 'różowe koperty',
    eyebrow: 'Kolor · Różowy',
    h1: 'Różowe koperty DL 110 × 220 mm',
    lead: 'Różowa koperta DL jest zrobiona z papieru barwionego w masie o przygaszonym, dojrzałym odcieniu różu. Kolor sięga przez całą grubość arkusza, więc zagięta klapka i rozcięta krawędź zostają różowe. Na tym tle pełny kontrast trzymają barwy ciemne — czerń, grafit i brąz — a biel czyta się jako akcent okolicznościowy.',
    shotFiles: [],
    character: {
      heading: 'Czym Różowa różni się od Czerwonego i od jasnych neutralnych',
      paragraphs: [
        'Różowa to róż przygaszony, z wyraźną domieszką szarości — bliżej dusty rose niż fuksji. Odcień jest średnio głęboki: kopertę widać jako kolorową z drugiego końca biurka, ale barwa nigdzie nie przechodzi w jaskrawość.',
        'Od Czerwonego dzieli ją siła wyrazu. Czerwony to nasycony karmin, który brzmi uroczyście i wymaga nadruku o mocnym kontraście. Różowa zostaje w rejestrze łagodnym i przyjmuje także znaki o średnim nasyceniu, więc ta sama okazja — walentynki, Dzień Matki, otwarcie salonu — wychodzi na niej zupełnie inaczej.',
        'W zapytaniach ten kolor bywa nazywany brudnym różem, pudrowym, wrzosowym albo różem angielskim. W katalogu, w konfiguratorze i na fakturze występuje jako Różowa — to jeden papier, matowy i gładki, bez perłowej poświaty.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na różowej kopercie',
      paragraphs: [
        'Na różowym tle najpewniej pracują barwy ciemne: czerń, grafit, czekoladowy brąz i chłodny granat. Znak zachowuje wtedy ostrość także przy cienkich liniach kroju pisma i przy drobnym sygnecie.',
        'Biel jest tu wyborem dekoracyjnym, nie kontrastowym. Przy krótkich napisach okolicznościowych i krojach odręcznych wygląda bardzo dobrze, ale drobne logo w bieli zaczyna się na tym odcieniu gubić — grafik pokazuje to na wizualizacji, zanim zamówienie ruszy do produkcji.',
        'Adres da się na różowej kopercie wypisać ręcznie. Papier jest matowy i nie ma śliskiej powłoki, więc tusz z długopisu i cienkopisu schnie od razu. Przy bilecikach dołączanych do bukietu albo do paczki bywa to wygodniejsze niż zamawianie personalizacji.',
      ],
    },
    audience: {
      heading: 'Kto zamawia różowe koperty',
      intro:
        'Róż wybierają nadawcy, dla których przesyłka ma być ciepła i osobista, a nie oficjalna — najczęściej w branży beauty, w modzie i przy uroczystościach rodzinnych.',
      items: [
        {
          name: 'Kliniki medycyny estetycznej i salony kosmetyczne',
          text: 'Bony na zabiegi i zaproszenia na dni otwarte. Róż zapowiada pielęgnację i spokój, zanim adresat wyjmie z koperty kartę — a to jest dokładnie ten nastrój, który sprzedaje voucher.',
        },
        {
          name: 'Butiki modowe i marki biżuteryjne',
          text: 'Bileciki do zamówień wysyłanych kurierem i podziękowania za zakup. Koperta wchodzi płasko na wierzch paczki i jest pierwszą rzeczą, którą klientka widzi po otwarciu pudełka.',
        },
        {
          name: 'Kwiaciarnie i pracownie florystyczne',
          text: 'Bileciki do bukietów i karty z dedykacją do kompozycji okolicznościowych. Odcień nie kłóci się z kwiatami, bo sam pozostaje przygaszony.',
        },
        {
          name: 'Cukiernie, kawiarnie i pracownie tortów',
          text: 'Bony podarunkowe, zaproszenia na degustacje i karty do zamówień na wynos. Przygaszony róż wpisuje się w identyfikację lokali rzemieślniczych bez sięgania po barwę dziecięcą.',
        },
        {
          name: 'Fotografia rodzinna i sesje noworodkowe',
          text: 'Vouchery na sesję i koperty na odbitki wręczane klientom. Format DL mieści odbitkę 10 × 15 cm płasko, bez zaginania rogów.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy różowa koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy koperta ma iść w oficjalnym obiegu dokumentów. W kancelarii, biurze rachunkowym i w korespondencji urzędowej róż czyta się jako materiał marketingowy — tam pewniej pracują Granatowy, Szara i Biały.',
        'Gdy logo marki jest utrzymane w jasnych żółciach, pomarańczach albo w samej bieli i nie ma wersji ciemnej. Barwy o jasności zbliżonej do papieru tracą na tym odcieniu kontrast; grafik zaproponuje wtedy wersję jednobarwną ciemną albo odcień o innym tle.',
      ],
    },
    faq: [
      {
        question: 'Czy różowa koperta to odcień jasny czy mocny?',
        answer:
          'Średni. To róż przygaszony, z domieszką szarości — mocniejszy od pastelu i wyraźnie łagodniejszy od czerwieni. Nie jest to barwa jaskrawa ani fluorescencyjna.',
      },
      {
        question: 'Czy różowy papier ma perłowy połysk?',
        answer:
          'Nie. Różowa koperta jest w pełni matowa i w świetle dziennym oraz przy żarówce wygląda tak samo. Poświatę mają w palecie wyłącznie odcienie perłowe i metaliczne.',
      },
      {
        question: 'Czym różowa koperta różni się od czerwonej?',
        answer:
          'Nasyceniem i doborem nadruku. Czerwony to głęboki karmin, który wymaga mocnego kontrastu i brzmi uroczyście. Różowa jest jaśniejsza i łagodniejsza, więc przyjmuje także znaki o średnim nasyceniu.',
      },
      {
        question: 'Jakim kolorem drukować logo na różowej kopercie?',
        answer:
          'Ciemnym — czerń, grafit, brąz i granat dają na tym papierze pełny kontrast. Biel sprawdza się przy krótkich napisach okolicznościowych, ale drobny znak w bieli zaczyna się na różu gubić.',
      },
    ],
    ogImageSlug: 'koperty-rozowe',
    ogImageAlt:
      'Dwie różowe koperty ozdobne DL na białym tle — przednia klapką do góry, druga ustawiona pionowo za nią',
  },

  eko: {
    title: 'Koperty eko kraft DL z nadrukiem logo',
    description:
      'Brązowe koperty eko z papieru kraftowego: kolor pochodzi z surowca, a nie z farby. Czarne logo daje na nich największy kontrast. Zamówienie od 10 sztuk.',
    phrase: 'koperty eko DL',
    phraseShort: 'koperty eko',
    eyebrow: 'Kolor · Eko',
    h1: 'Koperty eko kraft DL 110 × 220 mm',
    lead: 'Koperta Eko DL jest zrobiona z naturalnie brązowego papieru kraftowego. Odcień pochodzi z samego surowca, a nie z warstwy farby, więc zagięta klapka i rozcięta krawędź zostają brązowe. To jedyny papier w palecie, który komunikuje materiał, zanim jeszcze zacznie mówić kolor. Nadruk czarny daje na nim najwyższy kontrast, a biel — efekt najbardziej współczesny.',
    paperUsp: {
      title: 'Papier kraftowy',
      note: 'Naturalny brąz surowca — jedyny odcień w palecie, który mówi o materiale, a nie o barwie',
    },
    shotFiles: ['eko-koperta-dl-nadruk-logo-palarni-kawy'],
    character: {
      heading: 'Czym koperta eko różni się od Szarobrązowej i od Ecru',
      paragraphs: [
        'Eko to ciepły, średnio ciemny brąz papieru kraftowego. Powierzchnia jest matowa i gładka w dotyku, bez połysku i bez poddruku od wewnątrz — cały charakter tego arkusza robi barwa surowca.',
        'Od Szarobrązowego (taupe) dzieli go temperatura i nasycenie: taupe jest szarawy i wyraźnie jaśniejszy, Eko idzie w stronę czystego brązu. Od Ecru dzieli go wszystko poza ciepłotą — Ecru to złamana biel, Eko to pełny kolor. Trzy odcienie z tej samej ciepłej rodziny obsługują trzy różne poziomy nasycenia i nie zastępują się nawzajem.',
        'W zapytaniach ten papier występuje jako kraftowy, brązowy, szary z odzysku albo po prostu eko. W katalogu, w konfiguratorze i na fakturze figuruje jako Eko — to jeden papier, nie cztery warianty do wyboru.',
      ],
    },
    printing: {
      heading: 'Nadruk logo na brązowym papierze eko',
      paragraphs: [
        'Najwyższy kontrast na papierze eko daje czerń. Znak wygląda wtedy jednocześnie technicznie i rzemieślniczo, co odpowiada estetyce marek mówiących o pochodzeniu produktu — zdjęcie poniżej pokazuje przykładowy nadruk logo palarni kawy.',
        'Biel działa odwrotnie: odcina się od ciepłego tła i daje efekt lekki oraz współczesny. To jest wybór na krótkie napisy, monogramy i logotypy zbudowane z samej typografii.',
        'Znak wielobarwny sprowadzamy przed drukiem do jednej barwy. Brązowe podłoże zmienia temperaturę nakładanych kolorów, więc pastele i jasne błękity gasną na nim najbardziej — grafik pokazuje efekt na wizualizacji, zanim zamówienie ruszy do produkcji.',
      ],
    },
    audience: {
      heading: 'Kto zamawia koperty eko',
      intro:
        'Papier kraftowy wybierają marki, dla których naturalny materiał jest częścią komunikacji, a nie tłem dla niej.',
      items: [
        {
          name: 'Palarnie kawy, herbaciarnie i manufaktury spożywcze',
          text: 'Karty z opisem pochodzenia ziarna, bony na degustację i wysyłki do klientów abonamentowych. Zdjęcie wyżej pokazuje przykładowy nadruk.',
        },
        {
          name: 'Marki modowe slow fashion',
          text: 'Bileciki i podziękowania w paczkach. Brązowa koperta wchodzi w ten sam rejestr materiałowy co karton, len i bawełna, w które marka pakuje zamówienie.',
        },
        {
          name: 'Producenci kosmetyków naturalnych',
          text: 'Wysyłki prasowe, karty ze składem i kody rabatowe do zamówień. Koperta powtarza to, co opakowanie produktu mówi o surowcu.',
        },
        {
          name: 'Pracownie rzemieślnicze i warsztaty',
          text: 'Vouchery na zajęcia garncarskie, stolarskie i florystyczne. Papier eko wygląda na wykonany ręcznie, tak samo jak sam prezent.',
        },
        {
          name: 'Zespoły odpowiedzialne za raportowanie ESG',
          text: 'Pisma przewodnie do raportów zrównoważonego rozwoju i korespondencja świąteczna. Brązowy papier bez warstwy farby pasuje do dokumentu, który mówi o surowcach.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy koperta eko nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy logo ma zostać odtworzone w oryginalnych barwach. Brązowe podłoże zmienia temperaturę i jasność nakładanych kolorów, więc pełna paleta CMYK — a zwłaszcza barwy jasne i pastelowe — wychodzi na nim przygaszona. Wtedy pewniej pracuje Biały albo Ecru.',
        'Gdy koperta ma trafić do obiegu ściśle formalnego. W korespondencji urzędowej i sądowej papier kraftowy czyta się jako opakowanie, a nie jako pismo — tam lepiej sprawdzą się Granatowy, Biały i Szara.',
      ],
    },
    faq: [
      {
        question: 'Czy papier eko to to samo co kraftowy?',
        answer:
          'Tak. Eko to nasza nazwa katalogowa naturalnie brązowego papieru kraftowego. Pod tym samym odcieniem klienci szukają też kopert brązowych i kopert z papieru z odzysku.',
      },
      {
        question: 'Czy koperty z papieru kraftowego są ekologiczne?',
        answer:
          'Nazwa Eko oznacza w naszym katalogu odcień i rodzaj papieru: brązowy papier kraftowy, którego kolor pochodzi z surowca, a nie z farby. Nie jest certyfikatem środowiskowym. Jeżeli kryteria zakupu ekologicznego wymagają konkretnego dokumentu do papieru, prosimy o pytanie przed zamówieniem.',
      },
      {
        question: 'Czy papier eko ma wyczuwalną fakturę?',
        answer:
          'Powierzchnia jest matowa i gładka w dotyku. Charakter tego arkusza robi barwa surowca, a nie tłoczenie, prążkowanie ani powłoka — koperta nie ma reliefu, który dałoby się wyczuć palcem.',
      },
      {
        question: 'Jak wygląda biały nadruk na brązowym papierze?',
        answer:
          'Biel jest kryjąca i wyraźnie odcina się od ciepłego tła. Sprawdza się przy krótkich napisach, monogramach i logotypach typograficznych; przy bardzo drobnych detalach pewniejsza jest czerń.',
      },
      {
        question: 'Czym koperta eko różni się od Szarobrązowej?',
        answer:
          'Temperaturą i nasyceniem. Szarobrązowy (taupe) łączy szarość z beżem i jest wyraźnie jaśniejszy, a Eko to pełny, ciepły brąz papieru kraftowego. Taupe wygląda na kolor dobrany, Eko — na materiał.',
      },
    ],
    ogImageSlug: 'koperty-eko',
    ogImageAlt:
      'Koperta DL z brązowego papieru eko z ciemnym nadrukiem logo palarni kawy, na ciemnym drewnie',
  },

  zolta: {
    title: 'Żółte koperty DL z nadrukiem logo',
    description:
      'Żółte koperty DL w słonecznym odcieniu, który widać w każdym stosie poczty. Czarny nadruk ma na nich najwyższy kontrast w całej palecie 19 kolorów.',
    phrase: 'żółte koperty DL',
    phraseShort: 'żółte koperty',
    eyebrow: 'Kolor · Żółty',
    h1: 'Żółte koperty DL 110 × 220 mm',
    lead: 'Żółta koperta DL jest zrobiona z papieru barwionego w masie o nasyconym, słonecznym odcieniu. Kolor sięga przez całą grubość arkusza, więc klapka po zamknięciu i krawędź po rozcięciu zostają żółte. Jest to najjaśniejszy mocny kolor w palecie: przyjmuje ciemny nadruk przy pełnej sile barwy i wychodzi z każdego stosu korespondencji na wierzch.',
    shotFiles: [],
    character: {
      heading: 'Czym żółta koperta różni się od złotej',
      paragraphs: [
        'Żółta to kolor papieru: matowy, nasycony, jednakowy w każdym oświetleniu. Złota to wykończenie metaliczne — powierzchnia odbija światło i zmienia jasność razem z kątem patrzenia. Zapytanie o koperty żółte prowadzi do pierwszego papieru, o złote do drugiego, a w konfiguratorze są to dwa osobne odcienie.',
        'Różnica rozstrzyga też o nadruku. Na żółtym pracuje każda barwa ciemna i znak nie ucieka w odblasku, na złotym jasny nadruk gubi się przy pierwszym odbiciu światła. Jeśli marka ma żółć w identyfikacji, papier matowy odda ją wierniej niż metalik.',
        'W zapytaniach ten odcień bywa nazywany żółtym, słonecznym albo kanarkowym. Pojawia się też nazwa „musztardowy", ale ta opisuje barwę ciemniejszą i przygaszoną, której w palecie nie ma. W katalogu, w konfiguratorze i na fakturze papier występuje jako Żółta.',
      ],
    },
    printing: {
      heading: 'Nadruk logo na żółtej kopercie',
      paragraphs: [
        'Barwy ciemne osiągają na żółtym tle najwyższy kontrast w całej palecie. Czarny nadruk jest czytelny z drugiego końca pomieszczenia, co przy minimalistycznych znakach i mocnej typografii jest głównym argumentem za tym odcieniem.',
        'Logotypy wielobarwne złożone z ciemnych składowych — granatu, brązu, butelkowej zieleni — zachowują tu czytelność bez sprowadzania do jednej barwy. Odpadają natomiast barwy jasne: biel, jasna szarość i beż toną w żółtym tle.',
        'Wizualizację przygotowuje grafik na tym konkretnym odcieniu i przesyła ją do akceptacji. Termin realizacji liczymy dopiero od Państwa akceptacji, a kolejne wersje po uwagach są bez dopłaty.',
      ],
    },
    audience: {
      heading: 'Kto zamawia żółte koperty',
      intro:
        'Żółć wybierają nadawcy, którzy chcą, żeby przesyłkę otwarto jako pierwszą — w edukacji, w branżach kreatywnych i w wysyłkach do klienta indywidualnego.',
      items: [
        {
          name: 'Przedszkola, szkoły językowe i centra edukacyjne',
          text: 'Zaproszenia na zakończenie roku, dyplomy dla uczniów i podziękowania dla rodziców. Koperta nie ginie w plecaku ani w stosie papierów na biurku.',
        },
        {
          name: 'Agencje kreatywne i marketingowe',
          text: 'Wysyłki koncepcyjne, zaproszenia na premiery i pakiety dla dziennikarzy. Kolor sam w sobie jest komunikatem, że w środku nie ma faktury.',
        },
        {
          name: 'Sklepy z zabawkami i produktami dla dzieci',
          text: 'Bileciki do paczek i karty podarunkowe. Żółć trafia do kolorystyki asortymentu, zamiast się z nią kłócić.',
        },
        {
          name: 'Biura podróży, hotele i obiekty wypoczynkowe',
          text: 'Vouchery na pobyt i zaproszenia na wyjazdy. Skojarzenie ze słońcem robi tu połowę roboty, zanim gość przeczyta pierwsze zdanie.',
        },
        {
          name: 'Marki z żółcią w identyfikacji',
          text: 'Korespondencja firmowa i opakowania wysyłkowe. Jeden odcień papieru domyka spójność między znakiem, paczką a listem, który do niej dołączono.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy żółta koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy korespondencja ma być chłodna, stonowana i formalna. W bankowości, w prawie i w medycynie nasycona żółć obniża rangę pisma — tam pewniej pracują Biały, Granatowy i Ecru.',
        'Gdy logo składa się z bieli albo z bardzo jasnych pasteli i marka nie dopuszcza wersji ciemnej. Na jasnym, żółtym tle biały nadruk przestaje być widoczny, a zamiana barwy znaku zmienia identyfikację.',
      ],
    },
    faq: [
      {
        question: 'Czy żółta koperta to odcień pastelowy czy nasycony?',
        answer:
          'Nasycony. To ciepła, słoneczna żółć — nie jaskrawy neon i nie wypłowiały pastel. Kolor jest jednakowy w świetle dziennym i przy żarówce, bo papier jest matowy.',
      },
      {
        question: 'Czym żółta koperta różni się od złotej?',
        answer:
          'Wykończeniem. Żółta to papier matowy barwiony w masie, a Złoty ma wykończenie metaliczne, które odbija światło i zmienia jasność z kątem patrzenia. Na żółtym pracuje nadruk ciemny i jest to inny produkt niż koperta złota.',
      },
      {
        question: 'Czy na żółtym papierze widać ciemny nadruk?',
        answer:
          'Tak, to jedno z najbardziej kontrastowych zestawień w palecie. Czerń, granat i grafit czytają się na żółtym tle z odległości kilku metrów.',
      },
      {
        question: 'Czy na żółtej kopercie można pisać zwykłym długopisem?',
        answer:
          'Tak. Papier jest matowy i nie ma śliskiej powłoki, więc tusz schnie od razu i nie rozmazuje się pod palcem. Przy dłuższej liście odbiorców szybsza jest personalizacja drukiem.',
      },
    ],
    ogImageSlug: 'koperty-zolte',
    ogImageAlt:
      'Dwie żółte koperty ozdobne DL na białym tle — przednia klapką do góry, druga ustawiona pionowo za nią',
  },

  'srebrna-perlowa': {
    title: 'Srebrne perłowe koperty DL z nadrukiem',
    description:
      'Srebrne koperty DL z papieru o chłodnym, perłowym połysku, bez dopłaty za wykończenie. Na jubileusze i zaproszenia, z czarnym lub granatowym logo.',
    phrase: 'srebrne perłowe koperty DL',
    phraseShort: 'srebrne perłowe koperty',
    eyebrow: 'Kolor · Srebrna Perłowa',
    h1: 'Srebrne perłowe koperty DL 110 × 220 mm',
    lead: 'Srebrna Perłowa koperta DL jest zrobiona z papieru o chłodnym, perłowym połysku. Powierzchnia odbija światło i zmienia jasność razem z kątem patrzenia, więc koperta wygląda inaczej w dłoni niż na blacie. Logo drukujemy na niej kolorem ciemnym — czerń i granat dają na perle pełny kontrast, a nadruk jasny gubi się w odblasku.',
    paperUsp: {
      title: 'Wykończenie perłowe',
      note: 'Chłodny połysk obejmuje cały arkusz, także klapkę i wewnętrzną krawędź',
    },
    shotFiles: [],
    character: {
      heading: 'Czym Srebrna Perłowa różni się od Szarej i od Białej Perłowej',
      paragraphs: [
        'Od Szarej dzieli ją powierzchnia, nie barwa. Szara jest w pełni matowa i wygląda tak samo w każdym oświetleniu; Srebrna Perłowa ma poświatę, która przy świetle padającym z boku rozjaśnia całą ściankę, a pod lampą przygasa. Obie są chłodne, ale tylko jedna z nich zmienia się w ręku.',
        'Od Białej Perłowej dzieli ją temperatura i jasność. Biała Perłowa jest wyraźnie jaśniejsza i neutralna, Srebrna Perłowa idzie w stronę chłodnej szarości i czyta się jako metal, a nie jako biel z poświatą. To rozstrzyga o wyborze: srebro ustawia przesyłkę technicznie, perłowa biel — uroczyście.',
        'Połysk jest cechą powierzchni, więc przy tym papierze nie mówimy o barwieniu w masie — te dwa opisy wykluczają się nawzajem. Wykończenie obejmuje cały arkusz, także klapkę i krawędź po rozcięciu, i ma w tabeli specyfikacji własny wiersz.',
      ],
    },
    printing: {
      heading: 'Nadruk logo na srebrnej perłowej kopercie',
      paragraphs: [
        'Na srebrze drukujemy kolorem ciemnym. Głęboka czerń wygrywa tu z każdą inną barwą: na mieniącym się, chłodnym tle daje efekt techniczny i bardzo czysty, bez cieniowania. Dobrze bronią się też granat i grafit.',
        'Nadruk jasny na srebrze odpada, podobnie jak srebro na srebrze. Barwy o jasności zbliżonej do papieru przestają być czytelne przy pierwszym odbiciu światła, więc znak w srebrze albo w bieli pokazujemy na wizualizacji w wersji ciemnej i dopiero ona idzie do produkcji.',
        'Wizualizację przygotowuje grafik na tym konkretnym odcieniu. Zdjęcie nie odda stopnia połysku, bo ten zależy od światła w pomieszczeniu — wizualizacja rozstrzyga układ i barwę nadruku, nie intensywność odblasku.',
      ],
    },
    audience: {
      heading: 'Kto zamawia srebrne perłowe koperty',
      intro:
        'Srebro wybierają nadawcy, dla których przesyłka ma wyglądać nowocześnie i technicznie, a nie odświętnie.',
      items: [
        {
          name: 'Marki technologiczne i zespoły produktowe',
          text: 'Zaproszenia na premiery, pakiety dla partnerów i karty dostępu do wydarzeń zamkniętych. Chłodny połysk odpowiada estetyce sprzętu, o którym mowa w środku.',
        },
        {
          name: 'Kliniki stomatologiczne i medycyny estetycznej',
          text: 'Bony na zabiegi i podziękowania dla pacjentów. Srebro trzyma skojarzenie z czystością gabinetu, nie schodząc przy tym w biurową biel.',
          link: { href: '/koperty-dla-klinik', anchor: 'Koperty na vouchery dla kliniki' },
        },
        {
          name: 'Salony samochodowe i firmy leasingowe',
          text: 'Dokumenty wydawane przy odbiorze pojazdu, zaproszenia na jazdy testowe i karty serwisowe. Koperta jest wręczana do ręki, więc gość ogląda ją z bliska.',
        },
        {
          name: 'Organizatorzy wydarzeń zimowych i noworocznych',
          text: 'Karty na bale sylwestrowe, spotkania świąteczne i gale podsumowujące rok. Srebrzysta poświata wchodzi w tę oprawę bez sięgania po złoto.',
        },
        {
          name: 'Pracownie jubilerskie i marki z biżuterią srebrną',
          text: 'Karty gwarancyjne, certyfikaty i bileciki do zamówień wysyłkowych. Papier powtarza materiał, z którego zrobiony jest sam produkt.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy srebrna perłowa koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy adres ma być wypisany ręcznie piórem albo zwykłym długopisem. Powierzchnia z połyskiem gorzej przyjmuje mokry tusz — ślad bywa przerywany i długo schnie. Dane odbiorcy drukujemy wtedy w ramach personalizacji, w tym samym przebiegu co logo.',
        'Gdy identyfikacja marki stoi na barwach ciepłych: złocie, żółciach i brązach. Srebro jest skrajnie chłodne i takie zestawienie widać od razu — pewniejszym wyborem z połyskiem będzie wtedy Złoty albo Biała Perłowa.',
      ],
    },
    faq: [
      {
        question: 'Czy srebrny połysk obejmuje całą kopertę, także klapkę?',
        answer:
          'Tak. Wykończenie perłowe pokrywa cały arkusz, więc połyskuje zarówno przednia ścianka, jak i klapka oraz krawędź po rozcięciu. Siła odblasku zmienia się razem z ustawieniem koperty wobec źródła światła.',
      },
      {
        question: 'Czy nanosicie srebro folią, czyli metodą hot stamping?',
        answer:
          'Nie. Wykonujemy wyłącznie nadruk cyfrowy, a złocenia i srebrzenia folią nie prowadzimy. Srebrny blask ma sam papier, a znak drukujemy na nim kolorem ciemnym — najczęściej czernią.',
      },
      {
        question: 'Czym Srebrna Perłowa różni się od Białej Perłowej?',
        answer:
          'Jasnością i temperaturą. Biała Perłowa jest jaśniejsza i neutralna, więc przyjmuje także nadruk wielobarwny. Srebrna Perłowa jest chłodniejsza i ciemniejsza, czyta się jako metal i wymaga nadruku ciemnego.',
      },
      {
        question: 'Czym wypisać srebrną kopertę ręcznie?',
        answer:
          'Pewniej sprawdzi się cienkopis alkoholowy albo marker permanentny niż długopis czy pióro — wodny tusz na powierzchni z połyskiem schnie długo i bywa przerywany. Przy dłuższej liście prościej jest zamówić personalizację.',
      },
    ],
    ogImageSlug: 'koperty-srebrne-perlowe',
    ogImageAlt:
      'Dwie srebrne perłowe koperty ozdobne DL na jasnym tle — przednia klapką do góry, druga ustawiona pionowo za nią',
  },

  'biala-perlowa': {
    title: 'Białe perłowe koperty DL z nadrukiem logo',
    description:
      'Białe koperty perłowe DL z delikatnym połyskiem. Jako jedyne błyszczące w palecie przyjmują logo w pełnym kolorze. Na śluby, bony i zaproszenia.',
    phrase: 'białe perłowe koperty DL',
    phraseShort: 'białe perłowe koperty',
    eyebrow: 'Kolor · Biała Perłowa',
    h1: 'Białe perłowe koperty DL 110 × 220 mm',
    lead: 'Biała Perłowa koperta DL jest zrobiona z papieru o delikatnej, neutralnej poświacie — jasność powierzchni zmienia się razem z kątem padania światła. To najjaśniejsze podłoże z połyskiem w naszej palecie i jedyne, które przyjmuje nadruk w pełnym kolorze: logo wielobarwne nie wymaga tu sprowadzania do jednej barwy.',
    paperUsp: {
      title: 'Wykończenie perłowe',
      note: 'Najjaśniejsze podłoże z połyskiem w palecie — poświata na całym arkuszu, także na klapce',
    },
    shotFiles: [
      'biala-perlowa-koperta-dl-nadruk-logo-auto-detailing',
      'biala-perlowa-koperta-dl-nadruk-logo-salonu-fryzjerskiego',
      'biala-perlowa-koperta-dl-adresowanie-odbiorcy',
    ],
    character: {
      heading: 'Czym Biała Perłowa różni się od matowej Bieli i od Srebrnej Perłowej',
      paragraphs: [
        'Od Bieli dzieli ją powierzchnia. Biała koperta jest w pełni matowa i wygląda tak samo w każdym oświetleniu; Biała Perłowa ma poświatę, która przy świetle padającym z boku rozjaśnia całą ściankę. Barwa jest w obu wypadkach jasna i neutralna — różnica leży w tym, jak papier zachowuje się w ruchu.',
        'Od Srebrnej Perłowej dzieli ją jasność. Srebrna Perłowa schodzi w chłodną szarość i czyta się jako metal, Biała Perłowa zostaje przy bieli. To dlatego tylko na niej drukujemy logo wielobarwne: podłoże jest na tyle jasne, że nie przekłamuje barw znaku.',
        'Połysk jest cechą powierzchni, więc przy tym papierze nie mówimy o barwieniu w masie. Wykończenie obejmuje cały arkusz, także klapkę, i ma w tabeli specyfikacji własny wiersz.',
      ],
    },
    printing: {
      heading: 'Nadruk logo i adresowanie na białej perłowej kopercie',
      paragraphs: [
        'Papier przyjmuje każdy kolor nadruku. Znak ciemny ma pełny kontrast, a logo wielobarwne drukujemy w oryginalnych barwach marki — kadry poniżej pokazują dwie takie realizacje: czarny nadruk firmy detailingowej i miedziany znak salonu fryzjerskiego.',
        'Ostrożności wymagają wyłącznie barwy bardzo jasne. Biel, jasny beż i pastelowy błękit zbliżają się na tym podłożu do koloru papieru i tracą czytelność; grafik pokazuje to na wizualizacji, zanim zamówienie ruszy do produkcji.',
        'Dane odbiorcy drukujemy w ramach personalizacji — na każdej kopercie z serii inne, według przekazanego arkusza. Na powierzchni z połyskiem to pewniejsze niż pisanie ręczne, bo mokry tusz schnie na perle wolniej i bywa przerywany. Kadr z pełnym adresem stoi w galerii wyżej.',
      ],
    },
    audience: {
      heading: 'Kto zamawia białe perłowe koperty',
      intro:
        'Perłowa biel jest wybierana tam, gdzie koperta ma wyglądać odświętnie, a jednocześnie nie narzucać własnego koloru zawartości.',
      items: [
        {
          name: 'Uroczystości rodzinne i przyjęcia weselne',
          text: 'Koperta na pieniądze wręczana parze i karta z podziękowaniem dla gościa. Format DL mieści banknot najwyższego nominału płasko, bez składania, a poświata papieru robi z koperty część prezentu.',
          link: { href: '/koperty-na-pieniadze', anchor: 'Koperty na pieniądze' },
        },
        {
          name: 'Gabinety medycyny estetycznej i kliniki premium',
          text: 'Karty podarunkowe i zaproszenia dla stałych pacjentek. Koperta jest wręczana do ręki, więc oglądana z bliska — a właśnie z bliska widać różnicę wobec papieru matowego.',
          link: { href: '/koperty-dla-klinik', anchor: 'Koperty na vouchery dla kliniki' },
        },
        {
          name: 'Salony fryzjerskie i studia beauty',
          text: 'Bony na zabiegi i karty lojalnościowe. Kadr wyżej pokazuje nadruk w jednym kolorze na tym papierze — miedziany znak salonu na perłowej bieli.',
          link: {
            href: '/koperty-dla-salonow-fryzjerskich',
            anchor: 'Koperty na bony do salonu fryzjerskiego',
          },
        },
        {
          name: 'Firmy detailingowe i serwisy pojazdów premium',
          text: 'Dokumenty pojazdu, umowy serwisowe i karty gwarancyjne wydawane przy odbiorze. Zdjęcie wyżej pokazuje przykładowy nadruk z czarnym znakiem.',
        },
        {
          name: 'Marki modowe i jubilerskie',
          text: 'Podziękowania za zakup i bileciki do przesyłek. Perłowa biel jest ramą dla delikatnej typografii, której na papierze matowym nie widać tak wyraźnie.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy biała perłowa koperta nie jest najlepszym wyborem',
      paragraphs: [
        'Gdy koperta ma iść w rutynowym obiegu dokumentów — do segregatora, do kancelarii, do archiwum. Poświata jest wtedy kosztem bez zastosowania, a papier matowy skanuje się i fotografuje bez jasnych plam. Do tych zadań pewniej pracują Biały, Ecru i Szara.',
        'Gdy adres ma być wypisany ręcznie piórem. Powierzchnia z połyskiem przyjmuje mokry tusz wolniej niż papier matowy, więc przy kaligrafii wygodniejszy będzie odcień bez perły — a przy dłuższej liście odbiorców i tak szybsza jest personalizacja drukiem.',
      ],
    },
    faq: [
      {
        question: 'Czy ta koperta błyszczy się jak brokat?',
        answer:
          'Nie. To subtelna poświata rozłożona równomiernie na całej powierzchni, bez widocznych drobin. Efekt przypomina masę perłową, a nie brokat naklejony na papier.',
      },
      {
        question: 'Czy wielobarwne logo zachowa na niej swoje kolory?',
        answer:
          'Tak. Podłoże jest jasne i neutralne, więc znak drukujemy w oryginalnych barwach marki, bez sprowadzania go do jednego koloru. To jedyny papier z połyskiem w naszej palecie, na którym jest to możliwe.',
      },
      {
        question: 'Czym Biała Perłowa różni się od Srebrnej Perłowej?',
        answer:
          'Jasnością i temperaturą. Biała Perłowa zostaje przy bieli i przyjmuje nadruk w pełnym kolorze. Srebrna Perłowa schodzi w chłodną szarość, czyta się jako metal i wymaga nadruku ciemnego.',
      },
      {
        question: 'Jaki kolor nadruku wygląda najlepiej na papierze perłowym?',
        answer:
          'Najpewniejsze są barwy ciemne — czerń, granat i butelkowa zieleń — oraz metaliczne złoto przy nadruku jednobarwnym. Odpadają wyłącznie barwy bardzo jasne, które zbliżają się do koloru podłoża.',
      },
    ],
    ogImageSlug: 'koperty-biale-perlowe',
    ogImageAlt:
      'Dwie białe perłowe koperty ozdobne DL na jasnym tle — przednia klapką do góry, druga ustawiona pionowo za nią',
  },
  'granatowa-perlowa': {
    title: 'Granatowe perłowe koperty kwadratowe K4',
    description:
      'Granatowe perłowe koperty K4 155 × 155 mm na kwadratowe zaproszenia. Papier z połyskiem bez dopłaty, jasny nadruk logo i adresy gości od 10 sztuk.',
    phrase: 'granatowe perłowe koperty K4',
    phraseShort: 'granatowe perłowe koperty',
    eyebrow: 'Kolor · Granatowa Perłowa',
    h1: 'Granatowe perłowe koperty K4 155 × 155 mm',
    lead: 'Granatowa Perłowa to kwadratowa koperta K4 z granatowego papieru z perłowym połyskiem. Mieści zaproszenie i kartkę 150 × 150 mm bez składania. W pełnym świetle, takim jak na zdjęciu, papier wygląda na jaśniejszy i wpada w stalowy błękit. Ten odcień jest u nas wyłącznie w formacie K4.',
    paperUsp: {
      title: 'Wykończenie perłowe',
      note: 'Granatowy połysk na całym arkuszu, także na klapce, bez dopłaty',
    },
    shotFiles: [],
    character: {
      heading: 'Czym Granatowa Perłowa różni się od matowego Granatowego',
      paragraphs: [
        'Matowy Granatowy wygląda tak samo pod każdym kątem. Granatowa Perłowa odbija światło, więc jej jasność zmienia się, gdy obraca się kopertę w dłoni. Zdjęcie pokazuje papier mocno oświetlony, dlatego jest na nim jaśniejszy od matowego granatu.',
        'Od Srebrnej Perłowej jest wyraźnie ciemniejsza i ma w sobie błękit. Srebrna wymaga ciemnego nadruku, a Granatowa Perłowa jasnego.',
        'Połysk jest cechą powierzchni, więc przy tym papierze nie mówimy o barwieniu w masie. Wykończenie ma w tabeli specyfikacji własny wiersz.',
      ],
    },
    printing: {
      heading: 'Nadruk na granatowej perłowej kopercie',
      paragraphs: [
        'Na tym papierze drukujemy jasnym kolorem: bielą albo kremem. Czerń, grafit i ciemna zieleń zlewają się z tłem, więc znak w takich barwach grafik pokaże na wizualizacji w wersji jasnej.',
        'Cienkie linie i drobny tekst lepiej pogrubić. Połysk odbija światło wokół nadruku i najmniejsze elementy czyta się trudniej niż na papierze matowym.',
        'Na klapce dobrze wygląda monogram albo inicjały pary. Koperta K4 jest kwadratowa, więc jej klapka jest szeroka, a znak na środku widać od razu po odwróceniu koperty.',
      ],
    },
    audience: {
      heading: 'Do czego zamawia się granatowe perłowe koperty K4',
      intro: 'Kwadratowy format i połysk pasują do korespondencji, którą gość ogląda, zanim ją otworzy.',
      items: [
        {
          name: 'Zaproszenia ślubne w kwadracie',
          text: 'Zaproszenie 15 × 15 cm wchodzi bez składania. Nazwiska gości drukujemy jasnym kolorem, bo długopis na granacie jest nieczytelny.',
          link: {
            href: '/blog/personalizowane-koperty-slubne-adresy-gosci',
            anchor: 'Personalizowane koperty ślubne',
          },
        },
        {
          name: 'Gale i jubileusze firmowe',
          text: 'Zaproszenia dla partnerów i zarządu z logo na przodzie albo na klapce. Granat jest oficjalny, a połysk odróżnia zaproszenie od zwykłego pisma.',
          link: {
            href: '/koperty-dla-agencji-eventowych',
            anchor: 'Koperty na zaproszenia firmowe',
          },
        },
        {
          name: 'Kartki świąteczne i noworoczne',
          text: 'Kwadratowa kartka z życzeniami dla klientów i zespołu. Biały nadruk na granacie kojarzy się z zimą bez dodatkowych ozdób.',
        },
      ],
    },
    caution: {
      heading: 'Kiedy wybrać inną kopertę',
      paragraphs: [
        'Gdy w środku ma być pismo A4 złożone na trzy, potrzebna jest koperta DL, a w niej najbliższym odcieniem jest matowy Granatowy. Kartka A6 wejdzie do K4, ale zostawi wolne miejsce z boku.',
        'Gdy adres ma być wypisany ręcznie. Na ciemnym papierze z połyskiem czytelny jest tylko jasny marker, a tusz schnie wolniej niż na macie. Przy dłuższej liście gości prościej zamówić adresowanie.',
      ],
    },
    faq: [
      {
        question: 'Czy granatowa perłowa koperta jest dostępna w formacie DL albo C6?',
        answer:
          'Nie, ten odcień jest wyłącznie w kwadratowym formacie K4 155 × 155 mm. W DL i C6 najbliższy jest Granatowy, czyli papier matowy bez połysku.',
      },
      {
        question: 'Jaki nadruk widać na granatowym papierze perłowym?',
        answer:
          'Jasny: biały albo kremowy. Logo w ciemnych barwach sprowadzamy do jednego jasnego koloru i pokazujemy na wizualizacji, zanim zamówienie trafi do druku.',
      },
      {
        question: 'Jakie zaproszenie zmieści się w tej kopercie?',
        answer:
          'Kwadratowe do 150 × 150 mm, bez składania. Kokardę, zawieszkę i opaskę trzeba zmierzyć razem z zaproszeniem, bo to one często wyznaczają jego największy wymiar.',
      },
    ],
    ogImageSlug: 'koperty-granatowe-perlowe',
    ogImageAlt:
      'Dwie kwadratowe granatowe koperty perłowe K4 na białym tle, przednia klapką do widza',
  },
};

/**
 * Identyfikatory kolorów z opublikowaną stroną — **kolejność jak w katalogu**.
 *
 * Kolejność wyprowadzamy z `COLORS`, a nie z kluczy mapy wyżej, bo mapa rośnie
 * w porządku publikacji. Ta lista zasila spisy odcieni na `/koperty-dl`
 * i `/koperty-z-nadrukiem` oraz kolejność wpisów w sitemapie; przy porządku
 * publikacyjnym Jeansowy stał między Matchą a Szarobrązowym, choć w palecie
 * należy do rodziny niebieskich. Katalog grupuje odcienie po barwie, więc lista
 * czytana z niego stawia obok siebie kolory, które klient faktycznie porównuje.
 */
export const COLOR_PAGE_IDS = COLORS.filter((color) => color.id in COLOR_PAGES).map(
  (color) => color.id
);

/** Pierwsza litera wielką — odmieniona fraza w nagłówku i w okruszkach. */
export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Ścieżka strony koloru. Jedno miejsce, z którego bierze ją link, sitemapa i feed. */
export function colorPagePath(colorId: string): string {
  return `/koperty/${colorId}`;
}

export function hasColorPage(colorId: string): boolean {
  return colorId in COLOR_PAGES;
}

/** Kolor z katalogu razem z treścią jego strony — pominięty, jeśli któregoś brakuje. */
export function colorPages(): { color: EnvelopeColor; content: ColorPageContent }[] {
  return COLOR_PAGE_IDS.flatMap((id) => {
    const color = COLOR_MAP[id];
    return color ? [{ color, content: COLOR_PAGES[id] }] : [];
  });
}
