import {
  frequencies,
  ears,
  earName,
  cases,
  canCompare,
  markText,
  findMark,
  target,
  differences,
  results,
  slots,
  average,
  actionName,
  describe,
  minLevel,
  maxLevel,
  bounded,
  type Session,
  type Ear,
} from './audiometry.ts';

export function dimensions(small = false) {
  const width = small ? 350 : 660,
    height = small ? 288 : 342;
  const left = small ? 47 : 72,
    right = width - (small ? 20 : 38),
    top = 44,
    bottom = height - 25;
  const dx = (right - left) / (frequencies.length - 1),
    dy = (bottom - top) / (maxLevel - minLevel);
  const x = (f: number) => left + Math.log2(f / 250) * dx;
  const y = (v: number) => top + (v - minLevel) * dy;
  return { width, height, left, right, top, bottom, x, y, dx, dy };
}
export function pointAt(u: number, v: number, small = false) {
  const d = dimensions(small);
  const i = Math.round((u * d.width - d.left) / d.dx);
  if (i < 0 || i >= frequencies.length || v * d.height < d.top - 9 || v * d.height > d.bottom + 10) return;
  return { hz: frequencies[i], level: bounded(minLevel + (v * d.height - d.top) / d.dy) };
}
export const hertz = (f: number) => f.toLocaleString('en-US');
export function plot(s: Session, small = false, paper = false) {
  const { width, height, left, right, top, bottom, x, y, dx } = dimensions(small);
  const ink = paper ? '#344158' : '#becbe1',
    grid = paper ? '#d9e0e9' : '#36425e',
    axis = paper ? '#9aa6b6' : '#5a6984',
    cursor = '#7ce6cc',
    bg = paper ? '#ffffff' : '#19253e',
    colors = paper ? { R: '#bf3751', L: '#2055ac' } : { R: '#ff8891', L: '#84bdff' };
  const active = !paper && !s.submitted;
  const paths: string[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, attr = '') =>
    paths.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ${attr}/>`);
  const label = (a: number, b: number, str: string, fill = ink, anchor = 'middle', size = small ? 11 : 13) =>
    paths.push(
      `<text x="${a}" y="${b}" text-anchor="${anchor}" font-size="${size}" fill="${fill}">${str}</text>`,
    );
  if (active)
    paths.push(
      `<rect x="${x(s.hz) - dx * 0.21}" y="${top}" width="${dx * 0.42}" height="${bottom - top}" fill="${cursor}" opacity=".055"/>`,
    );
  for (let v = minLevel; v <= maxLevel; v += 10) {
    line(left, y(v), right, y(v), v === 0 ? axis : grid);
    label(left - 11, y(v) + 4, String(v), ink, 'end');
  }
  label(1, 20, 'dB HL', ink, 'start', small ? 10 : 12);
  for (const f of frequencies) {
    const chosen = active && f === s.hz;
    line(x(f), top, x(f), bottom, chosen ? cursor : axis, chosen ? 'stroke-dasharray="4 4"' : 'opacity=".7"');
    label(x(f), 20, hertz(f), chosen ? cursor : ink);
  }
  if (!small) label(width - 1, 20, 'Hz', ink, 'end', 12);
  if (active) line(left, y(s.level), right, y(s.level), cursor, 'stroke-dasharray="4 4" opacity=".8"');
  function curve(ear: Ear, reference: boolean) {
    const tone = colors[ear];
    const data = frequencies.map((hz) => {
      if (!reference) return findMark(s, { ear, hz });
      const value = target(s, { ear, hz });
      return { ear, hz, level: value ?? maxLevel, nr: value === null };
    });
    let previous: (typeof data)[number];
    const symbols: string[] = [];
    for (const m of data) {
      if (!m) {
        previous = undefined;
        continue;
      }
      const cx = x(m.hz),
        cy = y(m.level);
      if (previous && !previous.nr && !m.nr) {
        line(
          x(previous.hz),
          y(previous.level),
          cx,
          cy,
          tone,
          reference ? 'stroke-dasharray="5 5" stroke-width="1.8" opacity=".72"' : 'stroke-width="2.2"',
        );
      }
      const r = small ? 5 : 6;
      const glyph =
        ear === 'R' ? `<circle r="${r}"/>` : `<path d="M-${r} -${r}L${r} ${r} M${r} -${r}L-${r} ${r}"/>`;
      const arrow = m.nr
        ? `<path transform="scale(${ear === 'R' ? -1 : 1} 1)" d="M4 4L15 15M9 15H15V9"/>`
        : '';
      const symbol = reference
        ? '<rect x="-8" y="-8" width="16" height="16" rx="3" stroke-dasharray="3 3"/>'
        : glyph;
      symbols.push(
        `<g transform="translate(${cx} ${cy})" fill="none" stroke="${tone}" stroke-width="${reference ? 1.5 : 2.5}" stroke-linecap="round"><title>${reference ? '参考' : '记录'} · ${earName[ear]} ${m.hz} Hz · ${m.nr ? '上限无反应' : m.level + ' dB HL'}</title>${symbol}${arrow}</g>`,
      );
      previous = m;
    }
    paths.push(...symbols);
  }
  if (canCompare(s)) ears.forEach((e) => curve(e, true));
  ears.forEach((e) => curve(e, false));
  if (active) {
    const a = x(s.hz),
      b = y(s.level);
    paths.push(`<circle cx="${a}" cy="${b}" r="11" fill="none" stroke="${cursor}" stroke-width="1.7"/>`);
    if (!findMark(s)) paths.push(`<circle cx="${a}" cy="${b}" r="3.5" fill="${cursor}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="双耳气导听力图，横轴频率 Hz，纵轴听力级 dB HL 向下增加" font-family="Arial,Microsoft YaHei,sans-serif"><rect width="100%" height="100%" fill="${bg}"/>${paths.join('')}</svg>`;
}
export function caption(s: Session) {
  return (
    (s.mode === 'practice' ? '自由练习' : '考核模式') +
    ' · ' +
    (s.mode === 'exam' && !s.submitted ? '匿名病例' : cases[s.caseId].title)
  );
}
export function imageFile(s: Session) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="534" viewBox="0 0 800 534" font-family="sans-serif" fill="#24304b">
    <rect width="100%" height="100%" fill="white"/>
    <text x="25" y="32" font-size="19" font-weight="bold">虚拟纯音测听室 · 双耳气导</text>
    <text x="25" y="59" font-size="14">${caption(s)} · ${s.marks.length}/${slots.length} 个频点</text>
    ${plot(s, false, true).replace('<svg ', '<svg x="24" y="71" width="752" height="390" ')}
    <text x="25" y="483" font-size="14">○ 右耳　× 左耳　箭头为 100 dB HL 无反应${canCompare(s) ? '　虚线方框为参考值' : ''}</text>
    <text x="25" y="511" font-size="13">n³ Hearingpedia · 虚构教学数据，不能用于听力诊断</text></svg>`;
}
export const avgText = (s: Session, e: Ear) => average(s, e)?.toFixed(1) ?? '—';
export const criteria = '每点等权，记录与参考相差不超过 5 dB 得分。无反应只与无反应匹配。';
export function report(s: Session) {
  const stats = results(s);
  const compare = canCompare(s);
  const rows = differences(s);
  const head = compare ? '<th>参考</th><th>偏差 / dB</th><th>判定</th>' : '';
  const measurements = slots
    .map((p, i) => {
      const row = rows[i],
        m = findMark(s, p);
      const ref = compare
        ? `<td>${row.ref ?? 'NR'}</td><td>${row.diff ?? '—'}</td><td>${!m ? '待测' : row.correct ? '符合' : '复核'}</td>`
        : '';
      return `<tr><td>${earName[p.ear]}</td><td>${p.hz}</td><td>${markText(m)}</td><td>${!m || m.nr ? '—' : m.repeated ? '是' : '否'}</td>${ref}</tr>`;
    })
    .join('');
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>虚拟纯音测听室 · 教学报告</title>
  <style>body{max-width:800px;margin:30px auto;padding:0 18px;color:#27324c;font:14px/1.7 system-ui,sans-serif}svg{width:100%;height:auto}h1{font-size:24px}h2{font-size:17px;margin-top:24px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{padding:5px;border:1px solid #ccd5e1;text-align:center}th{background:#edf1f7}tr,svg{break-inside:avoid}h2{break-after:avoid}small{color:#536680}button{float:right;padding:9px}@media print{button{display:none}body{margin:0;padding:0}table{font-size:11px}td,th{padding:3px}}</style>
  <body><button onclick="window.print()">打印 / 另存为 PDF</button><small>n³ Hearingpedia　·　${new Date().toLocaleDateString('zh-CN')}</small>
  <h1>虚拟纯音测听室 · 教学报告</h1>
  <p>${caption(s)}　·　记录 ${s.marks.length}/${slots.length} 点　·　给声 ${stats.presentations} 次</p>
  ${imageFile(s)}
  <p>三频平均（500、1,000、2,000 Hz）　右耳 ${avgText(s, 'R')}　左耳 ${avgText(s, 'L')} dB HL。缺测或无反应时不计算。</p>
  <p>${compare ? '符合 ' + stats.hits + ' 点。' + (s.marks.length === slots.length ? '成绩 ' + stats.score + ' / 100。' : '') + criteria + ' ' + cases[s.caseId].review : '未显示参考值，未评分。'}</p>
  <p>模拟仅涉及气导，未模拟交叉听取、骨导和掩蔽。仅凭气导无法区分听损类型。NR 为模拟上限无反应。</p>
  <h2>分频记录 · dB HL</h2><p>重复确认指同级至少两次从低 5 dB 无应答处上升并获得应答。</p>
  <table><thead><tr><th>耳别</th><th>Hz</th><th>记录</th><th>重复确认</th>${head}</tr></thead><tbody>${measurements}</tbody></table>
  <h2>操作记录</h2><table><thead><tr><th>序号</th><th>操作</th><th>耳别</th><th>Hz</th><th>dB HL</th><th>结果</th></tr></thead><tbody>
  ${s.log.map((e, i) => `<tr><td>${i + 1}</td><td>${actionName[e.kind]}</td><td>${earName[e.ear]}</td><td>${e.hz}</td><td>${e.level}</td><td>${describe(e)}</td></tr>`).join('')}
  </tbody></table></body></html>`;
}
