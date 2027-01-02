'use client';

/**
 * Zdjęcia kart na `/koperta-indywidualna`: przód koperty, a za nim tył
 * z zamknięciem. Papier, nadruk i wykrój pochodzą z podglądu 3D konfiguratora,
 * więc zdjęcie pokazuje ten sam układ, który otwiera przycisk na karcie.
 * Koperty z logo firm robi osobne narzędzie: `scripts/koperty-logo/`.
 *
 * Render po zmianie układu w `starters.ts`:
 *   1. skopiować ten plik do `src/app/tmp-kompozycje/page.tsx`,
 *   2. uruchomić `node scripts/koperty-projekty/zapis.mjs`,
 *   3. otworzyć `/tmp-kompozycje` na serwerze deweloperskim i wykonać
 *      w konsoli `await zdjecia()`,
 *   4. usunąć katalog `src/app/tmp-kompozycje`.
 */
import { useEffect } from 'react';
import * as THREE from 'three';

import { storeImage } from '@/components/individual/image-store';
import { loadFonts } from '@/components/individual/render';
import { EnvelopeScene } from '@/components/individual/scene';
import { inkedFor, newText, STARTERS } from '@/components/individual/starters';
import { envelopeSize, flapEdge, seamOutline, SHAPES } from '@/lib/individual/geometry';
import { COLOR_MAP, hasSurfaceFinish, type FormatId } from '@/lib/catalog';
import { hexToRgb, paperHex } from '@/lib/individual/paper';
import type { DesignElement } from '@/lib/types';

type V3 = [number, number, number];
interface Pose {
  side: 'front' | 'flap';
  at: V3;
  /** Obroty w stopniach: najpierw w płaszczyźnie koperty, potem przechył i skręt */
  rot: V3;
  /** Uchylenie klapki w stopniach */
  open?: number;
}
interface Shot {
  format: FormatId;
  color: string;
  front: DesignElement[];
  flap: DesignElement[];
  poses: Pose[];
  ground: 'table' | 'floor';
  camera: { dir: V3; fov: number; far?: number };
  key: V3;
  up: V3;
  fill?: [number, number];
  samples?: number;
  /** Krycie cienia na stole */
  shadow: number;
  /** Część światła z jednego kierunku: im więcej, tym wyraźniejszy cień */
  keyShare: number;
  /** Rozmiar kierunkowego światła: im większy, tym bardziej miękki cień */
  keySize: number;
  /** Światło bez cienia: im więcej, tym słabszy cień na samej kopercie */
  ambient: number;
  /** Tło od środka do rogów */
  backdrop?: [string, string, string];
  edge?: number;
  spread?: number;
  span?: number;
  size?: [number, number];
  /** Przesunięcie kopert w prawo, w pikselach */
  shift?: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const halton = (i: number, b: number) => {
  let f = 1;
  let r = 0;
  for (let n = i; n > 0; n = Math.floor(n / b)) {
    f /= b;
    r += f * (n % b);
  }
  return r;
};

async function render(shot: Shot): Promise<Blob> {
  const [W, H] = shot.size ?? [1800, 1200];
  const { width, height } = envelopeSize(shot.format);
  const { front, flap } = shot;
  await loadFonts([...front, ...flap]);
  await document.fonts.ready;

  const node = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: node, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = W;
  bg.height = H;
  const c = bg.getContext('2d')!;
  c.scale(W, H);
  const g = c.createRadialGradient(0.5, 0.4, 0, 0.5, 0.4, 0.75);
  const [center, middle, corner] = shot.backdrop ?? ['#ffffff', '#f4f2ec', '#e9e5da'];
  g.addColorStop(0, center);
  g.addColorStop(0.72, middle);
  g.addColorStop(1, corner);
  c.fillStyle = g;
  c.fillRect(0, 0, 1, 1);
  const bgMap = new THREE.CanvasTexture(bg);
  bgMap.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgMap;

  const helpers: EnvelopeScene[] = [];
  const groups: THREE.Group[] = [];
  for (const pose of shot.poses) {
    const helper = new EnvelopeScene(document.createElement('canvas'), { reducedMotion: true, onSide: () => {} });
    /* Tył dostaje pusty przód: jego papier z ziarnem służy niżej za spód klapki */
    helper.update({ format: shot.format, colorId: shot.color, front: pose.side === 'front' ? front : [], flap }, 'print');
    helpers.push(helper);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const h = helper as any;
    cancelAnimationFrame(h.frame);
    const model: THREE.Group = h.envelope;
    model.remove(h.shadow);
    model.rotation.y = pose.side === 'flap' ? Math.PI : 0;
    if (pose.side === 'front') {
      h.back.remove(h.sides.flap.paper);
      /* Papier o średniej jasności (błękit, eko) nie ma ani jasnego brzegu jak ciemny,
         ani wyraźnego cienia, więc dostaje jasną krawędź tam, gdzie
         zachodzi na tył. Linia dookoła wyglądała jak nadrukowana ramka. */
      const tone = hexToRgb(paperHex(shot.color)).reduce((a, b) => a + b, 0) / 3;
      if (!COLOR_MAP[shot.color]?.dark && tone < 220) {
        const map: THREE.CanvasTexture = h.sides.front.paper.material.map;
        const sheet = map.image as HTMLCanvasElement;
        const ctx = sheet.getContext('2d')!;
        ctx.setTransform(sheet.width / width, 0, 0, sheet.height / height, 0, 0);
        ctx.lineWidth = 0.3;
        ctx.strokeStyle = 'rgba(255,255,255,.32)';
        ctx.beginPath();
        ctx.moveTo(0, 0.15);
        ctx.lineTo(width - 0.15, 0.15);
        ctx.lineTo(width - 0.15, height);
        ctx.stroke();
        map.needsUpdate = true;
      }
    } else if (pose.open) {
      const mesh: THREE.Mesh = h.sides.flap.paper;
      mesh.geometry.translate(0, -height / 2, -1);
      mesh.position.set(0, height / 2, 1);
      mesh.rotation.x = -rad(pose.open);
      /* Cień klapki daje światło, więc papier pod nią idzie bez cienia narysowanego
         w konfiguratorze. Dwa naraz wyglądają za ciężko. */
      const sheet: HTMLCanvasElement = h.sides.front.paper.material.map.image;
      const ctx = sheet.getContext('2d')!;
      ctx.setTransform(sheet.width / width, 0, 0, sheet.height / height, 0, 0);
      ctx.beginPath();
      seamOutline(shot.format).forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineWidth = 0.22;
      ctx.strokeStyle = COLOR_MAP[shot.color]?.dark ? 'rgba(255,255,255,.22)' : 'rgba(31,36,48,.2)';
      ctx.stroke();
      const map = new THREE.CanvasTexture(sheet);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 16;
      h.body.material.map = map;
    }
    /* Krawędź papieru łapie światło: bez niej dwie koperty w jednym kolorze się zlewają */
    if (COLOR_MAP[shot.color]?.dark) h.rim.material.color.lerp(new THREE.Color(0xffffff), shot.edge ?? 0.1);
    if (!hasSurfaceFinish(COLOR_MAP[shot.color]?.finish)) {
      [h.body, h.sides.front.paper, h.sides.flap.paper].forEach((m: THREE.Mesh) => {
        (m.material as THREE.MeshPhysicalMaterial).specularIntensity = 0;
      });
    }
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      (o.material as THREE.Material).shadowSide = THREE.DoubleSide;
    });
    const group = new THREE.Group();
    group.add(model);
    group.rotation.order = 'YXZ';
    group.rotation.set(rad(pose.rot[1]), rad(pose.rot[2]), rad(pose.rot[0]));
    group.position.set(...pose.at);
    scene.add(group);
    groups.push(group);
  }

  const groundMaterial = new THREE.ShadowMaterial({ color: 0x2c2824, opacity: shot.shadow });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), groundMaterial);
  ground.receiveShadow = true;
  if (shot.ground === 'floor') {
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -height / 2 - 0.8;
  }
  scene.add(ground);

  /* Kadr dopasowany do obrysu obu kopert */
  const camera = new THREE.PerspectiveCamera(shot.camera.fov, W / H, 10, 6000);
  const dir = new THREE.Vector3(...shot.camera.dir).normalize();
  camera.position.copy(dir.multiplyScalar(shot.camera.far ?? 900));
  if (shot.ground === 'table') camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
  const p = new THREE.Vector3();
  groups.forEach((group) =>
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.geometry.attributes.position) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i += 1) {
        p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).project(camera);
        box.x0 = Math.min(box.x0, p.x);
        box.x1 = Math.max(box.x1, p.x);
        box.y0 = Math.min(box.y0, p.y);
        box.y1 = Math.max(box.y1, p.y);
      }
    })
  );
  const [fx, fy] = shot.fill ?? [0.86, 0.84];
  const zoom = Math.min((2 * fx) / (box.x1 - box.x0), (2 * fy) / (box.y1 - box.y0));
  camera.zoom = zoom;
  const cx = (((box.x0 + box.x1) / 2) * zoom * W) / 2 - (shot.shift ?? 0);
  const cy = (-((box.y0 + box.y1) / 2) * zoom * H) / 2;

  /* Miękkie światło: średnia z wielu klatek, w każdej jedno źródło z ostrym cieniem */
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(4096, 4096);
  const span = Math.max(width, height) * (shot.span ?? 1.25);
  Object.assign(light.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 50, far: 2600 });
  light.shadow.normalBias = 0.35;
  light.shadow.bias = -0.0002;
  scene.add(light, light.target);
  const ambient = new THREE.AmbientLight(0xffffff, 0);
  scene.add(ambient);

  const total = shot.samples ?? 180;
  const keyDir = new THREE.Vector3(...shot.key).normalize();
  const domeUp = new THREE.Vector3(...shot.up).normalize();
  const basis = (n: THREE.Vector3) => {
    const t = new THREE.Vector3(Math.abs(n.x) > 0.9 ? 0 : 1, Math.abs(n.x) > 0.9 ? 1 : 0, 0).cross(n).normalize();
    return { t, b: n.clone().cross(t) };
  };
  const kb = basis(keyDir);
  const db = basis(domeUp);
  const lights = Array.from({ length: total }, (_, i) => {
    const u = halton(i + 1, 2);
    const v = halton(i + 1, 3) * Math.PI * 2;
    const share = shot.keyShare;
    const k = Math.floor((i + 1) * share);
    if (k > Math.floor(i * share)) {
      const r = shot.keySize * Math.sqrt(halton(k, 2));
      const a = halton(k, 3) * Math.PI * 2;
      return keyDir.clone().addScaledVector(kb.t, r * Math.cos(a)).addScaledVector(kb.b, r * Math.sin(a)).normalize();
    }
    const r = Math.sqrt(u) * (shot.spread ?? 0.94);
    return db.t
      .clone()
      .multiplyScalar(r * Math.cos(v))
      .addScaledVector(db.b, r * Math.sin(v))
      .addScaledVector(domeUp, Math.sqrt(1 - r * r))
      .normalize();
  });
  /* Jasność liczona dla przodu koperty: papier ma wtedy barwę z katalogu */
  const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(
    groups[shot.poses.findIndex((q) => q.side === 'front')].getWorldQuaternion(new THREE.Quaternion())
  );
  const mean = lights.reduce((sum, l) => sum + Math.max(0, l.dot(facing)), 0) / total;
  const AMBIENT = shot.ambient;
  ambient.intensity = Math.PI * AMBIENT;
  light.intensity = (Math.PI * (1 - AMBIENT)) / mean;

  const sum = new Float32Array(W * H * 3);
  const pixels = new Uint8Array(W * H * 4);
  const lin = new Float32Array(256).map((_, i) => {
    const s = i / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const gl = renderer.getContext();
  for (let i = 0; i < total; i += 1) {
    light.position.copy(lights[i]).multiplyScalar(1200);
    camera.setViewOffset(W, H, cx + halton(i + 1, 5) - 0.5, cy + halton(i + 1, 7) - 0.5, W, H);
    camera.updateProjectionMatrix();
    /* Tło nie może drgać razem z kamerą: jest osobną teksturą na cały kadr */
    renderer.render(scene, camera);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (let a = 0, b = 0; a < pixels.length; a += 4, b += 3) {
      sum[b] += lin[pixels[a]];
      sum[b + 1] += lin[pixels[a + 1]];
      sum[b + 2] += lin[pixels[a + 2]];
    }
  }
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const octx = out.getContext('2d')!;
  const image = octx.createImageData(W, H);
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const s = ((H - 1 - y) * W + x) * 3;
      const d = (y * W + x) * 4;
      for (let k = 0; k < 3; k += 1) {
        const l = sum[s + k] / total;
        const v = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
        /* Szum poniżej jednego poziomu: gładkie przejścia cienia bez pasów */
        image.data[d + k] = Math.round(v * 255 + (Math.random() - 0.5) * 0.9);
      }
      image.data[d + 3] = 255;
    }
  octx.putImageData(image, 0, 0);
  helpers.forEach((h) => h.dispose());
  renderer.dispose();
  renderer.forceContextLoss();
  return new Promise((resolve) => out.toBlob((b) => resolve(b!), 'image/png'));
}

/* ── Trzy kompozycje ────────────────────────────────────────── */

type Layout = 'kaskada' | 'wachlarz' | 'skos';

/**
 * Odstęp kopert wynika z głębokości klapki, więc jej czubek zawsze jest widoczny.
 * Przednia koperta leży nisko nad tylną, a klapka jest ledwie uchylona.
 */
function composition(layout: Layout, format: FormatId): Pick<Shot, 'poses' | 'ground' | 'camera' | 'key' | 'up'> {
  const { width } = envelopeSize(format);
  const gap = (margin: number) => (flapEdge(SHAPES[format].flap, width, width / 2) + margin) / 2;
  const table = {
    ground: 'table' as const,
    camera: { dir: [0, -0.1, 1] as V3, fov: 20 },
    key: [-0.8, 0.6, 1] as V3,
    up: [0, 0, 1] as V3,
  };
  if (layout === 'kaskada') {
    const x = format === 'DL' ? 9 : 22;
    const y = gap(11);
    return {
      ...table,
      poses: [
        { side: 'flap', at: [x, y, 2.6], rot: [0, 0, 0], open: 3 },
        { side: 'front', at: [-x, -y, 8], rot: [0, 2, 0] },
      ],
    };
  }
  if (layout === 'wachlarz') {
    /* Kwadratowe koperty rozsuwają się na boki, inaczej kadr byłby wysoki i pusty po bokach */
    const [x, y] = format === 'K4' ? [62, 17] : [format === 'DL' ? -9 : 24, gap(12)];
    return {
      ...table,
      poses: [
        { side: 'flap', at: [x, y, 2.6], rot: [-9, 0, 0], open: 3 },
        { side: 'front', at: [-x, -y, 8.5], rot: [6, 2, 0] },
      ],
    };
  }
  const y = gap(21);
  return {
    ...table,
    camera: { dir: [0, -0.45, 1], fov: 24, far: 620 },
    poses: [
      { side: 'flap', at: [17, y, 2.6], rot: [12, 0, 0], open: 10 },
      { side: 'front', at: [-17, -y, 8.5], rot: [12, 2, 0] },
    ],
  };
}

/**
 * Cienie mają być delikatne, a na jasnym papierze najsłabsze, bo tam widać je
 * najmocniej (właściciel, 1.01.2027). Słabsze niż te już nie oddzielają przodu
 * od tyłu: koperta ginie na tle.
 */
function softLight(color: string): Pick<Shot, 'shadow' | 'keyShare' | 'keySize' | 'ambient'> {
  return COLOR_MAP[color]?.dark
    ? { ambient: 0.58, shadow: 0.17, keyShare: 0.18, keySize: 0.58 }
    : { ambient: 0.64, shadow: 0.14, keyShare: 0.15, keySize: 0.6 };
}

/* ── Zdjęcia ────────────────────────────────────────────────── */

interface Photo {
  file: string;
  format: FormatId;
  color: string;
  layout: Layout;
  starter?: string;
  flap?: boolean;
  options?: Partial<Shot>;
}

const PHOTOS: Photo[] = [
  { file: 'czarna-koperta-dl-na-18-urodziny-z-imieniem', format: 'DL', color: 'czarny', starter: 'osiemnastka', layout: 'kaskada' },
  { file: 'blekitna-koperta-dl-urodzinowa-sto-lat', format: 'DL', color: 'jasnoniebieska', starter: 'urodziny', layout: 'wachlarz' },
  { file: 'ciemnozielona-koperta-dl-na-slub-z-imionami', format: 'DL', color: 'ciemnozielony', starter: 'slub', layout: 'skos' },
  { file: 'biala-perlowa-koperta-c6-na-komunie-z-imieniem', format: 'C6', color: 'biala-perlowa', starter: 'komunia', layout: 'kaskada' },
  {
    file: 'biala-koperta-c6-z-rysunkiem-dziecka',
    format: 'C6',
    color: 'bialy',
    layout: 'wachlarz',
    /* Biały papier odcina się tłem, a nie cieniem */
    options: { backdrop: ['#f6f4ee', '#ece8df', '#e0dbce'] },
  },
  { file: 'koperta-eko-dl-dla-nauczyciela-z-podziekowaniem', format: 'DL', color: 'eko', starter: 'dziekuje', layout: 'skos' },
  { file: 'granatowa-koperta-dl-na-voucher-z-imieniem', format: 'DL', color: 'granatowy', starter: 'voucher', layout: 'kaskada' },
  { file: 'ecru-koperta-k4-na-zaproszenie-z-nazwiskiem', format: 'K4', color: 'ecru', starter: 'gosc', layout: 'wachlarz' },
  { file: 'ciemnozielona-koperta-dl-z-dedykacja-na-zamknieciu', format: 'DL', color: 'ciemnozielony', starter: 'slub', layout: 'kaskada', flap: true },
  /* Tło karty podglądu linku; kartę składa `scripts/og-card.mjs` */
  {
    file: 'og-koperta-indywidualna',
    format: 'DL',
    color: 'jasnoniebieska',
    starter: 'urodziny',
    layout: 'wachlarz',
    options: { size: [1200, 630], fill: [0.365, 0.86], shift: 352 },
  },
];

const SERVER = 'http://127.0.0.1:3199';

/** Rysunek dziecka z podpisem: ten projekt klient robi z własnego zdjęcia, bez gotowego układu. */
async function drawing(): Promise<DesignElement[]> {
  const blob = await (await fetch(`${SERVER}/rysunek.svg`)).blob();
  const image = await storeImage(new File([blob], 'rysunek.svg', { type: 'image/svg+xml' }));
  return [
    { kind: 'image', id: 'rysunek', x: 81, y: 46, rotation: 0, width: 111, height: 74, ...image },
    newText('C6', 'front', { y: 96, font: 'caveat', bold: true, size: 44, text: 'Dla Babci Hani', color: '#1c3859' }),
  ];
}

async function photo(entry: Photo, options: Partial<Shot> = {}): Promise<string> {
  const { file, format, color, layout, starter } = entry;
  const front = starter
    ? inkedFor(STARTERS.find((s) => s.id === starter)!.build(format), color)
    : await drawing();
  const flap = entry.flap
    ? inkedFor(
        [
          newText(format, 'flap', { y: 21, text: 'A & P', font: 'cormorant', size: 44 }),
          newText(format, 'flap', { y: 36, text: '12 czerwca 2027', font: 'cormorant', size: 13 }),
        ],
        color
      )
    : [];
  const blob = await render({
    ...composition(layout, format),
    ...softLight(color),
    format,
    color,
    front,
    flap,
    fill: [0.89, 0.88],
    samples: 420,
    ...entry.options,
    ...options,
  });
  const res = await fetch(`${SERVER}/${file}.png`, { method: 'POST', body: blob });
  return `${file}: ${await res.text()}`;
}

export default function Page() {
  useEffect(() => {
    Object.assign(window, {
      /** Wszystkie zdjęcia albo tylko te, których nazwa zawiera podany fragment */
      zdjecia: async (only = '', options: Partial<Shot> = {}) => {
        const done: string[] = [];
        for (const entry of PHOTOS.filter((p) => p.file.includes(only))) done.push(await photo(entry, options));
        return done;
      },
    });
  }, []);
  return <main style={{ padding: 40 }}>Render zdjęć: `await zdjecia()` w konsoli</main>;
}
