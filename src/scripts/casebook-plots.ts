import { rooms, type Profile } from '../data/casebook';
import { audiogram, tympanogram, emission, brainstem, toneRows, type Sheet } from '../lib/casebook';
import { frequencies } from '../lib/audiometry';
import { pressures, admittance } from '../lib/immittance';
import { dpFrequencies, detected } from '../lib/oae';
import { times, ears, levels } from '../lib/abr';
import { models, percent, summary } from '../lib/speech-room';

const colors = ['#ff989b', '#8fcaff'],
  mint = '#79ead4',
  gold = '#ffc87c',
  violet = '#c2adff';
const grid = '#94a9cc35',
  ink = '#c7d4e9';
const get = (id: string) => document.getElementById(id)!;
const text = (id: string, value: string) => (get(id).textContent = value);
const fmt = (v: number | null, d = 0) => (v === null ? '—' : v.toFixed(d).replace('-', '−'));
const hz = (v: number) => (v < 1000 ? String(v) : v / 1000 + 'k');
const line = (d: string, c = grid, w = 1, dash = '') =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linejoin="round" stroke-linecap="round"/>`;
const label = (x: number, y: number, v: string, align = 'middle') =>
  `<text x="${x}" y="${y}" fill="${ink}" text-anchor="${align}" dominant-baseline="central">${v}</text>`;
const circle = (x: number, y: number, c: string, r = 4, fill = '#151e36') =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="2" fill="${fill}"/>`;
function legend(...items: [string, string][]) {
  get('legend').innerHTML = items
    .map(([title, color]) => `<span style="color:${color}">${title}</span>`)
    .join('');
}
function table(title: string, head: string[], rows: string[][], note: string) {
  text('table-title', title);
  text('table-note', note);
  get('readings-table').innerHTML =
    `<thead><tr>${head.map((h) => '<th scope="col">' + h + '</th>').join('')}</tr></thead><tbody>` +
    rows
      .map(
        ([k, ...v]) =>
          `<tr><th scope="row">${k}</th>${v.map((item) => '<td>' + item + '</td>').join('')}</tr>`,
      )
      .join('') +
    '</tbody>';
  text('plot-description', title + '。' + head.join('，') + '。' + rows.map((r) => r.join('，')).join('。'));
}
export function renderReport(p: Profile, s: Sheet, airOnly: boolean) {
  const svg = get('case-plot'),
    w = svg.clientWidth;
  if (!w) return;
  const small = w < 460,
    h = small ? 238 : 274,
    L = small ? 33 : 42,
    R = w - (small ? 19 : 27),
    T = 30,
    B = h - 28;
  const t = s.active,
    side = s.ear;
  const isTone = t === 'tone',
    isTymp = t === 'tymp',
    isDP = t === 'oae';
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  text('plot-title', rooms[t].chart);
  text('plot-note', rooms[t].note);
  get('sides').hidden = isTone || isTymp;
  get('paths').hidden = !isTone;
  get('levels').hidden = t !== 'abr';
  let html = '';
  const xTicks =
    t === 'speech'
      ? [0, 20, 40, 60, 80, 100]
      : isTone
        ? frequencies
        : isTymp
          ? [-400, -300, -200, -100, 0, 100, 200]
          : isDP
            ? dpFrequencies
            : [0, 2, 4, 6, 8, 10, 12];
  const scale = isTone || isDP ? Math.log2 : (x: number) => x;
  const x0 = scale(xTicks[0]),
    x1 = scale(xTicks.at(-1)!);
  // Keep the first bone-conduction bracket clear of the y-axis labels.
  const firstX = isTone ? L + 15 : L;
  const X = (v: number) => firstX + ((R - firstX) * (scale(v) - x0)) / (x1 - x0);
  const yTicks =
    t === 'speech'
      ? [0, 20, 40, 60, 80, 100]
      : isTone
        ? [-10, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]
        : isTymp
          ? [0, 0.5, 1, 1.5, 2, 2.5]
          : isDP
            ? [-40, -30, -20, -10, 0, 10]
            : [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
  const fraction = (v: number) => (v - yTicks[0]) / (yTicks.at(-1)! - yTicks[0]);
  const Y = (v: number) => (isTone ? T + (B - T) * fraction(v) : B - (B - T) * fraction(v));
  const unit = {
    tone: '听力级 · dB HL',
    tymp: '导纳 · mmho',
    oae: '声压级 · dB SPL',
    abr: '电位 · μV',
    speech: '正确率 · %',
  }[t];
  const axis = {
    tone: '频率 · Hz',
    tymp: '静压 · daPa',
    oae: '频率 f₂ · Hz',
    abr: '时间 · ms',
    speech: '言语声级 · dB HL',
  }[t];
  html += label(0, 9, unit, 'start') + label(w - 1, 9, axis, 'end');
  for (const v of xTicks)
    html += line(`M${X(v)} ${T}V${B}`) + label(X(v), B + 16, isTone || isDP ? hz(v) : String(v));
  for (const v of yTicks)
    html += line(`M${L} ${Y(v)}H${R}`, v === 0 ? '#afc2e780' : grid) + label(L - 7, Y(v), String(v), 'end');
  function trace(xs: number[], ys: (number | null)[], color: string, dash = '', width = 2.3) {
    let path = '';
    ys.forEach((v, i) => {
      if (v !== null)
        path += (i === 0 || ys[i - 1] === null ? 'M' : 'L') + X(xs[i]).toFixed(1) + ' ' + Y(v).toFixed(1);
    });
    return line(path, color, width, dash);
  }
  if (isTone) {
    legend(
      ['○ 右耳气导', colors[0]],
      ['× 左耳气导', colors[1]],
      ...(airOnly
        ? []
        : ([
            ['[ 右骨导', colors[0]],
            ['] 左骨导', colors[1]],
          ] as [string, string][])),
    );
    for (const ear of [0, 1]) {
      const rows = audiogram(p, ear ? 'L' : 'R'),
        color = colors[ear],
        shift = ear ? 1 : -1;
      html += trace(
        frequencies,
        rows.map((v) => v.air),
        color,
        ear ? '6 4' : '',
      );
      for (const row of rows) {
        const x = X(row.hz),
          y = Y(row.air ?? 100);
        html += ear ? line(`M${x - 4} ${y - 4}l8 8m-8 0l8 -8`, color, 2.3) : circle(x, y, color, 4.6);
        const arrow = (a: number, b: number) =>
          line(`M${a} ${b}l${shift * 9} 10h${-shift * 5}m${shift * 5} 0v-5`, color, 1.8);
        if (row.air === null) html += arrow(x, y + 2);
        if (!airOnly && row.bone !== undefined) {
          const q = x + shift * 10,
            z = Y(row.bone ?? 70);
          html += line(`M${q - shift * 4} ${z - 5}h${shift * 4}v10h${-shift * 4}`, color, 2);
          if (row.bone === null) html += arrow(q, z + 5);
        }
      }
    }
    text('plot-value', p.tone === 4 ? '↘ 上限无应答' : '向下表示阈值升高');
    table(
      '分耳记录',
      ['Hz', ...frequencies.map(hz)],
      toneRows(p),
      '气导、骨导单位为 dB HL，气骨导差单位为 dB。NR 后的数字表示无应答时的模拟上限，横线表示未测或无法计算。',
    );
  } else if (isTymp) {
    legend(['━ 右耳', colors[0]], ['┄ 左耳', colors[1]]);
    const rows = ears.map((ear, i) => {
      const m = tympanogram(p, i);
      html += trace(
        pressures,
        pressures.map((v) => admittance(m.c, v)),
        colors[i],
        i ? '6 4' : '',
      );
      if (m.peak !== null) html += circle(X(m.peak), Y(m.volume + m.c.height), colors[i], 4, colors[i]);
      return [ear, fmt(m.volume, 2), fmt(m.peak), fmt(m.compliance, 2), fmt(m.width, 1)];
    });
    text('plot-value', '密闭良好');
    table(
      '鼓室测量指标',
      ['耳侧', 'ECV', 'TPP', 'Ytm', 'TW'],
      rows,
      '等效耳道容积 ECV 用 mL，峰压 TPP 与半高宽 TW 用 daPa，补偿峰高 Ytm 用 mmho。平坦图的峰相关指标留空。',
    );
  } else if (isDP) {
    const showRepeat = s.repeat && !s.initial;
    const r = emission(p, side, showRepeat);
    legend(['━ 响应级', mint], ['┄ 噪声底', gold]);
    for (const key of ['response', 'floor'] as const) {
      const color = key === 'response' ? mint : gold;
      html += trace(
        dpFrequencies,
        r.rows.map((v) => v[key]),
        color,
        key === 'floor' ? '5 4' : '',
      );
      for (const v of r.rows)
        html += circle(X(v.hz), Y(v[key]), color, 3.7, key === 'response' ? color : undefined);
    }
    text(
      'plot-value',
      ears[side] + ' · ' + (r.unstable ? '探头不稳' : showRepeat && side ? '复测 · 探头稳定' : '探头稳定'),
    );
    const rows = [
      ['响应级', ...r.rows.map((v) => fmt(v.response))],
      ['噪声底', ...r.rows.map((v) => fmt(v.floor))],
      ['SNR', ...r.rows.map((v) => fmt(v.snr))],
      ['本题判定', ...r.rows.map((v) => (!r.quality ? '待复测' : detected(v) ? '达标' : '不足'))],
    ];
    table(
      ears[side] + ' · ' + (r.quality ? r.hits + '/6 点达标' : '暂不判读'),
      ['f₂ (Hz)', ...dpFrequencies.map(hz)],
      rows,
      '响应级与噪声底用 dB SPL，信噪比 SNR 用 dB。仅对质量合格的记录按响应级 ≥ −10 dB SPL 且 SNR ≥ 6 dB 判读。',
    );
  } else if (t === 'speech') {
    const model = models[p.id][side],
      r = summary(model);
    const xs = Array.from({ length: 101 }, (_, v) => v);
    legend([ears[side] + ' · 安静识词', mint], ['┄ 50% 目标', gold]);
    html +=
      line(`M${L} ${Y(50)}H${R}`, gold, 1.3, '5 4') +
      trace(
        xs,
        xs.map((x) => percent(model, 'quiet', x)),
        mint,
      );
    if (r.quiet !== null) html += circle(X(r.quiet), Y(50), gold);
    html += circle(X(70), Y(r.words.rate), mint, 4.8);
    text('plot-value', ears[side] + ' · ' + r.words.hits + '/25');
    const results = models[p.id].map((m, i) => {
      const info = summary(m);
      return [
        ears[i],
        info.quiet === null ? '未达到' : String(info.quiet),
        info.words.hits + '/25',
        info.snr === null ? '未达到' : (info.snr > 0 ? '+' : '') + info.snr,
      ];
    });
    table(
      '安静与噪声下的表现',
      ['耳侧', '安静 SRT', '70 dB HL', '噪声 SRT'],
      results,
      'SRT 为模型 50% 点，安静用 dB HL，噪声用 dB SNR。识词成绩按 25 词模拟。未达到表示曲线上限不足 50%。',
    );
  } else {
    const record = brainstem(p, side);
    const r = record.series.find((row) => row.level === s.level)!;
    legend(['━ 重复 A', mint], ['┄ 重复 B', violet]);
    html += trace(times, r.a, mint) + trace(times, r.b, violet, '5 3', 1.9);
    text('plot-value', ears[side] + ' · ' + s.level + ' dB nHL');
    table(
      ears[side] + ' · ' + record.summary,
      ['dB nHL', ...levels.map(String)],
      [
        ['半差 RMS', ...record.series.map((v) => fmt(v.residual, 3))],
        [
          '重复响应',
          ...record.series.map((v) =>
            v.expected === '可重复响应' ? '有' : v.expected === '未检出' ? '未检出' : '不确定',
          ),
        ],
      ],
      '半差均方根单位为 μV。按钮切换声级，表内列出所有模拟重复结果。最高声级未检出时不填阈值。',
    );
  }
  svg.innerHTML = html;
}
