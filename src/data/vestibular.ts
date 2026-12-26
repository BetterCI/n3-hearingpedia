import type { Nystagmus, Impulse, Quartet, Evoked } from '../lib/vestibular';
export const vestibular = {
  id: 'virtual-vestibular',
  title: '虚拟前庭功能检查室',
  intro: '跟随眼震快慢相，对照头眼速度、冷热反应与颈肌和眼肌电位。',
  readings: [
    { slug: 'audiology', title: '听力学', view: 'nystagmus' },
    { slug: 'auditory-nerve', title: '听神经', view: 'vhit' },
    { slug: 'cochlea', title: '耳蜗', view: 'caloric' },
    { slug: 'acoustic-immittance-tympanometry', title: '声导抗与鼓室测量', view: 'vemp' },
    { slug: 'outer-middle-ear-transmission', title: '外耳与中耳传声', view: 'vemp' },
  ],
} as const;
export const views = ['nystagmus', 'vhit', 'caloric', 'vemp'] as const;
export type View = (typeof views)[number];
export const titles = {
  nystagmus: '眼震观察',
  vhit: '头脉冲 vHIT',
  caloric: '冷热试验',
  vemp: '肌源性电位 VEMP',
};
type State = { nystagmus: Nystagmus; vhit: Impulse; caloric: Quartet; vemp: Evoked };
type Examples = { [K in View]: [string, State[K]][] };
export const examples: Examples = {
  nystagmus: [
    ['右跳眼震', { fast: 1, speed: 16, period: 500 }],
    ['左跳眼震', { fast: -1, speed: 12, period: 500 }],
    ['较长慢相', { fast: 1, speed: 20, period: 800 }],
  ],
  vhit: [
    ['近似匹配', { side: 1, gain: 0.95, correction: 'off' }],
    ['冲动中补偿', { side: 1, gain: 0.6, correction: 'early' }],
    ['冲动后补偿', { side: -1, gain: 0.6, correction: 'late' }],
  ],
  caloric: [
    ['两侧相近', [22, 18, 21, 19]],
    ['左侧较小', [30, 30, 10, 10]],
    ['右向占优', [30, 10, 10, 30]],
    ['全无反应', [0, 0, 0, 0]],
  ],
  vemp: [
    ['肌电不等', { kind: 'c', response: 1, muscle: 50, corrected: false }],
    ['左侧响应较小', { kind: 'c', response: 0.5, muscle: 100, corrected: false }],
    ['左侧未收缩', { kind: 'c', response: 1, muscle: 0, corrected: true }],
    ['对侧眼下记录', { kind: 'o', response: 0.75, muscle: 100, corrected: false }],
  ],
};
export const questions: Record<
  View,
  { preset: number; prompt: string; options: string[]; answer: number; why: string }
> = {
  nystagmus: {
    preset: 1,
    prompt: '慢相从左向右，每秒移动 12°，随后迅速回到左侧。如何命名？',
    options: ['右跳眼震', '左跳眼震', '不能根据快相命名'],
    answer: 1,
    why: '水平跳动性眼震按快相方向命名。位置图向上缓升表示眼向右漂移，陡降段才是向左的快相。',
  },
  vhit: {
    preset: 1,
    prompt: '头转过 12°，慢相补偿 7.2°，冲动内另有 4.8° 纠正性扫视。去掉扫视后的面积增益是多少？',
    options: ['0.40', '1.00', '0.60'],
    answer: 2,
    why: '慢相补偿量除以头转量得到 7.2 ÷ 12 = 0.60。把这次扫视也计入积分会得到 1.00。',
  },
  caloric: {
    preset: 2,
    prompt: '右温、右冷、左温、左冷的峰值依次是 30、10、10、30°/s。哪一种比较有差别？',
    options: ['仅左右耳总和', '仅左右跳方向总和', '两种总和都有差别'],
    answer: 1,
    why: '两耳各为 40°/s，但右跳合计 60°/s，左跳为 20°/s，方向优势为右向 50%。',
  },
  vemp: {
    preset: 0,
    prompt: '两侧 cVEMP 峰峰值分别为 100 和 50 μV，背景肌电也分别为 100 和 50 μV。校正后有什么变化？',
    options: ['两侧比值均为 1', '左侧比值为 0.5', '无法计算右侧比值'],
    answer: 0,
    why: '把每侧的峰峰值除以该侧背景肌电，两侧比值都为 1。该例只改变了收缩强度。',
  },
};
