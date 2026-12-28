/** Rozdziela obraz na wątki i składa wynik. */
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import { zbudujBVH } from './promienie.mjs';
import { tylkoTyl } from './scena.mjs';

/**
 * Układ kanałów w trybie `swiatlo`: światło na kopercie po 1–4 odbiciach od niej, połysk, pokrycie
 * piksela kopertą, światło na podłożu po 0–3 odbiciach od koperty, numer materiału, nadruki.
 */
export const KANALY = { swiatlo: 0, polysk: 4, krycie: 5, podloze: 6, material: 10, nadruki: 11 };

export async function licz(scena, opcje) {
  const { rozmiar, tryb } = opcje, bvh = zbudujBVH(scena);
  const tylna = scena.tyl && tryb === 'swiatlo' ? tylkoTyl(scena) : null, bvhTylna = tylna && zbudujBVH(tylna);
  const KAN = tryb === 'ziarno' ? 1 + opcje.tekstury.length : KANALY.nadruki + (opcje.nadruki?.length ?? 0);
  const wynik = new Float32Array(rozmiar * rozmiar * KAN), pasy = []; const krok = Math.max(2, Math.round(rozmiar / 150));
  for (let y = 0; y < rozmiar; y += krok) pasy.push([y, Math.min(rozmiar, y + krok)]);
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 2) }, () => new Promise((ok, zle) => {
    const w = new Worker(new URL('./watek.mjs', import.meta.url), { workerData: { scena, bvh, tylna, bvhTylna, ...opcje, KAN } });
    const dalej = () => { const p = pasy.pop(); if (!p) { w.terminate(); ok(); return; } w.postMessage({ y0: p[0], y1: p[1] }); };
    w.on('error', zle);
    w.on('message', ({ y0, out }) => { wynik.set(out, y0 * rozmiar * KAN); dalej(); });
    dalej();
  })));
  return { dane: wynik, KAN };
}
