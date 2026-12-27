import {
  angleText,
  directions,
  methods,
  names,
  releaseDifference,
  rows,
  summary,
  type Session,
} from '../lib/spatial-hearing';
import { element, table } from './research-plot';

const percent = (n: number | null) => (n === null ? '—' : (n * 100).toFixed(1) + '%');

function scatter(host: HTMLElement, s: Session) {
  const fig = element(host, 'figure');
  element(fig, 'figcaption', '目标方向与作答方向 · 同一格的圆越大，回答次数越多');
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg');
  fig.append(svg);
  svg.setAttribute('viewBox', '0 0 430 308');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '定位结果，横轴是目标方位，纵轴是回答方位。对角线表示答对。');
  function shape(tag: string, attrs: Record<string, number | string>, str = '') {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    node.textContent = str;
    svg.append(node);
    return node;
  }
  function label(x: number, y: number, str: string, color = '#4d5876') {
    shape('text', { x, y, fill: color, 'font-size': 11, 'text-anchor': 'middle' }, str);
  }
  const data = rows(s),
    groups = summary(s);
  const angles = [-135, -90, -45, 0, 45, 90, 135, 180];
  const x = (i: number) => 76 + 43 * i,
    y = (i: number) => 235 - 28 * i;
  label(32, 19, '作答');
  label(222, 278, '目标方向');
  angles.forEach((az, i) => {
    const name = names[directions.indexOf(az)];
    label(x(i), 260, name);
    label(32, y(i) + 4, name);
    for (let k = 0; k < 8; k++) {
      shape('rect', {
        x: x(i) - 20.5,
        y: y(k) - 13,
        width: 41,
        height: 26,
        fill: i === k ? '#d9f5ef' : '#f2f4fa',
        rx: 3,
      });
      groups.forEach(({ condition }, j) => {
        const n = data.filter((t) => t.az === az && +t.answer === angles[k] && t.condition === condition).length;
        if (!n) return;
        const dot = shape('circle', {
          cx: x(i) + (groups.length === 1 ? 0 : j ? 10 : -10),
          cy: y(k),
          r: 3.6 + 1.65 * Math.sqrt(n),
          fill: j ? '#7651bf' : '#087e80',
        });
        const title = document.createElementNS(ns, 'title');
        title.textContent =
          condition + ' · ' + name + ' → ' + names[directions.indexOf(angles[k])] + ' ' + n + ' 次';
        dot.append(title);
      });
    }
  });
  groups.forEach(({ condition }, i) =>
    label(groups.length === 1 ? 222 : i ? 300 : 142, 300, '● ' + condition, i ? '#7651bf' : '#087e80'),
  );
}

export function renderReport(host: HTMLElement, s: Session) {
  const p = s.plan,
    loc = p.task === 'locate',
    data = rows(s),
    groups = summary(s);
  const info = loc
    ? { noise: '宽带噪声', low: '500 Hz', high: '4 kHz' }[p.stim] +
      ' · ' +
      [...new Set([methods.hrtf, methods[p.comparison]])].join(' / ')
    : p.snr + ' dB SNR · 干扰 0° / ' + angleText(p.separation);
  element(
    host,
    'p',
    (s.demo ? '模拟数据 · 教学假设' : '本人作答') +
      ' · ' +
      info +
      ' · 种子 ' +
      p.seed +
      ' · 已答 ' +
      data.length +
      ' / ' +
      s.trials.length,
  );
  if (!data.length) return;
  if (loc) {
    table(host, [
      ['条件', '已答', '方向正确率', '平均绝对误差', '前后混淆 / 可计组数'],
      ...groups.map((g) => [
        g.condition,
        g.n,
        percent(g.rate),
        g.mae === null ? '—' : g.mae.toFixed(1) + '°',
        g.eligible ? g.confused + ' / ' + g.eligible : '—',
      ]),
    ]);
    scatter(host, s);
    element(host, 'p', '角误差按最短圆弧计算。前后混淆只统计目标和回答都不在正左或正右的试次。');
  } else {
    table(host, [
      ['布局', '已答', '逐词正确率', '整组正确率'],
      ...groups.map((g) => [g.condition, g.n, percent(g.wordRate), percent(g.rate)]),
    ]);
    const diff = releaseDifference(s);
    element(
      host,
      'blockquote',
      diff === null
        ? '完成两种条件的所有试次后再比较识别率。'
        : '分开减同向，整组正确率相差 ' + (diff > 0 ? '+' : '') + diff.toFixed(1) + ' 个百分点。',
    );
    element(host, 'p', '只比较本轮信噪比下的识别率。组数较少时，单个答案就可能明显改变差值。');
  }
  const details = element(host, 'details');
  element(details, 'summary', '逐次答案与条件');
  table(
    details,
    loc
      ? [
          ['次序', '条件', '目标', '回答', '角误差', '前后混淆'],
          ...data.map((r) => [
            r.trial,
            r.condition,
            angleText(r.az),
            angleText(+r.answer),
            angleText(r.error!),
            r.confusion === null ? '—' : r.confusion ? '是' : '否',
          ]),
        ]
      : [
          ['次序', '布局', '干扰方位', '目标', '回答', '正确项'],
          ...data.map((r) => [r.trial, r.condition, angleText(r.az), r.target, r.answer, r.words!]),
        ],
  );
}
