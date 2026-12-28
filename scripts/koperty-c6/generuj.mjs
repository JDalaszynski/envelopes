#!/usr/bin/env node
/**
 * Zdjęcia kopert DL (220 × 110 mm), C6 (162 × 114 mm) i K4 (155 × 155 mm) w ustawieniu jak
 * w sklepie, z kolorem i teksturą ze zdjęcia papieru.
 * Jeden kolor to komplet pięciu zdjęć: klapka gładka i z logo oraz przód gładki, z logo i z adresem.
 *
 *   node scripts/koperty-c6/generuj.mjs --wzory "Test koperty/Wzory kolorów kopert C6" --wynik <folder>
 *
 *   node scripts/koperty-c6/generuj.mjs --format DL --wzory "Test koperty" --wynik <folder>
 *   node scripts/koperty-c6/generuj.mjs --format K4 --wzory "Test koperty" --wynik <folder>
 *
 * Kolory i ich zdjęcia opisuje `kolory.json`, osobno dla każdego formatu (`polysk` 0–1 dla papierów
 * perłowych i metalicznych, `zapas` ogranicza najjaśniejszy odblask, a `jasnosc`
 * wyrównuje średnią, którą to ograniczenie obniża, `ziarno` osłabia albo wzmacnia fakturę,
 * `odblask` dokłada plamę światła na metalicznym papierze, `balans` koryguje biel zdjęcia zrobionego na ciepłym tle, `kadr` dla zdjęcia w innym układzie niż ZDJECIE_C6).
 * Światło liczy się raz na stronę koperty i jest wspólne dla wszystkich kolorów.
 *
 * Opcje: --format DL|C6|K4 (domyślnie C6),
 *        --kolory czarne,biale (domyślnie wszystkie), --strona klapka|przod|obie (domyślnie obie),
 *        --probki <n> (jakość, domyślnie 320), --rozmiar <px> (domyślnie 1200),
 *        --pamiec <folder> (zachowuje policzone światło, więc strojenie koloru trwa sekundy).
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { zbudujScene, FORMATY, KAMERA, KADR } from './scena.mjs';
import { licz, KANALY } from './licz.mjs';
import { nadruki, KOLOR_NADRUKU } from './nadruk.mjs';
import { papierZeZdjecia, naSrgb, hex } from './tekstura.mjs';

/**
 * Kadr zdjęć C6 od dostawcy (1100 × 1100 px): koperta przodem na dole, druga tyłem
 * u góry. Inny kadr wymaga podania własnych prostokątów.
 */
const ZDJECIE_C6 = {
  arkusz: [188, 500, 613, 410],
  naMm: 627 / 162,
  probki: [[188, 500, 613, 410], [600, 275, 160, 155]],
};
/**
 * Ułożenie tekstury na: tylnej kopercie, korpusie, dolnej klapce i klapce zamykającej.
 * Każda część dostaje inny fragment, a linia lustrzanego powielenia wypada poza widocznym polem.
 */
const ulozenie = (W, H) => [[1, -1, -2, H - 4], [-1, -1, W - 2, H - 4], [1, 1, -2, 25], [-1, 1, W - 2, -20]];
/**
 * Plama światła na metalicznym papierze: środek na przedniej i na tylnej kopercie, w ułamku kadru.
 * Leży tam, gdzie na zdjęciu dostawcy: bliżej lewego brzegu, powyżej środka koperty.
 */
const PLAMA = { klapka: [[0.53, 0.37], [0.15, 0.42]], przod: [[0.52, 0.46], [0.16, 0.36]] };
const K = KANALY;
const stop = (tekst) => { console.error(tekst); process.exit(1); };
const luminancja = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

const { values: o } = parseArgs({ options: {
  format: { type: 'string', default: 'C6' },
  wzory: { type: 'string' }, wynik: { type: 'string' }, kolory: { type: 'string' }, strona: { type: 'string', default: 'obie' },
  probki: { type: 'string', default: '320' }, rozmiar: { type: 'string', default: String(KADR) }, pamiec: { type: 'string' },
} });
if (!o.wzory || !o.wynik) stop('Podaj --wzory <folder ze zdjęciami papieru> i --wynik <folder>');
if (!FORMATY[o.format]) stop(`--format przyjmuje ${Object.keys(FORMATY).join(' albo ')}`);
const FORMAT = o.format;
if (!['klapka', 'przod', 'obie'].includes(o.strona)) stop('--strona przyjmuje klapka, przod albo obie');

const spis = JSON.parse(readFileSync(new URL('./kolory.json', import.meta.url), 'utf8'))[FORMAT];
const wybrane = o.kolory ? o.kolory.split(',').map((n) => spis.find((k) => k.nazwa === n) ?? stop(`Nie ma koloru „${n}” w kolory.json`)) : spis;
const { niebo, krzywa } = JSON.parse(readFileSync(new URL('./swiatlo.json', import.meta.url), 'utf8'));
mkdirSync(o.wynik, { recursive: true });

// Papier bez wyraźnej barwy (perłowa biel) nie ma czego przesuwać w cieniu: różnica ze zdjęcia to balans bieli.
const nasycenie = (c) => 1 - Math.min(...c) / Math.max(...c);

const papiery = await Promise.all(wybrane.map(async (opis) => {
  const plik = path.join(o.wzory, opis.zdjecie), meta = await sharp(plik).metadata();
  if (!opis.kadr && (meta.width !== meta.height || meta.width < 900)) stop(`${opis.zdjecie} ma ${meta.width} × ${meta.height} px, a kadr dostawcy to kwadrat ok. 1100 px. Dostosuj ZDJECIE_C6.`);
  const farba = Object.keys(KOLOR_NADRUKU).find((k) => KOLOR_NADRUKU[k].includes(opis.nazwa)) ?? stop(`Dopisz kolor nadruku dla „${opis.nazwa}” w nadruk.mjs`);
  const kadr = opis.kadr ?? ZDJECIE_C6, skala = opis.kadr ? 1 : meta.width / 1100, px = (r) => r.map((v) => Math.round(v * skala));
  const { tekstura, kolor, barwa } = await papierZeZdjecia(plik, { arkusz: px(kadr.arkusz), naMm: kadr.naMm * skala, probki: kadr.probki.map(px), rozsiew: kadr.rozsiew ?? FORMAT !== 'C6', bok: Math.max(200, FORMATY[FORMAT].W + 20) });
  return { ...opis, farba, tekstura, cel: kolor.map((c, k) => c * (opis.jasnosc ?? 1) * (opis.balans?.[k] ?? 1)), barwa: opis.polysk && nasycenie(kolor) > 0.2 ? barwa : [1, 1, 1] };
}));

async function zapisz(buf, N, nazwa, opis) {
  const rdzen = path.join(o.wynik, `${nazwa}-koperty-${opis}-${FORMAT.toLowerCase()}`), obraz = () => sharp(buf, { raw: { width: N, height: N, channels: 3 } });
  await Promise.all([
    obraz().png().toFile(`${rdzen}.png`),
    ...[1200, 640, 320].filter((v) => v <= N).map((w) => obraz().resize(w).webp({ quality: 86, smartSubsample: true }).toFile(`${rdzen}-${w}.webp`)),
  ]);
}

/** Światło sceny z pamięci albo z renderu. */
async function swiatloSceny(strona, scena, farby, wspolne, N) {
  const plik = o.pamiec && path.join(o.pamiec, `swiatlo-${FORMAT === 'C6' ? '' : `${FORMAT}-`}${strona}-${N}-${o.probki}.f32`);
  if (plik && existsSync(plik)) { const b = readFileSync(plik); return { dane: new Float32Array(b.buffer, b.byteOffset, b.length / 4), KAN: K.nadruki + farby.length }; }
  const wynik = await licz(scena, { ...wspolne, tryb: 'swiatlo', rozmiar: N, spp: Number(o.probki), nadruki: farby });
  if (plik) { mkdirSync(o.pamiec, { recursive: true }); writeFileSync(plik, wynik.dane); }
  return wynik;
}

for (const strona of o.strona === 'obie' ? ['klapka', 'przod'] : [o.strona]) await renderuj(strona);

async function renderuj(strona) {
  const scena = zbudujScene(FORMAT, strona), farby = await nadruki(FORMAT, strona), N = Number(o.rozmiar), P = N * N;
  const [px, py] = FORMATY[FORMAT].srodek ?? [0, 0], kamera = { ...KAMERA, f: KAMERA.f / (FORMATY[FORMAT].powiekszenie ?? 1), cx: KAMERA.cx + px, cy: KAMERA.cy + py };
  const wspolne = { kamera, podloze: 0.85, niebo: Float64Array.from(niebo), wariantyUV: ulozenie(scena.W, scena.H) };
  const { dane, KAN } = await swiatloSceny(strona, scena, farby, wspolne, N);
  const { dane: ziarna, KAN: KZ } = await licz(scena, { ...wspolne, tryb: 'ziarno', rozmiar: N, spp: 32, tekstury: papiery.map((p) => p.tekstura) });

  // Odszumianie światła na papierze. Wewnątrz jednej części koperty uśredniamy sąsiadów o podobnej
  // jasności, a piksele na krawędzi tylko z innymi pikselami krawędzi, więc wygładza się sama linia.
  const E = 5, swiatlo = new Float32Array(P * E), jasnosc = new Float32Array(P), wzor = new Float32Array(P), czysty = new Uint8Array(P);
  for (let i = 0; i < P; i++) { const q = i * KAN; jasnosc[i] = dane[q] + dane[q + 1] / 2 + dane[q + 2] / 4; czysty[i] = dane[q + K.krycie] > 0.9999 && Math.abs(dane[q + K.material] - Math.round(dane[q + K.material])) < 1e-4 ? 1 : 0; }
  const ta = (i, j) => czysty[j] && dane[j * KAN + K.material] === dane[i * KAN + K.material];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { // jasność porównujemy na średniej 3 × 3
    const i = y * N + x; if (!czysty[i]) continue; let s = 0, w = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const j = i + b * N + a; if (ta(i, j)) { s += jasnosc[j]; w++; } }
    wzor[i] = s / w;
  }
  const Z = Math.max(1, Math.round((4 * N) / KADR)), ZK = Math.max(1, Math.round((3 * N) / KADR));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, krycie = dane[i * KAN + K.krycie]; if (!krycie) continue;
    const r = czysty[i] ? Z : ZK, g0 = wzor[i] || jasnosc[i], m0 = dane[i * KAN + K.material] / krycie; let w = 0;
    for (let b = Math.max(0, y - r); b <= Math.min(N - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(N - 1, x + r); a++) {
      const j = b * N + a, q = j * KAN; let c = Math.exp(-((a - x) ** 2 + (b - y) ** 2) / (r * r)), dz = 1;
      if (czysty[i]) { if (!ta(i, j)) continue; const d = ((wzor[j] || jasnosc[j]) / g0 - 1) / 0.12; c *= Math.exp(-0.5 * d * d); }
      else { dz = dane[q + K.krycie]; if (czysty[j] || !dz) continue; const d = (dz - krycie) / 0.25, e = (dane[q + K.material] / dz - m0) / 0.35; c *= dz * Math.exp(-0.5 * (d * d + e * e)); }
      w += c; for (let k = 0; k < E; k++) swiatlo[i * E + k] += (c * dane[q + k]) / dz;
    }
    for (let k = 0; k < E; k++) swiatlo[i * E + k] /= w;
  }

  // Cień na podłożu wygładzamy tylko poza kopertą. Gaśnie przed brzegiem kadru, żeby na białej
  // stronie nie było widać krawędzi zdjęcia.
  const R = Z, cien = new Float32Array(P * 4), gasniecie = new Float32Array(P);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (dane[i * KAN + K.krycie] >= 1) continue; let w = 0;
    for (let b = Math.max(0, y - R); b <= Math.min(N - 1, y + R); b++) for (let a = Math.max(0, x - R); a <= Math.min(N - 1, x + R); a++) { const q = (b * N + a) * KAN; w += 1 - dane[q + K.krycie]; for (let k = 0; k < 4; k++) cien[i * 4 + k] += dane[q + K.podloze + k]; }
    for (let k = 0; k < 4; k++) cien[i * 4 + k] /= w;
    gasniecie[i] = gladko(Math.min(x, y, N - 1 - x, N - 1 - y) / (0.075 * N));
  }

  // Średnie światło na kopertach w środku kadru: z niego dobieramy odbijalność papieru.
  const srednie = new Float64Array(E); let ile = 0;
  for (let y = 0; y < N; y++) for (let x = Math.round(N * 0.38); x < N * 0.9; x++) { const i = y * N + x; if (dane[i * KAN + K.krycie] > 0.999) { ile++; for (let k = 0; k < E; k++) srednie[k] += swiatlo[i * E + k]; } }
  for (let k = 0; k < E; k++) srednie[k] /= ile;

  for (let nr = 0; nr < papiery.length; nr++) {
    const { nazwa, cel, barwa, farba, polysk = 0, ziarno: sila = 1, odblask } = papiery[nr], blask = (polysk * srednie[0]) / srednie[4];
    const papier = (a, e, q) => a * ((1 - polysk) * e[q] + blask * e[q + 4]) + a * a * (e[q + 1] + a * (e[q + 2] + a * e[q + 3]));
    // odbijalność, przy której koperta w tym świetle ma kolor ze zdjęcia
    const albedo = cel.map((c) => { let a = c; for (let t = 0; t < 40; t++) a *= c / papier(a, srednie, 0); return a; });
    const cL = [1, 2, 3].map((n) => luminancja(albedo.map((a) => a ** n)));
    // Jasny papier nie ma zapasu do bieli, więc światła powyżej średniej ściskamy: koperta nie zlewa się z tłem.
    const jasny = gladko((luminancja(cel) - 0.45) / 0.35), zapas = Math.min(papiery[nr].zapas ?? 1, 0.045 + 0.95 * (1 - jasny));
    // Kontrast zmierzony na papierze matowym i ciemnym. Na jasnym i na błyszczącym byłby za duży.
    const kontrast = polysk ? 1.15 : krzywa - 0.35 * jasny;
    const ton = (v, c, k) => { const t = Math.pow(Math.max(0, v) / c, kontrast * barwa[k]); return c * (t > 1 && zapas < 0.99 ? 1 + zapas * (1 - Math.exp(-(t - 1) / zapas)) : t); };
    const FARBA = farba === 'bialy' ? 0.96 : 0.012;
    /** Ile światła dokłada plama w pikselu: 0 poza metalicznym papierem. */
    const plama = (i, m) => {
      if (!odblask) return 0;
      const [x, y] = PLAMA[strona][scena.tyl.materialy.includes(Math.round(m)) ? 1 : 0], r = odblask.promien * N;
      return odblask.sila * Math.exp(-0.5 * (((i % N) - x * N) ** 2 + (Math.floor(i / N) - y * N) ** 2) / (r * r));
    };
    /** Składa obraz: gładki (`d` = -1) albo z wybranym nadrukiem. */
    const zloz = (d) => {
      const buf = Buffer.alloc(P * 3);
      for (let i = 0; i < P; i++) {
        const q = i * KAN, krycie = dane[q + K.krycie], b = krycie ? plama(i, dane[q + K.material] / krycie) : 0;
        const z = ziarna[i * KZ] ? Math.max(0, 1 + sila * (1 + b * (odblask?.ziarno ?? 0)) * (ziarna[i * KZ + 1 + nr] / ziarna[i * KZ] - 1)) : 1;
        const podloze = krycie < 1 ? 1 - (1 - Math.min(1, (cien[i * 4] + cL[0] * cien[i * 4 + 1] + cL[1] * cien[i * 4 + 2] + cL[2] * cien[i * 4 + 3]) * 1.02)) * gasniecie[i] : 0;
        const f = krycie && d >= 0 ? dane[q + K.nadruki + d] / krycie : 0;
        const kolor = krycie ? cel.map((c, k) => ton(papier(albedo[k], swiatlo, i * E), c, k)) : [0, 0, 0];
        const druk = f ? FARBA * (kolor[1] / cel[1]) : 0; // farba łapie to samo światło co papier
        for (let k = 0; k < 3; k++) buf[i * 3 + k] = Math.round(naSrgb(krycie * ((1 - f) * kolor[k] * (1 + b) * z + f * druk) + (1 - krycie) * podloze));
      }
      return buf;
    };
    await zapisz(zloz(-1), N, nazwa, strona === 'przod' ? 'ozdobne-przod' : 'ozdobne');
    for (let d = 0; d < farby.length; d++) await zapisz(zloz(d), N, nazwa, farby[d].plik);
    console.log(`${strona} ${nazwa}: papier ${hex(cel)}, nadruk ${farba}, odbijalność ${albedo.map((a) => a.toFixed(2)).join(' ')}${polysk ? `, barwa cienia ${barwa.map((a) => a.toFixed(2)).join(' ')}` : ''}`);
  }
}
