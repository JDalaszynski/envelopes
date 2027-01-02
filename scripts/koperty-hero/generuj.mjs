#!/usr/bin/env node
/**
 * Dwie koperty do hero strony głównej: tył z zamknięciem i przód z logo Envelopes.
 *
 * Każda koperta to osobny plik z przezroczystym tłem, bo w hero poruszają się niezależnie.
 * Papier pochodzi ze zdjęcia prawdziwej koperty, a światło i cień liczy śledzenie promieni,
 * tym samym rendererem co zdjęcia kopert z logo (`scripts/koperty-logo`).
 *
 *   node scripts/koperty-hero/generuj.mjs                 oba pliki do `public/images/hero/`
 *   node scripts/koperty-hero/generuj.mjs --tylko przod   jedna koperta (`tyl` albo `przod`)
 *   node scripts/koperty-hero/generuj.mjs --webp          zapisuje WebP od nowa z oryginałów PNG
 *
 * Opcje: --probki <n> (jakość, domyślnie 128), --szer <px> (domyślnie 2400),
 *        --wynik <folder> (próba: sam PNG, bez zmiany plików strony).
 * Oryginały PNG trafiają do `.data/source-images/hero/`, poza git i poza serwer.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import sharp from 'sharp';

import { zbudujBVH } from '../koperty-c6/promienie.mjs';
import { FORMATY, linia } from '../koperty-c6/scena.mjs';
import { naSrgb } from '../koperty-c6/tekstura.mjs';
import { koperta, MATERIAL, Siatka } from '../koperty-logo/scena.mjs';
import { gladko, KANALY, lampa, licz, lin, norm, sciezka, wczytajPapier, wlokna, xmp } from '../koperty-logo/wspolne.mjs';

const { values: o } = parseArgs({ options: {
  tylko: { type: 'string', default: '' }, webp: { type: 'boolean' }, probki: { type: 'string', default: '128' },
  szer: { type: 'string', default: '2400' }, wynik: { type: 'string' },
} });

const PAPIER = 'niebieskie';
/**
 * Włókna ze zdjęcia niebieskiego papieru, a odcień z poprzedniego zdjęcia w hero, żeby strona nie
 * zmieniła barwy. Ziarno jest mocniejsze niż na zdjęciach z logo, bo w hero kopertę widać z bliska.
 */
const CECHY = { kolor: [30, 74, 109].map(lin), ziarno: 0.85, wlokienka: 0.015, wlokna: 0.42, szew: 0.62, zagiecie: 0.75 };
const F = FORMATY.DL, { W, H } = F;

/**
 * Kąt i wysokość nad podłożem są przepisane z poprzednich zdjęć w hero, więc układ się nie zmienia.
 * `cien` to siła cienia: 1 byłaby fizyczna. Dolna koperta leży na prawie białym tle, więc jej cień jest
 * delikatny, a cień górnej pada na ciemny papier dolnej i musi je rozdzielić.
 * `kadr` to rozmiar pliku w mm. Zostawia wokół koperty miejsce na cały cień. Jeśli go zmienisz,
 * popraw też pozycje `.hero-envelope-back` i `.hero-envelope-front` w `components.css`.
 */
const KOPERTY = {
  tyl: {
    plik: 'niebieska-koperta-dl-zamkniecie', kat: -15, nad: 7, kadr: [288, 210], ziarno: 11, uchylenie: 6, cien: 0.68,
    opis: 'Niebieska koperta ozdobna DL od strony zamknięcia, z uchyloną trójkątną klapką',
  },
  przod: {
    plik: 'niebieska-koperta-dl-z-logo-envelopes', kat: 7.95, nad: 9, kadr: [288, 198], ziarno: 29, cien: 0.42,
    opis: 'Niebieska koperta ozdobna DL z białym nadrukiem logo Envelopes na przodzie',
  },
};

/* ── Logo ───────────────────────────────────────────────────── */

const NA_MM = 24; // rozdzielczość nadruku, pikseli na milimetr

/**
 * Logo Envelopes: znak przerysowany z `logo-icon.png` i napis krojem Fraunces SemiBold, jak w nagłówku strony.
 * Biała farba kryje prawie całkiem: w hero logo ma być czystsze niż na podglądzie druku w konfiguratorze.
 * Litery zamieniamy na krzywe (`napis.py`), bo sharp nie czyta krojów z pliku.
 */
async function logo(papier) {
  const { d, szer, wersaliki } = JSON.parse(execFileSync('python3', [new URL('./napis.py', import.meta.url).pathname, sciezka('public/fonts/Fraunces.ttf'), 'Envelopes'], { encoding: 'utf8' }));
  const znak = [21.2, 15.85], odstep = 8.3, pismo = 12.6 / wersaliki, calosc = znak[0] + odstep + szer * pismo;
  const pole = [calosc + 2, 24], sx = znak[0] / 776, sy = znak[1] / 581, gora = 3;
  /* Linia pisma leży 1,15 mm nad dolną krawędzią znaku */
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pole[0] * NA_MM}" height="${pole[1] * NA_MM}" viewBox="0 0 ${pole[0]} ${pole[1]}" fill="#fff">
    <g transform="translate(1 ${gora}) scale(${sx} ${sy})"><path d="M57 0H776V162L527 355Z"/><path d="M0 43L527 439L776 247V581H0Z"/></g>
    <path transform="translate(${1 + znak[0] + odstep} ${gora + znak[1] - 1.15}) scale(${pismo} ${-pismo})" d="${d}"/></svg>`;
  const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const dane = new Uint8Array(new SharedArrayBuffer(data.length)); dane.set(data);
  for (let i = 0; i < dane.length; i += 4) dane[i] = dane[i + 1] = dane[i + 2] = 255;
  const lut = new Float32Array(new SharedArrayBuffer(768 * 4)); // jedna barwa, więc tylko wartość 255
  for (let k = 0; k < 3; k++) lut[k * 256 + 255] = 0.03 * papier[k] + 0.97 * 0.94;
  return { mat: MATERIAL.przod, lut, x: (W - pole[0]) / 2, y: H / 2 - gora - znak[1] / 2, w: pole[0], h: pole[1], pw: info.width, ph: info.height, dane };
}

/* ── Scena ──────────────────────────────────────────────────── */

function scena({ kat, nad, uchylenie, ziarno }) {
  const S = new Siatka(), a = (kat * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const wektor = ([x, y, z]) => [x * c - y * s, x * s + y * c, z];
  const T = { wektor, punkt: ([u, v, w]) => { const q = wektor([u - W / 2, v - H / 2, w]); return [q[0], q[1], q[2] + nad]; } };
  const tg = Math.tan(((uchylenie ?? 0) * Math.PI) / 180);
  koperta(S, F, T, uchylenie && linia(F.klapka, W, W / 2) * tg, ziarno);
  return {
    siatka: {
      p: Float64Array.from(S.p), n: Float64Array.from(S.n), uv: Float64Array.from(S.uv),
      tri: Uint32Array.from(S.tri), mat: Uint8Array.from(S.mat), W, H, szew: F.szew,
    },
    plaszczyzny: [[0, 0, 1], [0, 0, 1], [0, 0, 1], wektor(norm([0, tg, 1]))],
  };
}

/** Kamera prosto z góry; środek koperty wypada dokładnie w środku kadru. */
function kamera(nad, N, M, naMm) {
  const daleko = 1100, os = norm([0, -0.05, 1]), wPrzod = os.map((v) => -v);
  return { poz: [0, os[1] * daleko, nad + os[2] * daleko], prawo: [1, 0, 0], gora: [0, os[2], -os[1]], wPrzod, f: naMm * daleko, cx: N / 2, cy: M / 2, ostrosc: daleko, przyslona: 3 };
}

/* Duże okno u góry, lekko z lewej i blisko stołu. Koperta łagodnie ciemnieje ku dołowi, a cień
   pada pod obie krawędzie klapki. Resztę dopełnia pokój. */
function oswietlenie(nad) {
  const cel = [0, 0, nad], ku = norm([-0.3, 0.75, 0.58]), gradient = 0.55;
  return {
    swiatla: [lampa([-230, 590, 500], 190, 0.64, cel), lampa([160, 260, 980], 150, 0.08, cel)],
    kopula: { sila: 0.3, ku, gradient, norma: 1 / (1 + (gradient * 2 * ku[2]) / 3) },
  };
}

/* ── Obraz ──────────────────────────────────────────────────── */

const ton = (v) => (v <= 0.85 ? v : 0.85 + 0.15 * (1 - Math.exp(-(v - 0.85) / 0.15)));
/** Barwa cienia: granatowa czerń, jak odbicie papieru */
const BARWA_CIENIA = [18, 28, 44];

/** Koperta z przezroczystym tłem i cieniem w kanale alfa. */
function zlozObraz(d, N, M, spp, sila) {
  const buf = Buffer.alloc(N * M * 4), R = 4;
  let los = 7; const szum = () => { los = (Math.imul(los, 1664525) + 1013904223) >>> 0; return los / 4294967296; };
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, q = i * KANALY, kr = d[q + 3] / spp; let cien = 0;
    if (kr < 1) {
      /* Wygładzamy tylko światło podłoża, więc krawędź koperty zostaje ostra */
      let s = 0, w = 0;
      for (let b = Math.max(0, y - R); b <= Math.min(M - 1, y + R); b++) for (let a = Math.max(0, x - R); a <= Math.min(N - 1, x + R); a++) {
        const p = (b * N + a) * KANALY, g = Math.exp(-((a - x) ** 2 + (b - y) ** 2) / 8); w += g * d[p + 7]; s += g * d[p + 5];
      }
      const zanik = gladko(Math.min(x, y, N - 1 - x, M - 1 - y) / (0.05 * N));
      /* Przeglądarka nakłada warstwy w sRGB, więc ubytek światła przeliczamy na krycie w tej skali */
      cien = Math.max(0, 1 - Math.max(0, w ? s / w : 1) ** (1 / 2.2) - 0.004) * sila * zanik;
    }
    const alfa = kr + (1 - kr) * cien, z = ((szum() + szum() + szum()) / 1.5 - 1) * 0.8 * kr;
    for (let k = 0; k < 3; k++) {
      const papier = kr ? naSrgb(ton(d[q + k] / spp / kr)) + z : 0;
      buf[i * 4 + k] = alfa ? Math.round(Math.max(0, Math.min(255, (kr * papier + (1 - kr) * cien * BARWA_CIENIA[k]) / alfa))) : 0;
    }
    buf[i * 4 + 3] = Math.round(255 * alfa);
  }
  return buf;
}

async function zapisz(png, { plik, opis }) {
  if (o.wynik) { mkdirSync(o.wynik, { recursive: true }); writeFileSync(path.join(o.wynik, `${plik}.png`), png); return 'próba'; }
  const oryginaly = sciezka('.data/source-images/hero/'), strona = sciezka('public/images/hero/');
  mkdirSync(oryginaly, { recursive: true }); mkdirSync(strona, { recursive: true });
  writeFileSync(`${oryginaly}${plik}.png`, png);
  const wagi = [];
  for (const w of [480, 800, 1200, 1600]) {
    const info = await sharp(png).resize(w, null, { kernel: 'lanczos3' }).withXmp(xmp(opis)).webp({ quality: 88, alphaQuality: 92, effort: 6, smartSubsample: true }).toFile(`${strona}${plik}-${w}.webp`);
    wagi.push(`${w} px ${Math.round(info.size / 1024)} kB`);
  }
  return wagi.join(', ');
}

for (const [strona, k] of Object.entries(KOPERTY)) {
  if (!strona.includes(o.tylko)) continue;
  if (o.webp) { console.log(`${k.plik}: ${await zapisz(readFileSync(sciezka(`.data/source-images/hero/${k.plik}.png`)), k)}`); continue; }
  const start = Date.now(), N = Number(o.szer), naMm = N / k.kadr[0], M = Math.round(k.kadr[1] * naMm), spp = Number(o.probki);
  const { siatka, plaszczyzny } = scena(k);
  const papier = { ...(await wczytajPapier(PAPIER, 'DL', W)), ...CECHY };
  const d = await licz({
    scena: siatka, bvh: zbudujBVH(siatka), kamera: kamera(k.nad, N, M, naMm), spp, papier, plaszczyzny, drobne: wlokna(),
    druki: strona === 'przod' ? [await logo(papier.kolor)] : [], ...oswietlenie(k.nad),
    przod: { x: 1e6, y: 1e6, c: 1, s: 0 }, // na scenie jest jedna koperta, więc nic nie leży przed nią
    ulozenie: [[1, -1, -2, H - 4], [-1, -1, W - 2, H - 4], [1, 1, -2, 25], [-1, 1, W - 2, -20]],
  }, N, M);
  const png = await sharp(zlozObraz(d, N, M, spp, k.cien), { raw: { width: N, height: M, channels: 4 } }).png().toBuffer();
  console.log(`${k.plik}: ${N} × ${M}, ${await zapisz(png, k)} (${Math.round((Date.now() - start) / 1000)} s)`);
}
