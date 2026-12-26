import { type Spec, chart, range, grid, random, gaussian, tau, gauss, corr, rms, mean, num } from './core.ts';

export function normal(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const q =
    (gauss(z) / Math.sqrt(tau)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + 1.330274429 * t))));
  return z >= 0 ? 1 - q : q;
}
export function quantile(p: number) {
  let low = -8,
    high = 8;
  for (let i = 0; i < 40; i++) {
    const m = (low + high) / 2;
    if (normal(m) < p) low = m;
    else high = m;
  }
  return (low + high) / 2;
}
export const methods: Record<string, Spec> = {
  staircase: {
    knobs: [
      ['连续正确次数', 1, 4, 1, 2, '次'],
      ['步长', 0.25, 4, 0.25, 1],
      ['停止转折数', 4, 20, 1, 10, '次'],
      ['起始强度', 1, 20, 1, 16],
    ],
    run: ([k, step, turns, start], s) => {
      const rng = random(s.seed),
        levels: number[] = [],
        changes: number[] = [];
      let x = start,
        streak = 0,
        last = 0;
      const prob = (v: number) => 0.5 + 0.5 / (1 + Math.exp(8 - v));
      for (let i = 0; i < 300 && changes.length < turns; i++) {
        levels.push(x);
        let move = 0;
        if (rng() < prob(x)) {
          if (++streak === k) {
            move = -1;
            streak = 0;
          }
        } else {
          move = 1;
          streak = 0;
        }
        if (move) {
          if (last && move !== last) changes.push(x);
          last = move;
          x += step * move;
        }
      }
      return {
        plots: [
          chart('阶梯轨迹', '试次', 1, levels.length, { 强度: levels }),
          chart(
            '模拟听者的正确率',
            '相对强度',
            -2,
            22,
            { 正确率: grid(241, (x) => prob(x * 24 - 2)) },
            [0, 1],
          ),
        ],
        note:
          '达到 ' +
          changes.length +
          ' 次转折，共 ' +
          levels.length +
          ' 次作答。' +
          (changes.length
            ? '后半段转折点平均强度 ' + num(mean(changes.slice(Math.floor(changes.length / 2)))) + '。'
            : '') +
          '答错上升一步，最多 300 试次。',
      };
    },
  },
  power: {
    knobs: [
      ['样本量', 5, 200, 5, 25],
      ['均值差', 0, 1.5, 0.05, 0.4],
      ['已知标准差', 0.3, 3, 0.1, 1],
      ['显著性水平', ['0.01', '0.05', '0.10'], 1],
    ],
    run: ([n, delta, sigma, choice], s) => {
      const threshold = quantile(1 - [0.01, 0.05, 0.1][choice] / 2),
        rng = gaussian(s.seed);
      const power = (m: number) => {
        const mu = (delta * Math.sqrt(m)) / sigma;
        return normal(-threshold - mu) + normal(mu - threshold);
      };
      let hits = 0;
      const trajectory = range(2000, (i) => {
        if (Math.abs(rng() + (delta * Math.sqrt(n)) / sigma) > threshold) hits++;
        return hits / (i + 1);
      });
      return {
        plots: [
          chart('单样本双侧 Z 检验', '样本量', 5, 200, { 理论功效: range(196, (i) => power(i + 5)) }, [0, 1]),
          chart(
            '累计拒绝比例',
            '模拟次数',
            1,
            2000,
            { 模拟: trajectory, 理论: [power(n), power(n)] },
            [0, 1],
          ),
        ],
        note:
          '当前理论拒绝概率 ' +
          num(power(n) * 100, 1) +
          '%，2,000 次模拟为 ' +
          num(hits / 20, 1) +
          '%。直接模拟标准化样本均值，假设独立正态样本且方差已知。',
      };
    },
  },
  confusion: {
    knobs: [],
    run: (_, s) => {
      const a = s.counts,
        precision: number[] = [],
        recall: number[] = [],
        total = a.flat().reduce((x, y) => x + y, 0);
      let hits = 0;
      const missing: string[] = [];
      a.forEach((row, i) => {
        const colSum = a.reduce((sum, r) => sum + r[i], 0),
          rowSum = row.reduce((x, y) => x + y, 0);
        if (!rowSum || !colSum) missing.push('第 ' + (i + 1) + ' 类');
        precision.push(row[i] / (colSum || 1));
        recall.push(row[i] / (rowSum || 1));
        hits += row[i];
      });
      return {
        plots: [chart('各类指标', '类别', 1, 4, { 召回率: recall, 精确率: precision }, [0, 1])],
        note: total
          ? '共 ' +
            total +
            ' 次，正确 ' +
            hits +
            ' 次，整体正确率 ' +
            num((hits / total) * 100, 1) +
            '%。' +
            (missing.length ? missing.join('、') + ' 存在分母为零的指标，图中用 0 占位。' : '')
          : '没有作答数据，图中 0 为占位。',
      };
    },
  },
  roc: {
    knobs: [
      ['敏感性 d′', 0, 4, 0.1, 1.5],
      ['判断阈值', -3, 6, 0.05, 0.75],
    ],
    run: ([d, c]) => {
      const h = normal(d - c),
        f = normal(-c);
      return {
        plots: [
          chart('等方差正态密度', '证据强度', -4, 7, {
            噪声: grid(301, (x) => gauss(11 * x - 4) / Math.sqrt(tau)),
            信号: grid(301, (x) => gauss(11 * x - 4 - d) / Math.sqrt(tau)),
            阈值: grid(301, (x) => 0.43 * gauss((11 * x - 4 - c) / 0.025)),
          }),
          {
            ...chart(
              'ROC · 纵轴为命中率',
              '虚警率',
              0,
              1,
              { 曲线: grid(201, (x) => (x === 0 ? 0 : normal(quantile(x) + d))), 随机: [0, 1], 当前: [h] },
              [0, 1],
            ),
            positions: [[], [], [f]],
          },
        ],
        note:
          '命中 ' +
          num(h * 100, 1) +
          '%，虚警 ' +
          num(f * 100, 1) +
          '%，AUC ' +
          num(normal(d / Math.sqrt(2)), 3) +
          '。判断阈值以噪声分布均值为零点。',
      };
    },
  },
  reliability: {
    knobs: [
      ['个体标准差', 0.5, 8, 0.5, 3],
      ['测量误差 σ', 0, 5, 0.1, 1],
      ['重测固定偏差', -6, 6, 0.5, 2],
      ['人数', 10, 120, 5, 45],
    ],
    run: ([between, err, bias, n], s) => {
      const rng = gaussian(s.seed),
        truth = range(n, () => 20 + rng() * between);
      const a = truth.map((v) => v + rng() * err),
        b = truth.map((v) => v + bias + rng() * err),
        diff = b.map((v, i) => v - a[i]);
      const lo = Math.min(...a, ...b) - 1,
        hi = Math.max(...a, ...b) + 1,
        md = mean(diff);
      return {
        plots: [
          {
            ...chart('重测值与初测值', '初测', lo, hi, { 重测: b, 相等: [lo, hi] }, [lo, hi]),
            positions: [a, []],
          },
          chart('重测减初测', '受试者', 1, n, { 差值: diff, 均值: [md, md] }),
        ],
        note:
          'Pearson r = ' +
          num(corr(a, b), 3) +
          '，平均差 ' +
          num(md) +
          '，均方根差 ' +
          num(rms(diff)) +
          '。高相关仍可能伴随固定偏移。',
      };
    },
  },
  multiplicity: {
    knobs: [
      ['比较次数', 1, 100, 1, 20],
      ['单项显著性水平', 0.01, 0.1, 0.01, 0.05],
    ],
    run: ([n, alpha], s) => {
      const rng = random(s.seed),
        a: number[] = [],
        b: number[] = [];
      let unadjusted = 0,
        adjusted = 0;
      for (let i = 1; i <= 1000; i++) {
        let min = 1;
        for (let j = 0; j < n; j++) min = Math.min(min, rng());
        if (min < alpha) unadjusted++;
        if (min < alpha / n) adjusted++;
        a.push(unadjusted / i);
        b.push(adjusted / i);
      }
      return {
        plots: [chart('至少一次假阳性的累计比例', '模拟组数', 1, 1000, { 未校正: a, 校正: b }, [0, 1])],
        note:
          '未校正的理论概率 ' +
          num(100 * (1 - (1 - alpha) ** n), 1) +
          '%，模拟 ' +
          num(unadjusted / 10, 1) +
          '%。Bonferroni 使用单项阈值 ' +
          num(alpha / n, 5) +
          '，模拟 ' +
          num(adjusted / 10, 1) +
          '%。',
      };
    },
  },
};
