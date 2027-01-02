import * as THREE from 'three';

import { COLOR_MAP, hasSurfaceFinish, needsWhiteUnderprint, type FormatId } from '@/lib/catalog';
import { envelopeSize, flapEdge, SHAPES } from '@/lib/individual/geometry';
import { paperHex } from '@/lib/individual/paper';
import type { DesignSide } from '@/lib/types';

import { cachedImage } from './image-store';
import {
  bleed,
  canvas,
  drawEnvelope,
  printLayer,
  printMask,
  simulatePrint,
  type DesignContent,
} from './render';

/**
 * Scena podglądu 3D. Koperta stoi i obraca się wokół pionowej osi, a kamera
 * i światło są nieruchome, więc przód i tył mają to samo oświetlenie. Jednostką
 * jest milimetr. Klatka powstaje tylko wtedy, gdy coś się zmienia.
 */

/**
 * Co pokazuje nadruk:
 *  `print`  — barwy po wydruku, z białym poddrukiem tam, gdzie jest potrzebny,
 *  `screen` — barwy z projektu, tak jak na ekranie,
 *  `layers` — papier, biały poddruk i nadruk rozsunięte.
 */
export type Look = 'print' | 'screen' | 'layers';

const PX_PER_MM = 10;
const FOV = 24;
const REST_YAW: Record<DesignSide, number> = { front: -0.36, flap: Math.PI - 0.36 };
const REST_PITCH = 0.13;
/** Widok warstw z góry: rozsunięte arkusze układają się wtedy jeden pod drugim */
const LAYERS_PITCH = 0.66;
const LAYERS_YAW = -0.42;
/** Rozsunięcie warstw jako część wysokości koperty */
const LAYER_GAP = 0.44;
/** Grubość przy krawędzi i dodatkowa wypukłość na środku: koperta z kartką w środku */
const THICKNESS = 2;
const BULGE = 2.6;
/** O ile zaokrąglona krawędź wystaje poza powierzchnię przodu i tyłu */
const RIM_ROUND = 0.6;
const FLAP_LIFT = 3;

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Wypukłość koperty: zero przy krawędziach, najwięcej na środku. */
function bulge(u: number, v: number, width: number, height: number): number {
  const edge =
    smooth(Math.min(u, width - u) / (width * 0.3)) * smooth(Math.min(v, height - v) / (height * 0.42));
  return THICKNESS / 2 + (BULGE / 2) * edge;
}

/** Siatka z funkcji (kolumna, wiersz) → punkt; `u`, `v` w mm od lewego górnego rogu. */
function sheet(
  columns: number,
  rows: number,
  width: number,
  height: number,
  at: (s: number, t: number) => { u: number; v: number; z: number }
): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const { u, v, z } = at(i / columns, j / rows);
      position.push(u - width / 2, height / 2 - v, z);
      uv.push(u / width, 1 - v / height);
      if (i < columns && j < rows) {
        const a = j * (columns + 1) + i;
        const b = a + columns + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function bodyGeometry(format: FormatId): THREE.BufferGeometry {
  const { width, height } = envelopeSize(format);
  return sheet(56, 40, width, height, (s, t) => {
    const u = s * width;
    const v = t * height;
    return { u, v, z: bulge(u, v, width, height) };
  });
}

function flapGeometry(format: FormatId): THREE.BufferGeometry {
  const { width, height } = envelopeSize(format);
  const line = SHAPES[format].flap;
  const deepest = flapEdge(line, width, width / 2);
  return sheet(160, 28, width, height, (s, t) => {
    const u = s * width;
    const v = t * flapEdge(line, width, u);
    return {
      u,
      v,
      z: bulge(u, v, width, height) + 0.25 + FLAP_LIFT * Math.pow(v / deepest, 1.3),
    };
  });
}

/** Zaokrąglona krawędź dookoła, od przodu do tyłu: zagięcie papieru, a nie ścianka pudełka. */
function rimGeometry(format: FormatId): THREE.BufferGeometry {
  const { width, height } = envelopeSize(format);
  const steps = 10;
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  /* Narożniki w kolejności przeciwnej do ruchu wskazówek zegara, patrząc od przodu */
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  corners.forEach(([ax, ay], side) => {
    const [bx, by] = corners[(side + 1) % 4];
    const outX = (ax + bx) / 2;
    const outY = (ay + by) / 2;
    const base = position.length / 3;
    for (let i = 0; i <= steps; i += 1) {
      const angle = Math.PI * (0.5 - i / steps);
      const out = RIM_ROUND * Math.cos(angle);
      const z = (THICKNESS / 2) * Math.sin(angle);
      const across = Math.cos(angle) / RIM_ROUND;
      const along = Math.sin(angle) / (THICKNESS / 2);
      const length = Math.hypot(across, along);
      for (const [x, y] of [
        [ax, ay],
        [bx, by],
      ]) {
        position.push(x * (width / 2 + out), y * (height / 2 + out), z);
        normal.push((outX * across) / length, (outY * across) / length, along / length);
      }
      if (i < steps) {
        const a = base + i * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

function texture(source: HTMLCanvasElement, color: boolean, anisotropy: number): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(source);
  map.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = anisotropy;
  return map;
}

/** Drobne ziarno papieru perłowego, metalicznego i eko. */
function grain(ctx: CanvasRenderingContext2D, width: number, height: number, colorId: string): void {
  const finish = COLOR_MAP[colorId]?.finish;
  if (!finish) return;
  const size = 256;
  const tile = canvas(size, size);
  const paint = tile.getContext('2d')!;
  const data = paint.createImageData(size, size);
  const strength = finish === 'eko' ? 20 : 34;
  for (let i = 0; i < data.data.length; i += 4) {
    const light = Math.random() > 0.5;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = light ? 255 : 0;
    data.data[i + 3] = Math.random() * strength;
  }
  paint.putImageData(data, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

interface Side {
  /** Powierzchnia z nadrukiem: przód koperty albo klapka */
  paper: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  white: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  ink: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  /** Tło obu warstw: bez niego litery wisiałyby w powietrzu */
  sheets: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  /** Czy na tej stronie jest co rozsuwać */
  printed: boolean;
}

/** Cień na podłożu: ciemny tuż pod kopertą, łagodnie zanikający z przodu i z tyłu. */
function contactShadow(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const node = canvas(width, height);
  const ctx = node.getContext('2d')!;
  const data = ctx.createImageData(width, height);
  for (let y = 0; y < height; y += 1) {
    const away = Math.abs(y / (height - 1) - 0.5) * 2;
    const depth = 0.4 * Math.exp(-((away / 0.055) ** 2)) + 0.2 * Math.exp(-((away / 0.36) ** 2));
    for (let x = 0; x < width; x += 1) {
      const side = Math.min(x, width - 1 - x) / width;
      const reach = 0.075 + 0.05 * away;
      const at = (y * width + x) * 4;
      data.data[at] = 44;
      data.data[at + 1] = 40;
      data.data[at + 2] = 36;
      data.data[at + 3] = 255 * depth * smooth((side - 0.055 + reach * 0.45) / reach) * smooth((1 - away) / 0.3);
    }
  }
  ctx.putImageData(data, 0, 0);
  return new THREE.CanvasTexture(node);
}

/** Arkusz warstwy: blady prostokąt pola nadruku, żeby było widać, że warstwy leżą nad sobą. */
function sheetMaterial(opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export class EnvelopeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 10, 4000);
  private envelope = new THREE.Group();
  private back = new THREE.Group();
  private sides: Record<DesignSide, Side>;
  private body: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  private rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  private format: FormatId | null = null;
  private frame = 0;
  private lastTime = 0;
  private disposed = false;
  private yaw = REST_YAW.front;
  private pitch = REST_PITCH;
  private zoom = 1;
  private spread = 0;
  private target = { yaw: REST_YAW.front, pitch: REST_PITCH, zoom: 1, spread: 0 };
  private side: DesignSide = 'front';

  constructor(
    node: HTMLCanvasElement,
    private options: { reducedMotion: boolean; onSide: (side: DesignSide) => void }
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas: node, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.NoToneMapping;

    /* Suma świateł daje powierzchni zwróconej do kamery jasność równą barwie
       papieru, więc kolor w 3D zgadza się ze zdjęciami i z widokiem na płasko. */
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.02));
    const key = new THREE.PointLight(0xffffff, 1.22, 0, 0);
    key.position.set(-260, 330, 620);
    this.scene.add(key);

    const paper = () => new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0 });
    const layer = () =>
      new THREE.MeshStandardMaterial({
        roughness: 1,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    const empty = new THREE.BufferGeometry();
    const side = (parent: THREE.Group): Side => {
      const result: Side = {
        paper: new THREE.Mesh(empty, paper()),
        white: new THREE.Mesh(empty, layer()),
        ink: new THREE.Mesh(empty, layer()),
        sheets: [sheetMaterial(0.16), sheetMaterial(0.16)].map(
          (material) => new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(empty, material)
        ),
        printed: false,
      };
      /* Kolejność rysowania od papieru w górę: przezroczyste płaszczyzny
         nie zapisują głębi */
      result.sheets[0].renderOrder = 1;
      result.white.renderOrder = 2;
      result.sheets[1].renderOrder = 3;
      result.ink.renderOrder = 4;
      parent.add(result.paper, result.white, result.ink, ...result.sheets);
      [result.white, result.ink, ...result.sheets].forEach((mesh) => (mesh.visible = false));
      return result;
    };
    this.body = new THREE.Mesh(empty, paper());
    this.rim = new THREE.Mesh(empty, new THREE.MeshStandardMaterial({ roughness: 1 }));
    this.back.rotation.y = Math.PI;
    this.back.add(this.body);
    this.sides = { front: side(this.envelope), flap: side(this.back) };
    this.sides.flap.paper.material.side = THREE.DoubleSide;
    this.envelope.add(this.back, this.rim);

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.envelope.add(this.shadow);
    this.scene.add(this.envelope);

    if (!options.reducedMotion) this.yaw = -1.15;
  }

  /** Buduje bryłę i tekstury. Wywoływane przy każdej zmianie projektu, koloru i widoku. */
  update(design: DesignContent, look: Look): void {
    if (design.format !== this.format) this.shape(design.format);
    const { width, height } = envelopeSize(design.format);
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const finish = COLOR_MAP[design.colorId]?.finish;
    const shiny = hasSurfaceFinish(finish);
    const underprint = needsWhiteUnderprint(design.colorId);
    const layered = look === 'layers' && underprint;

    const flat = (side: DesignSide | 'body') => {
      const node = canvas(width * PX_PER_MM, height * PX_PER_MM);
      const ctx = node.getContext('2d')!;
      ctx.fillStyle = paperHex(design.colorId);
      ctx.fillRect(0, 0, node.width, node.height);
      ctx.scale(PX_PER_MM, PX_PER_MM);
      if (side === 'body') {
        drawEnvelope(ctx, {
          format: design.format,
          side: 'flap',
          colorId: design.colorId,
          flapEdgeLine: false,
        });
      }
      grain(ctx, node.width, node.height, design.colorId);
      return { node, ctx };
    };

    const finishMaterial = (material: THREE.MeshPhysicalMaterial, mask: HTMLCanvasElement | null) => {
      material.ior = shiny ? 2.1 : 1.35;
      material.roughnessMap?.dispose();
      /* Biały poddruk zakrywa połysk, więc zadrukowane miejsca są matowe */
      material.roughnessMap = shiny && mask ? texture(mask, false, anisotropy) : null;
      material.roughness = shiny && !mask ? 0.46 : 1;
      material.needsUpdate = true;
    };

    (['front', 'flap'] as const).forEach((name) => {
      const side = this.sides[name];
      const elements = design[name];
      const { node, ctx } = flat(name);
      const layer = printLayer(design.format, name, elements, cachedImage, PX_PER_MM);
      if (!layered && elements.length > 0) {
        const shown = look === 'screen' ? layer : simulatePrint(layer, design.colorId);
        ctx.drawImage(shown, 0, 0, width, height);
      }
      if (name === 'flap') {
        /* Cienka krawędź arkusza: bez niej klapka zlewa się z kopertą pod nią */
        const line = SHAPES[design.format].flap;
        ctx.beginPath();
        for (let u = 0; u <= width; u += 0.5) ctx.lineTo(u, flapEdge(line, width, u) - 0.12);
        ctx.lineWidth = 0.3;
        ctx.strokeStyle = COLOR_MAP[design.colorId]?.dark
          ? 'rgba(255,255,255,.3)'
          : 'rgba(255,255,255,.75)';
        ctx.stroke();
      }
      side.paper.material.map?.dispose();
      side.paper.material.map = texture(node, true, anisotropy);
      finishMaterial(
        side.paper.material,
        shiny && elements.length > 0 && !layered ? printMask(layer, '#757575') : null
      );

      side.printed = layered && elements.length > 0;
      [side.white, side.ink].forEach((mesh) => {
        mesh.material.alphaMap?.dispose();
        mesh.material.map?.dispose();
        mesh.material.alphaMap = mesh.material.map = null;
      });
      [side.white, side.ink, ...side.sheets].forEach((mesh) => (mesh.visible = side.printed));
      if (side.printed) {
        side.white.material.alphaMap = texture(printMask(layer), false, anisotropy);
        side.white.material.opacity = 0.94;
        side.ink.material.alphaMap = texture(printMask(layer), false, anisotropy);
        side.ink.material.map = texture(bleed(layer), true, anisotropy);
      }
      side.white.material.needsUpdate = side.ink.material.needsUpdate = true;
    });

    this.body.material.map?.dispose();
    this.body.material.map = texture(flat('body').node, true, anisotropy);
    finishMaterial(this.body.material, null);
    /* Na jasnym papierze krawędź jest w cieniu, a na ciemnym łapie światło.
       Bez tej różnicy grubość koperty byłaby niewidoczna. */
    this.rim.material.color.set(paperHex(design.colorId));
    if (COLOR_MAP[design.colorId]?.dark) this.rim.material.color.lerp(new THREE.Color(0xffffff), 0.022);
    else this.rim.material.color.multiplyScalar(0.84);

    if (layered !== this.target.spread > 0) {
      const full = Math.PI * 2;
      const rest = REST_YAW[this.side] - REST_YAW.front + (layered ? LAYERS_YAW : REST_YAW.front);
      this.target.yaw = rest + Math.round((this.yaw - rest) / full) * full;
      this.target.pitch = layered ? LAYERS_PITCH : REST_PITCH;
    }
    this.target.spread = layered ? 1 : 0;
    if (!layered) this.spread = 0;
    if (this.options.reducedMotion) this.spread = this.target.spread;
    this.invalidate();
  }

  private shape(format: FormatId): void {
    this.format = format;
    const { width, height } = envelopeSize(format);
    const swap = (mesh: THREE.Mesh<THREE.BufferGeometry>, geometry: THREE.BufferGeometry) => {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    };
    const front = bodyGeometry(format);
    const flap = flapGeometry(format);
    swap(this.body, bodyGeometry(format));
    swap(this.rim, rimGeometry(format));
    for (const [name, geometry] of [['front', front], ['flap', flap]] as const) {
      swap(this.sides[name].paper, geometry);
      swap(this.sides[name].white, geometry.clone());
      swap(this.sides[name].ink, geometry.clone());
      this.sides[name].sheets.forEach((mesh) => swap(mesh, geometry.clone()));
    }
    this.shadow.scale.set(width * 1.14, 96, 1);
    this.shadow.position.y = -height / 2 - RIM_ROUND - 0.2;
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.invalidate();
  }

  turnTo(side: DesignSide): void {
    /* Najkrótszą drogą, także po kilku pełnych obrotach palcem */
    const full = Math.PI * 2;
    const rest = REST_YAW[side];
    this.target.yaw = rest + Math.round((this.yaw - rest) / full) * full;
    this.target.pitch = REST_PITCH;
    this.invalidate();
  }

  rotateBy(yaw: number, pitch: number): void {
    this.target.yaw += yaw;
    this.target.pitch = Math.min(0.75, Math.max(-0.12, this.target.pitch + pitch));
    this.invalidate();
  }

  setZoom(zoom: number): void {
    this.target.zoom = zoom;
    this.invalidate();
  }

  private invalidate(): void {
    if (this.frame || this.disposed) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.frame = 0;
    if (this.disposed) return;
    const elapsed = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const pull = this.options.reducedMotion ? 1 : 1 - Math.exp(-elapsed * 7.5);
    let moving = false;
    const approach = (value: number, goal: number) => {
      const next = value + (goal - value) * pull;
      if (Math.abs(goal - next) < 0.0006) return goal;
      moving = true;
      return next;
    };
    this.yaw = approach(this.yaw, this.target.yaw);
    this.pitch = approach(this.pitch, this.target.pitch);
    this.zoom = approach(this.zoom, this.target.zoom);
    this.spread = approach(this.spread, this.target.spread);
    this.draw();
    if (moving) this.frame = requestAnimationFrame(this.tick);
  };

  private draw(): void {
    if (!this.format) return;
    const { width, height } = envelopeSize(this.format);
    this.envelope.rotation.y = this.yaw;

    (['front', 'flap'] as const).forEach((name) => {
      const { white, ink, sheets } = this.sides[name];
      const gap = this.spread * LAYER_GAP * height;
      white.position.z = 0.3 + gap;
      ink.position.z = 0.6 + gap * 2;
      sheets[0].position.z = white.position.z - 0.1;
      sheets[1].position.z = ink.position.z - 0.1;
      sheets.forEach((mesh) => (mesh.material.opacity = 0.16 * this.spread));
    });

    const half = Math.tan((FOV * Math.PI) / 360);
    const wide = 1 + this.spread * 0.16;
    const fitHeight = (height * 0.66 * wide) / half;
    const fitWidth = (width * 0.55 * wide) / (half * this.camera.aspect);
    const distance = Math.max(fitHeight, fitWidth) / this.zoom + 40;
    this.camera.position.set(0, Math.sin(this.pitch) * distance, Math.cos(this.pitch) * distance);
    this.camera.lookAt(0, -height * (0.03 + this.spread * 0.18), 0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);

    const side: DesignSide = Math.cos(this.yaw) >= 0 ? 'front' : 'flap';
    if (side !== this.side) {
      this.side = side;
      this.options.onSide(side);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const material = object.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.alphaMap?.dispose();
      material.roughnessMap?.dispose();
      material.dispose();
    });
    this.renderer.dispose();
  }
}
