/**
 * Wątek renderujący: dostaje pasy obrazu i oddaje policzone piksele.
 *
 * Tryb `swiatlo` liczy samo światło, bez koloru papieru. Promień, który n razy odbił się od
 * koperty, trafia do n-tej składowej, a kolor o odbijalności a dostaje potem Σ aⁿ·Eₙ.
 * Dzięki temu jeden render obsługuje wszystkie kolory. Tryb `ziarno` liczy samą teksturę.
 */
import { parentPort, workerData } from 'node:worker_threads';
import { silnik, POLA, AZ, EL } from './promienie.mjs';
import { KANALY } from './licz.mjs';
import { linia } from './scena.mjs';

const { scena, bvh, tylna, bvhTylna, kamera, rozmiar, spp, tryb, podloze, niebo, tekstury = [], wariantyUV, nadruki = [], szorstkosc = 0.4, KAN } = workerData;
const calosc = silnik(scena, bvh), samTyl = tylna ? silnik(tylna, bvhTylna) : null;
const { trafienie, dane } = calosc;
/** Ile cienia przedniej koperty dostaje tylna na wysokości v (mm od dołu). */
const cienTylu = (v) => { const [pelny, znika, sila] = scena.tyl.cien, t = Math.max(0, Math.min(1, (znika - v / scena.H) / (znika - pelny))); return sila * t * t * (3 - 2 * t); };
/** Przyciemnienie papieru tuż przy prawej krawędzi dolnej klapki (materiał 2). */
const szew = (m, u, v) => { const k = scena.szew.kreska; if (!k || m !== 2 || u < scena.W / 2) return 1; const d = (linia(scena.szew, scena.W, u) - v) / 0.45; return d < 1 ? 1 - k * (1 - Math.max(0, d)) : 1; };
const skala = 1200 / rozmiar;
const cr = Math.cos(kamera.roll), sr = Math.sin(kamera.roll), cp = Math.cos(kamera.pitch), sp_ = Math.sin(kamera.pitch);
// R = Rz(roll)·Rx(pitch); promień w świecie = Rᵀ·q
const R = [cr, -sr * cp, sr * sp_, sr, cr * cp, -cr * sp_, 0, sp_, cp];

// Ciąg R₈ o niskiej rozbieżności, przesuwany losowo dla każdego piksela.
const WYM = 11; let g = 1.05; for (let i = 0; i < 60; i++) g = Math.pow(1 + g, 1 / (WYM + 1));
const ALFA = Array.from({ length: WYM }, (_, i) => Math.pow(1 / g, i + 1) % 1);
let ziarno = 1; const los = () => { ziarno = (ziarno + 0x6d2b79f5) | 0; let t = Math.imul(ziarno ^ (ziarno >>> 15), 1 | ziarno); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

let dyst = null, suma = 0;
if (niebo) { dyst = new Float64Array(POLA + 1); for (let i = 0; i < POLA; i++) dyst[i + 1] = dyst[i] + niebo[i]; suma = dyst[POLA]; }
const OMEGA = (2 * Math.PI) / POLA;

function ziarnoPapieru(tekstura, m, u, v) {
  const { dane: D, w, h: H, naMm } = tekstura, [mu, mv, du, dv] = wariantyUV[m];
  let x = (mu * u + du) * naMm - 0.5, y = (mv * v + dv) * naMm - 0.5;
  x = ((x % w) + w) % w; y = ((y % H) + H) % H;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  // Catmull-Rom, żeby ziarno nie rozmywało się przy powiększeniu
  const kx = kr(fx), ky = kr(fy); let s = 0;
  for (let j = 0; j < 4; j++) { const yy = ((y0 + j - 1 + H) % H) * w; let r = 0; for (let i = 0; i < 4; i++) r += kx[i] * D[yy + ((x0 + i - 1 + w) % w)]; s += ky[j] * r; }
  return s;
}
const kr = (t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2];

/** Krycie farby (0–1) w punkcie papieru; v liczone od dołu koperty. */
function farba(d, u, v) {
  const x = ((u - d.x) / d.w) * d.pw - 0.5, y = ((scena.H - v - d.y) / d.h) * d.ph - 0.5, x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 + 1 >= d.pw || y0 + 1 >= d.ph) return 0;
  const fx = x - x0, fy = y - y0, i = y0 * d.pw + x0, D = d.dane;
  return ((D[i] * (1 - fx) + D[i + 1] * fx) * (1 - fy) + (D[i + d.pw] * (1 - fx) + D[i + d.pw + 1] * fx) * fy) / 255;
}

const S = {}, K = KANALY;
const Q = new Float64Array(WYM), PRZ = new Float64Array(WYM);

/** Połysk (GGX) dla światła z kierunku l i oka w kierunku −d. */
function polysk(lx, ly, lz, dx, dy, dz) {
  let hx = lx - dx, hy = ly - dy, hz = lz - dz; const l = 1 / Math.hypot(hx, hy, hz); hx *= l; hy *= l; hz *= l;
  const nh = hx * S.nx + hy * S.ny + hz * S.nz, nl = lx * S.nx + ly * S.ny + lz * S.nz, nv = Math.max(0.05, -(dx * S.nx + dy * S.ny + dz * S.nz));
  const a2 = szorstkosc ** 4, m = nh * nh * (a2 - 1) + 1, k = szorstkosc ** 2 / 2;
  return (a2 / (Math.PI * m * m)) * (nl / ((nl * (1 - k) + k) * (nv * (1 - k) + k))) / 4;
}

function piksel(ix, iy, out, o) {
  for (let k = 0; k < WYM; k++) PRZ[k] = los();
  for (let s = 0; s < spp; s++) {
    for (let k = 0; k < WYM; k++) { const v = PRZ[k] + (s + 1) * ALFA[k]; Q[k] = v - Math.floor(v); }
    // filtr namiotowy o szerokości nieco ponad piksel
    const f = (r) => (r < 0.5 ? Math.sqrt(2 * r) - 1 : 1 - Math.sqrt(2 - 2 * r)) * 0.75;
    const X = (ix + 0.5 + f(Q[0])) * skala, Y = (iy + 0.5 + f(Q[1])) * skala;
    const q0 = (X - kamera.cx) / kamera.f, q1 = -(Y - kamera.cy) / kamera.f, q2 = -1;
    let dx = R[0] * q0 + R[3] * q1 + R[6] * q2, dy = R[1] * q0 + R[4] * q1 + R[7] * q2, dz = R[2] * q0 + R[5] * q1 + R[8] * q2;
    const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
    let ox = kamera.poz[0], oy = kamera.poz[1], oz = kamera.poz[2];
    if (tryb === 'ziarno') {
      if (!trafienie(ox, oy, oz, dx, dy, dz, dy < -1e-9 ? -oy / dy : 1e9, false)) continue;
      dane(S, dx, dy, dz); out[o] += 1; const cien = szew(S.mat, S.tu, S.tv);
      for (let t = 0; t < tekstury.length; t++) out[o + 1 + t] += cien * ziarnoPapieru(tekstury[t], S.mat, S.tu, S.tv);
      continue;
    }
    let sil = calosc, waga = 1, n = 0, koperta = false; // n: ile razy promień odbił się od koperty
    for (let odb = 0; odb < 4; odb++) {
      const tz = dy < -1e-9 ? -oy / dy : 1e9;
      if (sil.trafienie(ox, oy, oz, dx, dy, dz, tz, false)) {
        const t = sil.h.t; sil.dane(S, dx, dy, dz); ox += t * dx; oy += t * dy; oz += t * dz; n++;
        if (odb === 0) { koperta = true; out[o + K.krycie] += 1; out[o + K.material] += S.mat; for (let d = 0; d < nadruki.length; d++) if (nadruki[d].mat === S.mat) out[o + K.nadruki + d] += farba(nadruki[d], S.tu, S.tv);
          // część promieni z tylnej koperty nie widzi przedniej, tym więcej, im wyżej
          if (samTyl && scena.tyl.materialy.includes(S.mat) && los() > cienTylu(S.tv)) sil = samTyl; }
      } else if (tz < 1e8) {
        ox += tz * dx; oy = 0; oz += tz * dz; S.gx = S.gz = S.nx = S.nz = 0; S.gy = S.ny = 1; S.mat = 255;
        if (odb > 0) waga *= podloze; // podłoże widziane wprost: samo oświetlenie, bez jego koloru
      } else { if (odb === 0) out[o + K.podloze] += 1; break; } // niebo
      ox += S.gx * 2e-3; oy += S.gy * 2e-3; oz += S.gz * 2e-3;
      const a0 = (odb === 0 ? Q[2] : los()) * suma; let lo = 0, hi = POLA; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dyst[m] <= a0) lo = m; else hi = m; }
      const ra = (a0 - dyst[lo]) / (niebo[lo] || 1), rb = odb === 0 ? Q[3] : los();
      const el = ((lo / AZ) | 0), az = lo % AZ, sy = (el + rb) / EL, cy = Math.sqrt(1 - sy * sy), fi = ((az + ra) / AZ - 0.5) * 2 * Math.PI;
      const lx = cy * Math.cos(fi), lz = cy * Math.sin(fi), c0 = lx * S.nx + sy * S.ny + lz * S.nz;
      if (c0 > 0 && lx * S.gx + sy * S.gy + lz * S.gz > 0 && !sil.trafienie(ox, oy, oz, lx, sy, lz, 1e9, true)) {
        out[o + (koperta ? K.swiatlo + n - 1 : K.podloze + n)] += waga * (c0 / Math.PI) * suma * OMEGA;
        if (odb === 0 && koperta) out[o + K.polysk] += polysk(lx, sy, lz, dx, dy, dz) * suma * OMEGA;
      }
      // kolejny kierunek: rozkład cosinusowy
      const r1 = odb < 3 ? Q[4 + odb * 2] : los(), r2 = odb < 3 ? Q[5 + odb * 2] : los();
      const ph = 2 * Math.PI * r1, rr = Math.sqrt(r2), a = rr * Math.cos(ph), b = rr * Math.sin(ph), c = Math.sqrt(1 - r2);
      const sg = S.nz >= 0 ? 1 : -1, aa = -1 / (sg + S.nz), bb = S.nx * S.ny * aa;
      dx = a * (1 + sg * S.nx * S.nx * aa) + b * bb + c * S.nx; dy = a * sg * bb + b * (sg + S.ny * S.ny * aa) + c * S.ny; dz = -a * sg * S.nx - b * S.ny + c * S.nz;
      if (dx * S.gx + dy * S.gy + dz * S.gz <= 0) break;
    }
  }
  for (let k = 0; k < KAN; k++) out[o + k] /= spp;
}

parentPort.on('message', ({ y0, y1 }) => {
  const out = new Float32Array(rozmiar * (y1 - y0) * KAN); ziarno = (y0 * 7919 + 17) | 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < rozmiar; x++) piksel(x, y, out, ((y - y0) * rozmiar + x) * KAN);
  parentPort.postMessage({ y0, y1, out }, [out.buffer]);
});
