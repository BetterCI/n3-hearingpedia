import * as T from 'three';
import { major, radians } from './models.ts';
import {
  PI,
  full,
  sides,
  points,
  ringPoints,
  mesh,
  group,
  box,
  cyl,
  ball,
  ring,
  rod,
  cable,
  turn,
  foot,
  plinth,
  post,
  dial,
  fork,
  flame,
  tube,
  bell,
  line,
  type Rig,
  type G,
  type V,
  type Frame,
} from './kit.ts';
const { sin, cos, abs } = Math;

function rotor(g: G, x: number, y: number, z: number) {
  const p = group(g, x, y, z);
  for (const k of sides) {
    box(p, 'tin', 0, 0, k * 0.315, 0.63, 1.16, 0.035);
    box(p, 'tin', k * 0.315, 0, 0, 0.035, 1.16, 0.63);
    box(p, 'bronze', 0, k * 0.61, 0, 0.72, 0.07, 0.72);
  }
  return p;
}
function perforated(g: G, r: number, n: number, h: number) {
  const plate = new T.Shape();
  plate.absarc(0, 0, r, 0, full, false);
  for (let i = 0; i < n; i++) {
    const p = new T.Path();
    p.absarc(0.8 * r * cos((i * full) / n), 0.8 * r * sin((i * full) / n), h, 0, full, true);
    plate.holes.push(p);
  }
  const o = mesh(
    g,
    'gold',
    new T.ExtrudeGeometry(plate, { depth: 0.075, bevelEnabled: false, curveSegments: 32 }),
    0,
    0,
    0,
  );
  o.rotation.x = -PI / 2;
}
function cup(g: G, x: number, y: number, r: number) {
  const p = group(g, x, y);
  turn(p, 'glass', 0, 0, 0, [
    [0, 0],
    [0.58, 0.075],
    [0.5, 0.14],
    [0.14, 0.18],
    [0.074, 0.3],
    [0.085, 0.84],
    [0.4, 1],
    [0.68, 1.25],
    [0.79, 1.76],
    [0.76, 2.12],
    [0.73, 2.12],
    [0.75, 1.76],
    [0.64, 1.28],
    [0.36, 1.05],
    [0, 0.95],
  ]);
  ring(p, 'edge', 0, 2.12, 0, 0.75, 0.025);
  p.scale.setScalar(r);
  return p;
}
function solenoid(g: G, x: number, y: number, z: number) {
  cyl(g, 'iron', x, y, z, 0.148, 0.63, 'x');
  for (let i = -5; i <= 5; i++) ring(g, 'copper', x + 0.046 * i, y, z, 0.165, 0.03, 'x');
  for (const k of sides) cyl(g, 'ink', x + 0.28 * k, y, z, 0.21, 0.05, 'x');
}
function branch(g: G, x: number, height: number) {
  const p = group(g, x, height);
  cable(
    p,
    'gold',
    [
      [-0.4, -1, 0],
      [-0.4, 0, 0],
      [-0.28, 0.3, 0],
      [0.28, 0.3, 0],
      [0.4, 0, 0],
      [0.4, -1, 0],
    ],
    0.075,
  );
  return p;
}
export function acoustics(r: Rig) {
  const [a, b, c] = r.parts;
  const { no: n, compute } = r.model;
  const move = (f: Frame) => r.motion.push(f);
  switch (n) {
    case 1: {
      foot(a, 0, 0, 1.42);
      cyl(a, 'bronze', 0, 0.94, 0, 1.03, 0.65);
      for (const y of [0.64, 1.22]) {
        cyl(a, 'gold', 0, y, 0, 1.12, 0.095);
        ring(a, 'edge', 0, y, 0, 1.12, 0.025);
      }
      cyl(a, 'bronze', 0, 0.95, 0.98, 0.19, 1.44, 'z');
      tube(a, 0, 0.95, 1.48, 0.34, 0.21, 'gold').rotation.x = PI / 2;
      for (const k of sides) post(a, k * 1.01, 2.7, 0, 1.23);
      cyl(a, 'ink', 0, 1.281, 0, 0.966, 0.025);
      const d = group(b, 0, 1.31);
      perforated(d, 0.965, 12, 0.108);
      for (let i = 0; i < 12; i++) {
        const p = group(d);
        p.rotation.y = (i * full) / 12;
        rod(p, 'edge', [0.63, 0.08, 0.13], [0.88, 0.14, 0.13], 0.021);
      }
      ring(d, 'edge', 0, 0.075, 0, 0.93, 0.018);
      cyl(d, 'bronze', 0, 0.1, 0, 0.23, 0.19);
      cyl(c, 'steel', 0, 2.07, 0, 0.055, 1.54);
      box(c, 'gold', 0, 2.68, 0, 2.33, 0.15, 0.45);
      cyl(c, 'gold', 0, 2.69, 0, 0.52, 0.5, 'z');
      cyl(c, 'paper', 0, 2.69, 0.26, 0.47, 0.045, 'z');
      const arm = group(c, 0, 2.69, 0.3);
      box(arm, 'red', 0, 0.175, 0, 0.032, 0.35, 0.035);
      cyl(c, 'gold', 0, 2.69, 0.33, 0.058, 0.08, 'z');
      for (let i = 0; i < 36; i++) {
        const p = group(c, 0, 2.69, 0.29);
        p.rotation.z = (full * i) / 36;
        box(p, 'ink', 0, 0.41, 0, 0.016, i % 3 ? 0.046 : 0.09, 0.014, 0);
      }
      move((v, t, q) => {
        d.rotation.y = q * 2 + (t * v * full) / 600;
        arm.rotation.z = -q * 5 - (t * v * full) / 7200;
      });
      break;
    }
    case 2: {
      foot(a);
      post(a, 0, 0.84);
      dial(a, 0, 0.68, 0.11, 0.115);
      const path = (v: number, t: number): V => [0.77 * sin(v * t), 2.95, 0.84 * cos(t)];
      const stick = line(b, 'steel', [0, 0.8, 0], [0, 3, 0], 0.034);
      const bead = ball(c, 'edge', 0, 3, 0, 0.126);
      const trails = Array.from({ length: 5 }, (_, i) =>
        cable(
          c,
          'teal',
          ringPoints(110, (k) => path(i + 1, k)),
          0.014,
          true,
        ),
      );
      move((v, t) => {
        const p = path(v, t * 3 + 0.51);
        stick([0, 0.8, 0], p);
        bead.position.set(...p);
        trails.forEach((o, i) => (o.visible = i === v - 1));
      });
      break;
    }
    case 3: {
      plinth(a, 4.8);
      const bowl = cup(a, -1.56, 0.37, 0.89);
      for (const x of [-0.42, 1.35]) post(b, x, 1.91);
      tube(b, -0.81, 2.08, 0, 2.67, 0.295).rotation.z = -PI / 2;
      for (const x of [-0.81, -0.42, 1.35, 1.86]) ring(b, 'gold', x, 2.08, 0, 0.304, 0.042, 'x');
      for (let i = 0; i < 25; i++)
        box(b, 'bronze', -0.7 + 0.1 * i, 2.08, 0.302, 0.015, i % 5 ? 0.06 : 0.14, 0.012, 0);
      const piston = group(c, 0, 2.08);
      cyl(piston, 'dark', 0, 0, 0, 0.261, 0.16, 'x');
      cyl(piston, 'steel', 1.02, 0, 0, 0.045, 2.04, 'x');
      ball(piston, 'wood', 2.04, 0, 0, 0.135);
      move((v, t) => {
        piston.position.x = -0.81 + v * 0.075;
        bowl.scale.x = 0.89 + 0.024 * sin(t * 15);
      });
      break;
    }
    case 4: {
      plinth(a, 4.54, 2.6);
      const mirrors = [a, b].map((g, i) => {
        const x = -1.65 + i * 1.28;
        post(g, x, 0.85, 0.52);
        const beat = fork(g, x, 0.85, 0.52, 1.42, 0.195);
        const m = group(g, x, 2.05, 0.69);
        cyl(m, 'gold', 0, 0, 0, 0.275, 0.105, 'z');
        cyl(m, 'tin', 0, 0, 0.06, 0.243, 0.03, 'z');
        return { beat, m };
      });
      post(c, 1.04, 1.47, -0.51);
      box(c, 'dark', 1.04, 2, -0.51, 2.05, 2.05, 0.12);
      box(c, 'green', 1.04, 2, -0.436, 1.93, 1.93, 0.032);
      rod(b, 'hot', [-1.65, 2.05, 0.76], [-0.37, 2.05, 0.76], 0.012);
      const light = ball(c, 'light', 1, 2, 0, 0.052);
      const ray = line(b, 'hot', [-0.37, 2.05, 0.76], [1.04, 2, -0.4], 0.013);
      const path = (k: number, phase: number): V => [1.04 + 0.8 * sin(k), 2 + 0.8 * sin(k + phase), -0.39];
      const lines = Array.from({ length: 64 }, () => line(c, 'light', [0, 0, 0], [0, 1, 0], 0.018));
      move((v, t) => {
        const h = radians(v);
        lines.forEach((f, i) => f(path((full * i) / 64, h), path((full * (i + 1)) / 64, h)));
        const p = path(t * 4, h);
        ray([-0.37, 2.05, 0.76], p);
        light.position.set(...p);
        mirrors.forEach(({ beat, m }, i) => {
          const s = sin(t * 4 + i * h);
          beat(s * 0.044);
          m.rotation[i ? 'x' : 'y'] = s * 0.31;
        });
      });
      break;
    }
    case 5: {
      plinth(a);
      post(a, -1.26, 1.62);
      cyl(a, 'gold', -1.26, 1.7, 0, 0.53, 0.42, 'z');
      const membrane = cyl(a, 'ice', -1.26, 1.7, 0.23, 0.46, 0.058, 'z');
      ring(a, 'edge', -1.26, 1.7, 0.25, 0.5, 0.043, 'z');
      tube(a, -1.26, 1.7, -0.21, 0.43, 0.144, 'bronze').rotation.x = -PI / 2;
      cable(
        b,
        'copper',
        [
          [-1, 1.65, 0],
          [-0.64, 1.42, 0],
          [-0.2, 1.36, 0],
          [-0.15, 1.78, 0],
        ],
        0.072,
      );
      const f = flame(b, -0.15, 1.92, 0);
      post(c, 1.14, 2.8);
      const mirror = rotor(c, 1.14, 2, 0);
      move((_v, t, q) => {
        const h = q * cos(t * 9);
        f.scale.y = 1 + h;
        membrane.position.z = 0.23 + 0.065 * h;
        mirror.rotation.y = t * 1.6 + q;
      });
      break;
    }
    case 6: {
      plinth(a, 4.7, 2.2);
      box(a, 'wood', 0, 0.66, -0.22, 4.28, 0.61, 1.05);
      box(a, 'bronze', 0, 0.99, -0.22, 4.34, 0.08, 1.1);
      major.forEach((k, i) => {
        const x = (i - 3.5) * 0.51;
        const h = 2.95 * 2 ** (-k / 12);
        tube(b, x, 1.25, -0.21, h, 0.195, 'tin');
        cyl(b, 'gold', x, 1.14, -0.21, 0.09, 0.28, 'y', 0.195);
        box(b, 'ink', x, 1.39, -0.017, 0.22, 0.083, 0.03);
        const key = box(c, 'ivory', x, 0.61, 0.65, 0.435, 0.19, 0.75);
        const jet = ring(c, 'light', x, h + 1.26, -0.21, 0.208, 0.041);
        move((v, t) => {
          key.position.y = v === i + 1 ? 0.498 : 0.61;
          jet.visible = v === i + 1;
          jet.position.y = h + 1.26 + 0.065 * (1 - cos(t * 7));
        });
      });
      break;
    }
    case 7: {
      plinth(a, 4.5, 2.3);
      box(a, 'wood', 0, 0.87, 0, 4.12, 1.01, 1.95);
      box(a, 'dark', 0, 1.4, 0, 4.2, 0.104, 2);
      for (const x of sides) box(a, 'gold', x * 1.82, 0.9, 0.98, 0.086, 1.02, 0.037);
      bell(a, 0, 0.85, 0.95, 0.26, 0.56).rotation.x = PI / 2;
      const slide = group(b);
      box(slide, 'bronze', 0, 1.51, 0, 3.52, 0.08, 0.74);
      ball(slide, 'wood', 2, 1.51, 0, 0.136);
      cyl(slide, 'gold', 1.89, 1.51, 0, 0.055, 0.32, 'x');
      move((v) => (slide.position.x = 0.55 * v));
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.55;
        tube(c, x, 1.58, 0, 0.68, 0.205, 'gold');
        const jet = cyl(c, 'light', x, 2.28, 0, 0.158, 0.013);
        move((v, t) => {
          jet.visible = i < v;
          jet.position.y = 2.28 + 0.065 * (1 - cos(7 * t));
        });
      }
      break;
    }
    case 10: {
      foot(a);
      post(a, 0, 1.63);
      box(a, 'iron', 0, 1.61, 0, 0.29, 0.41, 0.48);
      dial(a, 0, 1.6, 0.27, 0.113);
      const bar = cyl(b, 'tin', 0, 1.6, 0, 0.091, 4, 'x');
      post(c, 1.48, 2.76, -0.32, 0);
      rod(c, 'gold', [1.48, 2.68, -0.32], [2.17, 2.68, 0]);
      const bob = group(c, 2.17, 2.68);
      cyl(bob, 'thread', 0, -0.54, 0, 0.011, 1.08);
      ball(bob, 'ivory', 0, -1.08, 0, 0.151);
      move((v, t) => {
        bar.scale.y = 1 + 0.076 * v * cos(t * 12);
        bob.rotation.z = v * (0.23 + 0.07 * cos(t * 12));
      });
      break;
    }
    case 11: {
      foot(a);
      post(a, 0, 1.74);
      ball(a, 'edge', 0, 1.81, 0, 0.124);
      const arms = group(b, 0, 1.64),
        hoops = group(c, 0, 1.64);
      for (let i = 0; i < 4; i++) {
        const j = group(arms),
          k = group(hoops);
        j.rotation.y = k.rotation.y = (i * PI) / 2;
        cyl(j, 'iron', 0.71, 0, 0, 0.043, 1.5, 'x');
        ball(k, 'gold', 1.5, 0, 0, 0.409);
        cyl(k, 'bronze', 1.5, 0, 0.394, 0.155, 0.21, 'z');
        cyl(k, 'ink', 1.5, 0, 0.5, 0.128, 0.02, 'z');
        ring(k, 'edge', 1.5, 0, 0.5, 0.154, 0.024, 'z');
      }
      move((v, t) => (arms.rotation.y = hoops.rotation.y = compute(v) * (0.014 + t * 0.028)));
      break;
    }
    case 12: {
      foot(a, 0, -0.27);
      post(a, 0, 2, -0.27);
      const disks = group(b, 0, 1.84);
      for (let i = 0; i < 8; i++) {
        cyl(disks, i % 2 ? 'bronze' : 'gold', 0, 0, -0.047 * i, 1.29, 0.04, 'z');
        const trace = cable(
          disks,
          'ink',
          ringPoints(150, (k) => {
            const r = 0.9 + 0.217 * sin(k * (i + 1));
            return [r * cos(k), r * sin(k), 0.029];
          }),
          0.032,
          true,
        );
        move((v) => (trace.visible = v === i + 1));
      }
      for (const s of sides) box(c, 'iron', s * 0.119, 2.6, 0.077, 0.163, 1.05, 0.046);
      const crank = group(c, 0, 1.84, 0.144);
      cyl(crank, 'gold', 0, 0, 0, 0.127, 0.38, 'z');
      rod(crank, 'gold', [0, 0, 0.17], [0.49, 0, 0.17], 0.075);
      cyl(crank, 'wood', 0.49, 0, 0.34, 0.093, 0.4, 'z');
      move((v, t) => (crank.rotation.z = disks.rotation.z = t + v * 0.29));
      break;
    }
    case 13: {
      foot(a);
      post(a, 0, 2.23);
      const bellBody = group(b, 0, 2.15);
      turn(bellBody, 'gold', 0, 0, 0, [
        [0, 0],
        [0.31, -0.05],
        [0.57, -0.24],
        [0.72, -0.57],
        [0.95, -1.21],
        [1.08, -1.34],
        [1, -1.4],
        [0.91, -1.26],
        [0.66, -0.57],
        [0.51, -0.25],
        [0, -0.08],
      ]);
      for (const h of [-1.335, -1.28]) ring(bellBody, 'edge', 0, h, 0, h === -1.335 ? 1.07 : 1.01, 0.031);
      const film = cyl(c, 'ice', 0, 0.745, 0, 1, 0.034);
      ring(c, 'copper', 0, 0.745, 0, 1, 0.038).scale.set(1.35, 0.73, 1);
      move((v, t) => {
        const w = 0.09 * cos(radians(v) + t * 5);
        bellBody.scale.set(1.35 + w, 1, 0.73 - w);
        film.scale.set(1.35 + w, 1, 0.73 - w);
        film.position.y = 0.745 + w;
      });
      break;
    }
    case 14: {
      plinth(a, 7.55, 2.25);
      for (const s of sides) post(a, s * 3.43, 2.55, -0.35);
      for (const h of [1.19, 2.35]) box(a, 'wood', 0, h, -0.35, 7, 0.14, 0.32);
      cyl(a, 'gold', 0, 0.52, 0.62, 0.083, 6.99, 'x');
      for (let i = 0; i < 14; i++) {
        const x = ((i % 7) - 3) * 0.96,
          y = i < 7 ? 2.38 : 1.22,
          z = 0.12,
          radius = 0.453 / (1 + 0.085 * i),
          u = (i - 6.5) * 0.48;
        cyl(b, 'bronze', x, y, -0.19, 0.08, 0.48, 'z');
        ball(b, 'gold', x, y, z, radius);
        cyl(b, 'bronze', x, y, z + radius, 0.105, 0.17, 'z');
        cyl(b, 'ink', x, y, z + radius + 0.09, 0.082, 0.021, 'z');
        cable(
          b,
          'thread',
          [
            [x, y, -0.33],
            [x, 0.8, -0.5],
            [u, 0.64, 0.06],
            [u, 0.68, 0.64],
          ],
          0.024,
        );
        const f = flame(c, u, 0.82, 0.64);
        const rim = ring(b, 'light', x, y, z, radius + 0.013, 0.029, 'z');
        move((v, t) => {
          rim.visible = v === i + 1;
          f.scale.y = v === i + 1 ? 1.52 + 0.3 * sin(t * 9) : 0.38;
        });
      }
      break;
    }
    case 15: {
      plinth(a, 7.55, 2.56);
      box(a, 'dark', 0, 0.52, -0.27, 7.15, 0.31, 1.53);
      for (let i = 0; i < 10; i++) {
        const x = (i - 4.5) * 0.685,
          key = box(a, 'ivory', x, 0.51, 0.79, 0.601, 0.25, 0.68);
        if (![2, 6, 9].includes(i)) box(a, 'ink', x + 0.285, 0.676, 0.64, 0.111, 0.12, 0.39);
        const strike = fork(b, x, 0.68, -0.56, 2.34 - 0.09 * i, 0.17);
        cyl(b, 'copper', x, 1.59, -0.56, 0.093, 0.32);
        const y = 1.84 - 0.066 * i;
        post(c, x, y, 0.12, 0.67);
        ball(c, 'gold', x, y, 0.12, 0.306 - 0.011 * i);
        cyl(c, 'ink', x, y, 0.404 - 0.011 * i, 0.126, 0.083, 'z');
        ring(c, 'edge', x, y, 0.461 - 0.011 * i, 0.136, 0.021, 'z');
        const shield = group(c, x + 0.181, y, 0.523);
        cyl(shield, 'iron', -0.181, 0, 0, 0.158, 0.035, 'z');
        move((v, t) => {
          key.position.y = i < v ? 0.417 : 0.51;
          shield.rotation.z = i < v ? 1.82 : 0;
          strike(i < v ? (0.031 * cos((i + 1) * t * 4)) / (i + 1) : 0);
        });
      }
      break;
    }
    case 16: {
      plinth(a);
      cyl(a, 'bronze', 0, 0.72, 0, 0.142, 3.61, 'x');
      for (const s of sides) {
        post(a, s * 1.48, 0.71);
        for (const x of [0.34, 1.14]) cyl(a, 'gold', s * x, 1.33, 0, 0.111, 1.24);
      }
      branch(b, -0.74, 2.15);
      const bend = branch(b, 0.74, 2.15);
      for (const x of [-1.5, 0, 1.5]) {
        rod(c, 'copper', [x, 0.71, 0], [x, 1.06, 0.54], 0.067);
        const f = flame(c, x, 1.32, 0.54);
        move((v, t) => (f.scale.y = (x === 0 ? 0.24 + compute(v) / 70 : 0.97) + 0.068 * sin(9 * t)));
      }
      move((v) => (bend.position.y = 2.15 + 0.77 * v));
      break;
    }
    case 17: {
      plinth(a, 3.32);
      tube(a, -0.85, 0.42, 0, 3.63, 0.354, 'wood');
      for (let i = 1; i <= 3; i++) {
        const h = 0.42 + i * 0.9075;
        cyl(b, 'bronze', -0.48, h, 0, 0.251, 0.35, 'x');
        ring(b, 'edge', -0.298, h, 0, 0.24, 0.032, 'x');
        cable(
          b,
          'copper',
          [
            [-0.32, h, 0],
            [-0.085, h - 0.088, 0],
            [0.13, h, 0],
          ],
          0.04,
        );
        const f = flame(c, 0.13, h + 0.22, 0);
        move((v, t) => (f.scale.y = 0.21 + abs(sin((v * i * PI) / 4)) * (1 + 0.13 * cos(9 * t))));
      }
      post(c, 1, 3.85);
      const mirror = rotor(c, 1, 2.24, 0);
      mirror.scale.y = 2.23;
      move((v, t) => (mirror.rotation.y = v * 0.29 + t * 2));
      break;
    }
    case 18: {
      foot(a);
      post(a, 0, 1.2);
      cyl(b, 'paper', 0, 1.22, 0, 1.42, 0.045);
      ring(b, 'dark', 0, 1.22, 0, 1.45, 0.102);
      ring(b, 'gold', 0, 1.3, 0, 1.45, 0.039);
      for (let i = 0; i < 6; i++) {
        const d = group(c, 0, 1.26);
        box(d, 'teal', 0, 0, 0, 2.8, 0.018, 0.026);
        move((v) => {
          d.visible = i < v;
          d.rotation.y = (PI * i) / v;
        });
      }
      const driver = group(c);
      rod(driver, 'wood', [0.2, 1.26, 1.38], [1.4, 2.1, 1.38], 0.048);
      ball(driver, 'ivory', 0.2, 1.3, 1.38, 0.112);
      move((_v, t) => (driver.position.y = 0.11 * (1 - cos(t * 9))));
      break;
    }
    case 19: {
      const chest = group(a);
      box(chest, 'dark', 0, 0.49, 0, 4, 0.94, 1.43);
      box(chest, 'wood', 0, 0.995, 0, 4.08, 0.132, 1.55);
      box(chest, 'ink', 0, 1.064, 0.21, 2.73, 0.015, 0.062);
      box(chest, 'gold', 0, 0.74, 0.717, 3.88, 0.041, 0.026);
      for (const s of sides) {
        box(b, 'ivory', s * 1.43, 1.18, 0, 0.081, 0.25, 0.69);
        cyl(b, 'gold', s * 1.88, 1.19, 0, 0.054, 0.34);
      }
      const p = line(c, 'tin', [-1.9, 1.31, 0], [0, 1.31, 0], 0.022),
        q = line(c, 'tin', [0, 1.31, 0], [1.9, 1.31, 0], 0.022);
      move((v, t) => {
        chest.scale.z = v;
        const m: V = [0, 1.31, 0.062 * sin(13 * t * compute(v))];
        p([-1.9, 1.31, 0], m);
        q(m, [1.9, 1.31, 0]);
      });
      break;
    }
    case 20: {
      plinth(a, 4);
      for (const s of sides) post(a, s * 1.58, 3.56);
      for (let i = 0; i < 5; i++) {
        const y = 3.11 - i * 0.55;
        cyl(a, 'bronze', 0, y, -0.11, 0.056, 3.2, 'x');
        const bar = box(b, 'steel', 0, y, 0.071, 2.61, 0.124, 0.213);
        box(a, 'gold', 0, y, 0.04, 0.15, 0.185, 0.42);
        move((v, t) => (bar.rotation.z = 0.14 * (v / 100) ** i * cos(t * 6 - i * 0.15)));
      }
      const hammer = group(c, 1.55, 3.69);
      cyl(hammer, 'dark', 0, 0, 0, 0.066, 1.45, 'x');
      ball(hammer, 'wood', -0.72, 0, 0, 0.157);
      move((_v, t) => (hammer.rotation.z = 0.38 + 0.22 * sin(6 * t)));
      break;
    }
    case 21: {
      plinth(a, 3.08);
      post(a, 0, 0.78);
      const beat = fork(b, 0, 0.78, 0, 2.49, 0.35);
      for (const s of sides) {
        post(c, 1.04 * s, 2.5);
        solenoid(c, 1.04 * s, 2.52, 0);
        cable(
          c,
          'ink',
          [
            [1.2 * s, 2.48, 0],
            [1.29 * s, 1.43, -0.25],
            [0.99 * s, 0.5, -0.41],
            [0.6 * s, 0.47, 0.46],
          ],
          0.028,
        );
        cyl(c, 'gold', s * 0.6, 0.5, 0.46, 0.106, 0.27);
      }
      const knob = dial(c, 0, 0.57, 0.48, 0.19);
      move((v, t, q) => {
        beat(0.083 * (0.9 + v / 1000) ** (t ? (t * 2) % 10 : 10) * cos(t * 12));
        knob.rotation.z = 2 - 4 * q;
      });
      break;
    }
    case 22: {
      plinth(a, 3.55, 2.2);
      post(a, -1.19, 2.85, -0.32);
      box(a, 'bronze', -0.59, 2.6, -0.32, 1.36, 0.162, 0.36);
      cyl(a, 'gold', 0, 2.86, -0.33, 0.231, 1.27);
      for (const h of [2.34, 3.4, 3.57]) cyl(a, 'iron', 0, h, -0.33, 0.259, 0.084);
      dial(a, -1.19, 2.41, -0.11, 0.21);
      const ref = fork(b, -0.24, 0.51, -0.33, 1.64, 0.24),
        target = fork(c, 0.27, 0.37, 0.44, 1.43, 0.27);
      const lens = group(b, 0, 2.15, -0.33);
      cyl(lens, 'bronze', 0, 0, 0, 0.183, 0.26);
      cyl(lens, 'glass', 0, -0.14, 0, 0.168, 0.044);
      const marker = ball(c, 'hot', 0, 1.83, 0.44, 0.061);
      move((v, t) => {
        ref(0.07 * cos(8 * t));
        lens.position.x = 0.075 * cos(t * 8);
        const w = 0.08 * cos(8 * t + compute(v) * (0.19 + 0.5 * t));
        target(w);
        marker.position.x = -1.03 * w;
      });
      break;
    }
    case 23: {
      plinth(a, 6, 2);
      for (const s of sides) post(a, s * 2.75, 3);
      for (const y of [1, 1.75, 2.69]) box(a, 'dark', 0, y, -0.25, 5.6, 0.081, 0.15);
      for (let i = 0; i < 25; i++) {
        const x = (i - 12) * 0.21;
        const slots = [1, 1.75, 2.69].map((y, j) => {
          const g = j === 2 ? c : b;
          const p = group(g, x, y, 0);
          cyl(p, 'gold', 0, -0.17, 0, 0.025, 0.34);
          ball(p, ['copper', 'teal', 'ivory'][j] as 'copper' | 'teal' | 'ivory', 0, 0, 0, 0.081);
          return p;
        });
        move((v, t) => {
          const f = (i * PI) / 8 - t * 3,
            l = 0.216 * sin(f),
            h = 0.216 * sin(f + radians(v));
          slots[0].position.y = 1 + l;
          slots[1].position.y = 1.75 + h;
          slots[2].position.y = 2.69 + l + h;
        });
      }
      break;
    }
    case 24: {
      foot(a, -0.52);
      post(a, -0.52, 2.66);
      rod(a, 'gold', [-0.52, 1.46, 0], [0.22, 1.46, 0], 0.047);
      ring(a, 'bronze', 0.28, 1.46, 0, 0.321, 0.039);
      const pipe = tube(b, 0.28, 0.61, 0, 2, 0.301);
      cyl(c, 'bronze', 0.28, 0.405, 0, 0.095, 0.73);
      const f = flame(c, 0.28, 0.86, 0);
      move((v, t) => {
        pipe.scale.y = v / 40;
        f.scale.y = 1 + 0.25 * sin((9 * t * 40) / v);
      });
      break;
    }
    case 25: {
      plinth(a, 4.66);
      for (const s of sides) {
        post(a, s * 0.55, 1.66);
        cyl(a, 'gold', s * 0.55, 1.66, 0, 0.126, 1.22, 'z');
        bell(a, s * 0.55, 1.66, 0.55, 0.25, 0.44).rotation.x = PI / 2;
      }
      for (const s of sides) {
        const g = group(s === 1 ? c : b, 0, 1.66, 0);
        for (const k of sides) cyl(a, 'bronze', 0, 1.66, k * 0.535, 0.131, 2.52, 'x');
        cable(
          g,
          'gold',
          [
            [s * 0.38, 0, 0.535],
            [1.6 * s, 0, 0.535],
            [s * 1.98, 0, 0.31],
            [s * 1.98, 0, -0.31],
            [s * 1.6, 0, -0.535],
            [s * 0.38, 0, -0.535],
          ],
          0.096,
        );
        if (s === 1) move((v) => (g.position.x = v * 0.017));
      }
      const indicator = ball(c, 'light', 0.55, 1.66, 1, 0.144);
      move((v, t) => indicator.scale.setScalar(0.1 + compute(v) * 0.01 * (1 + 0.1 * cos(t * 8))));
      break;
    }
    case 26: {
      plinth(a, 4.36);
      box(a, 'dark', 0, 0.48, 0, 4.1, 0.23, 1.02);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.94,
          h = 2.27 / compute(i + 1);
        tube(b, x, 0.6, 0, h, 0.345, 'tin');
        ring(b, 'gold', x, 0.72, 0, 0.35, 0.041);
        const cork = group(c, x, 0.6 + h);
        cyl(cork, 'wood', 0, 0, 0, 0.294, 0.27, 'y', 0.37);
        ball(cork, 'gold', 0, 0.18, 0, 0.092);
        move((v, t) => (cork.position.y = 0.6 + h + (v === i + 1 ? 0.38 + 0.1 * sin(t * 4) : 0)));
      }
      break;
    }
    case 27: {
      plinth(a, 3.43, 2.72);
      cup(b, 0, 0.37, 1);
      for (const s of sides) post(a, s * 1.17, 3.06);
      ring(c, 'gold', 0, 3, 0, 1.17, 0.044);
      for (let i = 0; i < 8; i++) {
        const l = group(c);
        l.rotation.y = (PI * i) / 4;
        const pend = group(l, 1.17, 3);
        cyl(pend, 'thread', 0, -0.32, 0, 0.012, 0.64);
        ball(pend, 'ivory', 0, -0.64, 0, 0.112);
        move(
          (v, t) => (pend.rotation.z = -0.47 + 0.53 * abs(cos(2 * (radians(v) - l.rotation.y)) * cos(6 * t))),
        );
      }
      break;
    }
    case 28: {
      plinth(a, 4.23, 2.14);
      box(b, 'steel', -0.6, 0.67, 0, 1.25, 0.59, 1.39, 0.09);
      box(b, 'iron', -0.6, 0.98, 0, 1.09, 0.057, 1.32);
      const rocker = group(c, -0.6, 1.04);
      box(rocker, 'gold', 0, 0.132, 0, 1.43, 0.21, 1.14);
      for (const s of sides) box(rocker, 'bronze', 0, 0.026, 0.39 * s, 1.38, 0.071, 0.121);
      cyl(rocker, 'gold', 1.45, 0.134, 0, 0.09, 1.52, 'x');
      ball(rocker, 'edge', 2.19, 0.134, 0, 0.19);
      move((v, t) => (rocker.rotation.x = radians(compute(v + t * 320))));
      break;
    }
    case 34: {
      plinth(a, 4.9, 2.3);
      post(a, -0.61, 1.96, -0.43);
      cyl(a, 'steel', -0.61, 1.93, 0, 0.11, 1.24, 'z');
      const wheel = group(b, -0.61, 1.93, 0);
      cyl(wheel, 'bronze', 0, 0, 0, 1.13, 0.12, 'z');
      ring(wheel, 'edge', 0, 0, 0.07, 0.98, 0.03, 'z');
      for (let i = 0; i < 30; i++) {
        const p = group(wheel);
        p.rotation.z = (full * i) / 30;
        box(p, 'gold', 0, 1.242, 0, 0.175, 0.29, 0.117, 0.012);
      }
      dial(wheel, 0, 0, 0.064, 0.233, 'gold');
      post(c, 1.57, 0.87);
      const vib = fork(c, 1.57, 0.87, 0, 1.92, 0.206);
      solenoid(a, -1.22, 0.73, 0);
      const beam = rod(c, 'light', [0.648, 1.93, -1], [0.648, 1.93, 1], 0.036);
      move((v, t, q) => {
        wheel.rotation.z = v * 0.009 + (t * v) / 240;
        beam.visible = cos(30 * wheel.rotation.z) < 0.32;
        vib(0.061 * sin(20 * t + q * 6));
      });
      break;
    }
    case 35: {
      foot(a);
      post(a, 0, 0.77);
      box(a, 'steel', 0, 0.798, 0, 3.12, 0.078, 2.54);
      for (const s of sides) {
        box(a, 'ivory', 0, 0.85, 0, 0.021, 0.012, 3.34).rotation.y = s * 0.68;
        cable(
          b,
          'gold',
          [
            [s * 0.7, 1.38, 0],
            [s * 0.7, 1.88, 0],
            [s * 0.58, 2.18, 0],
            [0, 2.31, 0],
          ],
          0.103,
        );
      }
      bell(b, 0, 2.29, 0, 0.36, 0.62);
      bell(b, -0.7, 1.39, 0, 0.27, 0.341).rotation.z = PI;
      bell(c, 0.7, 1.39, 0, 0.27, 0.341).rotation.z = PI;
      const lid = cyl(c, 'bronze', 0.7, 1.025, 0, 0.268, 0.041);
      move((_v, t, q) => {
        lid.position.x = 0.7 + 0.569 * q;
        lid.position.y = 1.025 + 0.01 * sin(t * 5);
      });
      break;
    }
    case 36: {
      plinth(a, 5.05, 2.34);
      post(a, -1.15, 1.49);
      bell(a, -0.84, 1.67, 0, 0.774, 1.43).rotation.z = PI / 2;
      cyl(b, 'gold', -0.838, 1.67, 0, 0.273, 0.14, 'x');
      cyl(b, 'ivory', -0.757, 1.67, 0, 0.249, 0.033, 'x');
      const mirror = box(b, 'tin', -0.69, 1.67, 0, 0.052, 0.336, 0.34);
      post(c, 1.72, 2.02, -0.55);
      box(c, 'wood', 1.62, 1.92, -0.67, 1.61, 2.62, 0.102);
      box(c, 'green', 1.62, 1.92, -0.597, 1.46, 2.46, 0.052);
      post(c, 0.32, 2.33);
      const rotorHead = rotor(c, 0.32, 1.67, 0);
      rod(b, 'hot', [-0.69, 1.67, 0], [-0.325, 1.67, 1], 0.019);
      rod(b, 'hot', [-0.69, 1.67, 0], [0.32, 1.67, 0.38], 0.017);
      const ray = line(c, 'light', [0.32, 1.67, 0.38], [1.62, 1.67, -0.535], 0.022),
        spot = ball(c, 'light', 1, 1, 1, 0.067);
      move((v, t) => {
        mirror.rotation.z = radians(v);
        rotorHead.rotation.y = t;
        const p: V = [1.62 + 0.56 * sin(t * 3), 1.67 + 1.52 * Math.tan(radians(2 * v)), -0.535];
        spot.position.set(...p);
        ray([0.32, 1.67, 0.38], p);
      });
      break;
    }
    case 41: {
      plinth(a, 3.52);
      post(a, 0, 3.29);
      for (const s of sides) {
        const x = s * 0.83;
        rod(a, 'gold', [0, 1.71, 0], [x, 1.71, 0]);
        ring(a, 'gold', x, 1.71, 0, 0.328, 0.047);
        const pipe = tube(b, x, 0.66, 0, 3.02, 0.31);
        cable(
          c,
          'hot',
          points(61, (k) => [x + 0.145 * cos(k * 10 * PI), 1.251 + 0.324 * k, 0.145 * sin(k * 10 * PI)]),
          0.025,
        );
        for (const sign of sides) rod(c, 'copper', [x + sign * 0.134, 1.4, 0], [x + sign * 0.134, 0.38, 0]);
        const band = ring(c, 'light', x, 3.73, 0, 0.312, 0.037);
        move((v, t) => {
          pipe.scale.y = s === 1 ? 220 / v : 1;
          band.position.y = 0.72 + 3.02 * pipe.scale.y + 0.15 * abs(cos(PI * t * compute(v)));
        });
      }
      break;
    }
    default:
      throw Error('Unknown acoustic object ' + n);
  }
}
