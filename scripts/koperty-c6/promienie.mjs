/** Śledzenie promieni: BVH, próbkowanie i pętla po pikselach dla jednego wątku. */
const LISC = 4;

export function zbudujBVH({ p, tri }) {
  const n = tri.length / 3, idx = Uint32Array.from({ length: n }, (_, i) => i);
  const lo = new Float64Array(n * 3), hi = new Float64Array(n * 3), c = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const a = p[tri[i * 3] * 3 + k], b = p[tri[i * 3 + 1] * 3 + k], d = p[tri[i * 3 + 2] * 3 + k];
    lo[i * 3 + k] = Math.min(a, b, d); hi[i * 3 + k] = Math.max(a, b, d); c[i * 3 + k] = (a + b + d) / 3;
  }
  const box = [], meta = [];
  (function buduj(s, e) {
    const w = meta.length / 2; meta.push(0, 0); const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) for (let k = 0; k < 3; k++) { B[k] = Math.min(B[k], lo[idx[i] * 3 + k] - 1e-6); B[k + 3] = Math.max(B[k + 3], hi[idx[i] * 3 + k] + 1e-6); }
    box.push(...B);
    if (e - s <= LISC) { meta[w * 2] = s; meta[w * 2 + 1] = e - s; return w; }
    let os = 0; const r = [0, 1, 2].map((k) => B[k + 3] - B[k]); if (r[1] > r[os]) os = 1; if (r[2] > r[os]) os = 2;
    const cz = Array.from(idx.subarray(s, e)).sort((a, b) => c[a * 3 + os] - c[b * 3 + os]); idx.set(cz, s);
    const m = (s + e) >> 1; buduj(s, m); const pr = buduj(m, e); meta[w * 2] = pr; meta[w * 2 + 1] = 0; return w;
  })(0, n);
  return { idx, box: Float64Array.from(box), meta: Uint32Array.from(meta) };
}

export function silnik(sc, bvh) {
  const { p, n, uv, tri, mat } = sc, { idx, box, meta } = bvh, stos = new Int32Array(96);
  const T = new Float64Array(idx.length * 9); // wierzchołek i dwie krawędzie, w kolejności liści
  for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) {
    const a = p[tri[idx[i] * 3] * 3 + k];
    T[i * 9 + k] = a; T[i * 9 + 3 + k] = p[tri[idx[i] * 3 + 1] * 3 + k] - a; T[i * 9 + 6 + k] = p[tri[idx[i] * 3 + 2] * 3 + k] - a;
  }
  const h = { t: 0, i: -1, u: 0, v: 0 };
  function trafienie(ox, oy, oz, dx, dy, dz, tmax, dowolne) {
    h.t = tmax; h.i = -1; const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0, w = 0;
    for (;;) {
      const b = w * 6;
      const ax = (box[b] - ox) * ix, bx = (box[b + 3] - ox) * ix, ay = (box[b + 1] - oy) * iy, by = (box[b + 4] - oy) * iy, az = (box[b + 2] - oz) * iz, bz = (box[b + 5] - oz) * iz;
      const t0 = Math.max(ax < bx ? ax : bx, ay < by ? ay : by, az < bz ? az : bz, 0), t1 = Math.min(ax > bx ? ax : bx, ay > by ? ay : by, az > bz ? az : bz, h.t);
      if (t0 <= t1) {
        const ile = meta[w * 2 + 1];
        if (!ile) { stos[sp++] = meta[w * 2]; w++; continue; }
        for (let q = meta[w * 2], e = q + ile; q < e; q++) {
          const o = q * 9, e1x = T[o + 3], e1y = T[o + 4], e1z = T[o + 5], e2x = T[o + 6], e2y = T[o + 7], e2z = T[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-14 && det < 1e-14) continue;
          const inv = 1 / det, sx = ox - T[o], sy = oy - T[o + 1], sz = oz - T[o + 2], u = (sx * px + sy * py + sz * pz) * inv;
          if (u < 0 || u > 1) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < 0 || u + v > 1) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 1e-4 && t < h.t) { h.t = t; h.i = q; h.u = u; h.v = v; if (dowolne) return true; }
        }
      }
      if (!sp) break; w = stos[--sp];
    }
    return h.i >= 0;
  }
  /** Normalne i współrzędne papieru w punkcie trafienia. */
  function dane(out, dx, dy, dz) {
    const o = h.i * 9, t = idx[h.i], a = tri[t * 3], b = tri[t * 3 + 1], c = tri[t * 3 + 2], w = 1 - h.u - h.v;
    let gx = T[o + 4] * T[o + 8] - T[o + 5] * T[o + 7], gy = T[o + 5] * T[o + 6] - T[o + 3] * T[o + 8], gz = T[o + 3] * T[o + 7] - T[o + 4] * T[o + 6];
    let l = 1 / Math.hypot(gx, gy, gz); if (gx * dx + gy * dy + gz * dz > 0) l = -l; gx *= l; gy *= l; gz *= l;
    let nx = w * n[a * 3] + h.u * n[b * 3] + h.v * n[c * 3], ny = w * n[a * 3 + 1] + h.u * n[b * 3 + 1] + h.v * n[c * 3 + 1], nz = w * n[a * 3 + 2] + h.u * n[b * 3 + 2] + h.v * n[c * 3 + 2];
    l = 1 / (Math.hypot(nx, ny, nz) || 1); if (nx * gx + ny * gy + nz * gz < 0) l = -l;
    out.gx = gx; out.gy = gy; out.gz = gz; out.nx = nx * l; out.ny = ny * l; out.nz = nz * l; out.mat = mat[t];
    out.tu = w * uv[a * 2] + h.u * uv[b * 2] + h.v * uv[c * 2]; out.tv = w * uv[a * 2 + 1] + h.u * uv[b * 2 + 1] + h.v * uv[c * 2 + 1];
  }
  return { trafienie, dane, h };
}

/** Światło: półsfera podzielona na pola o równym kącie bryłowym. */
export const AZ = 16, EL = 6, POLA = AZ * EL;
export function poleNieba(dx, dy, dz) {
  const a = Math.atan2(dz, dx) / (2 * Math.PI) + 0.5;
  return Math.min(EL - 1, (dy * EL) | 0) * AZ + Math.min(AZ - 1, (a * AZ) | 0);
}
