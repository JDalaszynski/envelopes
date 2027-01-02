/**
 * Wspólne części rendererów kopert: papier ze zdjęć dostawcy, barwa druku, lampy, podział
 * obrazu na wątki i metadane. Korzystają z nich `koperty-logo` i `koperty-hero`.
 */
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';

import sharp from 'sharp';

import { naSrgb, papierZeZdjecia } from '../koperty-c6/tekstura.mjs';

const ROOT = new URL('../../', import.meta.url);
export const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const luminancja = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const sciezka = (p) => new URL(p, ROOT).pathname;
const WZORY = decodeURIComponent(sciezka('Test koperty/'));
export const KANALY = 11;

/* ── Druk ───────────────────────────────────────────────────── */

export const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Papiery drukowane bez białej farby pod spodem (`needsWhiteUnderprint` w `catalog.ts`) */
const BEZ_PODDRUKU = ['biale', 'biale-perlowe', 'ecru'];

/**
 * Druk na tym papierze: dla każdej składowej R, G, B i każdej wartości 0–255 w projekcie barwa po
 * wydruku. Ten sam wzór i te same liczby co w konfiguratorze (`printedColor` w `individual/paper.ts`):
 * biały poddruk kryje w 87%, a farba ma na nim 72% siły, więc kolory są trochę wypłowiałe.
 */
export function poWydruku(papier, nazwa) {
  const p = papier.map(naSrgb), lut = new Float32Array(new SharedArrayBuffer(768 * 4));
  for (let i = 0; i < 3; i++) for (let c = 0; c < 256; c++) {
    lut[i * 256 + c] = lin(BEZ_PODDRUKU.includes(nazwa) ? (p[i] * c) / 255 : (p[i] * 0.13 + 255 * 0.87) * (1 - (1 - c / 255) * 0.72));
  }
  return lut;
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
export function wlokna() {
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

export async function wczytajPapier(nazwa, format, W) {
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

export const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Okrągła lampa skierowana w `cel`; `udzial` to jej część światła na środku przedniej koperty. */
export function lampa(poz, promien, udzial, cel) {
  const d = cel.map((c, i) => c - poz[i]), os = norm(d), t = norm(cross(os, [0.3, 1, 0.1])), b = cross(os, t);
  return { poz, promien, os, t, b, moc: (udzial * (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)) / -os[2] };
}

/* ── Render ─────────────────────────────────────────────────── */

export async function licz(dane, szer, wys) {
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

const xml = (tekst) => tekst.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const xmp = (opis) => `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${xml(opis)}</rdf:li></rdf:Alt></dc:description>
<dc:creator><rdf:Seq><rdf:li>Envelopes</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© Envelopes</rdf:li></rdf:Alt></dc:rights>
<photoshop:Credit>Envelopes</photoshop:Credit>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
