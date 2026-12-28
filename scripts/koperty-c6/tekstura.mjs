/**
 * Kolor i ziarno papieru ze zdjęcia koperty.
 *
 * Zdjęcie ma własne światło: jaśniejszy róg, smugi, przejścia. Dzielimy je przez
 * jego rozmytą wersję, więc zostaje samo ziarno i włókna, a światło dokłada render.
 */
import sharp from 'sharp';

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

async function wytnij(plik, [x, y, w, h]) {
  const { data } = await sharp(plik).removeAlpha().toColourspace('srgb').extract({ left: x, top: y, width: w, height: h }).raw().toBuffer({ resolveWithObject: true });
  return data;
}

function sredniKolor(d) {
  const s = [0, 0, 0]; for (let i = 0; i < d.length; i++) s[i % 3] += lin(d[i]);
  return s.map((v) => (v * 3) / d.length);
}

/** Trzykrotne rozmycie pudełkowe z odbiciem na brzegach (w przybliżeniu Gauss). */
function rozmyj(a, w, h, r) {
  const odb = (i, n) => (i < 0 ? -i - 1 : i >= n ? 2 * n - 1 - i : i);
  const os = (z, dl, ile, kr, sk) => {
    const c = new Float64Array(z.length);
    for (let j = 0; j < ile; j++) { let s = 0; const b = j * sk; for (let i = -r; i <= r; i++) s += z[b + odb(i, dl) * kr]; for (let i = 0; i < dl; i++) { c[b + i * kr] = s / (2 * r + 1); s += z[b + odb(i + r + 1, dl) * kr] - z[b + odb(i - r, dl) * kr]; } }
    return c;
  };
  for (let k = 0; k < 3; k++) a = os(os(a, w, h, 1, w), h, w, w, 1);
  return a;
}

/**
 * Jak barwa papieru zmienia się z jasnością: nachylenie kanałów R, G, B względem luminancji
 * w skali logarytmicznej. Matowy papier daje [1, 1, 1], a złoto ciemnieje w stronę brązu.
 */
function barwaCienia(d, tlo) {
  let n = 0, sx = 0, sxx = 0; const sy = [0, 0, 0], sxy = [0, 0, 0];
  for (let i = 0; i < tlo.length; i += 7) {
    const x = Math.log(tlo[i]); n++; sx += x; sxx += x * x;
    for (let k = 0; k < 3; k++) { const y = Math.log(Math.max(1e-3, lin(d[i * 3 + k]))); sy[k] += y; sxy[k] += x * y; }
  }
  return sxy.map((v, k) => (n * v - sx * sy[k]) / (n * sxx - sx * sx));
}

/**
 * Rozsiewa ziarno małego fragmentu papieru na płat `bok` × `bok` mm bez powtórzeń i bez linii odbicia.
 * Kafle biorą losowe miejsca fragmentu i zachodzą na siebie do połowy, a wagi mają sumę kwadratów
 * równą 1, więc ziarno zachowuje siłę. Potrzebne, gdy gładkie pole na zdjęciu jest mniejsze niż koperta, czyli przy każdym papierze DL i K4.
 */
function rozsiej({ dane, w, h, naMm }, bok = 200, kafel = Math.min(44, (0.24 * Math.min(w, h)) / naMm)) {
  const k = Math.round((kafel * naMm) / 2), n = Math.ceil((bok * naMm) / k), N = n * k, D = 2 * k;
  const out = new Float32Array(new SharedArrayBuffer(N * N * 4)).fill(1);
  let s = 12345; const los = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const okno = Float64Array.from({ length: D }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / D));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x0 = Math.floor(los() * (w - D)), y0 = Math.floor(los() * (h - D)), lustro = los() < 0.5;
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const z = dane[(y0 + y) * w + x0 + (lustro ? D - 1 - x : x)] - 1;
      out[((j * k + y) % N) * N + ((i * k + x) % N)] += okno[x] * okno[y] * z;
    }
  }
  return { dane: out, w: N, h: N, naMm };
}

/**
 * @param plik zdjęcie koperty
 * @param opis `arkusz`: gładki fragment papieru [x, y, szer., wys.], `naMm`: ile pikseli
 *             zdjęcia przypada na milimetr, `probki`: fragmenty, z których liczymy kolor,
 *             `rozsiew`: true, gdy `arkusz` nie pokrywa całej koperty, `bok`: bok rozsianego płata w mm
 */
export async function papierZeZdjecia(plik, { arkusz, naMm, probki, rozsiew = false, bok }) {
  const [, , w, h] = arkusz, d = await wytnij(plik, arkusz);
  const L = new Float64Array(w * h); for (let i = 0; i < w * h; i++) L[i] = lum(lin(d[i * 3]), lin(d[i * 3 + 1]), lin(d[i * 3 + 2]));
  const tlo = rozmyj(L, w, h, 7), szerokie = rozmyj(L, w, h, 40);
  // Lustrzane powielenie: płat bez szwów, większy niż koperta.
  const W2 = w * 2, H2 = h * 2, dane = new Float32Array(new SharedArrayBuffer(W2 * H2 * 4)); // wspólne dla wątków
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const i = (y < h ? y : H2 - 1 - y) * w + (x < w ? x : W2 - 1 - x);
    dane[y * W2 + x] = (L[i] / tlo[i]) * (1 + 0.25 * (tlo[i] / szerokie[i] - 1));
  }
  const kolory = await Promise.all(probki.map(async (p) => sredniKolor(await wytnij(plik, p))));
  const kolor = [0, 1, 2].map((k) => kolory.reduce((s, c) => s + c[k], 0) / kolory.length);
  const tekstura = { dane, w: W2, h: H2, naMm };
  return { tekstura: rozsiew ? rozsiej(tekstura, bok) : tekstura, kolor, barwa: barwaCienia(d, tlo) };
}

export const naSrgb = (v) => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
export const hex = (c) => '#' + c.map((v) => Math.round(naSrgb(v)).toString(16).padStart(2, '0')).join('');
