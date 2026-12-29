import { delay, earPeak, gain, mode, ratio, spectrum, stringHz, wheel } from './history-models.ts';
import { bellNames } from '../data/history/tasks.ts';
import { pair } from '../data/history/catalog.ts';
import type { Lang } from '../data/history/guide.ts';

// Original schematic plates. Geometry and text are generated exclusively from catalogue constants and numeric controls.
export function diagram(id: number, a: number, b: number, L: Lang) {
  const t = (zh: string, en: string) => (L ? en : zh);
  const A = '#e9b871',
    B = '#8ec8bf',
    C = '#f7edd5',
    D = '#183337';
  const many = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const path = (d: string, stroke = A, w = 2, fill = 'none') =>
    `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;
  const rect = (x: number, y: number, w: number, h: number, col = A, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${col}"/>`;
  const dot = (x: number, y: number, r: number, f = A, s = D) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="2"/>`;
  const text = (x: number, y: number, s: string | number, col = C, size = 16) =>
    `<text x="${x}" y="${y}" text-anchor="middle" fill="${col}" font-size="${size}">${s}</text>`;
  const plot = (f: (x: number) => number, color = A, w = 2, x0 = 50, width = 460) =>
    path(
      many(181, (i) => (i ? 'L' : 'M') + (x0 + (width * i) / 180).toFixed(1) + ' ' + f(i / 180).toFixed(1)),
      color,
      w,
    );
  const rule = rect(50, 225, 460, 1, B) + many(41, (i) => rect(50 + i * 11.5, 225, 1, i % 5 ? 4 : 10, B));
  const stages = (labels: string[]) =>
    labels
      .map((s, i) => {
        const x = 280 + (i - (labels.length - 1) / 2) * 135;
        return (
          dot(x, 135, 52, D, i % 2 ? B : A) + text(x, 141, s, C, 15) + (i ? text(x - 67, 142, '→', A, 22) : '')
        );
      })
      .join('');
  const pi = Math.PI,
    sin = Math.sin;
  let g = '',
    value = '';
  switch (id) {
    case 1:
      g =
        path(
          'M42 123 Q50 90 90 103 L472 101 Q520 85 522 130 T475 152 L78 158 Q40 178 42 123',
          C,
          2,
          '#b59767',
        ) +
        many(
          7,
          (i) => dot(98 + i * 60, 129, 12, D, i === a || i === a + 1 ? C : A) + text(98 + i * 60, 86, i + 1),
        ) +
        dot(482, 126, 4, D) +
        text(280, 207, 'M282:20');
      value = (a ? '244' : '284') + t(' 音分', ' cents');
      break;
    case 2: {
      let ix = 0;
      g =
        [19, 33, 13]
          .map(
            (count, j) =>
              rect(30, 31 + j * 69, 334, 4, A) +
              many(count, (i) => {
                const borders = [[6, 12], [11, 23], [3]][j];
                const x =
                    36 +
                    ((320 - borders.length * 10) * (i + 0.5)) / count +
                    borders.filter((h) => i >= h).length * 10,
                  y = 36 + j * 69,
                  w = 119 / count;
                const c = ix++ === a ? C : j === 1 ? B : A;
                return (
                  (ix - 1 === a ? dot(x, y + 23, w + 8, 'none', C) : '') +
                  rect(x - 1, y, 2, 10, c) +
                  path(`M${x - w * 0.55} ${y + 9}h${1.1 * w}l${0.45 * w} 30q-${w} -6 -${2 * w} 0Z`, c, 1, c)
                );
              }),
          )
          .join('') +
        path('M425 73 Q426 54 456 54 Q486 54 487 73 L505 187 Q456 161 407 187 Z', A, 3, '#795333') +
        rect(446, 28, 20, 29, A, 3) +
        many(5, (i) => rect(427 - i * 2, 82 + i * 15, 58 + 4 * i, 2, A)) +
        dot(b ? 483 : 456, 153, 7, C) +
        text(457, 221, b ? '540 Hz' : '450 Hz');
      value = pair(bellNames[a])[L] + t(' · 仅示意', ' · model only');
      break;
    }
    case 3: {
      const x = 50 + a * 4.6;
      g =
        rect(31, 138, 498, 44, '#845334', 5) +
        rect(50, 112, 460, 2, C) +
        path(`M${x - 12} 137l12 -25 12 25Z`, A, 2, A) +
        plot((p) => 112 - 39 * sin(pi * p), B, 2, 50, x - 50) +
        rule;
      value = stringHz(a / 100).toFixed(1) + ' Hz';
      break;
    }
    case 4:
      g = many(
        13,
        (i) =>
          rect(44 + i * 38, 210 - 68 * ratio(i), 16, 68 * ratio(i), i === a ? C : i < a ? B : '#526264') +
          text(52 + i * 38, 232, i, i === a ? A : C, 13),
      );
      value = '× ' + ratio(a).toFixed(6) + ' · ' + (220 * ratio(a)).toFixed(2) + ' Hz';
      break;
    case 5:
      value = a
        ? t('C 隧道 · D 基底膜', 'C tunnel · D basilar membrane')
        : t('外耳道 → 鼓膜 → 听小骨', 'Canal → eardrum → ossicles');
      break;
    case 6:
      g =
        path('M112 207V108a112 80 0 0 1 224 0v99M106 207h236', B, 4) +
        path('M208 84q-4 40 -27 59h86q-23-20-27-59Z', A, 3, '#986531') +
        dot(224, 149, 8) +
        rect(220, 30, 7, 55, b ? C : '#546766') +
        many(Math.floor(a * 0.58), (i) => dot(127 + ((i * 37) % 192), 81 + ((i * 17) % 109), 1.4, B, B)) +
        plot((x) => 140 - (a * 0.5 + 8 * b) * sin(8 * pi * x), A, 2, 359, 152);
      value = t('相对振幅 ', 'Amplitude ') + (a / 125 + b * 0.12).toFixed(2);
      break;
    case 7:
      g =
        many(52, (i) =>
          many(52, (j) => {
            const m = Math.abs(mode(i / 51, j / 51, a));
            return rect(176 + i * 4, 22 + j * 4, 4, 4, m < 0.1 ? C : m < 0.32 ? '#587971' : '#28494b');
          }),
        ) + dot(176 + (204 * b) / 100, 95, 7, '#ed8c51');
      value =
        '(' +
        a +
        ', ' +
        (5 - a) +
        ') · ' +
        t('相对耦合 ', 'Coupling ') +
        Math.abs(mode(b / 100, 0.35, a)).toFixed(2);
      break;
    case 8:
      g =
        path('M102 39v80a30 30 0 0 0 60 0V39M132 150v60', C, 10) +
        (a ? rect(69, 192, 129, 42, A, 3) + rect(80, 199, 107, 28, D) : '') +
        plot((x) => 135 - (a ? 83 : 30) * Math.exp(-(a ? 3 : 1.8) * x) * sin(50 * pi * x), B, 2, 228, 290);
      value = 'A · 452 Hz';
      break;
    case 9: {
      const w = wheel(a, b === 1 ? 16 : 12, b === 2);
      g =
        dot(147, 130, 99, '#946939', A) +
        dot(147, 130, 23, D, C) +
        w.times
          .map((u) => {
            const phi = ((u * a) / 60) * 2 * pi;
            return (
              dot(147 + 77 * sin(phi), 130 - 77 * Math.cos(phi), 8, D, A) +
              rect(273 + ((u * a) / 60) * 261, 108, 3, 57, B)
            );
          })
          .join('');
      value = w.rate + t(' 次/秒', ' pulses/s') + ' · T = ' + (1000 * w.period).toFixed(2) + ' ms';
      break;
    }
    case 10:
      g =
        rect(35, 198, 206, 8, A) +
        many(4, (i) => {
          const r = 28 - 4 * i,
            x = 65 + 60 * i - i * i * 3;
          return (
            rect(x - 5, 186 - r * 2, 10, 18, A) +
            dot(x, 198 - r, r, i === a ? '#b47936' : '#66513b', i === a ? C : A) +
            dot(x, 198 - r, r * 0.48, D, A) +
            text(x, 222, (i + 1) * 220, C, 13)
          );
        }) +
        spectrum(a, !!b)
          .map(
            (p, i) =>
              rect(301 + i * 59, 207 - p.amplitude * 145, 10, p.amplitude * 145, '#7c9188') +
              rect(314 + i * 59, 207 - p.response * 145, 10, p.response * 145, B) +
              text(311 + i * 59, 228, p.f, C, 13),
          )
          .join('') +
        plot((x) => 207 - 145 * gain(110 + 880 * x, 220 * (a + 1)), A, 2, 282, 236);
      g +=
        text(137, 62, t('示意选频', 'Select a band')) +
        text(398, 34, t('输入 / 输出', 'Input / Output'), C, 15);
      value = (a + 1) * 220 + ' Hz · ' + t('相对输出 ', 'Output ') + spectrum(a, !!b)[a].response.toFixed(3);
      break;
    case 11:
      g =
        rule +
        text(147, 111, '440 Hz', A, 26) +
        text(395, 111, '?', B, 40) +
        text(280, 114, '→') +
        many(6, (i) => rect(117 + i * 56, 161, 44, 23, '#44625f', 2));
      value = t('正误法 · 方法迁移', 'Right / wrong · adaptation');
      break;
    case 13: {
      const p = earPeak(a),
        cx = 58 + 394 * p;
      g =
        rect(31, 188, 504, 14, '#87613d', 4) +
        rect(41, 202, 31, 9, A) +
        rect(497, 202, 28, 9, A) +
        rect(55, 81, 400, 102, '#265862', 18) +
        rect(58, 96, 395, 69, '#447779', 8) +
        rect(437, 99, 13, 64, A) +
        rect(450, 124, 53, 13, A) +
        rect(474, 88, 52, 98, '#896644', 6) +
        many(5, (i) => rect(482 + i * 8, 100, 3, 66, C)) +
        text(501, 68, t('振动器', 'Driver'), A, 14);
      if (b === 2)
        g +=
          rect(65, 110, 366, 40, '#d2b37c', 3) +
          many(28, (i) => rect(74 + 13 * i, 115, 1, 30, D)) +
          text(240, 68, t('俯视 · 膜', 'Plan · membrane'));
      else {
        const env = (x: number) => 20 + 15 * Math.exp(-(((x - p) / 0.25) ** 2));
        g +=
          plot((x) => 130 - env(x), B, 1.5, 58, 380) +
          plot((x) => 130 + env(x), B, 1.5, 58, 380) +
          plot((x) => 130 + env(x) * sin(10 * pi * x), C, 2.5, 58, 380) +
          text(224, 44, b === 1 ? t('感到振动的区域', 'Area felt') : t('膜的运动范围', 'Membrane motion'));
        if (b === 1) g += rect(cx - 16.4, 72, 32.8, 111, '#ffce6a88', 3) + text(cx, 65, '2.5 cm', C, 14);
      }
      g += path('M58 215v10h394v-10', A, 1.5) + text(255, 245, '30 cm', A, 14);
      value =
        b === 1
          ? t('触觉带宽 2.5 cm · 示意', 'Felt span 2.5 cm · illustration')
          : t('放大模型 · 活塞在右', 'Enlarged model · piston at right');
      break;
    }
    case 12: {
      const p = earPeak(a),
        env = (x: number) => Math.exp(-(((x - p) / 0.22) ** 2));
      g =
        plot((x) => 135 - 63 * env(x), B, 1) +
        plot((x) => 135 + 63 * env(x), B, 1) +
        plot((x) => 135 - 63 * env(x) * sin(10 * pi * x - (b * pi) / 180), A, 2.7) +
        rule +
        rect(512, 105, 22, 58, A);

      value = t('归一化峰位 ', 'Normalised peak ') + p.toFixed(2);
      break;
    }
    case 14:
      g = [-1, 1]
        .map(
          (s, i) =>
            text(31, 84 + 98 * i, i ? 'R' : 'L') +
            plot(
              (x) =>
                80 +
                i * 98 +
                36 * 10 ** ((s * b - 6) / 40) * sin(8 * pi * x - (s * pi * 400 * delay(a)) / 1000),
              i ? B : A,
            ),
        )
        .join('');
      value = 'Δt ' + delay(a).toFixed(3) + ' ms · ΔL ' + b + ' dB';
      break;
    case 15:
      g =
        rect(47, 114, 466, 75, '#816042', 5) +
        many(14, (i) => rect(62 + i * 33, 114, 1, 75, C)) +
        plot((x) => 123 + 13 * sin(18 * pi * x), C, 3) +
        path('M185 28h147L280 72v48', B, 4) +
        dot(280, 123, 6);
      value = (240 * a) / 100 + ' Hz';
      break;
    case 16:
    case 20:
      g = many(3, (i) => {
        const c = id === 16 && a !== 3 && a !== i ? '#425457' : i === 1 ? B : A;
        return (
          text(42, 64 + i * 70, i + 1) +
          (id === 20 && a
            ? many(6, (j) => rect(70 + j * 76 + i * 22, 41 + i * 70, 11, 39, c))
            : plot(
                (x) =>
                  60 +
                  70 * i +
                  25 *
                    sin((id === 16 ? 24 + b * 4 : 12) * (i + 1) * pi * x) *
                    (0.55 + 0.45 * sin(2 * pi * x * (i + 1))),
                c,
                2,
                72,
                432,
              ))
        );
      });
      value = id === 16 ? t('包络 → 载波', 'Envelope → carrier') : a ? 'CIS' : 'CA';
      break;
    case 17:
      g =
        plot(() => 202, B, 9) +
        plot((x) => 247 - (1500 + (a - 1500) * Math.max(0, 1 - (x * 1.1) / 0.35)) * 0.09, A, 10) +
        rule;
      value = 'F₂ ' + a + ' → 1500 Hz';
      break;
    case 18:
      g = a ? stages(['1817', 'Hartford', 'Cogswell']) : stages(['Clerc', '⇄', 'Gallaudet']);
      value = a
        ? t('学校登记 · Alice Cogswell', 'School register · Alice Cogswell')
        : t('法国手语 ⇄ 英语', 'French Sign Language ⇄ English');
      break;
    case 19:
      g = a
        ? stages(L ? ['Mic', 'Power', 'Receiver'] : ['麦克风', '电源与放大', '受话器'])
        : path('M126 42Q242 120 418 121v21Q242 143 126 221Z', A, 3, '#946635') +
          path('M126 42c-56 0-56 179 0 179s56-179 0-179Z', A, 4, D);
      value = a ? 'Medresco · 1953' : t('无外部电源', 'No external power');
      break;
  }
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 260" aria-hidden="true" font-family="system-ui">${g}</svg>`,
    value,
  };
}
