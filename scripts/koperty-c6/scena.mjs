/**
 * Geometria sceny: dwie stojące koperty, jedna klapką, druga przodem do widza.
 *
 * Wszystko jest w prawdziwych milimetrach: DL ma dokładnie 220 × 110 mm, C6 162 × 114 mm,
 * a K4 155 × 155 mm. Ustawienie pary kopert pochodzi z pierwszych zdjęć DL w sklepie.
 */
export const KADR = 1200;

/** Zwykła kamera z osią w środku kadru. `f` w pikselach kadru 1200 (ok. 150 mm dla pełnej klatki). */
export const KAMERA = { f: 5000, cx: KADR / 2, cy: KADR / 2, pitch: (19 * Math.PI) / 180, roll: 0, poz: [0, 420.21, 1018.43] };

/**
 * Lewy dolny narożnik każdej koperty na podłożu (mm) i obrót w radianach. Koperty stoją pionowo.
 * Obrót jest dobrany do pochylenia kamery tak, żeby skrót długości i wysokości się równoważył:
 * koperta ma wtedy proporcję 1,42 także na płaskim obrazie.
 */
const OBROT = (18.4 * Math.PI) / 180;
export const UKLAD = { przod: { x: -39.96, z: 0, yaw: OBROT }, tyl: { x: -114.92, z: -27.05, yaw: OBROT } };

/**
 * Wymiary i wykrój klapek w mm, zmierzone na zdjęciach prawdziwych kopert DL, C6 i K4.
 *  klapka: linia boczna d(u) = ramie + skos·u, `promien` zaokrągla czubek,
 *          `ramieK` mówi, jak szybko linia odchodzi od narożnika.
 *  szew:   krawędź dolnej klapki, liczona od dołu koperty.
 *          `kreska` przyciemnia prawą krawędź klapki, bo światło pada z tej strony i szew by zniknął.
 *  srodek: przesunięcie kadru w pikselach (cx, cy), żeby para kopert stała pośrodku.
 *  powiekszenie: ile razy koperta jest dłuższa od C6. O tyle rozsuwa się para i oddala kadr,
 *          więc koperty każdego formatu stoją na zdjęciu w tym samym miejscu.
 *  cienTylu: na jakiej części wysokości cień przedniej koperty na tylnej jest pełny, a na jakiej
 *          znika, na końcu jego siła. Bez tego przednia koperta zaciemnia tylną aż po górny róg, czego nie ma na zdjęciach DL.
 */
export const FORMATY = {
  DL: {
    W: 220, H: 110, grubosc: 0.45, wypuklosc: 1.0, odstajeKlapka: 5,
    klapka: { ramie: 4.73, skos: 0.522, promien: 2.2, ramieK: 1.1 },
    szew: { ramie: 5.2, skos: 0.493, promien: 5, ramieK: 3.5, kreska: 0.2 },
    cienTylu: [0.35, 0.82, 0.8], powiekszenie: 220 / 162, srodek: [2, 6],
  },
  C6: {
    W: 162, H: 114, grubosc: 0.45, wypuklosc: 1.0, odstajeKlapka: 5,
    klapka: { ramie: 5.0, skos: 0.852, promien: 4, ramieK: 1.6 },
    szew: { ramie: 7.2, skos: 0.817, promien: 5, ramieK: 1.8 },
    cienTylu: [0.35, 0.82, 0.8],
  },
  K4: {
    W: 155, H: 155, grubosc: 0.45, wypuklosc: 1.0, odstajeKlapka: 5.5,
    klapka: { ramie: 8.35, skos: 1.173, promien: 3.3, ramieK: 1.85 },
    szew: { ramie: 9.5, skos: 1.17, promien: 5, ramieK: 1.8, kreska: 0.2 },
    cienTylu: [0.35, 0.82, 0.8], srodek: [23, 86],
  },
};

const PAPIER = 0.24; // grubość arkusza 115 g/m² z lekkim odstępem, mm

export function linia(k, W, u) {
  const x = Math.min(u, W - u);
  const doSrodka = W / 2 - x;
  const prosta = k.ramie + k.skos * (W / 2 - Math.sqrt(doSrodka * doSrodka + k.promien * k.promien));
  return Math.max(0, prosta - k.ramie * Math.exp(-x / k.ramieK));
}
const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

class Siatka {
  constructor() { this.p = []; this.n = []; this.uv = []; this.tri = []; this.mat = []; }
  /** Płat nx × ny opisany funkcją (i, j) → {p, uv}; normalne liczone z siatki. */
  plat(us, vs, fn, mat, T) {
    const baza = this.p.length / 3, nx = us.length, ny = vs.length;
    const P = [], UV = [];
    for (const v of vs) for (const u of us) { const r = fn(u, v); P.push(r.p); UV.push(r.uv); }
    const N = P.map(() => [0, 0, 0]);
    const dodaj = (a, b, c) => {
      const e = sub(P[b], P[a]), f = sub(P[c], P[a]); const n = cross(e, f);
      if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-16) return;
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += n[k];
      this.tri.push(baza + a, baza + b, baza + c); this.mat.push(mat);
    };
    for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      const a = j * nx + i;
      dodaj(a, a + 1, a + nx + 1); dodaj(a, a + nx + 1, a + nx);
    }
    for (let i = 0; i < P.length; i++) {
      const w = T.punkt(P[i]), n = norm(T.wektor(norm(N[i])));
      this.p.push(...w); this.n.push(...n); this.uv.push(...UV[i]);
    }
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function podzial(a, b, n) { return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); }
/** Podział zagęszczony przy krawędziach i na czubku klapki. */
function podzialU(W) {
  const s = new Set();
  for (let u = 0; u <= 14; u += 0.2) { s.add(+u.toFixed(3)); s.add(+(W - u).toFixed(3)); }
  for (let u = 14; u <= W - 14; u += 1) s.add(+u.toFixed(3));
  for (let u = W / 2 - 14; u <= W / 2 + 14; u += 0.3) s.add(+u.toFixed(3));
  return [...s].sort((a, b) => a - b);
}

function koperta(S, F, poz, stronaKlapki, tekstury) {
  const { W, H } = F;
  const cy = Math.cos(poz.yaw), sy = Math.sin(poz.yaw);
  const wektor = ([a, b, c]) => [cy * a + sy * c, b, -sy * a + cy * c];
  const podnies = 0.02;
  const T = { wektor, punkt: (p) => { const q = wektor(p); return [q[0] + poz.x, q[1] + podnies, q[2] + poz.z]; } };
  const r = F.grubosc / 2;
  const wyp = (u, v) => {
    const e = gladko(Math.min(u, W - u) / 30) * gladko(Math.min(v, H - v) / 26);
    return r + (F.wypuklosc / 2) * e;
  };
  const us = podzial(r, W - r, 90), vs = podzial(r, H - r, 60);
  // Korpus: strona widoczna (w > 0), strona odwrotna i zaokrąglone krawędzie.
  S.plat(us, vs, (u, v) => ({ p: [u, v, wyp(u, v)], uv: [u, v] }), tekstury.korpus, T);
  S.plat(us, vs, (u, v) => ({ p: [W - u, v, -wyp(W - u, v)], uv: [u, v] }), tekstury.korpus, T);
  const luk = podzial(-Math.PI / 2, Math.PI / 2, 8);
  const brzeg = (fn, os, kier) => S.plat(os, kier > 0 ? luk : [...luk].reverse(), fn, tekstury.korpus, T);
  brzeg((u, a) => ({ p: [u, H - r + r * Math.cos(a), r * Math.sin(a)], uv: [u, H - 0.5] }), us, -1);
  brzeg((u, a) => ({ p: [u, r - r * Math.cos(a), r * Math.sin(a)], uv: [u, 0.5] }), us, 1);
  brzeg((v, a) => ({ p: [r - r * Math.cos(a), v, r * Math.sin(a)], uv: [0.5, v] }), vs, -1);
  brzeg((v, a) => ({ p: [W - r + r * Math.cos(a), v, r * Math.sin(a)], uv: [W - 0.5, v] }), vs, 1);
  if (!stronaKlapki) return;

  const gu = podzialU(W).filter((u) => u >= 0.12 && u <= W - 0.12);
  // Dolna klapka przyklejona na bocznych: arkusz wyżej o grubość papieru.
  const b = (u) => Math.max(r, linia(F.szew, W, u));
  const wDol = (u, v) => wyp(u, v) + PAPIER * gladko((v - r) / 1.5) * gladko(Math.min(u, W - u) / 1.2);
  const ts = podzial(0, 1, 40);
  S.plat(gu, ts, (u, t) => { const v = r + (b(u) - r) * t; return { p: [u, v, wDol(u, v)], uv: [u, v] }; }, tekstury.dol, T);
  S.plat(gu, [0, 1], (u, t) => { const v = b(u); return { p: [u, v, wDol(u, v) * (1 - t) + (wyp(u, v) - 0.05) * t], uv: [u, v] }; }, tekstury.dol, T);

  // Klapka zamykająca: zawias na górnej krawędzi, odstaje tym mocniej, im dalej od niego.
  const D = linia(F.klapka, W, W / 2);
  const d = (u) => Math.max(0.05, linia(F.klapka, W, u));
  const wKl = (u, y) => {
    const v = Math.max(r, H - r - y), m = gladko(y / 2.5);
    return wyp(u, v) + PAPIER * 2.4 * m + F.odstajeKlapka * Math.pow(y / D, 0.8);
  };
  const tk = podzial(0, 1, 60);
  const gora = (u, t) => { const y = d(u) * t; return { p: [u, H - r - y, wKl(u, y)], uv: [u, H - y] }; };
  S.plat(gu, [...tk].reverse(), gora, tekstury.klapka, T);
  // spód klapki i przekrój arkusza na krawędzi
  S.plat(gu, tk, (u, t) => { const g = gora(u, t); const y = d(u) * t; return { p: [g.p[0], g.p[1], g.p[2] - PAPIER * gladko(y / 2.5)], uv: g.uv }; }, tekstury.klapka, T);
  S.plat(gu, [0, 1], (u, t) => { const y = d(u), g = gora(u, 1); return { p: [g.p[0], g.p[1], g.p[2] - PAPIER * gladko(y / 2.5) * (1 - t)], uv: g.uv }; }, tekstury.klapka, T);
}

/**
 * Buduje siatkę sceny. Materiał = numer wariantu ułożenia tekstury (0–3).
 * `strona` mówi, co stoi na pierwszym planie: `klapka` jak na zdjęciach kopert gładkich
 * albo `przod` jak na zdjęciach z nadrukiem (gładki przód, z tyłu koperta z klapką).
 */
export function zbudujScene(format, strona = 'klapka') {
  const F = FORMATY[format], S = new Siatka(), s = F.powiekszenie ?? 1;
  const uklad = Object.fromEntries(Object.entries(UKLAD).map(([k, u]) => [k, { x: u.x * s, z: u.z * s, yaw: u.yaw }]));
  const [zKlapka, gladka] = strona === 'przod' ? [uklad.tyl, uklad.przod] : [uklad.przod, uklad.tyl];
  koperta(S, F, gladka, false, { korpus: 0 });
  koperta(S, F, zKlapka, true, { korpus: 1, dol: 2, klapka: 3 });
  const scena = {
    p: Float64Array.from(S.p), n: Float64Array.from(S.n), uv: Float64Array.from(S.uv),
    tri: Uint32Array.from(S.tri), mat: Uint8Array.from(S.mat), W: F.W, H: F.H, szew: F.szew,
  };
  if (F.cienTylu) scena.tyl = { materialy: strona === 'przod' ? [1, 2, 3] : [0], cien: F.cienTylu };
  return scena;
}

/** Sama tylna koperta: na niej liczymy światło tam, gdzie cień przedniej ma już nie sięgać. */
export function tylkoTyl(scena) {
  const tri = [], mat = [];
  for (let t = 0; t < scena.mat.length; t++) if (scena.tyl.materialy.includes(scena.mat[t])) { tri.push(...scena.tri.subarray(t * 3, t * 3 + 3)); mat.push(scena.mat[t]); }
  return { ...scena, tri: Uint32Array.from(tri), mat: Uint8Array.from(mat) };
}
