import * as T from 'three';
import { radians } from './models.ts';
import {
  PI,
  full,
  sides,
  points,
  mesh,
  group,
  box,
  cyl,
  ball,
  ring,
  rod,
  cable,
  follow,
  turn,
  dial,
  marks,
  grille,
  buzzer,
  tube,
  bell,
  line,
  type G,
  type V,
  type Rig,
  type M,
  type Frame,
} from './kit.ts';
const { sin, cos } = Math;
function headband(g: G, x: number) {
  for (const d of [-0.081, 0.081])
    cable(
      g,
      'steel',
      points(39, (u) => [x - 1.2 * cos(u * PI), 1 + 1.59 * sin(u * PI), d]),
      0.032,
    );
  for (const k of sides) box(g, 'iron', x + 1.2 * k, 1, 0, 0.162, 0.422, 0.29);
}
function handle(g: G, y: number, z: number, w = 1.36) {
  const half = w / 2;
  cable(
    g,
    'dark',
    [
      [-half, y, z],
      [-half, y + 0.256, z],
      [0, y + 0.31, z],
      [half, y + 0.256, z],
      [half, y, z],
    ],
    0.071,
  );
  for (const s of sides) box(g, 'gold', s * half, y + 0.024, z, 0.182, 0.08, 0.245);
}
function valve(p: G, x: number, y: number, z: number) {
  const g = group(p, x, y, z);
  cyl(g, 'bronze', 0, 0.096, 0, 0.154, 0.19);
  cyl(g, 'iron', 0, 0.376, 0, 0.093, 0.341);
  for (const s of sides) cyl(g, 'copper', s * 0.057, 0.39, 0.091, 0.014, 0.48);
  turn(g, 'glass', 0, 0, 0, [
    [0.16, 0.14],
    [0.172, 0.55],
    [0.158, 0.632],
    [0.104, 0.682],
    [0, 0.71],
  ]);
  ring(g, 'steel', 0, 0.189, 0, 0.159, 0.017);
  return g;
}
function transistor(g: G, x: number, y: number, z: number) {
  const p = group(g, x, y, z);
  for (let i = -1; i < 2; i++) cyl(p, 'copper', i * 0.092, 0, 0, 0.018, 0.26);
  cyl(p, 'steel', 0, 0.219, 0, 0.163, 0.224);
  cyl(p, 'iron', 0, 0.112, 0, 0.181, 0.051);
  box(p, 'red', 0, 0.23, 0.164, 0.066, 0.068, 0.024);
  return p;
}
function wheel(g: G, x: number, y: number, z: number, r = 0.196) {
  const o = group(g, x, y, z);
  cyl(o, 'ink', 0, 0, 0, r, 0.19);
  ring(o, 'gold', 0, 0.084, 0, r, 0.018);
  box(o, 'ivory', 0, 0.105, 0.52 * r, 0.026, 0.026, r * 0.82);
  for (let i = 0; i < 20; i++) {
    const f = (i * PI) / 10;
    cyl(o, 'steel', r * sin(f), 0, r * cos(f), 0.012, 0.138, 'y', 0.012, 6);
  }
  return o;
}
function earpiece(g: G, x: number, y: number, z: number, m: M = 'ivory') {
  const p = group(g, x, y, z);
  box(p, m, 0, 0, 0, 0.364, 1.231, 0.473, 0.143);
  box(p, 'bronze', 0, -0.341, 0, 0.367, 0.046, 0.481);
  grille(p, 0, 0.316, 0.237, 0.213, 0.299, 4, 'bronze');
  cable(
    p,
    m,
    [
      [0, 0.51, 0],
      [0.059, 0.69, 0],
      [0.39, 0.793, 0],
      [0.616, 0.612, 0],
      [0.602, 0.414, 0],
    ],
    0.077,
  );
  cyl(p, 'gold', 0.602, 0.391, 0, 0.086, 0.141);
  return p;
}
function meter(g: G, x: number, y: number, z: number) {
  const p = group(g, x, y, z);
  box(p, 'ink', 0, 0, 0, 1.37, 0.793, 0.123, 0.067);
  box(p, 'paper', 0, 0, 0.069, 1.221, 0.653, 0.041);
  const arm = group(p, 0, -0.21, 0.114);
  box(arm, 'red', 0, 0.248, 0, 0.036, 0.496, 0.019);
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) * 0.158;
    box(
      p,
      'iron',
      0.47 * sin(a),
      -0.218 + 0.47 * cos(a),
      0.109,
      0.017,
      i % 3 ? 0.045 : 0.094,
      0.018,
      0,
    ).rotation.z = -a;
  }
  cyl(p, 'gold', 0, -0.21, 0.125, 0.064, 0.029, 'z');
  return arm;
}
function controls(g: G, n: number, y: number, z: number, w: number) {
  for (let i = 0; i < n; i++) {
    const x = w * (i / (n - 1) - 0.5);
    dial(g, x, y, z, 0.138);
    marks(g, x, y, z + 0.033, 0.208, 7);
  }
}
function caseback(g: G, m: M, w: number, h: number, d: number) {
  box(g, m, 0, h / 2, -d * 0.4, w, h, d * 0.2, 0.11);
  for (const s of sides) {
    box(g, m, s * (w - 0.135) * 0.5, h / 2, 0, 0.135, h - 0.066, d, 0.064);
    box(g, m, 0, (h - 0.13) * 0.5 * s + h / 2, 0, w - 0.095, 0.13, d, 0.058);
  }
  box(g, 'green', 0, h * 0.53, -0.21 * d, w - 0.32, h - 0.43, 0.057);
  for (let i = 0; i < 4; i++) {
    box(g, 'copper', 0, 0.421 + i * 0.193, -0.21 * d + 0.039, w - 0.39, 0.031, 0.023, 0);
  }
}
export function equipment(r: Rig) {
  const [a, b, c] = r.parts;
  const { no: n, compute } = r.model;
  const move = (f: Frame) => r.motion.push(f);
  switch (n) {
    case 8: {
      const path: V[] = [
        [-1.45, 1.55, 0],
        [-1.79, 0.73, 0],
        [-1.22, 0.19, 0],
        [0.71, 0.18, 0.25],
        [1.35, 0.51, 0.54],
        [1.38, 1.17, 0.34],
        [0.66, 1.32, 0],
        [-0.25, 0.83, -0.3],
        [-0.09, 0.19, -0.81],
        [1.62, 0.17, -0.67],
        [2.08, 0.67, 0.03],
        [1.94, 1.88, 0.12],
      ];
      bell(a, -1.45, 1.55, 0, 0.486, 1.18, 'tin').rotation.x = 0.81;
      ring(a, 'gold', -1.45, 1.55, 0, 0.14, 0.032);
      cable(b, 'thread', path, 0.115);
      const hose = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
      const frames = hose.computeFrenetFrames(160, false);
      for (let i = 0; i < 160; i++) {
        const point = hose.getPointAt(i / 160);
        const o = ring(b, i % 3 ? 'green' : 'bronze', point.x, point.y, point.z, 0.114, 0.012);
        o.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), frames.tangents[i]);
      }
      follow(r, b, path, 0.151);
      cable(
        c,
        'ink',
        [
          [1.94, 1.84, 0.12],
          [1.89, 2.28, 0.12],
          [1.53, 2.43, 0.12],
          [1.25, 2.29, 0.12],
        ],
        0.115,
      );
      cyl(c, 'ivory', 1.21, 2.29, 0.12, 0.146, 0.176, 'x');
      break;
    }
    case 9: {
      turn(a, 'ink', 0, 0, 0, [
        [0, 0],
        [0.161, 0.04],
        [0.122, 0.16],
        [0.086, 0.69],
        [0.151, 0.81],
        [0.151, 1.16],
        [0, 1.16],
      ]);
      for (const y of [0.125, 0.788, 1.15]) ring(a, 'gold', 0, y, 0, 0.141, 0.022);
      cyl(a, 'gold', 0, 1, 0.033, 0.083, 0.37, 'z');
      for (const s of [-1, 0, 1]) {
        const leaf = group(s ? c : b, 0, 1, s * 0.072);
        const shape = new T.Shape();
        shape.moveTo(-0.13, 0);
        shape.lineTo(-0.75, 2.49);
        shape.quadraticCurveTo(0, 2.783, 0.75, 2.49);
        shape.lineTo(0.13, 0);
        shape.closePath();
        mesh(
          leaf,
          s ? 'ink' : 'dark',
          new T.ExtrudeGeometry(shape, {
            depth: 0.043,
            bevelThickness: 0.008,
            bevelSize: 0.009,
            bevelSegments: 2,
          }),
          0,
          0,
          0,
        );
        for (const k of sides) rod(leaf, 'bronze', [0.1 * k, 0.17, 0.061], [k * 0.693, 2.46, 0.061], 0.016);
        cable(
          leaf,
          'gold',
          [
            [-0.685, 2.429, 0.061],
            [0, 2.559, 0.061],
            [0.685, 2.429, 0.061],
          ],
          0.014,
        );
        move((v) => (leaf.rotation.z = radians(v) * s));
      }
      break;
    }
    case 29: {
      const bulb = ball(a, 'ink', -1.67, 1.11, 0, 0.456);
      bulb.scale.x = 1.41;
      cyl(a, 'gold', -1.09, 1.11, 0, 0.16, 0.39, 'x');
      cable(
        a,
        'dark',
        [
          [-1, 1.11, 0],
          [-0.738, 0.956, 0],
          [-0.632, 0.291, 0],
          [-0.104, 0.23, 0],
          [0.029, 0.802, 0],
        ],
        0.081,
      );
      cyl(b, 'tin', 0.23, 1.11, 0, 0.211, 1.66, 'x');
      tube(b, 0, 0.747, 0, 0.37, 0.138, 'gold');
      for (let i = 0; i < 22; i++) ring(b, 'bronze', 0.21 + 0.051 * i, 1.11, 0, 0.214, 0.014, 'x');
      box(b, 'ink', -0.356, 1.32, 0, 0.194, 0.024, 0.129);
      const collar = group(c, 0, 1.11);
      cyl(collar, 'steel', 0, 0, 0, 0.286, 0.74, 'x');
      cyl(collar, 'gold', 0.44, 0, 0, 0.34, 0.16, 'x');
      for (let i = 0; i < 26; i++) {
        const p = group(collar);
        p.rotation.x = (i * full) / 26;
        box(p, 'iron', -0.29, 0, 0.288, i % 5 ? 0.125 : 0.235, 0.017, 0.02, 0);
      }
      move((v, t) => {
        collar.position.x = 0.684 + v * 0.129;
        collar.rotation.x = full * v;
        bulb.scale.y = 1 - 0.14 * sin(t * 5);
      });
      break;
    }
    case 30: {
      buzzer(a, -1.54, 0.76, 0.26, 0.679);
      headband(b, 0.573);
      const phone = buzzer(c, 1.77, 0.819, 0.167, 0.431);
      phone.rotation.y = -0.744;
      const lever = group(c, 1.956, 0.791, -0.13);
      box(lever, 'gold', 0, 0.23, 0, 0.085, 0.48, 0.077);
      cable(
        a,
        'thread',
        [
          [-1.52, 0.22, 0.26],
          [-1.12, 0.061, 0.68],
          [0.664, 0.105, 0.863],
          [1.891, 0.132, 0.424],
          [1.77, 0.65, 0.129],
        ],
        0.039,
      );
      const dot = ball(c, 'light', 1.701, 0.86, 0.391, 0.061);
      move((v) => {
        lever.rotation.z = v ? -0.301 : -1.37;
        dot.visible = !!v;
      });
      break;
    }
    case 31: {
      r.spread = [
        [-0.51, -0.74, -0.52],
        [0.31, 0.8, 0.43],
        [0.21, 1.52, 0.2],
      ];
      cyl(a, 'wood', 0, 0.913, 0, 1.91, 1.746, 'y', 1.91, 3);
      for (const h of [0.091, 1.794]) cyl(a, 'dark', 0, h, 0, 2, 0.149, 'y', 2, 3);
      for (let i = 0; i < 3; i++) {
        const p = group(b);
        p.rotation.y = PI / 3 + (full * i) / 3;
        for (const s of sides) buzzer(p, 0.681 * s, 0.94, 0.998, 0.52);
      }
      const source = group(c);
      rod(source, 'teal', [0, 2.099, 0], [0, 2.099, 2.41], 0.052);
      cyl(source, 'teal', 0, 2.099, 0.363, 0.034, 0.481, 'z', 0.18);
      ball(source, 'light', 0, 2.099, 2.4, 0.128);
      move((v) => (source.rotation.y = PI / 3 + radians(v)));
      break;
    }
    case 32: {
      for (const k of sides) {
        const ear = group(k === -1 ? a : b, 1.24 * k, 1);
        const shell = bell(ear, 0, 0, 0, 0.778, 0.818, 'honey');
        shell.rotation.x = PI / 2;
        shell.scale.z = 1.303;
        ring(ear, 'bronze', 0, 0, 0.816, 0.762, 0.033, 'z').scale.y = 1.306;
        cable(
          c,
          'ivory',
          [
            [1.24 * k, 1, 0],
            [1.12 * k, 1, -0.261],
            [0.836 * k, 0.884, -0.277],
            [0.795 * k, 0.715, -0.076],
          ],
          0.084,
        );
        move((v) => (ear.rotation.y = k * radians(v)));
      }
      break;
    }
    case 33: {
      caseback(a, 'ink', 2.13, 1.746, 1.162);
      box(a, 'iron', 0, 0.843, 0.553, 2.033, 1.55, 0.107, 0.086);
      grille(a, 0, 0.931, 0.614, 1.393, 0.77, 8, 'steel');
      const key = group(b, -1.075, 0.928, 0);
      cyl(key, 'gold', -0.215, 0, 0, 0.073, 0.436, 'x');
      ring(key, 'gold', -0.751, 0, 0, 0.341, 0.051, 'z');
      const coil = group(c, 0, 0.879, 0.173);
      cable(
        coil,
        'gold',
        points(151, (k) => [(k * 0.55 + 0.07) * cos(10 * PI * k), (k * 0.55 + 0.07) * sin(10 * PI * k), 0]),
        0.035,
      );
      const lever = dial(c, 0.667, 1.604, 0.56, 0.128);
      move((v, t, q) => {
        coil.rotation.z = -v * full;
        coil.scale.setScalar(1 - q * 0.32);
        key.rotation.x = v * full;
        lever.rotation.z = q * 2 + 0.06 * sin(t * 7);
      });
      break;
    }
    case 37: {
      buzzer(a, -1.72, 0.743, 0, 0.708);
      box(b, 'dark', 0, 0.625, 0, 1.363, 1.25, 0.708, 0.103);
      box(b, 'bronze', 0, 1.196, 0, 1.39, 0.1, 0.731);
      const rheo = dial(b, 0, 0.706, 0.381, 0.351);
      marks(b, 0, 0.706, 0.431, 0.499, 13);
      buzzer(c, 1.59, 0.581, 0.05, 0.497);
      const path: V[] = [
        [-1.72, 0.238, 0],
        [-1.46, 0.057, 0.618],
        [-0.791, 0.038, 0.725],
        [-0.451, 0.6, 0.44],
        [0.436, 0.627, 0.44],
        [0.762, 0.137, 0.603],
        [1.485, 0.141, 0.646],
        [1.62, 0.291, 0.051],
      ];
      cable(b, 'thread', path, 0.033);
      follow(r, b, path);
      const pin = ball(c, 'hot', 1.59, 0.589, 0.25, 0.186);
      move((v, _t, q) => {
        rheo.rotation.z = 2.3 - 4.6 * q;
        pin.scale.setScalar(0.1 + compute(v) / 100);
      });
      break;
    }
    case 38: {
      buzzer(a, -1.631, 0.965, 0, 0.623);
      headband(b, 0.474);
      for (const s of sides) {
        const x = 0.474 + s * 1.191;
        const pad = group(c, x, 0.826, 0);
        box(pad, 'ink', 0, 0, 0, 0.419, 0.769, 0.514, 0.192);
        cyl(pad, 'steel', -0.22 * s, 0, 0, 0.241, 0.085, 'x');
        if (s === 1) move((v) => (pad.visible = v === 2));
      }
      cable(
        b,
        'thread',
        [
          [-1.624, 0.469, 0],
          [-1.63, 0.157, 0.521],
          [-0.431, 0.116, 0.732],
          [1.662, 0.204, 0.577],
          [1.662, 0.742, 0.026],
        ],
        0.039,
      );
      break;
    }
    case 39: {
      buzzer(a, -1.431, 0.964, 0, 0.856);
      box(b, 'dark', 0.918, 0.675, 0, 1.912, 1.347, 1.235, 0.052);
      for (const y of [0.09, 1.305]) box(b, 'gold', 0.918, y, 0, 1.94, 0.086, 1.262);
      const amp = group(c, 0.918, 1.88);
      box(amp, 'ink', 0, 0.369, 0, 1.739, 0.733, 0.931);
      buzzer(amp, 0, 0.359, 0.487, 0.323);
      for (const k of sides) {
        cyl(b, 'ink', 0.918 + 0.559 * k, 1.386, 0, 0.134, 0.137);
        cyl(amp, 'gold', 0.559 * k, -0.19, 0, 0.058, 0.399);
      }
      cable(
        a,
        'thread',
        [
          [-1.37, 0.217, 0],
          [-1.226, 0.063, 0.846],
          [0.054, 0.102, 1.172],
          [0.39, 0.27, 0.657],
        ],
        0.041,
      );
      move((_v, _t, q) => (amp.position.y = 1.46 + 0.775 * (1 - q)));
      break;
    }
    case 40: {
      box(a, 'dark', 0, 1.286, 0, 3.557, 2.57, 1.763, 0.164);
      box(a, 'wood', 0, 1.318, 0.84, 3.27, 2.256, 0.187, 0.136);
      grille(a, 0, 1.394, 0.949, 2.75, 1.549, 12, 'bronze');
      box(a, 'gold', 0, 0.442, 0.957, 1.09, 0.141, 0.038);
      handle(b, 2.562, 0.167);
      wheel(b, 0.531, 2.675, -0.489, 0.24);
      const control = group(c, 1.768, 1.228, 0.116);
      control.rotation.y = PI / 2;
      marks(control, 0, 0, 0.046, 0.513, 13);
      const knob = dial(control, 0, 0, 0, 0.392);
      move((v) => (knob.rotation.z = radians(135 - compute(v))));
      break;
    }
    case 42: {
      caseback(a, 'dark', 2.34, 2.68, 1.236);
      box(a, 'wood', 0, 0.681, 0.599, 2.277, 1.288, 0.154);
      grille(a, 0, 0.77, 0.683, 1.656, 0.774, 8, 'gold');
      for (const x of [-0.642, 0, 0.642]) {
        const v = valve(b, x, 1.36, 0.145);
        v.scale.setScalar(1.48);
      }
      const pack = group(c);
      box(pack, 'iron', 0, 1.034, 0, 1.613, 2.068, 1.181, 0.119);
      box(pack, 'bronze', 0, 2.01, 0, 1.641, 0.132, 1.19);
      for (const x of sides) cyl(pack, 'gold', 0.444 * x, 2.108, 0, 0.123, 0.171);
      const wire = line(c, 'thread', [1, 2.81, 0], [2, 2.18, 0], 0.046);
      move((_v, _t, q) => {
        pack.position.x = 2.039 + 1.21 * q;
        wire([1, 2.65, 0], [pack.position.x - 0.444, 2.18, 0]);
      });
      break;
    }
    case 43: {
      caseback(a, 'ice', 2.23, 3.37, 1.042);
      box(a, 'honey', 0, 1.674, 0.516, 2.161, 3.227, 0.091);
      for (const x of [-0.63, 0, 0.63]) {
        const j = valve(b, x, 1.084, 0.15);
        j.scale.setScalar(1.506);
      }
      box(b, 'ivory', 0, 0.465, 0.161, 1.896, 0.708, 0.579);
      for (const z of [0.303, 0.464, 0.631]) ring(b, 'bronze', 0, 2.381, 0.58, z, 0.052, 'z', PI);
      const knob = wheel(c, -0.551, 3.408, 0, 0.256);
      move((_v, _t, q) => (knob.rotation.y = 4.7 * q - 2.35));
      break;
    }
    case 44:
    case 45:
    case 47:
    case 48: {
      const w = n === 44 ? 2.75 : n === 45 ? 2.25 : 1.939,
        h = n === 48 ? 3.32 : 3,
        d = n === 44 ? 0.5 : n === 45 ? 0.875 : 0.828;
      const metal = n === 45 ? 'gold' : n === 47 ? 'bronze' : 'tin';
      caseback(a, metal, w, h, d);
      box(a, metal, 0, h * 0.5, d * 0.5, w - 0.061, h - 0.042, 0.095, 0.091);
      box(a, n === 47 ? 'dark' : 'iron', 0, h * 0.366, d * 0.5 + 0.058, w - 0.1, 0.071, 0.036);
      if (n === 45) {
        box(b, 'ink', 0, 2.377, 0.513, 1.774, 0.846, 0.067);
        for (let i = -5; i <= 5; i++) box(b, 'edge', i * 0.151, 2.377, 0.559, 0.045, 0.806, 0.029);
      } else
        grille(
          a,
          0,
          h * 0.749,
          d / 2 + 0.055,
          w * 0.709,
          n === 48 ? 0.42 : 0.628,
          n === 44 ? 7 : 5,
          n === 47 ? 'edge' : 'steel',
        );
      if (n === 44) {
        for (const x of [-0.779, 0]) valve(b, x, 1.481, 0.011);
        transistor(c, 0.783, 1.651, 0.035);
      } else {
        const count = n === 45 ? 3 : 4;
        for (let i = 0; i < count; i++)
          transistor(
            n === 45 ? c : b,
            (i - (count - 1) / 2) * (n === 45 ? 0.611 : 0.426),
            1.217 + 0.241 * (i % 2),
            0.061,
          );
      }
      if (n === 44 || n === 45) {
        const patch = ring(c, 'teal', 0, 1.84, d * 0.5 + 0.143, 0.239, 0.039, 'z');
        const beacon = ball(c, 'light', 0, 1.89, 0.096, 0.071);
        move((v, t) => {
          patch.position.x = beacon.position.x = (v - 2) * (n === 44 ? 0.779 : 0.611);
          patch.position.y = beacon.position.y = n === 44 ? 1.841 : 1.407 + 0.241 * ((v - 1) % 2);
          beacon.scale.setScalar(1 + 0.18 * sin(t * 4));
        });
      }
      if (n === 47) {
        const knob = wheel(c, -0.522, h + 0.028, 0, 0.231);
        wheel(c, 0.544, h + 0.026, 0, 0.162);
        move((_v, _t, q) => (knob.rotation.y = q * 4.36 - 2.18));
      }
      if (n === 48) {
        box(c, 'ink', 0, 0.773, 0.502, 1.454, 0.225, 0.058);
        const bar = box(c, 'light', 0, 0.773, 0.543, 1.328, 0.132, 0.032);
        move((v) => {
          bar.scale.x = compute(v) / 100;
          bar.position.x = 0.664 * (bar.scale.x - 1);
        });
      }
      r.spread = [
        [-1.16, 0, 0.49],
        [0.92, 0.68, -0.26],
        [1.72, -0.59, -0.24],
      ];
      if (n === 44)
        r.spread = [
          [-1.38, 0, 0.28],
          [1.34, 0.35, 0],
          [1.34, 0.35, 0],
        ];
      break;
    }
    case 46: {
      for (const s of sides) {
        const lens = group(a, 1.12 * s, 1.026, 0.808);
        lens.scale.set(1, 0.769, 1);
        ring(lens, 'dark', 0, 0, 0, 0.915, 0.102, 'z');
        cyl(lens, 'glass', 0, 0, 0, 0.874, 0.055, 'z');
        const path: V[] = [
          [2 * s, 1.37, 0.814],
          [2.121 * s, 1.37, 0.626],
          [2.129 * s, 1.333, -1.724],
          [2.052 * s, 1.24, -1.944],
          [1.981 * s, 0.752, -2.251],
        ];
        box(b, 'dark', s * 2.089, 1.336, -0.458, 0.227, 0.278, 2.603, 0.086);
        box(b, 'gold', 2.094 * s, 1.345, 0.807, 0.218, 0.226, 0.14);
        cable(c, 'dark', path.slice(2), 0.11);
        ball(c, 'bronze', ...path[4], 0.123);
        follow(r, b, path, 0.17);
      }
      cable(
        a,
        'dark',
        [
          [-0.298, 1.22, 0.817],
          [0, 1.348, 0.818],
          [0.298, 1.22, 0.817],
        ],
        0.079,
      );
      break;
    }
    case 49: {
      box(a, 'dark', 0, 1.218, 0, 4.447, 2.424, 1.669, 0.119);
      box(a, 'green', 0, 1.187, 0.839, 4.171, 2.143, 0.119);
      handle(a, 2.437, 0, 1.558);
      for (const s of sides) {
        const x = s * 1.01,
          needle = meter(c, x, 1.724, 0.91),
          knob = dial(b, x, 0.631, 0.949, 0.332);
        marks(b, x, 0.631, 0.979, 0.451, 13);
        dial(b, x * 1.745, 0.644, 0.948, 0.163, 'bronze');
        if (s === 1)
          move((_v, _t, q) => {
            needle.rotation.z = 0.96 - q * 1.92;
            knob.rotation.z = 2.32 - 4.64 * q;
          });
      }
      break;
    }
    case 50: {
      box(a, 'iron', 0, 1.231, 0, 3.162, 2.469, 1.176, 0.265);
      box(a, 'steel', 0, 1.234, 0.583, 2.984, 2.283, 0.104, 0.137);
      handle(a, 2.471, 0);
      const selector = dial(b, -0.755, 1.395, 0.671, 0.328);
      marks(b, -0.755, 1.395, 0.695, 0.502, 4);
      dial(c, 0.565, 1.22, 0.679, 0.572);
      marks(c, 0.565, 1.22, 0.713, 0.735, 19);
      box(a, 'bronze', -0.724, 0.549, 0.656, 0.94, 0.216, 0.052);
      move((_v, _t, q) => (selector.rotation.z = 2.32 - 4.64 * q));
      break;
    }
    case 51: {
      const left = earpiece(a, -1.425, 1.298, 0);
      left.scale.setScalar(0.902);
      earpiece(c, 1.391, 1.338, 0, 'dark').rotation.y = PI;
      wheel(c, 1.382, 1.997, 0, 0.142);
      const wire: V[] = [
        [-1.425, 0.76, 0],
        [-1.378, 0.353, -0.864],
        [0, 0.175, -1.485],
        [1.431, 0.339, -0.868],
        [1.391, 0.74, 0],
      ];
      cable(b, 'thread', wire, 0.035);
      follow(r, b, wire);
      break;
    }
    case 52: {
      box(a, 'dark', 0, 0.474, 0, 3.6, 0.949, 2.4, 0.133);
      box(a, 'steel', 0, 0.936, 0, 3.64, 0.099, 2.441);
      const grip = group(a, 0, 0.474, 1.172);
      grip.rotation.x = PI / 2;
      handle(grip, 0, 0);
      const panel = group(b, 0, 0.996, 0);
      panel.rotation.x = -PI / 2;
      box(panel, 'green', 0, 0, 0, 3.407, 2.175, 0.061);
      for (const s of sides) {
        dial(panel, s * 0.786, 0.033, 0.042, 0.427);
        marks(panel, s * 0.786, 0.033, 0.074, 0.576, 16);
      }
      controls(panel, 5, -0.759, 0.046, 2.829);
      const lid = group(c, 0, 1, -1.2);
      box(lid, 'dark', 0, 0.331, 1.2, 3.609, 0.699, 2.4, 0.125);
      box(lid, 'baize', 0, -0.026, 1.2, 3.333, 0.066, 2.161);
      for (const s of sides) box(lid, 'gold', 1.283 * s, 0.214, 2.4, 0.281, 0.369, 0.057);
      move((v) => (lid.rotation.x = -radians(v)));
      break;
    }
    case 53:
    case 58: {
      const old = n === 53;
      const mic = earpiece(a, -1.896, 2.017, 0, old ? 'dark' : 'ivory');
      mic.scale.setScalar(0.812);
      box(b, old ? 'dark' : 'iron', 0, 1.14, 0, 1.461, 2.28, 0.726, 0.143);
      grille(b, 0, 1.732, 0.367, 1.058, 0.577, old ? 6 : 4, old ? 'gold' : 'steel');
      box(b, old ? 'bronze' : 'steel', 0, 0.539, 0.367, 1.431, 0.066, 0.04);
      const adjust = wheel(b, 0.276, 2.337, 0, 0.223);
      if (old) dial(b, 0, 1.018, 0.381, 0.217);
      else wheel(b, -0.321, 2.337, 0, 0.175);
      cyl(c, old ? 'bronze' : 'ink', 1.824, 1.747, 0, 0.59, 0.251, 'z');
      ring(c, 'steel', 1.824, 1.747, 0.108, 0.473, 0.053, 'z');
      cyl(c, 'dark', 1.824, 1.747, 0.144, 0.214, 0.071, 'z');
      cable(
        a,
        'thread',
        [
          [-1.896, 1.561, 0],
          [-1.916, 0.338, 0.267],
          [-1.071, 0.146, 0.356],
          [-0.681, 0.305, 0.104],
        ],
        0.037,
      );
      cable(
        c,
        'ink',
        [
          [0.593, 0.223, 0],
          [1.376, 0.136, 0.221],
          [2.458, 0.571, 0.29],
          [2.219, 1.312, 0],
        ],
        0.044,
      );
      if (old) {
        const halo = ring(c, 'teal', 0, 0, 0.479, 0.697, 0.036, 'z');
        move((v) => {
          halo.position.set([-1.733, 0, 1.824][v - 1], [2.106, 1.423, 1.747][v - 1], 0.479);
          halo.scale.setScalar(v === 2 ? 1.288 : 1);
        });
      } else move((_v, _t, q) => (adjust.rotation.y = 4.61 * q - 2.305));
      break;
    }
    case 54: {
      cyl(a, 'steel', 0, 1.119, 0, 0.54, 2.229);
      for (const y of [0.149, 0.207, 1.808, 1.956, 2.146]) ring(a, 'iron', 0, y, 0, 0.537, 0.017);
      cyl(a, 'bronze', 0, 2.287, 0, 0.619, 0.192);
      cyl(b, 'gold', 0, 2.427, 0, 0.494, 0.086);
      const gap = cyl(b, 'glass', 0, 2.621, 0, 0.478, 0.302),
        film = group(c);
      cyl(film, 'tin', 0, 0, 0, 0.538, 0.031);
      ring(film, 'gold', 0, 0, 0, 0.539, 0.038);
      move((v, t) => {
        const h = 0.302 * (1 - v / 100);
        gap.scale.y = h / 0.302;
        gap.position.y = 2.47 + h / 2;
        film.position.y = 2.47 + h + 0.016 + 0.007 * sin(t * 9);
      });
      break;
    }
    case 55: {
      box(a, 'green', 0, 1.171, 0, 4.4, 2.34, 2.423, 0.125);
      box(a, 'steel', 0, 1.156, 1.192, 4.217, 2.169, 0.126);
      box(b, 'iron', -0.826, 1.211, 1.291, 2.27, 1.708, 0.171, 0.084);
      box(b, 'green', -0.826, 1.211, 1.39, 2.032, 1.511, 0.052);
      for (let i = 0; i < 28; i++) {
        const x = -1.734 + 0.067 * i,
          bar = box(b, 'light', x, 0.583, 1.44, 0.042, 1, 0.021, 0);
        move((v, t) => {
          const h =
            0.065 +
            0.84 * Math.exp(-0.183 * (i - 9) ** 2) +
            0.56 * Math.exp(-0.39 * (i - 19) ** 2) +
            (0.425 * Math.abs(sin(7 * i + t * 4))) / Math.sqrt(v);
          bar.scale.y = h;
          bar.position.y = 0.573 + h * 0.5;
        });
      }
      const panel = group(c, 1.172, 1.18, 1.279);
      controls(panel, 4, -0.675, 0, 1.382);
      controls(panel, 4, -0.156, 0, 1.382);
      const k = dial(panel, 0.336, 0.497, 0, 0.333);
      marks(panel, 0.336, 0.497, 0.068, 0.464, 13);
      grille(panel, -0.491, 0.527, 0, 0.515, 0.716, 6, 'tin');
      move((_v, _t, q) => (k.rotation.z = 2.32 - q * 4.64));
      break;
    }
    case 56: {
      box(a, 'green', 0, 0.332, 0, 4.669, 0.672, 3.072, 0.146);
      box(a, 'paper', -0.27, 0.691, 0, 3.688, 0.046, 2.683);
      for (let i = -5; i <= 5; i++) box(a, 'steel', -0.27, 0.716, i * 0.218, 3.61, 0.006, 0.009, 0);
      for (const s of sides) rod(a, 'steel', [-2.159, 0.841, 1.369 * s], [1.663, 0.841, 1.369 * s], 0.046);
      const panel = group(a, 1.941, 0.67, 0);
      panel.rotation.x = -PI / 2;
      for (const z of [-0.839, 0, 0.839]) dial(panel, 0, z, 0, 0.185);
      const rail = group(b, 0, 0.858, 0);
      for (const x of sides) cyl(rail, 'tin', x * 0.077, 0, 0, 0.039, 2.892, 'z');
      for (const z of sides) box(rail, 'iron', 0, 0, z * 1.341, 0.367, 0.227, 0.184);
      const pen = group(c, 0, 0.955, 0);
      box(pen, 'iron', 0, 0, 0, 0.312, 0.25, 0.306);
      cyl(pen, 'red', -0.175, -0.028, 0, 0.014, 0.352, 'y', 0.058);
      const trace = cable(
        c,
        'red',
        points(101, (x) => [-2.03 + x * 3.343, 0.731, -compute(x * 100)]),
        0.019,
      );
      move((v, _t, q) => {
        pen.position.x = rail.position.x = -1.855 + q * 3.343;
        pen.position.z = -compute(v);
        trace.geometry.setDrawRange(0, Math.floor(q * 180) * 8 * 6);
      });
      break;
    }
    case 57: {
      cyl(a, 'ivory', 0, 1, 0, 0.211, 3.912, 'x');
      for (const x of [-1.921, -0.516, 1.913]) ring(a, 'bronze', x, 1, 0, 0.217, 0.023, 'x');
      box(b, 'steel', -1.07, 1.29, 0, 1.421, 0.064, 0.139);
      box(b, 'gold', -1.747, 1.222, 0, 0.124, 0.133, 0.158);
      cyl(c, 'steel', 2.143, 1, 0, 0.215, 0.386, 'x', 0.082);
      cyl(c, 'ink', 2.43, 1, 0, 0.083, 0.217, 'x');
      const band = ring(b, 'teal', 0, 1, 0, 0.258, 0.038, 'x');
      for (let i = 0; i < 16; i++)
        box(b, 'iron', -1.956 + i * 0.305, 0.44, 0, 0.017, i % 5 ? 0.089 : 0.19, 0.021, 0);
      rod(b, 'bronze', [-1.956, 0.353, 0], [2.53, 0.353, 0], 0.014);
      move((_v, _t, q) => (band.position.x = -1.956 + q * 4.486));
      break;
    }
    default:
      throw Error('Unknown device ' + n);
  }
}
