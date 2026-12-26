// The homepage plays A and B. Each lab adds a third condition to isolate one more variable.
export const comparisons = {
  'missing-fundamental': {
    section: '纯音谐波复合音与缺失基频',
    choices: [
      { name: '保留基频', values: [200, 15] },
      { name: '去掉基频', values: [200, 14] },
      { name: '仅偶次', values: [200, 10] },
    ],
  },
  timbre: {
    section: '频谱包络与谐波结构',
    choices: [
      { name: '纯音', values: [200, 6, 0, 20, 1] },
      { name: '加入谐波', values: [200, 6, 0, 20, 5] },
      { name: '慢起音', values: [200, 6, 0, 400, 5] },
    ],
  },
  beats: {
    section: '相近频率相加产生慢起伏',
    choices: [
      { name: '相差 2 Hz', values: [451, 2] },
      { name: '相差 4 Hz', values: [452, 4] },
      { name: '相差 6 Hz', values: [453, 6] },
    ],
  },
};

export function comparisonFor(id: string) {
  return Object.hasOwn(comparisons, id) ? comparisons[id as keyof typeof comparisons] : undefined;
}

export function comparisonIndex(search: string) {
  return ['A', 'B', 'C'].indexOf(new URLSearchParams(search).get('compare') ?? '');
}

export const harmonicWeight = (order: number, slope: number) => 10 ** (-slope * Math.log2(order) / 20);
