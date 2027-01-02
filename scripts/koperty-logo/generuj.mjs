#!/usr/bin/env node
/**
 * Zdjęcia kopert z przykładowym logo: przód koperty, a za nią tył z zamknięciem,
 * na czysto białym tle. Lista zdjęć i opisów: `src/lib/logo-shots.ts`.
 *
 * Papier (kolor i włókna) pochodzi ze zdjęć prawdziwych kopert, światło liczy śledzenie
 * promieni, a koperty mają grubość, zagięcia i lekko nierówną powierzchnię.
 *
 *   node scripts/koperty-logo/generuj.mjs                     wszystkie zdjęcia
 *   node scripts/koperty-logo/generuj.mjs --tylko zlota       tylko pliki z tym fragmentem w nazwie
 *   node scripts/koperty-logo/generuj.mjs --logo              odbiera pliki logo z `logotypy.tsx`
 *   node scripts/koperty-logo/generuj.mjs --webp              zapisuje WebP od nowa z gotowych oryginałów PNG
 *
 * Opcje: --probki <n> (jakość, domyślnie 100; 200 nie daje już widocznej różnicy), --szer <px> (domyślnie 1800),
 *        --wynik <folder> (próba: sam PNG, bez zmiany plików strony).
 * WebP w trzech szerokościach trafia do `public/images/koperty-z-logo/`, a oryginał PNG
 * do `.data/source-images/koperty-z-logo/`, poza git i poza serwer.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';

import sharp from 'sharp';

import { LOGO_SHOTS } from '../../src/lib/logo-shots.ts';
import { zbudujBVH } from '../koperty-c6/promienie.mjs';
import { naSrgb, papierZeZdjecia } from '../koperty-c6/tekstura.mjs';
import { MATERIAL, ustawKamere, zbudujScene } from './scena.mjs';

const ROOT = new URL('../../', import.meta.url);
const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const luminancja = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const sciezka = (p) => new URL(p, ROOT).pathname;
const LOGO = new URL('./logo/', import.meta.url).pathname;
const WZORY = decodeURIComponent(sciezka('Test koperty/'));
const KANALY = 11;

const { values: o } = parseArgs({ options: {
  tylko: { type: 'string', default: '' }, logo: { type: 'boolean' }, webp: { type: 'boolean' }, probki: { type: 'string', default: '100' },
  szer: { type: 'string', default: '1800' }, wynik: { type: 'string' },
} });

/* ── Nadruki ────────────────────────────────────────────────── */

const BIALY = '#ffffff';
const CZARNY = '#000000';
/* Złoto z farb CMYK (C20 M42 Y100 K5). Matowe: to nie jest folia ani farba metaliczna. */
const ZLOTY = '#c9921a';
/* Na kolorowym papierze biały poddruk rozjaśnia farbę, więc barwy firmowe są tu ciemniejsze */
const MORSKI_CIEMNY = '#00222e';
const BRAZ_CIEMNY = '#1e0d08';

/** Papier z `kolory.json` dla koloru z katalogu */
const PAPIER = {
  czarny: 'czarne', szara: 'szare', granatowy: 'granatowe', 'granatowa-perlowa': 'granatowe-perlowe', niebieski: 'niebieskie',
  'blekit-lupkowy': 'jeansowe', jasnoniebieska: 'blekitne', ciemnozielony: 'ciemnozielone', matcha: 'matcha', jasnozielony: 'zielone',
  czerwony: 'czerwone', rozowa: 'rozowe', taupe: 'szarobrazowe', eko: 'eko', zolta: 'zolte', zloty: 'zlote',
  'srebrna-perlowa': 'srebrne-perlowe', 'biala-perlowa': 'biale-perlowe', ecru: 'ecru', bialy: 'biale',
};

/**
 * Ile miejsca zajmuje logo każdej firmy, w mm. Znaki mają różne proporcje, więc ta sama szerokość
 * dawałaby raz za duże, raz za małe logo. `rog`: logo w rogu koperty DL.
 */
const MIARY = {
  hotel: { DL: 88, C6: 78, K4: 84, rog: 74, znakDL: 17, znakC6: 19, znakK4: 22 },
  kancelaria: { DL: 92, C6: 84, K4: 90, rog: 74, znakDL: 20, znakC6: 23, znakK4: 27 },
  klinika: { DL: 70, C6: 62, K4: 72, rog: 68, znakDL: 20, znakC6: 23, znakK4: 27 },
  restauracja: { DL: 62, C6: 56, K4: 66, rog: 60, znakDL: 13, znakC6: 16, znakK4: 19 },
  spa: { DL: 84, C6: 76, K4: 84, rog: 70, znakDL: 25, znakC6: 28, znakK4: 33 },
  nieruchomosci: { DL: 72, C6: 64, K4: 74, rog: 66, znakDL: 18, znakC6: 21, znakK4: 24 },
  rachunkowe: { DL: 82, C6: 74, K4: 82, rog: 74, znakDL: 22, znakC6: 25, znakK4: 29 },
  eventy: { DL: 66, C6: 60, K4: 70, rog: 68, znakDL: 23, znakC6: 26, znakK4: 31 },
  fryzjer: { DL: 62, C6: 57, K4: 66, rog: 62, znakDL: 10, znakC6: 12, znakK4: 14.5 },
  cukiernia: { DL: 62, C6: 57, K4: 66, rog: 66, znakDL: 20, znakC6: 23, znakK4: 28 },
  fotograf: { DL: 80, C6: 72, K4: 80, rog: 76, znakDL: 20, znakC6: 23, znakK4: 27 },
};

/**
 * Firma, układ kopert, farba i czy na zamknięciu też jest znak. Logo jest zawsze na przodzie,
 * a na zamknięciu w połowie zdjęć. Farba to jedna barwa albo logo w oryginalnych kolorach:
 * `kolor` na białe i ecru, `sredni` (ciemny napis) na papiery średnie, `jasny` (biały napis) na ciemne.
 */
const ZDJECIA = {
  'ciemnozielona-koperta-dl-z-logo-hotelu': ['hotel', 'kaskada', BIALY, true],
  'biala-perlowa-koperta-dl-z-logo-hotelu': ['hotel', 'skos', 'kolor', false],
  'jeansowa-koperta-dl-z-logo-hotelu': ['hotel', 'wachlarz', BIALY, false],
  'ecru-koperta-c6-z-logo-hotelu': ['hotel', 'kaskada', 'kolor', true],
  'granatowa-koperta-c6-z-logo-hotelu': ['hotel', 'wachlarz', 'jasny', false],
  'zlota-koperta-k4-z-logo-hotelu': ['hotel', 'wachlarz', CZARNY, true],

  'granatowa-koperta-dl-z-logo-kancelarii': ['kancelaria', 'kaskada', BIALY, true],
  'ecru-koperta-dl-z-logo-kancelarii': ['kancelaria', 'skos', 'kolor', false],
  'szara-koperta-dl-z-logo-kancelarii': ['kancelaria', 'wachlarz', BIALY, false],
  'biala-koperta-c6-z-logo-kancelarii': ['kancelaria', 'kaskada', 'kolor', true],
  'czarna-koperta-c6-z-logo-kancelarii': ['kancelaria', 'wachlarz', BIALY, false],
  'granatowa-perlowa-koperta-k4-z-logo-kancelarii': ['kancelaria', 'wachlarz', BIALY, true],

  'blekitna-koperta-dl-z-logo-kliniki': ['klinika', 'kaskada', MORSKI_CIEMNY, true],
  'biala-koperta-dl-z-logo-kliniki': ['klinika', 'skos', 'kolor', false],
  'niebieska-koperta-dl-z-logo-kliniki': ['klinika', 'wachlarz', 'jasny', false],
  'biala-perlowa-koperta-c6-z-logo-kliniki': ['klinika', 'kaskada', 'kolor', true],
  'blekitna-koperta-c6-z-logo-kliniki': ['klinika', 'wachlarz', 'sredni', false],
  'jeansowa-koperta-dl-z-logo-kliniki': ['klinika', 'wachlarz', BIALY, true],
  'biala-koperta-k4-z-logo-kliniki': ['klinika', 'wachlarz', 'kolor', true],

  'czarna-koperta-dl-z-logo-restauracji': ['restauracja', 'kaskada', BIALY, true],
  'eko-koperta-dl-z-logo-restauracji': ['restauracja', 'skos', 'sredni', false],
  'czerwona-koperta-dl-z-logo-restauracji': ['restauracja', 'wachlarz', BIALY, false],
  'eko-koperta-c6-z-logo-restauracji': ['restauracja', 'kaskada', CZARNY, true],
  'ecru-koperta-c6-z-logo-restauracji': ['restauracja', 'wachlarz', 'kolor', false],
  'ciemnozielona-koperta-dl-z-logo-restauracji': ['restauracja', 'wachlarz', BIALY, true],

  'szarobrazowa-koperta-dl-z-logo-salonu-spa': ['spa', 'kaskada', BIALY, true],
  'rozowa-koperta-dl-z-logo-salonu-spa': ['spa', 'skos', BRAZ_CIEMNY, false],
  'matcha-koperta-dl-z-logo-salonu-spa': ['spa', 'wachlarz', BIALY, false],
  'zlota-koperta-c6-z-logo-salonu-spa': ['spa', 'kaskada', CZARNY, false],
  'rozowa-koperta-c6-z-logo-salonu-spa': ['spa', 'wachlarz', 'sredni', true],
  'biala-perlowa-koperta-dl-z-logo-salonu-spa': ['spa', 'wachlarz', 'kolor', true],
  'biala-perlowa-koperta-k4-z-logo-salonu-spa': ['spa', 'wachlarz', 'kolor', true],

  'zolta-koperta-dl-z-logo-biura-nieruchomosci': ['nieruchomosci', 'kaskada', CZARNY, true],
  'srebrna-perlowa-koperta-dl-z-logo-biura-nieruchomosci': ['nieruchomosci', 'skos', 'sredni', false],
  'zlota-koperta-dl-z-logo-biura-nieruchomosci': ['nieruchomosci', 'wachlarz', CZARNY, false],
  'szara-koperta-c6-z-logo-biura-nieruchomosci': ['nieruchomosci', 'kaskada', 'jasny', true],
  'ciemnozielona-koperta-c6-z-logo-biura-nieruchomosci': ['nieruchomosci', 'wachlarz', BIALY, false],
  'ecru-koperta-k4-z-logo-biura-nieruchomosci': ['nieruchomosci', 'wachlarz', 'kolor', true],

  'granatowa-koperta-dl-z-logo-biura-rachunkowego': ['rachunkowe', 'kaskada', 'jasny', true],
  'biala-koperta-dl-z-logo-biura-rachunkowego': ['rachunkowe', 'skos', 'kolor', false],
  'jeansowa-koperta-dl-z-logo-biura-rachunkowego': ['rachunkowe', 'wachlarz', CZARNY, false],
  'ecru-koperta-c6-z-logo-biura-rachunkowego': ['rachunkowe', 'kaskada', 'kolor', true],
  'niebieska-koperta-c6-z-logo-biura-rachunkowego': ['rachunkowe', 'wachlarz', BIALY, false],
  'srebrna-perlowa-koperta-k4-z-logo-biura-rachunkowego': ['rachunkowe', 'wachlarz', 'sredni', true],

  'czarna-koperta-dl-z-logo-agencji-eventowej': ['eventy', 'kaskada', 'jasny', true],
  'zolta-koperta-dl-z-logo-agencji-eventowej': ['eventy', 'skos', CZARNY, false],
  'biala-koperta-dl-z-logo-agencji-eventowej': ['eventy', 'wachlarz', 'kolor', false],
  'biala-perlowa-koperta-c6-z-logo-agencji-eventowej': ['eventy', 'kaskada', 'kolor', true],
  'czerwona-koperta-c6-z-logo-agencji-eventowej': ['eventy', 'wachlarz', BIALY, false],
  'granatowa-perlowa-koperta-k4-z-logo-agencji-eventowej': ['eventy', 'wachlarz', 'jasny', true],

  'ecru-koperta-dl-z-logo-salonu-fryzjerskiego': ['fryzjer', 'kaskada', 'kolor', true],
  'eko-koperta-dl-z-logo-salonu-fryzjerskiego': ['fryzjer', 'skos', CZARNY, false],
  'matcha-koperta-dl-z-logo-salonu-fryzjerskiego': ['fryzjer', 'wachlarz', 'sredni', false],
  'biala-koperta-c6-z-logo-salonu-fryzjerskiego': ['fryzjer', 'kaskada', 'kolor', true],
  'szara-koperta-c6-z-logo-salonu-fryzjerskiego': ['fryzjer', 'wachlarz', 'jasny', false],
  'ciemnozielona-koperta-dl-z-logo-salonu-fryzjerskiego': ['fryzjer', 'wachlarz', 'jasny', true],
  'ciemnozielona-koperta-k4-z-logo-salonu-fryzjerskiego': ['fryzjer', 'wachlarz', 'jasny', true],

  'rozowa-koperta-dl-z-logo-cukierni': ['cukiernia', 'kaskada', 'sredni', true],
  'biala-perlowa-koperta-dl-z-logo-cukierni': ['cukiernia', 'skos', 'kolor', false],
  'blekitna-koperta-dl-z-logo-cukierni': ['cukiernia', 'wachlarz', 'sredni', false],
  'ecru-koperta-c6-z-logo-cukierni': ['cukiernia', 'kaskada', 'kolor', true],
  'czerwona-koperta-c6-z-logo-cukierni': ['cukiernia', 'wachlarz', BIALY, false],
  'biala-koperta-k4-z-logo-cukierni': ['cukiernia', 'wachlarz', 'kolor', true],

  'ciemnozielona-koperta-dl-z-logo-fotografa': ['fotograf', 'kaskada', 'jasny', true],
  'ecru-koperta-dl-z-logo-fotografa': ['fotograf', 'wachlarz', 'kolor', false],
  'zielona-koperta-dl-z-logo-fotografa': ['fotograf', 'skos', BIALY, false],
  'eko-koperta-c6-z-logo-fotografa': ['fotograf', 'kaskada', 'sredni', true],
  'biala-koperta-c6-z-logo-fotografa': ['fotograf', 'wachlarz', 'kolor', false],
  'czarna-koperta-k4-z-logo-fotografa': ['fotograf', 'wachlarz', 'jasny', true],

  /* Złoto z farb CMYK na czarnym papierze: matowe, bez połysku folii */
  'czarna-koperta-dl-ze-zlotym-logo-hotelu': ['hotel', 'kaskada', ZLOTY, true],
  'czarna-koperta-dl-ze-zlotym-logo-kancelarii': ['kancelaria', 'skos', ZLOTY, false],
  'czarna-koperta-dl-ze-zlotym-logo-agencji-eventowej': ['eventy', 'wachlarz', ZLOTY, false],
  'czarna-koperta-c6-ze-zlotym-logo-salonu-fryzjerskiego': ['fryzjer', 'kaskada', ZLOTY, true],
  'czarna-koperta-c6-ze-zlotym-logo-biura-nieruchomosci': ['nieruchomosci', 'wachlarz', ZLOTY, false],
  'czarna-koperta-k4-ze-zlotym-logo-salonu-spa': ['spa', 'wachlarz', ZLOTY, true],
};

/** Szerokość i środek nadruku w mm od lewego górnego rogu koperty; bez `x` na środku. */
function rozmieszczenie(firma, uklad, format, wersja, zamkniecie) {
  const m = MIARY[firma], klapka = zamkniecie && { plik: `${firma}-znak${wersja}`, szer: m[`znak${format}`], y: { DL: 23, C6: 27, K4: 34 }[format] };
  if (uklad === 'skos') return { uklad, przod: { plik: `${firma}-poziome${wersja}`, szer: m.rog, x: 14 + m.rog / 2, y: 29 }, klapka };
  return { uklad, przod: { plik: `${firma}-pelne${wersja}`, szer: m[format], y: { DL: 54, C6: 56, K4: 76 }[format] }, klapka };
}

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Papiery drukowane bez białej farby pod spodem (`needsWhiteUnderprint` w `catalog.ts`) */
const BEZ_PODDRUKU = ['biale', 'biale-perlowe', 'ecru'];

/**
 * Druk na tym papierze: dla każdej składowej R, G, B i każdej wartości 0–255 w projekcie barwa po
 * wydruku. Ten sam wzór i te same liczby co w konfiguratorze (`printedColor` w `individual/paper.ts`):
 * biały poddruk kryje w 87%, a farba ma na nim 72% siły, więc kolory są trochę wypłowiałe.
 */
function poWydruku(papier, nazwa) {
  const p = papier.map(naSrgb), lut = new Float32Array(new SharedArrayBuffer(768 * 4));
  for (let i = 0; i < 3; i++) for (let c = 0; c < 256; c++) {
    lut[i * 256 + c] = lin(BEZ_PODDRUKU.includes(nazwa) ? (p[i] * c) / 255 : (p[i] * 0.13 + 255 * 0.87) * (1 - (1 - c / 255) * 0.72));
  }
  return lut;
}

/** Nadruk z pliku logo. `farba` zastępuje kolory pliku jedną barwą. */
async function druk({ plik, szer, x, y }, mat, farba, lut, W) {
  const { data, info } = await sharp(`${LOGO}${plik}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const dane = new Uint8Array(new SharedArrayBuffer(data.length)); dane.set(data);
  if (farba) { const [r, g, b] = rgb(farba); for (let i = 0; i < dane.length; i += 4) { dane[i] = r; dane[i + 1] = g; dane[i + 2] = b; } }
  const wys = (szer * info.height) / info.width;
  return { mat, lut, x: (x ?? W / 2) - szer / 2, y: y - wys / 2, w: szer, h: wys, pw: info.width, ph: info.height, dane };
}

/* ── Papier ─────────────────────────────────────────────────── */

const SPIS = JSON.parse(readFileSync(new URL('../koperty-c6/kolory.json', import.meta.url), 'utf8'));
/** Kadr zdjęć C6 od dostawcy, ten sam co w `scripts/koperty-c6/generuj.mjs` */
const KADR_C6 = { arkusz: [188, 500, 613, 410], naMm: 627 / 162, probki: [[188, 500, 613, 410], [600, 275, 160, 155]] };
/**
 * Zdjęcia dostawcy mają szarawe tło (#f1eeeb), a nasze jest czysto białe. Punktem odniesienia
 * jest biała koperta z tych zdjęć (#f0f0ee): jej jasność to tutaj prawie pełna biel.
 * Bez tej korekty ecru i biała perłowa wyglądają na szare. Średnie i ciemne kolory zostają
 * dokładnie takie jak na zdjęciu.
 */
const BIEL = 0.867;

/**
 * Czym papier różni się od matowego kolorowego. `ziarno`: siła plamek ze zdjęcia, `wlokienka`: drobnych
 * włókien, `polysk` i `szorstkosc`: odbicie metalicznego papieru, `iskra`: jego skrzenie się,
 * `kontrast`: o ile ciemniejsze miejsca mają głębszą barwę, jak na zdjęciu metalicznej koperty.
 * Siłę ziarna porównuje się ze zdjęciem w tej samej skali: na jasnych papierach prawie go nie widać.
 */
const PAPIERY = {
  zlote: { polysk: 0.55, szorstkosc: 0.44, kontrast: 1.04, ziarno: 0.3, wlokienka: 0.004, wlokna: 0.1, iskra: 0.016, kolor: '#e7cc72' },
  /* Odcień zamknięcia, bo przód na zdjęciu leży częściowo w cieniu */
  'biale-perlowe': { polysk: 0.15, szorstkosc: 0.5, ziarno: 0, wlokienka: 0.004, wlokna: 0.5, iskra: 0.004, kolor: '#faf9f7' },
  ecru: { ziarno: 0, wlokienka: 0.0035, wlokna: 0.5 },
  /* Minimalnie ciemniejsza od tła, żeby jej krawędź było widać bez mocnego cienia */
  biale: { ziarno: 0, wlokienka: 0.003, wlokna: 0.5, kolor: '#fafaf8' },
  zolte: { ziarno: 0, kolor: '#efe93e' },
  'srebrne-perlowe': { polysk: 0.45, szorstkosc: 0.46, kontrast: 1.04, ziarno: 0.4, wlokienka: 0.004, wlokna: 0.1, iskra: 0.012, kolor: '#cfd0cb' },
  'granatowe-perlowe': { polysk: 0.48, szorstkosc: 0.46, kontrast: 1.12, ziarno: 0.4, wlokienka: 0.006, wlokna: 0.15, iskra: 0.022, kolor: '#4a6378', kontakt: 0.1 },
};

/** Zostawia samo ziarno, bez większych plam, które na gładkim papierze wyglądają jak filc. */
function bezPlam({ dane, w, h, naMm }, r = 3) {
  let a = dane; const mod = (i, n) => ((i % n) + n) % n;
  for (let raz = 0; raz < 2; raz++) for (const poziomo of [true, false]) {
    const b = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += poziomo ? a[y * w + mod(x + k, w)] : a[mod(y + k, h) * w + x]; b[y * w + x] = s / (2 * r + 1); }
    a = b;
  }
  const out = new Float32Array(new SharedArrayBuffer(w * h * 4));
  for (let i = 0; i < w * h; i++) out[i] = dane[i] - 0.8 * (a[i] - 1);
  return { dane: out, w, h, naMm };
}

/** Drobne włókna papieru: szum w dwóch skalach i krótkie, lekko wygięte włoski. */
function wlokna() {
  const bok = 1024, naMm = 8, P = bok * bok, dane = new Float32Array(new SharedArrayBuffer(P * 4));
  let los = 5; const r = () => { los = (Math.imul(los, 1664525) + 1013904223) >>> 0; return los / 4294967296; };
  for (const [promien, sila] of [[1, 1], [3, 0.7]]) {
    let a = Float32Array.from({ length: P }, () => r() - 0.5);
    for (let raz = 0; raz < 2; raz++) for (const krok of [1, bok]) { // rozmycie w poziomie, potem w pionie
      const b = new Float32Array(P);
      for (let i = 0; i < P; i++) { let s = 0; const x = i % bok, y = (i / bok) | 0; for (let k = -promien; k <= promien; k++) s += krok === 1 ? a[y * bok + ((x + k + bok) % bok)] : a[((y + k + bok) % bok) * bok + x]; b[i] = s; }
      a = b;
    }
    const odch = Math.sqrt(a.reduce((s, v) => s + v * v, 0) / P); for (let i = 0; i < P; i++) dane[i] += (sila * a[i]) / odch;
  }
  for (let n = 0; n < 5200; n++) {
    let x = r() * bok, y = r() * bok, kat = r() * 6.283; const skret = (r() - 0.5) * 0.12, sila = (r() < 0.6 ? 1 : -1) * (0.6 + r()), dl = 6 + r() * 18;
    for (let k = 0; k < dl; k++) { dane[(((y | 0) + bok) % bok) * bok + (((x | 0) + bok) % bok)] += sila; x += Math.cos(kat); y += Math.sin(kat); kat += skret; }
  }
  return { dane, bok, naMm };
}

async function wczytajPapier(nazwa, format, W) {
  const opis = SPIS[format].find((k) => k.nazwa === nazwa), kadr = opis.kadr ?? KADR_C6;
  const zdjecie = [path.join(WZORY, opis.zdjecie), path.join(WZORY, 'Wzory kolorów kopert C6', opis.zdjecie)];
  const plik = (await Promise.all(zdjecie.map((p) => sharp(p).metadata().then(() => p, () => null)))).find(Boolean);
  if (!plik) throw new Error(`Brak zdjęcia papieru: ${opis.zdjecie}`);
  const { tekstura, kolor: zeZdjecia, barwa } = await papierZeZdjecia(plik, { ...kadr, rozsiew: kadr.rozsiew ?? format !== 'C6', bok: Math.max(200, W + 20) });
  const { kolor: wlasny, ...cechy } = PAPIERY[nazwa] ?? {}, kolor = wlasny ? rgb(wlasny).map(lin) : zeZdjecia.map((v) => v / (1 - (1 - BIEL) * gladko((luminancja(zeZdjecia) - 0.35) / 0.35)));
  const jasny = gladko(luminancja(kolor) / 0.6);
  return {
    kolor, tekstura: bezPlam(tekstura), barwa, jasny, ziarno: 0.5, wlokienka: 0.005, wlokna: 0.2, iskra: 0, polysk: 0, szorstkosc: 0.6,
    /* Na ciemnym papierze odbite światło nie rozjaśnia szczelin, więc przejścia są tam mocniejsze */
    kontakt: 0.24 - 0.19 * jasny, zagiecie: 0.3 - 0.24 * jasny, szew: 0.5 - 0.3 * jasny, ...cechy,
  };
}

/* ── Światło ────────────────────────────────────────────────── */

const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Okrągła lampa skierowana w `cel`; `udzial` to jej część światła na środku przedniej koperty. */
function lampa(poz, promien, udzial, cel) {
  const d = cel.map((c, i) => c - poz[i]), os = norm(d), t = norm(cross(os, [0.3, 1, 0.1])), b = cross(os, t);
  return { poz, promien, os, t, b, moc: (udzial * (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)) / -os[2] };
}

/* Duże okno z lewej u góry, słabsze światło znad aparatu i jasny pokój dookoła.
   Cień ma być delikatny, więc większość światła nie ma kierunku. */
function oswietlenie(cel, { jasny, polysk }) {
  const ku = norm([-0.5, 0.6, 0.62]), gradient = 0.5 - 0.25 * jasny;
  return {
    swiatla: [
      lampa([-620, 560, 760], 250, 0.42 - 0.26 * jasny, cel),
      /* Na metalicznym papierze to światło odbija się prosto w obiektyw i daje jasną plamę */
      polysk > 0.4 ? lampa([cel[0] * 2 + 20, 130, 980], 135, 0.34, cel) : lampa([-150, 330, 980], 150, 0.13, cel),
    ],
    kopula: { sila: 0.45 + 0.26 * jasny - (polysk > 0.4 ? 0.08 : 0), ku, gradient, norma: 1 / (1 + (gradient * 2 * ku[2]) / 3) },
  };
}

/* ── Render ─────────────────────────────────────────────────── */

async function licz(dane, szer, wys) {
  const wynik = new Float32Array(szer * wys * KANALY), pasy = [], krok = 6;
  for (let y = 0; y < wys; y += krok) pasy.push([y, Math.min(wys, y + krok)]);
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 2) }, () => new Promise((ok, zle) => {
    const w = new Worker(new URL('./watek.mjs', import.meta.url), { workerData: { ...dane, szer, wys } });
    const dalej = () => { const p = pasy.pop(); if (!p) { w.terminate(); ok(); return; } w.postMessage({ y0: p[0], y1: p[1] }); };
    w.on('error', zle);
    w.on('message', ({ y0, out }) => { wynik.set(out, y0 * szer * KANALY); dalej(); });
    dalej();
  })));
  return wynik;
}

/** Jasne miejsca dochodzą do bieli łagodnie, zamiast się ucinać. */
const ton = (v) => (v <= 0.9 ? v : 0.9 + 0.1 * (1 - Math.exp(-(v - 0.9) / 0.1)));
/**
 * Cienie mają się nie rzucać w oczy, a na jasnym papierze widać je najbardziej. `CIEN` to siła cienia
 * na podłożu (1 = fizyczny), `LAGODNIE` mówi, ile cienia na samej kopercie znika na białym papierze.
 */
const CIEN = (jasny) => 0.85 - 0.4 * jasny;
const LAGODNIE = 0.55;
/** Siła poświaty wokół jasnych kopert, tuż przy krawędzi */
const OTOCZENIE = 0.13;

/** Trzy rozmycia pudełkowe, czyli prawie Gauss. */
function rozmycie(a, N, M, r) {
  for (let raz = 0; raz < 3; raz++) for (const [krok, ile, dl] of [[1, M, N], [N, N, M]]) {
    const b = new Float32Array(a.length), baza = krok === 1 ? N : 1;
    for (let j = 0; j < ile; j++) {
      const v = (i) => a[j * baza + Math.max(0, Math.min(dl - 1, i)) * krok]; let s = 0;
      for (let i = -r; i <= r; i++) s += v(i);
      for (let i = 0; i < dl; i++) { b[j * baza + i * krok] = s / (2 * r + 1); s += v(i + r + 1) - v(i - r); }
    }
    a = b;
  }
  return a;
}

function zlozObraz(d, N, M, spp, { kolor, kontrast, barwa, jasny }) {
  let suma = 0, ile = 0, swiatlo = 0, calych = 0;
  for (let q = 0; q < d.length; q += KANALY) { suma += d[q + 8]; ile += d[q + 9]; if (d[q + 9] === spp) { swiatlo += d[q + 10] / spp; calych++; } }
  swiatlo /= calych;
  const ekspozycja = (luminancja(kolor) * ile) / suma;

  const poswiata = rozmycie(Float32Array.from({ length: N * M }, (_, i) => d[i * KANALY + 3] / spp), N, M, Math.round(N / 190));
  /* Cień wygładzamy poza kopertą, bo na czystej bieli widać każde ziarno szumu */
  const cien = new Float32Array(N * M * 3).fill(1), R = 3;
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!d[i * KANALY + 7]) continue;
    const s = [0, 0, 0]; let w = 0;
    for (let b = Math.max(0, y - R); b <= Math.min(M - 1, y + R); b++) for (let a = Math.max(0, x - R); a <= Math.min(N - 1, x + R); a++) {
      const q = (b * N + a) * KANALY, c = Math.exp(-((a - x) ** 2 + (b - y) ** 2) / 5); w += c * d[q + 7]; for (let k = 0; k < 3; k++) s[k] += c * d[q + 4 + k];
    }
    /* Biała koperta na białym tle potrzebuje jeszcze delikatnej poświaty cienia z każdej strony,
       bo inaczej jej oświetlone krawędzie znikają. */
    const wokol = 1 - OTOCZENIE * jasny * poswiata[i];
    /* Przed brzegiem kadru cień gaśnie do zera, więc tło jest tam dokładnie białe */
    const zanik = gladko(Math.min(x, y, N - 1 - x, M - 1 - y) / (0.05 * N));
    for (let k = 0; k < 3; k++) cien[i * 3 + k] = 1 - Math.max(0, 1 - wokol * (1 - CIEN(jasny) * (1 - s[k] / w)) - 0.006) * zanik;
  }
  /** Barwa metalicznego papieru zmienia się ze światłem: w cieniu głębsza, w blasku jaśniejsza. */
  const metal = (rgb) => {
    if (!kontrast) return rgb;
    const r = Math.min(1.6, Math.max(0.45, luminancja(rgb) / luminancja(kolor))); // górna granica, bo biały nadruk nie jest papierem
    return rgb.map((v, k) => v * r ** (kontrast - 1 + 0.6 * (barwa[k] - 1)));
  };
  let los = 7; const szum = () => { los = (Math.imul(los, 1664525) + 1013904223) >>> 0; return los / 4294967296; };
  const buf = Buffer.alloc(N * M * 3);
  for (let i = 0; i < N * M; i++) {
    const q = i * KANALY, kr = d[q + 3] / spp, z = ((szum() + szum() + szum()) / 1.5 - 1) * 1.6 * kr;
    const cienNaKopercie = kr ? Math.min(1, d[q + 10] / spp / kr / swiatlo) : 1, jasniej = Math.max(0.05, cienNaKopercie) ** (-LAGODNIE * jasny);
    const papier = metal([0, 1, 2].map((k) => (kr ? (ekspozycja * jasniej * d[q + k]) / spp / kr : 0)));
    for (let k = 0; k < 3; k++) buf[i * 3 + k] = Math.round(Math.max(0, Math.min(255, naSrgb(kr * ton(papier[k]) + (1 - kr) * Math.min(1, cien[i * 3 + k])) + z)));
  }
  return buf;
}

const xml = (tekst) => tekst.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmp = (opis) => `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xml(opis)}</rdf:li></rdf:Alt></dc:description>
<dc:creator><rdf:Seq><rdf:li>Envelopes</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© Envelopes</rdf:li></rdf:Alt></dc:rights>
<photoshop:Credit>Envelopes</photoshop:Credit>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;

async function zapisz(png, { file, alt }) {
  if (o.wynik) { mkdirSync(o.wynik, { recursive: true }); writeFileSync(path.join(o.wynik, `${file}.png`), png); return 'próba'; }
  const oryginaly = sciezka('.data/source-images/koperty-z-logo/'), strona = sciezka('public/images/koperty-z-logo/');
  mkdirSync(oryginaly, { recursive: true }); mkdirSync(strona, { recursive: true });
  writeFileSync(`${oryginaly}${file}.png`, png);
  const wagi = []; // skrzące się złoto waży trzy razy więcej niż reszta, a przy 80 nadal nie widać różnicy
  for (const w of [512, 1024, 1600]) {
    const info = await sharp(png).resize(w).withXmp(xmp(alt)).webp({ quality: /^(zlota|srebrna|granatowa-perlowa)/.test(file) ? 80 : 90, effort: 6, smartSubsample: true }).toFile(`${strona}${file}-${w}.webp`);
    wagi.push(`${w} px ${Math.round(info.size / 1024)} kB`);
  }
  return wagi.join(', ');
}

async function zdjecie(wpis) {
  if (o.webp) return console.log(`${wpis.file}: ${await zapisz(readFileSync(sciezka(`.data/source-images/koperty-z-logo/${wpis.file}.png`)), wpis)}`);
  const [firma, ustawienie, druk1, zamkniecie] = ZDJECIA[wpis.file], farba = druk1[0] === '#' && druk1, { uklad, przod, klapka } = rozmieszczenie(firma, ustawienie, wpis.format, farba ? '' : `-${druk1}`, zamkniecie), nazwa = PAPIER[wpis.colorId], N = Number(o.szer), M = Math.round((N * 2) / 3), spp = Number(o.probki), start = Date.now();
  const { scena, kamera: opisKamery, srodek, przod: polozenie, plaszczyzny } = zbudujScene(wpis.format, uklad), { W, H } = scena;
  const papier = await wczytajPapier(nazwa, wpis.format, W), lut = poWydruku(papier.kolor, nazwa);
  const druki = [await druk(przod, MATERIAL.przod, farba, lut, W)];
  if (klapka) druki.push(await druk(klapka, MATERIAL.klapka, farba, lut, W));
  const d = await licz({
    scena, bvh: zbudujBVH(scena), kamera: ustawKamere(scena, opisKamery, srodek, N, M, [0.89, 0.88]), spp, papier, druki, przod: polozenie, plaszczyzny, drobne: wlokna(), ...oswietlenie(srodek, papier),
    /* Każda część koperty bierze inny fragment papieru */
    ulozenie: [[1, -1, -2, H - 4], [-1, -1, W - 2, H - 4], [1, 1, -2, 25], [-1, 1, W - 2, -20]],
  }, N, M);
  const png = await sharp(zlozObraz(d, N, M, spp, papier), { raw: { width: N, height: M, channels: 3 } }).png().toBuffer();
  console.log(`${wpis.file}: ${await zapisz(png, wpis)} (${Math.round((Date.now() - start) / 1000)} s)`);
}

if (o.logo) {
  mkdirSync(LOGO, { recursive: true });
  createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    const nazwa = /^\/([a-z0-9-]+)\.png$/.exec(req.url)?.[1];
    if (req.method !== 'POST' || !nazwa) return res.end();
    const czesci = [];
    req.on('data', (c) => czesci.push(c)).on('end', () => { writeFileSync(`${LOGO}${nazwa}.png`, Buffer.concat(czesci)); console.log(`logo/${nazwa}.png`); res.end('ok'); });
  }).listen(3198, '127.0.0.1', () => console.log('Czekam na logo: http://127.0.0.1:3198'));
} else for (const wpis of LOGO_SHOTS.filter((z) => z.file.includes(o.tylko))) await zdjecie(wpis);
