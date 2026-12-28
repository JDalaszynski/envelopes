/**
 * Przykładowy nadruk na kopercie: ikona „tu będzie logo” i adres, jak na zdjęciach DL
 * z `public/images/prints`, `prints-flap` i `personalized`.
 *
 * Nadruk leży w scenie na papierze (współrzędne w mm od lewej i od góry koperty),
 * więc perspektywę, pochylenie klapki i światło dostaje z renderu.
 */
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const IKONA = fileURLToPath(new URL('../../public/images/icons/nadruk.svg', import.meta.url));
const NA_MM = 16; // rozdzielczość maski, pikseli na milimetr

/** Kolor nadruku dla każdego papieru, przepisany ze zdjęć DL. */
export const KOLOR_NADRUKU = {
  bialy: ['ciemnozielone', 'czarne', 'eko', 'granatowe', 'granatowe-perlowe', 'matcha', 'niebieskie', 'rozowe', 'szare', 'szarobrazowe'],
  czarny: ['biale', 'biale-perlowe', 'blekitne', 'czerwone', 'ecru', 'jeansowe', 'srebrne-perlowe', 'zielone', 'zlote', 'zolte'],
};

/** Adres taki jak na zdjęciach DL. Tam użyto Roboto, a gdy go nie ma, najbliższy jest Helvetica Neue. */
const ADRES = [['Andrzej Przykładowy', 400], ['Envelopes', 700], ['ul. Kopertowa 1,', 400], ['12-345 Miasto', 400]];
const KROJ = 'Roboto, Helvetica Neue, Arial, sans-serif';
const PISMO = { rozmiar: 4.5, odstep: 5.8 }; // mm

/** Materiały sceny: 0 to gładka koperta, 3 to klapka zamykająca. */
const MIEJSCA = {
  DL: {
    klapka: [{ plik: 'z-nadrukiem-na-zamknieciu', mat: 3, srodek: [110, 27], bok: 29 }],
    przod: [
      { plik: 'z-nadrukiem', mat: 0, srodek: [110, 56], bok: 48 },
      { plik: 'personalizowane', mat: 0, lewy: [148, 72], pole: [58, 26] },
    ],
  },
  C6: {
    klapka: [{ plik: 'z-nadrukiem-na-zamknieciu', mat: 3, srodek: [81, 30], bok: 31 }],
    przod: [
      { plik: 'z-nadrukiem', mat: 0, srodek: [81, 58], bok: 46 },
      { plik: 'personalizowane', mat: 0, lewy: [97, 75], pole: [58, 26] },
    ],
  },
  K4: {
    klapka: [{ plik: 'z-nadrukiem-na-zamknieciu', mat: 3, srodek: [77.5, 40], bok: 36 }],
    przod: [
      { plik: 'z-nadrukiem', mat: 0, srodek: [77.5, 78], bok: 52 },
      { plik: 'personalizowane', mat: 0, lewy: [90, 116], pole: [58, 26] },
    ],
  },
};

async function maska(svg, w, h) {
  const { data } = await sharp(svg, { density: 1200, limitInputPixels: false }).resize(w, h, { fit: 'fill' }).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return new Uint8Array(data);
}

/** Maski nadruków dla koperty stojącej z przodu. */
export async function nadruki(format, strona) {
  return Promise.all(MIEJSCA[format][strona].map(async (m) => {
    const [w, h] = m.pole ?? [m.bok, m.bok], pw = Math.round(w * NA_MM), ph = Math.round(h * NA_MM);
    const [x, y] = m.lewy ?? [m.srodek[0] - m.bok / 2, m.srodek[1] - m.bok / 2];
    const tekst = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${ADRES.map(([t, waga], i) =>
      `<text x="0" y="${PISMO.rozmiar + i * PISMO.odstep}" font-family="${KROJ}" font-size="${PISMO.rozmiar}" font-weight="${waga}">${t}</text>`).join('')}</svg>`;
    return { plik: m.plik, mat: m.mat, x, y, w, h, pw, ph, dane: await maska(m.pole ? Buffer.from(tekst) : IKONA, pw, ph) };
  }));
}
