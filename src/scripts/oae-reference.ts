import { decodeCurve, ears, admittance, measures, pressures } from '../lib/immittance';

export function loadReference() {
  const reference = decodeCurve(new URLSearchParams(location.search).get('tymp'));
  if (!reference) return;
  const { ear, curve } = reference;
  const { volume, peak, compliance, width } = measures(curve);
  const limit = Math.ceil((volume + curve.height + 0.1) * 2) / 2;
  const x = (p: number) => 35 + (p + 400) * 0.47;
  const y = (p: number) => 116 - (90 * p) / limit;
  const label = (text: string, x: number, y: number, align = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${align}" fill="#53617b" font-size="11">${text}</text>`;
  const map = pressures.map((p) => x(p).toFixed(1) + ',' + y(admittance(curve, p)).toFixed(2)).join(' ');
  document.getElementById('tymp-title')!.textContent = '声导抗检查室 · ' + ears[ear] + ' 226 Hz 鼓室图';
  document.getElementById('tymp-values')!.textContent =
    '等效耳道容积 ' +
    volume.toFixed(2) +
    ' mL · ' +
    (peak === null
      ? '平坦图，无明确峰压、峰高和半高宽。'
      : `峰压 ${peak} daPa · 补偿峰高 ${compliance!.toFixed(2)} mmho · 半高宽 ${width!.toFixed(1)} daPa`);
  document.getElementById('tymp-preview')!.innerHTML = `
   ${label('原始导纳 (mmho)', 8, 14, 'start')}${label('静压 (daPa)', 325, 14, 'end')}
   ${[-400, -200, 0, 200].map((p) => `<path d="M${x(p)} 26V116" stroke="#d2d7e7"/>${label(String(p), x(p), 134)}`).join('')}
   ${[0, limit / 2, limit].map((v) => `<path d="M35 ${y(v)}H317" stroke="#d2d7e7"/>${label(String(v), 29, y(v) + 4, 'end')}`).join('')}
   <polyline points="${map}" fill="none" stroke="${ear ? '#3667b0' : '#be4051'}" stroke-width="2.5"/>`;
  return ear;
}
