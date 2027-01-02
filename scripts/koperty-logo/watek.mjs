/**
 * Wątek renderujący: śledzi światło dla pasa obrazu.
 *
 * Kanały piksela: 0–2 światło odbite od koperty, 3 pokrycie kopertą, 4–6 światło na podłożu
 * i 7 to samo światło, gdyby kopert nie było. Iloraz 4–6 przez 7 to sam cień, więc podłoże
 * może zostać czysto białe. 8–9 to jasność i liczba próbek na niezadrukowanym przodzie koperty:
 * z nich `generuj.mjs` ustala ekspozycję tak, żeby papier miał kolor ze zdjęcia. 10 to samo światło
 * padające na kopertę: na jasnych papierach rozjaśniamy nim cienie, nie ruszając farby.
 */
import { parentPort, workerData } from 'node:worker_threads';
import { silnik } from '../koperty-c6/promienie.mjs';
import { linia } from '../koperty-c6/scena.mjs';

export const KANALY = 11;
const { scena, bvh, kamera, szer, wys, spp, swiatla, kopula, papier, druki, ulozenie, przod, plaszczyzny, drobne } = workerData;
const { trafienie, dane, h } = silnik(scena, bvh);
const { poz, prawo, gora, wPrzod, f, cx, cy, ostrosc, przyslona } = kamera;
const { kolor, tekstura, ziarno: silaZiarna, wlokienka, wlokna, iskra, polysk, szorstkosc, kontakt, zagiecie, szew } = papier;
const { W, H } = scena;

const gladko = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
let stan = 1; const los = () => { stan = (stan + 0x6d2b79f5) | 0; let t = Math.imul(stan ^ (stan >>> 15), 1 | stan); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* Ciąg o niskiej rozbieżności, przesuwany losowo dla każdego piksela */
const WYM = 4 + swiatla.length * 2 + 2; let g = 1.05; for (let i = 0; i < 60; i++) g = Math.pow(1 + g, 1 / (WYM + 1));
const ALFA = Array.from({ length: WYM }, (_, i) => Math.pow(1 / g, i + 1) % 1), Q = new Float64Array(WYM), PRZ = new Float64Array(WYM);

/* ── Papier ─────────────────────────────────────────────────── */

const { dane: TD, w: TW, h: TH, naMm } = tekstura;
const kr = (t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2];
/** Drobne włókna, których nie ma na zdjęciu papieru, bo ma za małą rozdzielczość. Średnio 0. */
function drobneW(m, u, v) {
  const { dane: D, bok: B, naMm: q } = drobne, x = u * q + m * 311.7 + 4096, y = v * q + m * 173.3 + 4096, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const a = (y0 % B) * B, b = ((y0 + 1) % B) * B, c = x0 % B, d = (x0 + 1) % B;
  return (D[a + c] * (1 - fx) + D[a + d] * fx) * (1 - fy) + (D[b + c] * (1 - fx) + D[b + d] * fx) * fy;
}
/** Jasność papieru w punkcie, średnio 1: plamki ze zdjęcia i drobne włókna. Catmull-Rom nie rozmywa ziarna. */
function papierW(m, u, v) {
  const [mu, mv, du, dv] = ulozenie[m];
  let x = (mu * u + du) * naMm - 0.5, y = (mv * v + dv) * naMm - 0.5;
  x = ((x % TW) + TW) % TW; y = ((y % TH) + TH) % TH;
  const x0 = x | 0, y0 = y | 0, kx = kr(x - x0), ky = kr(y - y0); let s = 0;
  for (let j = 0; j < 4; j++) { const yy = ((y0 + j - 1 + TH) % TH) * TW; let r = 0; for (let i = 0; i < 4; i++) r += kx[i] * TD[yy + ((x0 + i - 1 + TW) % TW)]; s += ky[j] * r; }
  return 1 + silaZiarna * (s - 1) + wlokienka * drobneW(m, u, v);
}

/**
 * Krycie farby (0–1) i jej barwa po wydruku w `FB`; x od lewej i y od góry koperty, w mm.
 * `lut` przelicza każdą składową grafiki na barwę na tym papierze, razem z białym poddrukiem.
 */
const FB = [0, 0, 0];
function krycie(d, u, v) {
  const x = ((u - d.x) / d.w) * d.pw - 0.5, y = ((scena.H - v - d.y) / d.h) * d.ph - 0.5, x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 + 1 >= d.pw || y0 + 1 >= d.ph) return 0;
  const fx = x - x0, fy = y - y0, i = (y0 * d.pw + x0) * 4, n = d.pw * 4, D = d.dane, lut = d.lut;
  let suma = 0, c0 = 0, c1 = 0, c2 = 0;
  for (let k = 0; k < 4; k++) {
    const q = i + (k & 1) * 4 + (k >> 1) * n, w = D[q + 3] * ((k & 1) ? fx : 1 - fx) * ((k >> 1) ? fy : 1 - fy); if (!w) continue;
    suma += w; c0 += w * lut[D[q]]; c1 += w * lut[256 + D[q + 1]]; c2 += w * lut[512 + D[q + 2]];
  }
  if (suma) { FB[0] = c0 / suma; FB[1] = c1 / suma; FB[2] = c2 / suma; }
  return suma / 255;
}

/* ── Światło ────────────────────────────────────────────────── */

const S = {}, S2 = {};
const jasnoscNieba = (dx, dy, dz) => kopula.sila * (1 + kopula.gradient * (dx * kopula.ku[0] + dy * kopula.ku[1] + dz * kopula.ku[2])) * kopula.norma;
const L = [0, 0, 0];
/** Natężenie z okrągłej lampy w punkcie; 0 za osłoną. Kierunek zostaje w `L`. */
function lampa(s, x, y, z, nx, ny, nz, gx, gy, gz, r1, r2, zaslona) {
  const r = s.promien * Math.sqrt(r1), a = 2 * Math.PI * r2, p = r * Math.cos(a), q = r * Math.sin(a);
  let lx = s.poz[0] + p * s.t[0] + q * s.b[0] - x, ly = s.poz[1] + p * s.t[1] + q * s.b[1] - y, lz = s.poz[2] + p * s.t[2] + q * s.b[2] - z;
  const d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2); lx /= d; ly /= d; lz /= d;
  L[0] = lx; L[1] = ly; L[2] = lz;
  const c = lx * nx + ly * ny + lz * nz, e = -(lx * s.os[0] + ly * s.os[1] + lz * s.os[2]);
  if (c <= 0 || e <= 0 || lx * gx + ly * gy + lz * gz <= 0) return 0;
  if (zaslona && trafienie(x, y, z, lx, ly, lz, d, true)) return 0;
  return (s.moc * c * e) / d2;
}

/** Kierunek z rozkładem cosinusowym wokół normalnej. */
const K = [0, 0, 0];
function rozproszony(nx, ny, nz, r1, r2) {
  const ph = 2 * Math.PI * r1, rr = Math.sqrt(r2), a = rr * Math.cos(ph), b = rr * Math.sin(ph), c = Math.sqrt(1 - r2);
  const sg = nz >= 0 ? 1 : -1, aa = -1 / (sg + nz), bb = nx * ny * aa;
  K[0] = a * (1 + sg * nx * nx * aa) + b * bb + c * nx; K[1] = a * sg * bb + b * (sg + ny * ny * aa) + c * ny; K[2] = -a * sg * nx - b * ny + c * nz;
}

const A2 = szorstkosc ** 4, KG = szorstkosc ** 2 / 2;
/** Połysk (GGX) pomnożony przez π: w tych samych jednostkach co odbicie rozproszone. */
function polyskGGX(nx, ny, nz, dx, dy, dz, lx, ly, lz) {
  let hx = lx - dx, hy = ly - dy, hz = lz - dz; const l = 1 / Math.hypot(hx, hy, hz); hx *= l; hy *= l; hz *= l;
  const nh = hx * nx + hy * ny + hz * nz, nl = Math.max(0.02, lx * nx + ly * ny + lz * nz), nv = Math.max(0.05, -(dx * nx + dy * ny + dz * nz)), m = nh * nh * (A2 - 1) + 1;
  return A2 / (m * m) / (4 * (nl * (1 - KG) + KG) * (nv * (1 - KG) + KG));
}

/** Światło docierające do punktu po odbiciach od kopert i podłoża. */
const E = [0, 0, 0];
function otoczenie(x, y, z, nx, ny, nz, gx, gy, gz, r1, r2) {
  let wr = 1, wg = 1, wb = 1; E[0] = E[1] = E[2] = 0; let pierwszy = false;
  for (let odb = 0; odb < 4; odb++) {
    rozproszony(nx, ny, nz, odb ? los() : r1, odb ? los() : r2);
    const dx = K[0], dy = K[1], dz = K[2];
    if (dx * gx + dy * gy + dz * gz <= 0) break;
    const tz = dz < -1e-9 ? -z / dz : 1e9;
    if (trafienie(x, y, z, dx, dy, dz, tz, false)) {
      const t = h.t; dane(S2, dx, dy, dz); x += t * dx; y += t * dy; z += t * dz;
      nx = S2.nx; ny = S2.ny; nz = S2.nz; gx = S2.gx; gy = S2.gy; gz = S2.gz; wr *= kolor[0]; wg *= kolor[1]; wb *= kolor[2];
    } else if (tz < 1e8) { x += tz * dx; y += tz * dy; z = 0; nx = ny = gx = gy = 0; nz = gz = 1; wr *= 0.9; wg *= 0.9; wb *= 0.9; }
    else { const n = jasnoscNieba(dx, dy, dz); E[0] += wr * n; E[1] += wg * n; E[2] += wb * n; if (!odb) pierwszy = true; break; }
    x += gx * 2e-3; y += gy * 2e-3; z += gz * 2e-3;
    const s = swiatla[(los() * swiatla.length) | 0], e = lampa(s, x, y, z, nx, ny, nz, gx, gy, gz, los(), los(), true) * swiatla.length;
    E[0] += wr * e; E[1] += wg * e; E[2] += wb * e;
  }
  return pierwszy;
}

function piksel(ix, iy, out, o) {
  for (let k = 0; k < WYM; k++) PRZ[k] = los();
  const namiot = (r) => (r < 0.5 ? Math.sqrt(2 * r) - 1 : 1 - Math.sqrt(2 - 2 * r)) * 0.8;
  for (let s = 0; s < spp; s++) {
    /* Puste białe tło bez cienia jest gotowe po kilkudziesięciu próbkach */
    if (s === 32 && !out[o + 3] && out[o + 5] > 0.985 * out[o + 7]) { for (let c = 4; c < 8; c++) out[o + c] *= spp / s; return; }
    for (let k = 0; k < WYM; k++) { const v = PRZ[k] + (s + 1) * ALFA[k]; Q[k] = v - Math.floor(v); }
    /* Obiektyw ma prawdziwą przysłonę: ostro jest na przedniej kopercie, dalej minimalnie miękko */
    const X = (ix + 0.5 + namiot(Q[0]) - cx) / f, Y = -(iy + 0.5 + namiot(Q[1]) - cy) / f, ar = przyslona * Math.sqrt(Q[2]), aa = 2 * Math.PI * Q[3], ax = ar * Math.cos(aa), ay = ar * Math.sin(aa);
    let ox = poz[0] + ax * prawo[0] + ay * gora[0], oy = poz[1] + ax * prawo[1] + ay * gora[1], oz = poz[2] + ax * prawo[2] + ay * gora[2];
    const px = X * ostrosc - ax, py = Y * ostrosc - ay;
    let dx = px * prawo[0] + py * gora[0] + ostrosc * wPrzod[0], dy = px * prawo[1] + py * gora[1] + ostrosc * wPrzod[1], dz = px * prawo[2] + py * gora[2] + ostrosc * wPrzod[2];
    const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
    const tz = dz < -1e-9 ? -oz / dz : 1e9;

    if (!trafienie(ox, oy, oz, dx, dy, dz, tz, false)) {
      if (tz > 1e8) { out[o + 4] += 1; out[o + 5] += 1; out[o + 6] += 1; out[o + 7] += 1; continue; }
      const x = ox + tz * dx, y = oy + tz * dy; let wolne = 0, jest = 0;
      for (let i = 0; i < swiatla.length; i++) {
        const e = lampa(swiatla[i], x, y, 2e-3, 0, 0, 1, 0, 0, 1, Q[4 + i * 2], Q[5 + i * 2], false); wolne += e;
        if (e && !trafienie(x, y, 2e-3, L[0], L[1], L[2], 5000, true)) jest += e;
      }
      const r1 = Q[WYM - 2], r2 = Q[WYM - 1]; rozproszony(0, 0, 1, r1, r2); const niebo = jasnoscNieba(K[0], K[1], K[2]);
      otoczenie(x, y, 2e-3, 0, 0, 1, 0, 0, 1, r1, r2);
      out[o + 4] += jest + E[0]; out[o + 5] += jest + E[1]; out[o + 6] += jest + E[2]; out[o + 7] += wolne + niebo;
      continue;
    }

    const t = h.t; dane(S, dx, dy, dz); ox += t * dx; oy += t * dy; oz += t * dz; out[o + 3] += 1;
    const { mat, tu, tv, gx, gy, gz } = S, z0 = papierW(mat, tu, tv);
    /* Włókna odchylają normalną, więc papier łapie światło nierówno, a metaliczny się skrzy */
    const k = wlokna, zu = papierW(mat, tu + 0.16, tv) - z0, zv = papierW(mat, tu, tv + 0.16) - z0;
    const i1 = iskra && iskra * drobneW(mat + 5, tu * 3, tv * 3), i2 = iskra && iskra * drobneW(mat + 9, tv * 3, tu * 3);
    /* Papier z połyskiem zmienia jasność przy najmniejszym przechyle, a najmocniej przechylony jest przy
       zagięciach. Bez wyrównania do płaszczyzny koperty ma tam ciemną linię, zwłaszcza u góry. */
    const pion = Math.min(tv, H - tv), dz0 = mat < 2 ? Math.min(pion, tu, W - tu) : pion, skos = polysk ? 0.45 * gladko((dz0 - 1) / 16) : 1, P = plaszczyzny[mat];
    let nx = S.nx * skos + P[0] * (1 - skos) - k * zu + i1, ny = S.ny * skos + P[1] * (1 - skos) - k * zv + i2, nz = S.nz * skos + P[2] * (1 - skos); const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl;
    let fa = 0; for (const d of druki) if (d.mat === mat) fa = krycie(d, tu, tv); // najwyżej jeden nadruk na części koperty
    ox += gx * 2e-3; oy += gy * 2e-3; oz += gz * 2e-3;
    let rozp = 0, odb = 0; const ps = polysk * (1 - fa);
    for (let i = 0; i < swiatla.length; i++) {
      const e = lampa(swiatla[i], ox, oy, oz, nx, ny, nz, gx, gy, gz, Q[4 + i * 2], Q[5 + i * 2], true); if (!e) continue;
      rozp += e; if (ps) odb += e * polyskGGX(nx, ny, nz, dx, dy, dz, L[0], L[1], L[2]);
    }
    const otwarte = otoczenie(ox, oy, oz, nx, ny, nz, gx, gy, gz, Q[WYM - 2], Q[WYM - 1]);
    if (ps && otwarte) odb += kopula.sila;
    /* Na zagięciu włókna są przełamane i papier jest odrobinę jaśniejszy */
    let ziarnoP = Math.max(0, z0) * (1 + zagiecie * Math.exp(-((dz0 / 0.4) ** 2))), ziarnoF = Math.max(0, 1 + 0.55 * (z0 - 1));
    /* Szczelina pod krawędzią sklejonej klapki jest węższa niż piksel, więc sam promień jej nie pokaże */
    if (mat === 1) { const d = tv - linia(scena.szew, W, tu); if (d > -0.1 && d < 2) ziarnoP *= 1 - szew * Math.exp(-((d / 0.42) ** 2)); }
    /* Tuż za przednią kopertą tylna łagodnie ciemnieje, więc widać, która leży na wierzchu */
    if (mat) {
      const qx = ox - przod.x, qy = oy - przod.y, du = Math.max(0, Math.abs(qx * przod.c + qy * przod.s) - W / 2), dv = Math.max(0, Math.abs(qy * przod.c - qx * przod.s) - H / 2);
      const m = 1 - kontakt * Math.exp(-Math.hypot(du, dv) / 15); ziarnoP *= m; ziarnoF *= m;
    }
    for (let c = 0; c < 3; c++) {
      const a = kolor[c] * ziarnoP * (1 - fa) * (1 - polysk) + (fa ? FB[c] * ziarnoF * fa : 0);
      const w = a * (rozp + E[c]) + ps * kolor[c] * ziarnoP * odb; out[o + c] += w;
      if (!mat && !fa) out[o + 8] += w * [0.2126, 0.7152, 0.0722][c];
    }
    if (!mat && !fa) out[o + 9] += 1;
    out[o + 10] += rozp + E[1];
  }
}

parentPort.on('message', ({ y0, y1 }) => {
  const out = new Float32Array(szer * (y1 - y0) * KANALY); stan = (y0 * 7919 + 17) | 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < szer; x++) piksel(x, y, out, ((y - y0) * szer + x) * KANALY);
  parentPort.postMessage({ y0, out }, [out.buffer]);
});
