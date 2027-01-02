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
import path from 'node:path';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { LOGO_SHOTS } from '../../src/lib/logo-shots.ts';
import { zbudujBVH } from '../koperty-c6/promienie.mjs';
import { naSrgb } from '../koperty-c6/tekstura.mjs';
import { MATERIAL, ustawKamere, zbudujScene } from './scena.mjs';
import { gladko, KANALY, lampa, licz, luminancja, norm, poWydruku, rgb, sciezka, wczytajPapier, wlokna, xmp } from './wspolne.mjs';

const LOGO = new URL('./logo/', import.meta.url).pathname;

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

/** Nadruk z pliku logo. `farba` zastępuje kolory pliku jedną barwą. */
async function druk({ plik, szer, x, y }, mat, farba, lut, W) {
  const { data, info } = await sharp(`${LOGO}${plik}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const dane = new Uint8Array(new SharedArrayBuffer(data.length)); dane.set(data);
  if (farba) { const [r, g, b] = rgb(farba); for (let i = 0; i < dane.length; i += 4) { dane[i] = r; dane[i + 1] = g; dane[i + 2] = b; } }
  const wys = (szer * info.height) / info.width;
  return { mat, lut, x: (x ?? W / 2) - szer / 2, y: y - wys / 2, w: szer, h: wys, pw: info.width, ph: info.height, dane };
}

/* ── Światło ────────────────────────────────────────────────── */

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
