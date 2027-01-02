/**
 * Dwie koperty leżące na białym tle: z tyłu strona z zamknięciem, na niej przód.
 *
 * Wszystko w milimetrach, oś z w górę, podłoże to z = 0. Wykrój klapek i wymiary są
 * te same, co na zdjęciach katalogowych (`scripts/koperty-c6/scena.mjs`), a układy
 * te same, co na zdjęciach projektów (`scripts/koperty-projekty/kompozycje.tsx`).
 */
import { FORMATY, linia } from '../koperty-c6/scena.mjs';

/** Numery materiałów: każda część koperty dostaje inny fragment papieru. */
export const MATERIAL = { przod: 0, tyl: 1, dolnaKlapka: 2, klapka: 3 };

const ARKUSZ = 0.2; // grubość papieru 115 g/m² z odstępem na klej
export const WYPUKLOSC = 0.9; // ile pusta koperta puchnie w środku
export const PROMIEN = 0.24; // promień zagięcia na krawędzi

const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const podzial = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/**
 * Nierówność papieru: żadna prawdziwa koperta nie jest idealnie płaska. Kilka fal
 * o losowym kierunku, od szerokich łuków po drobne wgłębienia, razem poniżej 0,3 mm.
 */
function falowanie(ziarno) {
  let s = ziarno; const los = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const fale = [[0.15, 190], [0.1, 120], [0.055, 74], [0.03, 46], [0.014, 27], [0.008, 17]].flatMap(([a, dl]) => [0, 1, 2].map(() => {
    const kat = los() * Math.PI, k = (2 * Math.PI) / (dl * (0.8 + 0.4 * los()));
    return [a * 0.6, k * Math.cos(kat), k * Math.sin(kat), los() * 2 * Math.PI];
  }));
  return (u, v) => fale.reduce((z, [a, kx, ky, f]) => z + a * Math.sin(kx * u + ky * v + f), 0);
}

export class Siatka {
  constructor() { this.p = []; this.n = []; this.uv = []; this.tri = []; this.mat = []; }
  plat(us, vs, fn, mat, T) {
    const baza = this.p.length / 3, nx = us.length, P = [], N = [];
    for (const v of vs) for (const u of us) { const r = fn(u, v); P.push(r.p); N.push([0, 0, 0]); this.uv.push(...r.uv); }
    const dodaj = (a, b, c) => {
      const n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
      if (n[0] * n[0] + n[1] * n[1] + n[2] * n[2] < 1e-16) return;
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += n[k];
      this.tri.push(baza + a, baza + b, baza + c); this.mat.push(mat);
    };
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < nx; i++) {
      const a = j * nx + i; dodaj(a, a + 1, a + nx + 1); dodaj(a, a + nx + 1, a + nx);
    }
    P.forEach((p, i) => { this.p.push(...T.punkt(p)); this.n.push(...norm(T.wektor(norm(N[i])))); });
  }
}

/** Podział zagęszczony przy krawędziach i na czubku klapki. */
function podzialU(W) {
  const s = new Set();
  for (let u = 0.12; u <= 14; u += 0.25) { s.add(+u.toFixed(3)); s.add(+(W - u).toFixed(3)); }
  for (let u = 14; u <= W - 14; u += 1) s.add(+u.toFixed(3));
  for (let u = W / 2 - 14; u <= W / 2 + 14; u += 0.35) s.add(+u.toFixed(3));
  return [...s].sort((a, b) => a - b);
}

/**
 * Koperta w układzie własnym: u w prawo, v w górę, w do widza. `uchylenie` klapki w mm
 * na jej czubku; brak uchylenia oznacza kopertę odwróconą przodem.
 */
export function koperta(S, F, T, uchylenie, ziarno) {
  const { W, H } = F, r = PROMIEN, fala = falowanie(ziarno), zKlapka = uchylenie !== undefined;
  const korpus = zKlapka ? MATERIAL.tyl : MATERIAL.przod;
  const wyp = (u, v) => {
    const e = gladko(Math.min(u, W - u) / 34) * gladko(Math.min(v, H - v) / 30);
    return r + e * (WYPUKLOSC / 2 + fala(u, v));
  };
  const us = podzial(r, W - r, 150), vs = podzial(r, H - r, 100), luk = podzial(-Math.PI / 2, Math.PI / 2, 10);
  S.plat(us, vs, (u, v) => ({ p: [u, v, wyp(u, v)], uv: [u, v] }), korpus, T);
  S.plat(us, vs, (u, v) => ({ p: [W - u, v, -wyp(W - u, v)], uv: [u, v] }), korpus, T);
  const brzeg = (fn, os, kier) => S.plat(os, kier > 0 ? luk : [...luk].reverse(), fn, korpus, T);
  brzeg((u, a) => ({ p: [u, H - r + r * Math.cos(a), r * Math.sin(a)], uv: [u, H - 0.5] }), us, -1);
  brzeg((u, a) => ({ p: [u, r - r * Math.cos(a), r * Math.sin(a)], uv: [u, 0.5] }), us, 1);
  brzeg((v, a) => ({ p: [r - r * Math.cos(a), v, r * Math.sin(a)], uv: [0.5, v] }), vs, -1);
  brzeg((v, a) => ({ p: [W - r + r * Math.cos(a), v, r * Math.sin(a)], uv: [W - 0.5, v] }), vs, 1);
  if (!zKlapka) return;

  const gu = podzialU(W);
  /* Dolna klapka sklejona z bocznymi: jej krawędź to prawdziwy stopień, a nie linia */
  const b = (u) => Math.max(r, linia(F.szew, W, u));
  const wDol = (u, v) => wyp(u, v) + ARKUSZ * gladko((v - r) / 1.5) * gladko(Math.min(u, W - u) / 1.2);
  S.plat(gu, podzial(0, 1, 46), (u, t) => { const v = r + (b(u) - r) * t; return { p: [u, v, wDol(u, v)], uv: [u, v] }; }, MATERIAL.dolnaKlapka, T);
  S.plat(gu, [0, 1], (u, t) => { const v = b(u); return { p: [u, v, wDol(u, v) * (1 - t) + (wyp(u, v) - 0.05) * t], uv: [u, v] }; }, MATERIAL.dolnaKlapka, T);

  /* Klapka: zagięta na górnej krawędzi, potem odstaje i lekko się prostuje */
  const D = linia(F.klapka, W, W / 2), d = (u) => Math.max(0.05, linia(F.klapka, W, u)), wlasna = falowanie(ziarno + 7);
  const wKl = (u, y) => {
    const v = Math.max(r, H - r - y), m = gladko(y / 2.2);
    return wyp(u, v) + ARKUSZ * 2.2 * m + uchylenie * Math.pow(y / D, 0.85) + 0.45 * wlasna(u, v) * gladko(y / 24);
  };
  const gora = (u, t) => { const y = d(u) * t; return { p: [u, H - r - y, wKl(u, y)], uv: [u, H - y] }; };
  const spod = (u, t) => { const g = gora(u, t); return { p: [g.p[0], g.p[1], g.p[2] - ARKUSZ * gladko((d(u) * t) / 2.2)], uv: g.uv }; };
  const tk = podzial(0, 1, 64);
  S.plat(gu, [...tk].reverse(), gora, MATERIAL.klapka, T);
  S.plat(gu, tk, spod, MATERIAL.klapka, T);
  S.plat(gu, [0, 1], (u, t) => (t ? spod(u, 1) : gora(u, 1)), MATERIAL.klapka, T);
}

/* ── Układ dwóch kopert ─────────────────────────────────────── */

/** Środek i obrót każdej koperty (mm, stopnie), uchylenie klapki (stopnie) i kamera. */
export function kompozycja(uklad, format) {
  const { W, klapka } = FORMATY[format], odstep = (zapas) => (linia(klapka, W, W / 2) + zapas) / 2;
  const stol = { kierunek: [0, -0.1, 1], fov: 20, daleko: 900, przyslona: 7 };
  if (uklad === 'kaskada') {
    const x = format === 'DL' ? 9 : 22, y = odstep(11);
    return { kamera: stol, tyl: { x, y, obrot: 0.25, uchylenie: 3.4 }, przod: { x: -x, y: -y, obrot: -0.15 } };
  }
  if (uklad === 'wachlarz') {
    const [x, y] = format === 'K4' ? [62, 17] : [format === 'DL' ? -9 : 24, odstep(12)];
    return { kamera: stol, tyl: { x, y, obrot: -9, uchylenie: 3.4 }, przod: { x: -x, y: -y, obrot: 6 } };
  }
  const y = odstep(21);
  return {
    kamera: { kierunek: [0, -0.45, 1], fov: 24, daleko: 620, przyslona: 3.2 },
    tyl: { x: 17, y, obrot: 12, uchylenie: 5.5 }, przod: { x: -17, y: -y, obrot: 12 },
  };
}

export function zbudujScene(format, uklad) {
  const F = FORMATY[format], { W, H } = F, S = new Siatka(), K = kompozycja(uklad, format);
  const polowa = PROMIEN + WYPUKLOSC / 2;
  /** Obrót w płaszczyźnie i pochylenie, w którym normalna to `n`. */
  const ustaw = ({ x, y, obrot }, n, z0) => {
    const a = (obrot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const ex = norm(sub([c, s, 0], n.map((v) => v * (c * n[0] + s * n[1])))), ey = cross(n, ex);
    const wektor = ([p, q, w]) => [0, 1, 2].map((k) => p * ex[k] + q * ey[k] + w * n[k]);
    return { wektor, punkt: ([u, v, w]) => { const q = wektor([u - W / 2, v - H / 2, w]); return [q[0] + x, q[1] + y, q[2] + z0]; } };
  };
  const D = linia(F.klapka, W, W / 2);
  koperta(S, F, ustaw(K.tyl, [0, 0, 1], polowa + 0.15), D * Math.sin((K.tyl.uchylenie * Math.PI) / 180), 11);
  const ileTyl = S.p.length / 3;

  /* Przednia koperta leży dolnym brzegiem na podłożu i opiera się o tylną: szukamy
     najmniejszego pochylenia, przy którym papier nie przechodzi przez papier. */
  const dl = Math.hypot(K.tyl.x - K.przod.x, K.tyl.y - K.przod.y), ku = [(K.tyl.x - K.przod.x) / dl, (K.tyl.y - K.przod.y) / dl];
  const a = (K.przod.obrot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), wzdluz = (x, y) => (x - K.przod.x) * ku[0] + (y - K.przod.y) * ku[1];
  const rogi = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [K.przod.x + (i * W / 2) * c - (j * H / 2) * s, K.przod.y + (i * W / 2) * s + (j * H / 2) * c]);
  const t0 = Math.min(...rogi.map(([x, y]) => wzdluz(x, y)));
  let nachylenie = 0;
  for (let i = 0; i < ileTyl; i++) {
    const x = S.p[i * 3] - K.przod.x, y = S.p[i * 3 + 1] - K.przod.y, u = x * c + y * s, v = -x * s + y * c;
    if (Math.abs(u) > W / 2 || Math.abs(v) > H / 2) continue;
    const e = gladko((W / 2 - Math.abs(u)) / 34) * gladko((H / 2 - Math.abs(v)) / 30);
    const spodem = PROMIEN + e * (WYPUKLOSC / 2 + 0.25), t = wzdluz(S.p[i * 3], S.p[i * 3 + 1]) - t0;
    if (t > 5) nachylenie = Math.max(nachylenie, (S.p[i * 3 + 2] + spodem - PROMIEN + 0.04) / t);
  }
  const n = norm([-nachylenie * ku[0], -nachylenie * ku[1], 1]);
  koperta(S, F, ustaw(K.przod, n, PROMIEN + 0.1 - nachylenie * t0), undefined, 29);
  /* Spód wybrzusza się poniżej krawędzi: podnosimy kopertę, aż przestanie wchodzić w podłoże */
  let dno = 0; for (let i = ileTyl; i < S.p.length / 3; i++) dno = Math.min(dno, S.p[i * 3 + 2] - 0.02);
  for (let i = ileTyl; i < S.p.length / 3; i++) S.p[i * 3 + 2] -= dno;

  return {
    scena: {
      p: Float64Array.from(S.p), n: Float64Array.from(S.n), uv: Float64Array.from(S.uv),
      tri: Uint32Array.from(S.tri), mat: Uint8Array.from(S.mat), W, H, szew: F.szew,
    },
    kamera: K.kamera, srodek: [K.przod.x, K.przod.y, 2], przod: { x: K.przod.x, y: K.przod.y, c, s },
    /* Płaszczyzny części koperty, w kolejności z `MATERIAL`: bez wybrzuszenia i zagięć */
    plaszczyzny: [n, [0, 0, 1], [0, 0, 1], ustaw(K.tyl, [0, 0, 1], 0).wektor(norm([0, Math.tan((K.tyl.uchylenie * Math.PI) / 180), 1]))],
  };
}

/** Kamera z kadrem dopasowanym do obrysu obu kopert. `wypelnienie` to ułamek szerokości i wysokości. */
export function ustawKamere(scena, { kierunek, fov, daleko, przyslona }, srodek, szer, wys, wypelnienie) {
  const os = norm(kierunek), poz = os.map((v) => v * daleko), wPrzod = os.map((v) => -v);
  const prawo = norm(cross(wPrzod, [0, 1, 0])), gora = cross(prawo, wPrzod);
  const rzut = (q) => { const d = sub(q, poz), z = d[0] * wPrzod[0] + d[1] * wPrzod[1] + d[2] * wPrzod[2]; return [prawo, gora].map((o) => (d[0] * o[0] + d[1] * o[1] + d[2] * o[2]) / z).concat(z); };
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i < scena.p.length; i += 3) { const [x, y] = rzut([scena.p[i], scena.p[i + 1], scena.p[i + 2]]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = Math.min((szer * wypelnienie[0]) / (x1 - x0), (wys * wypelnienie[1]) / (y1 - y0));
  return { poz, prawo, gora, wPrzod, f, cx: szer / 2 - (f * (x0 + x1)) / 2, cy: wys / 2 + (f * (y0 + y1)) / 2, ostrosc: rzut(srodek)[2], przyslona };
}
