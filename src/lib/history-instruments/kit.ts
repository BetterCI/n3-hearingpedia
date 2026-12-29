import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Model } from './models.ts';

export type G = T.Group;
export type V = [number, number, number];
export const PI = Math.PI,
  full = 2 * PI;
export const sides = [-1, 1];
export const ringPoints = (n: number, f: (a: number, i: number) => V) =>
  Array.from({ length: n }, (_, i) => f((full * i) / n, i));
export const points = (n: number, f: (u: number, i: number) => V) =>
  Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
export type Frame = (v: number, t: number, q: number) => void;
export type Rig = {
  model: Model;
  root: G;
  parts: [G, G, G];
  spread: V[];
  motion: Frame[];
  update: (x: number, t: number, explode: number) => void;
  dispose: () => void;
};
const palette = {
  gold: [0xd39a47, 0.78, 0.28],
  edge: [0xf9d384, 0.75, 0.24],
  bronze: [0x86512b, 0.71, 0.39],
  copper: [0xbd693e, 0.75, 0.3],
  steel: [0xadbcc0, 0.82, 0.29],
  tin: [0xdeebec, 0.69, 0.22],
  iron: [0x30393b, 0.72, 0.35],
  ink: [0x171b1e, 0.24, 0.39],
  wood: [0x91502e, 0.1, 0.49],
  dark: [0x522b21, 0.09, 0.48],
  green: [0x1d5147, 0.3, 0.49],
  baize: [0x20463d, 0, 0.96],
  ivory: [0xffe7b7, 0, 0.49],
  paper: [0xf4ead3, 0, 0.7],
  red: [0xa83c26, 0.24, 0.43],
  teal: [0x237986, 0.25, 0.3],
  glass: [0x7ecbda, 0.24, 0.13, 0.4],
  honey: [0xf3d199, 0.1, 0.19, 0.48],
  ice: [0xf2efe1, 0.06, 0.28, 0.65],
  hot: [0xffb331, 0.2, 0.25],
  light: [0x00b9b1, 0.1, 0.22],
  blue: [0x367071, 0.15, 0.4],
  thread: [0x4d654a, 0, 0.8],
};
export type M = keyof typeof palette;
function surface(key: M) {
  const [color, metalness, roughness, opacity = 1] = palette[key];
  const m = new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity === 1,
    side: T.DoubleSide,
  });
  m.name = key;
  if (key === 'light' || key === 'hot') {
    m.emissive.setHex(color);
    m.emissiveIntensity = 0.64;
  }
  if (key === 'wood' || key === 'dark') {
    // Grain follows local coordinates on the turned and routed wood parts.
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 woodP;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwoodP=position;');
      s.fragmentShader =
        'varying vec3 woodP;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float ring=length(woodP.yz+vec2(1.58,0.36))+0.017*sin(woodP.x*3.8+woodP.y*4.);
      diffuseColor.rgb*=0.89+0.075*sin(92.*ring)+0.04*sin(201.*ring+woodP.x*3.);`,
        );
    };
  }
  return m;
}
export function group(g: T.Object3D, x = 0, y = 0, z = 0) {
  const sub = new T.Group();
  sub.position.set(x, y, z);
  g.add(sub);
  return sub;
}
export function makeRig(model: Model): Rig {
  const root = new T.Group(),
    parts: [G, G, G] = [group(root), group(root), group(root)];
  const spread: V[] = [
      [-0.18, -0.54, -0.35],
      [0, 0.28, 0.13],
      [0.61, 0.75, 0.8],
    ],
    motion: Frame[] = [];
  parts.forEach((p, i) => {
    p.name = model.parts[i];
    p.userData.part = i;
    p.userData.mats = new Map<M, T.MeshStandardMaterial>();
  });
  return {
    root,
    model,
    parts,
    spread,
    motion,
    update(x, t, e) {
      parts.forEach((p, i) => p.position.set(...spread[i]).multiplyScalar(e));
      const q = (x - model.min) / (model.max - model.min);
      for (const f of motion) f(x, t, q);
      root.updateMatrixWorld(true);
    },
    dispose() {
      root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      for (const p of parts) for (const m of p.userData.mats.values()) m.dispose();
      root.clear();
    },
  };
}
export function layer(o: T.Object3D) {
  while (o.parent && o.userData.part === undefined) o = o.parent;
  return o.userData.part as number;
}
export function mat(g: T.Object3D, m: M) {
  let o = g;
  while (o.parent && !o.userData.mats) o = o.parent;
  const map = o.userData.mats as Map<M, T.MeshStandardMaterial>;
  if (!map.has(m)) map.set(m, surface(m));
  return map.get(m)!;
}
export function mesh(g: G, m: M, geometry: T.BufferGeometry, x: number, y: number, z: number) {
  const o = new T.Mesh(geometry, mat(g, m));
  o.position.set(x, y, z);
  g.add(o);
  o.castShadow = !o.material.transparent;
  o.receiveShadow = true;
  return o;
}
export function box(g: G, m: M, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.03) {
  return mesh(
    g,
    m,
    r
      ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w * 0.42, h * 0.42, d * 0.42))
      : new T.BoxGeometry(w, h, d),
    x,
    y,
    z,
  );
}
export function cyl(
  g: G,
  m: M,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  axis: 'x' | 'y' | 'z' = 'y',
  rt = r,
  n = 32,
) {
  const o = mesh(g, m, new T.CylinderGeometry(rt, r, h, n), x, y, z);
  if (axis === 'x') o.rotation.z = -PI / 2;
  if (axis === 'z') o.rotation.x = PI / 2;
  return o;
}
export function ball(g: G, m: M, x: number, y: number, z: number, r: number) {
  return mesh(g, m, new T.SphereGeometry(r, 24, 16), x, y, z);
}
export function ring(
  g: G,
  m: M,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  axis: 'x' | 'y' | 'z' = 'y',
  arc = full,
) {
  const o = mesh(g, m, new T.TorusGeometry(r, t, 8, 44, arc), x, y, z);
  if (axis === 'y') o.rotation.x = PI / 2;
  if (axis === 'x') o.rotation.y = PI / 2;
  return o;
}
export function rod(g: G, m: M, a: V, b: V, r = 0.035) {
  const dir = new T.Vector3(...b).sub(new T.Vector3(...a));
  const o = cyl(g, m, 0, 0, 0, r, dir.length(), 'y', r, 12);
  o.position.set(...a).addScaledVector(dir, 0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return o;
}
export function cable(g: G, m: M, path: V[], r = 0.04, closed = false) {
  const curve = new T.CatmullRomCurve3(
    path.map((p) => new T.Vector3(...p)),
    closed,
  );
  return mesh(
    g,
    m,
    new T.TubeGeometry(curve, Math.min(180, Math.max(25, path.length * 3)), r, 8, closed),
    0,
    0,
    0,
  );
}
export function follow(rig: Rig, g: G, path: V[], r = 0.09) {
  const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const moving = ball(g, 'light', ...path[0], r);
  rig.motion.push((_v, t, q) => {
    moving.position.copy(curve.getPointAt(t ? (q + t * 0.24) % 1 : q));
  });
  return moving;
}
export function turn(
  g: G,
  m: M,
  x: number,
  y: number,
  z: number,
  profile: [number, number][],
  axis: 'x' | 'y' | 'z' = 'y',
) {
  const o = mesh(
    g,
    m,
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      40,
    ),
    x,
    y,
    z,
  );
  if (axis === 'x') o.rotation.z = -PI / 2;
  if (axis === 'z') o.rotation.x = PI / 2;
  return o;
}
export function foot(g: G, x = 0, z = 0, s = 1) {
  const base = group(g, x, 0, z);
  base.scale.setScalar(s);
  turn(base, 'iron', 0, 0, 0, [
    [0, 0],
    [0.89, 0],
    [0.94, 0.04],
    [0.94, 0.12],
    [0.83, 0.15],
    [0.76, 0.23],
    [0.38, 0.24],
    [0.3, 0.38],
    [0.23, 0.42],
    [0, 0.42],
  ]);
  ring(base, 'gold', 0, 0.13, 0, 0.88, 0.022);
  cyl(base, 'gold', 0, 0.42, 0, 0.23, 0.16);
  return base;
}
export function plinth(g: G, w = 4, d = 1.8) {
  box(g, 'dark', 0, 0.11, 0, w, 0.19, d, 0.055);
  box(g, 'gold', 0, 0.2, 0, w - 0.12, 0.028, d - 0.12);
  box(g, 'wood', 0, 0.29, 0, w - 0.17, 0.16, d - 0.17, 0.052);
  for (const x of sides)
    for (const z of sides) {
      const a = x * (w / 2 - 0.25),
        b = z * (d / 2 - 0.25);
      cyl(g, 'iron', a, 0, b, 0.115, 0.12);
      cyl(g, 'gold', a, 0.375, b, 0.042, 0.018);
    }
}
export function post(g: G, x: number, h: number, z = 0, y = 0.36) {
  cyl(g, 'gold', x, (h + y) / 2, z, 0.075, h - y);
  for (const k of [y + 0.08, h - 0.06]) {
    cyl(g, 'bronze', x, k, z, 0.14, 0.13);
    cyl(g, 'edge', x, k + 0.055, z, 0.147, 0.025);
  }
}
export function dial(g: G, x: number, y: number, z: number, r = 0.22, m: M = 'ink') {
  const d = group(g, x, y, z);
  cyl(d, 'gold', 0, 0, 0, r * 1.13, 0.06, 'z');
  cyl(d, m, 0, 0, 0.095, r, 0.17, 'z');
  ring(d, 'bronze', 0, 0, 0.18, 0.89 * r, 0.013, 'z');
  cyl(d, 'edge', 0, 0, 0.185, r * 0.19, 0.03, 'z');
  box(d, 'ivory', 0, r * 0.63, 0.19, 0.035, r * 0.58, 0.025);
  return d;
}
export function marks(g: G, x: number, y: number, z: number, r: number, n: number) {
  for (let i = 0; i < n; i++) {
    const k = -2.32 + (4.64 * i) / (n - 1);
    const tick = box(
      g,
      'ivory',
      x + r * Math.sin(k),
      y + r * Math.cos(k),
      z,
      0.023,
      i % 3 ? 0.062 : 0.105,
      0.018,
      0,
    );
    tick.rotation.z = -k;
  }
}
export function grille(g: G, x: number, y: number, z: number, w: number, h: number, n = 9, m: M = 'gold') {
  box(g, 'ink', x, y, z, w, h, 0.042);
  for (let i = 1; i <= n; i++)
    box(g, m, x, y - h / 2 + (i * h) / (n + 1), z + 0.03, w * 0.9, (h / (n + 1)) * 0.39, 0.022, 0);
}
export function fork(g: G, x: number, y: number, z: number, h = 1.7, s = 0.22) {
  const p = group(g, x, y, z);
  cyl(p, 'steel', 0, 0.19, 0, 0.058, 0.38);
  box(p, 'steel', 0, 0.39, 0, s * 2 + 0.105, 0.13, 0.16);
  const arms = sides.map((k) => {
    const o = group(p, k * s, 0.4, 0);
    box(o, 'steel', 0, (h - 0.4) / 2, 0, 0.105, h - 0.4, 0.15);
    return o;
  });
  return (v: number) => {
    arms[0].rotation.z = v;
    arms[1].rotation.z = -v;
  };
}
export function flame(g: G, x: number, y: number, z: number) {
  cyl(g, 'gold', x, y - 0.135, z, 0.09, 0.27, 'y', 0.04);
  const p = group(g, x, y, z);
  turn(p, 'hot', 0, 0, 0, [
    [0, 0],
    [0.055, 0.04],
    [0.074, 0.15],
    [0.024, 0.31],
    [0, 0.47],
  ]);
  return p;
}
export function buzzer(g: G, x: number, y: number, z: number, r = 0.47) {
  const p = group(g, x, y, z);
  cyl(p, 'ink', 0, 0, 0, r, r * 0.47, 'z');
  ring(p, 'gold', 0, 0, r * 0.215, r * 0.946, 0.029, 'z');
  cyl(p, 'bronze', 0, 0, r * 0.26, r * 0.75, 0.04, 'z');
  cyl(p, 'iron', 0, 0, r * 0.305, r * 0.65, 0.023, 'z');
  for (let i = -3; i <= 3; i++)
    box(p, 'steel', 0, r * i * 0.154, r * 0.34, 2 * r * Math.sqrt(0.35 - (i * 0.154) ** 2), 0.025, 0.016, 0);
  return p;
}
export function tube(g: G, x: number, y: number, z: number, h: number, r = 0.17, m: M = 'glass') {
  const p = group(g, x, y, z);
  turn(p, m, 0, 0, 0, [
    [r, 0],
    [r, h],
    [r * 0.9, h],
    [r * 0.9, 0],
  ]);
  for (const yy of [0, h]) ring(p, m === 'glass' ? 'steel' : 'edge', 0, yy, 0, r, 0.022);
  return p;
}
export function bell(g: G, x: number, y: number, z: number, r: number, length: number, m: M = 'gold') {
  const p = group(g, x, y, z);
  turn(
    p,
    m,
    0,
    0,
    0,
    [
      [0.15, 0],
      [0.17, 0.42],
      [0.24, 0.63],
      [0.4, 0.79],
      [0.68, 0.93],
      [1, 1],
      [0.97, 1.02],
      [0.64, 0.945],
      [0.35, 0.8],
      [0.2, 0.64],
      [0.12, 0.42],
      [0.1, 0],
    ].map(([a, b]) => [a * r, b * length]),
  );
  ring(p, 'edge', 0, length, 0, r, 0.025);
  return p;
}
export function line(g: G, m: M, a: V, b: V, r = 0.018) {
  const o = rod(g, m, a, b, r);
  const base = new T.Vector3(...a).distanceTo(new T.Vector3(...b));
  return (c: V, d: V) => {
    const dir = new T.Vector3(...d).sub(new T.Vector3(...c));
    o.position.set(...c).addScaledVector(dir, 0.5);
    o.scale.y = dir.length() / base;
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  };
}
