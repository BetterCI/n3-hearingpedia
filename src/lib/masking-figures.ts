import { cases, earName, ears, type Ear } from './audiometry.ts';
import {
  boneFrequencies,
  paths,
  pathName,
  model,
  ladder,
  plateau,
  pointText,
  completed,
  maskText,
  phaseName,
  key,
  gap,
  type Book,
  type Run,
  type Task,
  type Mask,
  type Path,
} from './masking.ts';

const svg = (
  w: number,
  h: number,
  title: string,
  content: string,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Arial,Microsoft YaHei,sans-serif" role="img" aria-label="${title}">
<rect width="100%" height="100%" fill="#19253e"/>${content}</svg>`;
const line = (x1: number, y1: number, x2: number, y2: number, color = '#43506a', width = 1, dash = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash ? 'stroke-dasharray="' + dash + '"' : ''}/>`;
const text = (x: number, y: number, str: string, size: number, ink = '#ced8eb', align = 'middle') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${ink}" text-anchor="${align}">${str}</text>`;
const color = { R: '#ff929d', L: '#8dc4ff' };
const tint = { baseline: '#c2b2ff', under: '#ffc47b', stable: '#7ce6cc', over: '#ff96a1' };
const frame = (small: boolean) => ({
  w: small ? 350 : 650,
  h: small ? 274 : 315,
  l: small ? 35 : 48,
  r: small ? 22 : 30,
  top: 32,
  font: small ? 11 : 13,
});
export function maskIndex(u: number, n: number, small = false) {
  const { w, l, r } = frame(small);
  return Math.round(((u * w - l) * (n - 1)) / (w - r - l));
}
export function maskPlot(run: Run, current: Mask, guide: boolean, small = false) {
  const { w, h, l, r, top, font } = frame(small);
  const bottom = h - 45,
    levels = ladder(run.task),
    dx = (w - r - l) / (levels.length - 1);
  const x = (i: number) => l + i * dx,
    y = (level: number) => bottom - (level * (bottom - top)) / 100;
  const band = plateau(run);
  let content = text(2, 15, '复测听阈 · dB HL', font, '#ced8eb', 'start');
  if (band) {
    const start = x(levels.indexOf(band.start)),
      end = x(levels.indexOf(band.end));
    content += `<rect x="${start - 7}" y="${top}" width="${end - start + 14}" height="${bottom - top}" fill="#7ce6cc" opacity=".09"/>`;
    content += text(w - r, 15, '平台 ' + band.start + '–' + band.end + ' dB EML', font, tint.stable, 'end');
  }
  for (let v = 0; v <= 100; v += 10) {
    content += line(l, y(v), w - r, y(v)) + text(l - 9, y(v) + 4, String(v), font, '#ced8eb', 'end');
  }
  const index = levels.indexOf(current);
  if (index >= 0) content += line(x(index), top, x(index), bottom, '#9c90eb', 1.5, '4 4');
  let nodes = '';
  levels.forEach((m, i) => {
    const a = x(i);
    const reading = run.points.find((p) => p.mask === m);
    const prev = i ? run.points.find((p) => p.mask === levels[i - 1]) : undefined;
    content += text(a, bottom + 18, m === null ? '关' : String(m), font, i === index ? '#ffffff' : '#c1cee3');
    if (guide) {
      const v = model(run.task, m).threshold,
        limit = run.task.path === 'air' ? 100 : 70;
      const prevV = i ? model(run.task, levels[i - 1]).threshold : v;
      if (i && v <= limit && prevV <= limit)
        content += line(x(i - 1), y(prevV), a, y(v), '#9aa8c1', 1.6, '4 5');
      if (v <= limit) content += `<circle cx="${a}" cy="${y(v)}" r="3" fill="#a9b3ca"/>`;
    }
    if (reading) {
      const b = y(reading.level);
      if (prev && !prev.nr && !reading.nr) content += line(x(i - 1), y(prev.level), a, b, '#becce1', 2.2);
      const ink = tint[reading.phase];
      nodes += `<circle cx="${a}" cy="${b}" r="${small ? 4.3 : 5.5}" stroke="#19253e" stroke-width="1.5" fill="${ink}"><title>${maskText(m)} · ${pointText(reading)} · ${phaseName[reading.phase]}</title></circle>`;
      if (i === index) nodes += `<circle cx="${a}" cy="${b}" r="9" stroke="white" fill="none"/>`;
      if (reading.nr || !small) nodes += text(a, b - 11, reading.nr ? 'NR' : pointText(reading), font, ink);
    }
  });
  return svg(
    w,
    h,
    '掩蔽平台图，横轴为离散的掩蔽级，纵轴为听阈，向上递增',
    content + nodes + text(w / 2, h - 3, '对侧掩蔽级 · dB EML', font),
  );
}

function symbol(ear: Ear, path: Path, masked: boolean, x: number, y: number, nr: boolean) {
  const dir = ear === 'R' ? 1 : -1;
  const air =
    ear === 'R'
      ? masked
        ? '<path d="M0 -7L-7 6H7Z"/>'
        : '<circle r="5.6"/>'
      : masked
        ? '<rect x="-5" y="-5" width="10" height="10"/>'
        : '<path d="M-5 -5L5 5M5 -5L-5 5"/>';
  const bone = masked ? '<path d="M-9 -6H-15V6H-9"/>' : '<path d="M-9 -6L-15 0L-9 6"/>';
  const glyph = path === 'air' ? air : bone;
  const arrow = nr
    ? `<path transform="translate(${path === 'bone' ? -12 : 0} 0)" d="M-3 5L-12 14M-12 9V14H-7"/>`
    : '';
  return `<g transform="translate(${x} ${y}) scale(${dir} 1)" stroke="${color[ear]}" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">${glyph}${arrow}</g>`;
}
export function pairedPlot(book: Book, t: Task, small = false) {
  const { w, h, l, r, top, font } = frame(small);
  const bottom = h - 24,
    dx = (w - l - r - 15) / 4;
  const x = (i: number) => l + 7 + i * dx,
    y = (v: number) => top + ((bottom - top) * v) / 100;
  let content = text(2, 16, 'dB HL', font, '#ced8eb', 'start');
  for (let v = 0; v <= 100; v += 10)
    content += line(l, y(v), w - r + 5, y(v)) + text(l - 6, y(v) + 4, String(v), font, '#ced8eb', 'end');
  boneFrequencies.forEach((f, i) => {
    const ink = t.hz === f ? '#7ce6cc' : '#c9d4e9';
    content +=
      line(x(i), top, x(i), bottom, t.hz === f ? '#6c9d9e' : '#43506a') +
      text(x(i), 16, String(f), font, ink);
  });
  let nodes = '';
  for (const ear of ears)
    for (const path of paths) {
      let previous: number | undefined;
      boneFrequencies.forEach((hz, i) => {
        const run = book.get(key({ ...t, ear, hz, path }));
        const confirmed = plateau(run);
        const unmasked = run?.points.find((p) => p.mask === null);
        const level = confirmed?.level ?? unmasked?.level;
        if (level !== undefined) {
          nodes += symbol(ear, path, !!confirmed, x(i), y(level), !confirmed && !!unmasked?.nr);
          if (confirmed && previous !== undefined && path === 'air')
            content += line(x(i - 1), y(previous), x(i), y(level), color[ear], 1.7);
        }
        previous = confirmed?.level;
      });
    }
  return svg(w, h, '气骨导听力图，优先显示平台确认结果', content + nodes);
}
export const symbolGuide =
  '气导未掩蔽 ○ / ×，已确认 △ / □。骨导未掩蔽 〈 / 〉，已确认 [ / ]。前者为右侧，后者为左侧。箭头为无反应。';
export const rule =
  '本练习要求先测未掩蔽基线，再取得三个相邻、间隔 10 dB 的等值听阈，且三次均在模型稳定区。NR 和过度掩蔽不计入平台。';
export function maskingReport(book: Book, t: Task) {
  const runs = completed(book, t.caseId);
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>气骨导与掩蔽 · 练习报告</title><style>body{max-width:780px;margin:30px auto;padding:0 14px;color:#283248;font:14px/1.8 system-ui,sans-serif}svg{width:100%;height:auto;print-color-adjust:exact}table{width:100%;border-collapse:collapse;text-align:center}td,th{padding:4px;border:1px solid #c8d0e0}h2{font-size:18px}button{float:right}section{break-inside:avoid}@media print{button{display:none}body{font-size:12px}svg{max-height:280px}}</style>
    <body><button onclick="window.print()">打印 / 另存为 PDF</button>n³ Hearingpedia · 虚拟纯音测听室
    <h1>气骨导与掩蔽 · 练习报告</h1><p>病例 ${cases[t.caseId].title}　·　${new Date().toLocaleDateString('zh-CN')}</p>
    <p>仅含虚拟测量。未掩蔽骨导的耳别仅指放置侧。仅同耳同频气骨导均确认后计算差值。不能用于诊断或设定实际设备。</p>
    ${pairedPlot(book, t)}<p>${symbolGuide}</p><p>${rule}</p>
    ${runs
      .map((r) => {
        const band = plateau(r);
        return `<section><h2>${earName[r.task.ear]} · ${r.task.hz} Hz · ${pathName[r.task.path]}</h2>
        <p>${band ? '已确认 ' + band.level + ' dB HL，平台 ' + band.start + '–' + band.end + ' dB EML' : '平台未确认'}　·　气骨导差 ${gap(book, r.task) ?? '—'} dB</p>
        ${maskPlot(r, null, false)}
        <table><tr><th>掩蔽级 / dB EML</th><th>复测 / dB HL</th><th>模型状态</th><th>给声次数</th></tr>
        ${r.points.map((p) => `<tr><td>${maskText(p.mask)}</td><td>${p.nr ? 'NR @ ' + p.level : p.level}</td><td>${phaseName[p.phase]}</td><td>${p.probes.length}</td></tr>`).join('')}</table></section>`;
      })
      .join('')}</body></html>`;
}
