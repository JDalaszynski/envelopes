'use client';

/**
 * Logo wymyślonych firm do zdjęć kopert z nadrukiem. Firmy nie istnieją:
 * przed dodaniem kolejnej trzeba sprawdzić w wyszukiwarce, że nazwa jest wolna,
 * a na stronie podpisać zdjęcie „przykładowy nadruk”.
 *
 * Nowe logo to znak narysowany w jednostkach umownych i wiersze napisu.
 * Układy pełny, poziomy i sam znak składają się z nich same.
 *
 * Napisy potrzebują krojów konfiguratora, więc pliki `logo/*.png` robi przeglądarka:
 *   1. utworzyć `src/app/tmp-logo/page.tsx` z jedną linią:
 *      `export { default } from '../../../scripts/koperty-logo/logotypy';`
 *   2. uruchomić `node scripts/koperty-logo/generuj.mjs --logo`,
 *   3. otworzyć `/tmp-logo` na serwerze deweloperskim i poczekać na „gotowe”,
 *   4. usunąć katalog `src/app/tmp-logo`.
 * Zdjęcia kopert renderuje potem `generuj.mjs`, już bez przeglądarki.
 */
import { useEffect, useRef, useState } from 'react';

import { fontString } from '@/components/individual/render';

type Ctx = CanvasRenderingContext2D;

interface Line {
  text: string;
  font: string;
  /** Wysokość pisma w tych samych jednostkach co znak */
  size: number;
  /** Odstęp między literami jako część wysokości pisma */
  tracking: number;
  /** Odstęp od elementu wyżej */
  gap: number;
  /** Cienkie kreski po obu stronach, do szerokości najdłuższego wiersza */
  rules?: boolean;
  italic?: boolean;
  bold?: boolean;
  /** Farba z palety logo, domyślnie `napis` */
  ink?: string;
}

/** Barwa dla części znaku. W wersji jednobarwnej zawsze czarna, a kolor nadaje render. */
type Ink = (part: string) => string;
type Draw = (ctx: Ctx, ink: Ink, full: boolean) => void;
type Palette = Record<string, string>;

interface Logo {
  mark: { width: number; height: number; draw: Draw };
  stacked: Line[];
  horizontal: Line[];
  /** Oryginalne kolory, na białe papiery i ecru */
  colors: Palette;
  /** To samo logo na ciemne papiery: napis biały, znak jaśniejszy. Brakujące części z `colors`. */
  light?: Palette;
  /** Na papiery średnie (eko, róż, błękit, matcha, srebro): ciemniejsze, bo biały poddruk rozjaśnia farby */
  mid?: Palette;
}

type LogoId =
  | 'hotel' | 'kancelaria' | 'klinika' | 'restauracja' | 'spa' | 'nieruchomosci'
  | 'rachunkowe' | 'eventy' | 'fryzjer' | 'cukiernia' | 'fotograf';
/** `pelne`: znak nad napisem, `poziome`: znak z lewej strony napisu, `znak`: bez napisu */
const LOCKUPS = ['pelne', 'poziome', 'znak'] as const;
type Lockup = (typeof LOCKUPS)[number];
/** Końcówka nazwy pliku: bez końcówki jednobarwne, reszta to palety `colors`, `mid` i `light` */
const VARIANTS = ['', 'kolor', 'sredni', 'jasny'] as const;
type Variant = (typeof VARIANTS)[number];

/* ── Znaki ──────────────────────────────────────────────────── */

type Point = [number, number];

/** Jodła z piętrami gałęzi opadających na końcach. */
function fir(cx: number, top: number, base: number, half: number, tiers: number): Path2D {
  const right: { ctrl: Point; to: Point }[] = [];
  const step = (base - top) / (tiers + 0.35);
  for (let i = 1; i <= tiers; i += 1) {
    const y = top + step * (i + 0.35);
    const w = half * (0.34 + (0.66 * i) / tiers);
    right.push({ ctrl: [w * 0.34, y - step * 0.34], to: [w, y] });
    const notch = i === tiers ? 0 : w * 0.34;
    right.push({ ctrl: [w * 0.6, y - step * 0.16], to: [notch, y - step * 0.16] });
  }
  const path = new Path2D();
  path.moveTo(cx, top);
  right.forEach(({ ctrl, to }) => path.quadraticCurveTo(cx + ctrl[0], ctrl[1], cx + to[0], to[1]));
  for (let i = right.length - 1; i >= 0; i -= 1) {
    const to: Point = i === 0 ? [0, top] : right[i - 1].to;
    path.quadraticCurveTo(cx - right[i].ctrl[0], right[i].ctrl[1], cx - to[0], to[1]);
  }
  path.closePath();
  return path;
}

/** Brama z trzema jodłami i księżycem. */
function gate(ctx: Ctx, ink: Ink): void {
  const arch = (inset: number) => {
    const r = 92 - inset;
    ctx.beginPath();
    ctx.moveTo(100 - r, 236);
    ctx.lineTo(100 - r, 100);
    ctx.arc(100, 100, r, Math.PI, 0);
    ctx.lineTo(100 + r, 236);
  };

  ctx.fillStyle = ink('ksiezyc');
  ctx.beginPath();
  ctx.arc(139, 86, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(133, 81.5, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  const tree = (cx: number, top: number, half: number, tiers: number) => {
    ctx.fill(fir(cx, top, 222, half, tiers));
    ctx.fillRect(cx - 2.6, 212, 5.2, 24);
  };
  ctx.fillStyle = ink('drzewa');
  tree(45, 142, 20, 4);
  tree(155, 126, 20, 4);
  tree(100, 46, 33, 6);

  ctx.fillStyle = ctx.strokeStyle = ink('brama');
  ctx.lineWidth = 5.5;
  arch(0);
  ctx.stroke();
  ctx.lineWidth = 2.8;
  arch(10);
  ctx.stroke();
  ctx.fillRect(0, 233.2, 200, 5.6);
}

/** Wycina z tego, co już narysowane. */
function cut(ctx: Ctx, draw: () => void): void {
  ctx.globalCompositeOperation = 'destination-out';
  draw();
  ctx.globalCompositeOperation = 'source-over';
}

/** Liść w kształcie soczewki: od nasady w (0, 0) do czubka w (0, -length). */
function leaf(length: number, half: number): Path2D {
  const path = new Path2D();
  path.moveTo(0, 0);
  path.bezierCurveTo(half * 1.25, -length * 0.2, half * 1.15, -length * 0.68, 0, -length);
  path.bezierCurveTo(-half * 1.15, -length * 0.68, -half * 1.25, -length * 0.2, 0, 0);
  return path;
}

/** Pieczęć z liściem dębu wyciętym w środku. */
function seal(ctx: Ctx, ink: Ink, full: boolean): void {
  ctx.fillStyle = ctx.strokeStyle = ink('pieczec');
  ctx.beginPath();
  for (let i = 0; i <= 720; i += 1) {
    const a = (i / 720) * Math.PI * 2;
    const r = 92 + 6 * Math.abs(Math.sin(a * 18)) ** 0.8;
    ctx.lineTo(100 + r * Math.sin(a), 100 - r * Math.cos(a));
  }
  ctx.fill();

  /* Połowa szerokości liścia: trzy zaokrąglone klapy na bok, najszersze powyżej środka */
  const top = 36;
  const length = 104;
  const half = (t: number) =>
    36 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.75 * (0.5 + 0.5 * Math.abs(Math.sin(Math.PI * (t * 3.9 + 0.14))) ** 0.6);
  const oak = () => {
    ctx.beginPath();
    ctx.moveTo(100, top);
    for (let t = 0; t <= 1; t += 0.005) ctx.lineTo(100 + half(t), top + 2 + t * length);
    for (let t = 1; t >= 0; t -= 0.005) ctx.lineTo(100 - half(t), top + 2 + t * length);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(100, 138);
    ctx.quadraticCurveTo(100, 154, 106, 164);
    ctx.stroke();
  };
  cut(ctx, () => {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(100, 100, 82, 0, Math.PI * 2);
    ctx.stroke();
    oak();
  });
  if (full) {
    ctx.fillStyle = ctx.strokeStyle = ink('lisc');
    oak();
    ctx.strokeStyle = ink('pieczec');
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(100, 50);
  ctx.lineTo(100, 140);
  for (const [y, w] of [[78, 17], [104, 20], [126, 13]]) {
    ctx.moveTo(100 - w, y - w * 0.72);
    ctx.lineTo(100, y);
    ctx.lineTo(100 + w, y - w * 0.72);
  }
  ctx.stroke();
}

/** Kwiat lnu: pięć szerokich płatków z żyłkami. */
function flax(ctx: Ctx, ink: Ink): void {
  const petal = new Path2D();
  petal.moveTo(-5, -18);
  petal.bezierCurveTo(-22, -40, -50, -62, -42, -84);
  petal.bezierCurveTo(-35, -101.5, -15, -97, 0, -97);
  petal.bezierCurveTo(15, -97, 35, -101.5, 42, -84);
  petal.bezierCurveTo(50, -62, 22, -40, 5, -18);
  petal.closePath();
  for (let i = 0; i < 5; i += 1) {
    ctx.save();
    ctx.translate(106, 108);
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.fillStyle = ink(`platek${[1, 2, 3, 1, 2][i]}`);
    ctx.fill(petal);
    cut(ctx, () => {
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (const [x, y] of [[-19, -72], [0, -80], [19, -72]]) {
        ctx.moveTo(x * 0.24, -38);
        ctx.quadraticCurveTo(x * 0.7, -56, x, y);
      }
      ctx.stroke();
    });
    ctx.restore();
  }
  ctx.fillStyle = ink('srodek');
  ctx.beginPath();
  ctx.arc(106, 108, 9, 0, Math.PI * 2);
  ctx.fill();
}

/** Gałązka szałwii, z której unosi się smużka dymu. */
function sage(ctx: Ctx, ink: Ink): void {
  ctx.fillStyle = ink('lisc');
  const sprig: [number, number, number, number][] = [
    [196, -62, 62, 15],
    [196, 62, 62, 15],
    [164, -50, 56, 13.5],
    [164, 50, 56, 13.5],
    [134, -36, 46, 11.5],
    [134, 36, 46, 11.5],
  ];
  for (const [y, angle, length, half] of sprig) {
    ctx.save();
    ctx.translate(70, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.translate(0, -5);
    ctx.fill(leaf(length, half));
    cut(ctx, () => {
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -length * 0.76);
      ctx.stroke();
    });
    ctx.restore();
  }
  ctx.strokeStyle = ink('lodyga');
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(70, 232);
  ctx.lineTo(70, 112);
  ctx.stroke();

  /* Dym: wstęga, która zwęża się ku górze */
  ctx.fillStyle = ink('dym');
  const wave = (t: number) => 70 + Math.sin(t * Math.PI * 2.1) * (7 + 15 * t);
  ctx.beginPath();
  for (let t = 0; t <= 1; t += 0.01) ctx.lineTo(wave(t) - 2 - 4.4 * Math.sin(Math.PI * t), 110 - t * 106);
  for (let t = 1; t >= 0; t -= 0.01) ctx.lineTo(wave(t) + 2 * (1 - t) + 4.4 * Math.sin(Math.PI * t), 110 - t * 106);
  ctx.fill();
}

/** Nenufar na wodzie, rysowany cienką linią. W kolorze płatki mają wypełnienie. */
function lily(ctx: Ctx, ink: Ink, full: boolean): void {
  ctx.strokeStyle = ink('linia');
  ctx.lineWidth = 3.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  /* Od tylnych płatków do przednich: każdy zasłania te za sobą */
  for (const [angle, length, half] of [[-80, 92, 17], [80, 92, 17], [-56, 102, 21], [56, 102, 21], [-29, 110, 23], [29, 110, 23], [0, 116, 25]]) {
    ctx.save();
    ctx.translate(110, 122);
    ctx.rotate((angle * Math.PI) / 180);
    const petal = leaf(length, half);
    cut(ctx, () => ctx.fill(petal));
    if (full) {
      ctx.fillStyle = ink(length > 112 ? 'platek1' : length > 105 ? 'platek2' : 'platek3');
      ctx.fill(petal);
    }
    ctx.stroke(petal);
    ctx.restore();
  }
  ctx.strokeStyle = ink('woda');
  for (const [y, w] of [[140, 84], [154, 54], [168, 24]]) {
    ctx.beginPath();
    ctx.moveTo(110 - w, y);
    ctx.quadraticCurveTo(110, y + 7, 110 + w, y);
    ctx.stroke();
  }
}

/** Dwie kamienice; drzwi niższej mają kształt dziurki od klucza. */
function houses(ctx: Ctx, ink: Ink): void {
  const block = (points: Point[]) => {
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = ink('dom1');
  block([[0, 190], [0, 104], [92, 58], [92, 190]]);
  ctx.fillStyle = ink('dom2');
  block([[102, 190], [102, 0], [190, 44], [190, 190]]);
  cut(ctx, () => {
    for (const y of [66, 98, 130]) for (const x of [121, 153]) ctx.fillRect(x, y, 18, 20);
    ctx.beginPath();
    ctx.arc(46, 124, 14, 0, Math.PI * 2);
    ctx.fill();
    block([[40, 130], [52, 130], [59, 168], [33, 168]]);
  });
  /* Gzyms, na którym stoją oba domy */
  ctx.fillStyle = ink('dom2');
  ctx.fillRect(-10, 200, 210, 9);
}

/** Liczydło z trzema rzędami koralików. */
function abacus(ctx: Ctx, ink: Ink): void {
  ctx.fillStyle = ctx.strokeStyle = ink('rama');
  ctx.lineWidth = 3.4;
  const rows: [number, number, string][] = [[46, 2, 'koralik1'], [92, 4, 'koralik2'], [138, 1, 'koralik3']];
  for (const [y] of rows) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(210, y);
    ctx.stroke();
  }
  for (const [y, left, bead] of rows)
    for (let i = 0; i < 6; i += 1) {
      const x = i < left ? 32 + i * 25 : 188 - (5 - i) * 25;
      const oval = (grow: number) => {
        ctx.beginPath();
        ctx.ellipse(x, y, 11 + grow, 19 + grow, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      cut(ctx, () => oval(1.6));
      ctx.fillStyle = ink(bead);
      oval(0);
    }
  ctx.fillStyle = ink('rama');
  for (const x of [0, 207]) {
    ctx.beginPath();
    ctx.roundRect(x, 0, 13, 184, 6.5);
    ctx.fill();
  }
  ctx.fillRect(6, 8, 208, 7);
  ctx.fillRect(6, 169, 208, 7);
}

/** Fajerwerk: siedem smug zakończonych iskrami, a między nimi drobniejsze. */
function firework(ctx: Ctx, ink: Ink): void {
  ctx.translate(108, 108);
  for (let i = 0; i < 7; i += 1) {
    ctx.fillStyle = ink(`iskra${i + 1}`);
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 7);
    /* Smuga: cienka przy środku, pełna na końcu */
    ctx.beginPath();
    ctx.moveTo(-1.2, -22);
    ctx.quadraticCurveTo(-8.5, -62, -7.5, -74);
    ctx.arc(0, -74, 7.5, Math.PI, 0);
    ctx.quadraticCurveTo(8.5, -62, 1.2, -22);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -98, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(Math.PI / 7);
    ctx.beginPath();
    ctx.moveTo(-0.8, -30);
    ctx.quadraticCurveTo(-4.6, -50, -4.2, -56);
    ctx.arc(0, -56, 4.2, Math.PI, 0);
    ctx.quadraticCurveTo(4.6, -50, 0.8, -30);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -73, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Warkocz spięty gumką: pasma zachodzą na siebie na przemian z lewej i prawej. */
function braid(ctx: Ctx, ink: Ink): void {
  const steps = 9;
  for (let i = 0; i < steps; i += 1) {
    const side = i % 2 ? 1 : -1;
    const size = 1 - i * 0.045;
    ctx.save();
    ctx.translate(55, 12 + i * 19.5);
    ctx.scale(side * size, size);
    /* Pasmo schodzi od zewnątrz ku środkowi i kończy się po drugiej stronie */
    const strand = new Path2D();
    strand.moveTo(34, -10);
    strand.bezierCurveTo(54, 4, 50, 30, 26, 42);
    strand.bezierCurveTo(8, 51, -12, 50, -24, 44);
    strand.bezierCurveTo(-8, 36, 0, 22, 6, 8);
    strand.bezierCurveTo(11, -4, 22, -14, 34, -10);
    strand.closePath();
    cut(ctx, () => {
      ctx.lineWidth = 6.5;
      ctx.lineJoin = 'round';
      ctx.stroke(strand);
      ctx.fill(strand);
    });
    ctx.fillStyle = ink(`pasmo${(i % 3) + 1}`);
    ctx.fill(strand);
    /* Włosy w paśmie */
    cut(ctx, () => {
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(31, 0);
      ctx.bezierCurveTo(37, 14, 30, 29, 4, 41);
      ctx.moveTo(22, 2);
      ctx.bezierCurveTo(25, 15, 16, 28, -5, 39);
      ctx.stroke();
    });
    ctx.restore();
  }
  ctx.fillStyle = ink('gumka');
  ctx.beginPath();
  cut(ctx, () => ctx.fillRect(28, 198, 54, 16));
  ctx.roundRect(36, 200, 38, 12, 6);
  ctx.fill();
  for (const [angle, length, part] of [[148, 40, 'pasmo3'], [212, 40, 'pasmo2'], [164, 54, 'pasmo2'], [196, 54, 'pasmo3'], [180, 62, 'pasmo1']] as const) {
    ctx.save();
    ctx.translate(55, 214);
    ctx.rotate((angle * Math.PI) / 180);
    const tuft = leaf(length, 7.5);
    cut(ctx, () => {
      ctx.lineWidth = 3;
      ctx.stroke(tuft);
    });
    ctx.fillStyle = ink(part);
    ctx.fill(tuft);
    ctx.restore();
  }
}

/** Kręcona beza w papilotce, a na niej malina z listkami. */
function meringue(ctx: Ctx, ink: Ink): void {
  /* Papilotka z zakładkami */
  const cup = new Path2D();
  cup.moveTo(38, 152);
  cup.lineTo(162, 152);
  cup.lineTo(146, 210);
  cup.quadraticCurveTo(145, 214, 141, 214);
  cup.lineTo(59, 214);
  cup.quadraticCurveTo(55, 214, 54, 210);
  cup.closePath();
  ctx.fillStyle = ink('papilotka');
  ctx.fill(cup);
  cut(ctx, () => {
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (const t of [-2, -1, 0, 1, 2]) {
      ctx.moveTo(100 + t * 21, 150);
      ctx.lineTo(100 + t * 15.5, 216);
    }
    ctx.stroke();
  });
  /* Zwoje kremu: każdy wyższy jest węższy i zachodzi na niższy */
  const swirl: [number, number, number, number][] = [[140, 78, 46, 1], [110, 60, 44, 2], [82, 41, 40, 3]];
  for (const [y, half, height, tone] of swirl) {
    const top = height * 0.5;
    const path = new Path2D();
    path.moveTo(100 - half + 9, y + top);
    path.bezierCurveTo(100 - half - 9, y + top, 100 - half - 9, y - top * 0.2, 100 - half + 12, y - top * 0.5);
    path.bezierCurveTo(100 - half * 0.3, y - top * 1.05, 100 + half * 0.45, y - top * 1.3, 100 + half - 9, y - top * 0.95);
    path.bezierCurveTo(100 + half + 9, y - top * 0.8, 100 + half + 9, y + top * 0.55, 100 + half - 12, y + top * 0.72);
    path.bezierCurveTo(100 + half * 0.3, y + top * 1.05, 100 - half * 0.5, y + top, 100 - half + 9, y + top);
    path.closePath();
    cut(ctx, () => {
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.stroke(path);
      ctx.fill(path);
    });
    ctx.fillStyle = ink(`beza${tone}`);
    ctx.fill(path);
  }
  /* Malina: pestkowce w czterech rzędach, zwężające się ku dołowi */
  cut(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(100, 48, 33, 36, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  const rows: [number, number[]][] = [[31, [-20, -6.7, 6.7, 20]], [45, [-22, -7.5, 7.5, 22]], [59, [-13.5, 0, 13.5]], [72, [-6.5, 6.5]]];
  ctx.fillStyle = ink('malina');
  for (const [y, xs] of rows)
    for (const x of xs) {
      ctx.beginPath();
      ctx.arc(100 + x, y, 7.1, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.fillStyle = ink('listek');
  for (const angle of [-78, -40, 0, 40, 78]) {
    ctx.save();
    ctx.translate(100, 24);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fill(leaf(23, 5.4));
    ctx.restore();
  }
}

/** Przesłona obiektywu z sześciu listków, a w jej otworze jodła. */
function aperture(ctx: Ctx, ink: Ink): void {
  const outer = 100;
  const inner = 50;
  const corner = (i: number): Point => [inner * Math.cos((i * Math.PI) / 3), inner * Math.sin((i * Math.PI) / 3)];
  /* Krawędź listka to bok sześciokąta przedłużony do okręgu */
  const onRim = (i: number): Point => {
    const [ax, ay] = corner(i);
    const [bx, by] = corner(i + 1);
    const [dx, dy] = [(bx - ax) / inner, (by - ay) / inner];
    const along = bx * dx + by * dy;
    const t = -along + Math.sqrt(along * along - inner * inner + outer * outer);
    return [bx + dx * t, by + dy * t];
  };
  ctx.save();
  ctx.translate(100, 100);
  for (let i = 0; i < 6; i += 1) {
    const from = onRim(i - 1);
    const to = onRim(i);
    ctx.fillStyle = ink(`listek${i + 1}`);
    ctx.beginPath();
    ctx.moveTo(...corner(i));
    ctx.lineTo(...corner(i + 1));
    ctx.lineTo(...to);
    ctx.arc(0, 0, outer, Math.atan2(to[1], to[0]), Math.atan2(from[1], from[0]), true);
    ctx.closePath();
    ctx.fill();
  }
  cut(ctx, () => {
    ctx.lineWidth = 4.5;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(...corner(i));
      ctx.lineTo(...onRim(i));
      ctx.stroke();
    }
  });
  ctx.restore();
  ctx.fillStyle = ink('jodla');
  ctx.fill(fir(100, 64, 122, 21, 4));
  ctx.fillRect(97.6, 117, 4.8, 13);
}

/* ── Logo ───────────────────────────────────────────────────── */

const LOGOS: Record<LogoId, Logo> = {
  hotel: {
    mark: { width: 200, height: 239, draw: gate },
    colors: { brama: '#1d4631', drzewa: '#2f7048', ksiezyc: '#d99a22', napis: '#1d4631', podpis: '#a8741a' },
    light: { brama: '#ffffff', drzewa: '#9fd08f', ksiezyc: '#f3b321', napis: '#ffffff', podpis: '#f3b321' },
    stacked: [
      { text: 'JODŁOWA BRAMA', font: 'cinzel', size: 48, tracking: 0.1, gap: 34 },
      { text: 'HOTEL', ink: 'podpis', font: 'cinzel', size: 22, tracking: 0.42, gap: 25, rules: true },
    ],
    horizontal: [
      { text: 'JODŁOWA', font: 'cinzel', size: 70, tracking: 0.1, gap: 0 },
      { text: 'BRAMA', font: 'cinzel', size: 70, tracking: 0.1, gap: 32 },
      { text: 'HOTEL', ink: 'podpis', font: 'cinzel', size: 30, tracking: 0.42, gap: 30 },
    ],
  },
  kancelaria: {
    mark: { width: 200, height: 200, draw: seal },
    colors: { pieczec: '#1b2b4b', lisc: '#c9962f', napis: '#1b2b4b', podpis: '#9a6f1d' },
    stacked: [
      { text: 'DĘBOWA PIECZĘĆ', font: 'garamond', size: 44, tracking: 0.1, gap: 40 },
      { text: 'KANCELARIA PRAWNA', ink: 'podpis', font: 'garamond', size: 20, tracking: 0.3, gap: 36 },
    ],
    horizontal: [
      { text: 'DĘBOWA', font: 'garamond', size: 56, tracking: 0.1, gap: 0 },
      { text: 'PIECZĘĆ', font: 'garamond', size: 56, tracking: 0.1, gap: 32 },
      { text: 'KANCELARIA PRAWNA', ink: 'podpis', font: 'garamond', size: 20, tracking: 0.23, gap: 40 },
    ],
  },
  klinika: {
    mark: { width: 212, height: 200, draw: flax },
    colors: { platek1: '#2f7fc1', platek2: '#4b9ad6', platek3: '#1f67a6', srodek: '#f0b32e', napis: '#12405f', podpis: '#2f7fc1' },
    mid: { platek1: '#1262a8', platek2: '#2b7cc4', platek3: '#0a4a86', srodek: '#e09a00', napis: '#00141f', podpis: '#00141f' },
    light: { platek1: '#8fcdf7', platek2: '#b5def9', platek3: '#6fbcf0', srodek: '#f7c244', napis: '#ffffff', podpis: '#b5def9' },
    stacked: [
      { text: 'błękitny len', font: 'montserrat', size: 46, tracking: 0.02, gap: 46 },
      { text: 'KLINIKA', ink: 'podpis', font: 'montserrat', size: 17, tracking: 0.5, gap: 40 },
    ],
    horizontal: [
      { text: 'błękitny', font: 'montserrat', size: 62, tracking: 0.02, gap: 0 },
      { text: 'len', font: 'montserrat', size: 62, tracking: 0.02, gap: 30 },
      { text: 'KLINIKA', ink: 'podpis', font: 'montserrat', size: 22, tracking: 0.5, gap: 30 },
    ],
  },
  restauracja: {
    mark: { width: 140, height: 236, draw: sage },
    colors: { lisc: '#4f7a3a', lodyga: '#3b5a2c', dym: '#b0603a', napis: '#2b2723', podpis: '#b0603a' },
    mid: { lisc: '#2a5c14', lodyga: '#1f420f', dym: '#9a3410', napis: '#000000', podpis: '#000000' },
    light: { lisc: '#7fb04a', lodyga: '#7fb04a', dym: '#f08a3c', napis: '#ffffff', podpis: '#f0a05c' },
    stacked: [
      { text: 'Szałwia i Dym', font: 'playfair', italic: true, size: 50, tracking: 0, gap: 32 },
      { text: 'RESTAURACJA', ink: 'podpis', font: 'montserrat', size: 16, tracking: 0.44, gap: 40 },
    ],
    horizontal: [
      { text: 'Szałwia', font: 'playfair', italic: true, size: 72, tracking: 0, gap: 0 },
      { text: 'i Dym', font: 'playfair', italic: true, size: 72, tracking: 0, gap: 30 },
      { text: 'RESTAURACJA', ink: 'podpis', font: 'montserrat', size: 19, tracking: 0.3, gap: 42 },
    ],
  },
  spa: {
    mark: { width: 220, height: 174, draw: lily },
    colors: { platek1: '#f2a3b5', platek2: '#e57f98', platek3: '#c9607f', linia: '#7a2f49', woda: '#3f9aa0', napis: '#5a2438', podpis: '#2f7f86' },
    mid: { platek1: '#f29cb2', platek2: '#dc6a88', platek3: '#b23a60', linia: '#3d0019', woda: '#00484e', napis: '#2a0010', podpis: '#2a0010' },
    stacked: [
      { text: 'Cichy Nenufar', font: 'cormorant', size: 54, tracking: 0.03, gap: 34 },
      { text: 'SALON SPA', ink: 'podpis', font: 'cormorant', size: 20, tracking: 0.42, gap: 44 },
    ],
    horizontal: [
      { text: 'Cichy', font: 'cormorant', size: 66, tracking: 0.03, gap: 0 },
      { text: 'Nenufar', font: 'cormorant', size: 66, tracking: 0.03, gap: 36 },
      { text: 'SALON SPA', ink: 'podpis', font: 'cormorant', size: 23, tracking: 0.36, gap: 32 },
    ],
  },
  nieruchomosci: {
    mark: { width: 190, height: 210, draw: houses },
    colors: { dom1: '#e0662a', dom2: '#27323f', napis: '#27323f', podpis: '#c4531c' },
    mid: { dom1: '#d84e08', dom2: '#0a1018', napis: '#0a1018', podpis: '#0a1018' },
    light: { dom1: '#f47a2a', dom2: '#ffffff', napis: '#ffffff', podpis: '#ffffff' },
    stacked: [
      { text: 'NOWY GZYMS', font: 'montserrat', bold: true, size: 42, tracking: 0.06, gap: 38 },
      { text: 'NIERUCHOMOŚCI', ink: 'podpis', font: 'montserrat', size: 19, tracking: 0.34, gap: 26 },
    ],
    horizontal: [
      { text: 'NOWY', font: 'montserrat', bold: true, size: 62, tracking: 0.05, gap: 0 },
      { text: 'GZYMS', font: 'montserrat', bold: true, size: 62, tracking: 0.05, gap: 26 },
      { text: 'NIERUCHOMOŚCI', ink: 'podpis', font: 'montserrat', size: 20, tracking: 0.25, gap: 28 },
    ],
  },
  rachunkowe: {
    mark: { width: 220, height: 184, draw: abacus },
    colors: { rama: '#23405e', koralik1: '#e8960c', koralik2: '#2a8c86', koralik3: '#c8452f', napis: '#23405e', podpis: '#b87206' },
    mid: { rama: '#04182c', koralik1: '#e08a00', koralik2: '#00746e', koralik3: '#b82a12', napis: '#04182c', podpis: '#04182c' },
    light: { rama: '#ffffff', koralik1: '#f7a81b', koralik2: '#53c2b6', koralik3: '#f0664a', napis: '#ffffff', podpis: '#f7b743' },
    stacked: [
      { text: 'Bursztynowa Suma', font: 'garamond', bold: true, size: 42, tracking: 0.01, gap: 42 },
      { text: 'BIURO RACHUNKOWE', ink: 'podpis', font: 'montserrat', size: 15, tracking: 0.3, gap: 36 },
    ],
    horizontal: [
      { text: 'Bursztynowa', font: 'garamond', bold: true, size: 56, tracking: 0, gap: 0 },
      { text: 'Suma', font: 'garamond', bold: true, size: 56, tracking: 0, gap: 30 },
      { text: 'BIURO RACHUNKOWE', ink: 'podpis', font: 'montserrat', size: 17, tracking: 0.2, gap: 30 },
    ],
  },
  eventy: {
    mark: { width: 216, height: 212, draw: firework },
    colors: { iskra1: '#e23d3a', iskra2: '#f07f1e', iskra3: '#f2b211', iskra4: '#58a548', iskra5: '#159a9c', iskra6: '#2f66c4', iskra7: '#8a44a6', napis: '#2a2440', podpis: '#8a44a6' },
    light: { iskra1: '#ff5a4d', iskra2: '#ff9130', iskra3: '#ffc928', iskra4: '#7ccb5c', iskra5: '#35c3c0', iskra6: '#5b9bf5', iskra7: '#c07be0', napis: '#ffffff', podpis: '#ffc928' },
    stacked: [
      { text: 'SIEDEM ISKIER', font: 'bebas', size: 56, tracking: 0.07, gap: 30 },
      { text: 'AGENCJA EVENTOWA', ink: 'podpis', font: 'montserrat', size: 15.5, tracking: 0.28, gap: 22 },
    ],
    horizontal: [
      { text: 'SIEDEM', font: 'bebas', size: 72, tracking: 0.06, gap: 0 },
      { text: 'ISKIER', font: 'bebas', size: 72, tracking: 0.06, gap: 20 },
      { text: 'AGENCJA EVENTOWA', ink: 'podpis', font: 'montserrat', size: 15, tracking: 0.14, gap: 22 },
    ],
  },
  fryzjer: {
    mark: { width: 110, height: 276, draw: braid },
    colors: { pasmo1: '#c4551f', pasmo2: '#e2822f', pasmo3: '#94380f', gumka: '#1f6f6b', napis: '#4a2415', podpis: '#1f6f6b' },
    mid: { pasmo1: '#ad3a04', pasmo2: '#d66a10', pasmo3: '#6e1f00', gumka: '#003b38', napis: '#1a0500', podpis: '#1a0500' },
    light: { pasmo1: '#f08a3a', pasmo2: '#ffb057', pasmo3: '#dd6a22', gumka: '#7fd6cb', napis: '#ffffff', podpis: '#ffb057' },
    stacked: [
      { text: 'Rudy Warkocz', font: 'garamond', italic: true, size: 54, tracking: 0, gap: 30 },
      { text: 'SALON FRYZJERSKI', ink: 'podpis', font: 'montserrat', size: 15, tracking: 0.3, gap: 42 },
    ],
    horizontal: [
      { text: 'Rudy', font: 'garamond', italic: true, size: 80, tracking: 0, gap: 0 },
      { text: 'Warkocz', font: 'garamond', italic: true, size: 80, tracking: 0, gap: 38 },
      { text: 'SALON FRYZJERSKI', ink: 'podpis', font: 'montserrat', size: 18, tracking: 0.22, gap: 34 },
    ],
  },
  cukiernia: {
    mark: { width: 200, height: 216, draw: meringue },
    colors: { beza1: '#ee9db3', beza2: '#f4b6c5', beza3: '#f8cdd6', malina: '#c81e4e', listek: '#4f9440', papilotka: '#a8703c', napis: '#8c1a3c', podpis: '#4f8a3c' },
    mid: { beza1: '#ef8fab', beza2: '#f8b7c8', beza3: '#fdd6df', malina: '#b8003a', listek: '#1f6a10', papilotka: '#8a4a10', napis: '#4a0018', podpis: '#4a0018' },
    light: { beza1: '#ffffff', beza2: '#ffffff', beza3: '#ffffff', malina: '#f23d6d', listek: '#86cf68', papilotka: '#e9a45e', napis: '#ffffff', podpis: '#ffffff' },
    stacked: [
      { text: 'Malinowa Beza', font: 'pacifico', size: 46, tracking: 0, gap: 42 },
      { text: 'CUKIERNIA', ink: 'podpis', font: 'montserrat', size: 17, tracking: 0.42, gap: 40 },
    ],
    horizontal: [
      { text: 'Malinowa', font: 'pacifico', size: 62, tracking: 0, gap: 0 },
      { text: 'Beza', font: 'pacifico', size: 62, tracking: 0, gap: 44 },
      { text: 'CUKIERNIA', ink: 'podpis', font: 'montserrat', size: 20, tracking: 0.36, gap: 34 },
    ],
  },
  fotograf: {
    mark: { width: 200, height: 200, draw: aperture },
    colors: { listek1: '#1f5d46', listek2: '#3f8a55', listek3: '#86b44c', listek4: '#eab32c', listek5: '#e27a2c', listek6: '#23707c', jodla: '#1f4a38', napis: '#1f3d33', podpis: '#c2621a' },
    mid: { listek1: '#00402a', listek2: '#14703a', listek3: '#68a01c', listek4: '#eaa400', listek5: '#dd5a00', listek6: '#005a6a', jodla: '#001a10', napis: '#001a10', podpis: '#001a10' },
    light: { listek1: '#2fa377', listek2: '#58bd70', listek3: '#a6d85a', listek4: '#ffc93a', listek5: '#ff9340', listek6: '#3fb0c2', jodla: '#ffffff', napis: '#ffffff', podpis: '#ffc93a' },
    stacked: [
      { text: 'LEŚNA PRZESŁONA', font: 'lato', bold: true, size: 36, tracking: 0.09, gap: 40 },
      { text: 'FOTOGRAFIA', ink: 'podpis', font: 'lato', size: 17, tracking: 0.46, gap: 26 },
    ],
    horizontal: [
      { text: 'LEŚNA', font: 'lato', bold: true, size: 54, tracking: 0.08, gap: 0 },
      { text: 'PRZESŁONA', font: 'lato', bold: true, size: 54, tracking: 0.08, gap: 32 },
      { text: 'FOTOGRAFIA', ink: 'podpis', font: 'lato', size: 21, tracking: 0.4, gap: 28 },
    ],
  },
};

/* ── Rysowanie ──────────────────────────────────────────────── */

/** Wysokość wersalików jako część stopnia pisma, zmierzona na kroju */
function capHeight(ctx: Ctx, line: Line): number {
  ctx.font = fontString({ font: line.font, bold: !!line.bold, italic: !!line.italic }, 200);
  ctx.letterSpacing = '0px';
  return ctx.measureText('H').actualBoundingBoxAscent / 200;
}

/** Paleta wersji; `undefined`, gdy logo jej nie ma */
const variantPalette = (id: LogoId, variant: Variant): Palette | undefined =>
  ({ '': {}, kolor: LOGOS[id].colors, sredni: LOGOS[id].mid, jasny: LOGOS[id].light })[variant];

/** Logo na przezroczystym tle: czarne, któremu kolor nadaje render, albo w kolorach z palety. */
async function drawLogo(id: LogoId, lockup: Lockup, variant: Variant): Promise<HTMLCanvasElement> {
  const { stacked, horizontal, mark, colors } = LOGOS[id];
  const own = variantPalette(id, variant);
  const lines = { pelne: stacked, poziome: horizontal, znak: [] }[lockup];
  const ink: Ink = (part) => {
    if (!variant) return '#000000';
    const color = own?.[part] ?? colors[part];
    if (!color) throw new Error(`Logo ${id}: brak barwy „${part}”`);
    return color;
  };
  await Promise.all(
    lines.map((line) =>
      document.fonts.load(fontString({ font: line.font, bold: !!line.bold, italic: !!line.italic }, 40), line.text)
    )
  );

  const probe = document.createElement('canvas').getContext('2d')!;
  const rows = lines.map((line) => {
    const cap = capHeight(probe, line);
    const px = line.size / cap;
    probe.font = fontString({ font: line.font, bold: !!line.bold, italic: !!line.italic }, 200);
    probe.letterSpacing = `${line.tracking * 200}px`;
    /* Odstęp po ostatniej literze przesuwałby napis w lewo */
    const width = ((probe.measureText(line.text).width - line.tracking * 200) * px) / 200;
    return { line, px, width };
  });
  const textWidth = Math.max(0, ...rows.map((row) => row.width));
  const textHeight = rows.reduce((sum, { line }) => sum + line.size + line.gap, 0);
  const side = lockup === 'poziome';
  const between = 44;
  const width = side ? mark.width + between + textWidth : Math.max(mark.width, textWidth);
  const height = side ? Math.max(mark.height, textHeight) : mark.height + textHeight;

  /* W pionie więcej miejsca na „ł”, „k” i ogonki wystające poza wysokość wersalików */
  const pad = 6;
  const tall = lockup === 'znak' ? pad : 40;
  const scale = 2600 / Math.max(width + 2 * pad, height + 2 * tall);
  const node = document.createElement('canvas');
  node.width = Math.round((width + 2 * pad) * scale);
  node.height = Math.round((height + 2 * tall) * scale);
  const ctx = node.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(pad, tall);

  ctx.save();
  ctx.translate(side ? 0 : (width - mark.width) / 2, side ? (height - mark.height) / 2 : 0);
  mark.draw(ctx, ink, !!variant);
  ctx.restore();

  let y = side ? (height - textHeight) / 2 : mark.height;
  rows.forEach(({ line, px, width: w }) => {
    y += line.gap + line.size;
    const x = side ? mark.width + between : (width - w) / 2;
    ctx.font = fontString({ font: line.font, bold: !!line.bold, italic: !!line.italic }, px);
    ctx.letterSpacing = `${line.tracking * px}px`;
    ctx.fillStyle = ink(line.ink ?? 'napis');
    ctx.fillText(line.text, x, y);
    if (line.rules) {
      const free = (textWidth - w) / 2 - line.size * 1.1;
      const middle = y - line.size / 2 - 1.3;
      ctx.fillRect((width - textWidth) / 2, middle, free, 2.6);
      ctx.fillRect((width + textWidth) / 2 - free, middle, free, 2.6);
    }
  });
  return node;
}

export default function Page() {
  const list = useRef<HTMLDivElement>(null);
  const [state, setState] = useState('rysuję…');
  useEffect(() => {
    (async () => {
      const nodes: HTMLCanvasElement[] = [];
      /* `/tmp-logo?tylko=fryzjer,cukiernia&wersja=jasny` rysuje tylko te firmy i tę wersję */
      const query = new URLSearchParams(window.location.search);
      const only = query.get('tylko')?.split(',');
      const onlyVariant = query.get('wersja');
      for (const id of (Object.keys(LOGOS) as LogoId[]).filter((key) => !only || only.includes(key)))
        for (const variant of VARIANTS) {
          if (!variantPalette(id, variant) || (onlyVariant && variant !== onlyVariant)) continue;
          for (const lockup of LOCKUPS) {
            const node = await drawLogo(id, lockup, variant);
            const body = await new Promise<Blob>((resolve) => node.toBlob((b) => resolve(b!), 'image/png'));
            const name = [id, lockup, variant].filter(Boolean).join('-');
            await fetch(`http://127.0.0.1:3198/${name}.png`, { method: 'POST', body });
            Object.assign(node.style, { height: '240px', width: 'auto' });
            nodes.push(node);
          }
        }
      list.current?.replaceChildren(...nodes);
      setState('gotowe');
    })().catch((error) => setState(String(error)));
  }, []);
  return (
    <main style={{ padding: 40 }}>
      Logo: {state}
      <div ref={list} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'start', gap: 60, marginTop: 40 }} />
    </main>
  );
}
