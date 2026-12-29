import { pair, type Text } from './catalog.ts';
export interface Control {
  label: Text;
  initial: number;
  min: number;
  max: number;
  step: number;
  options?: Text[];
}
const range = (s: string, min: number, max: number, initial: number, step = 1): Control => ({
  label: pair(s),
  min,
  max,
  initial,
  step,
});
const choice = (s: string, ...options: string[]): Control => ({
  ...range(s, 0, options.length - 1, 0),
  options: options.map(pair),
});
export const bells = [
  ['上层|Upper', [6, 6, 7]],
  ['中层|Middle', [11, 12, 10]],
  ['下层|Lower', [3, 10]],
] as const;
export const bellNames = bells.flatMap(([tier, counts]) =>
  counts.flatMap((count, i) =>
    Array.from(
      { length: count },
      (_, j) =>
        pair(tier)[0] +
        ' ' +
        (i + 1) +
        ' 组 ' +
        (j + 1) +
        ' 号|' +
        pair(tier)[1] +
        ' · ' +
        (i + 1) +
        ' / ' +
        (j + 1),
    ),
  ),
);
export const tests = [16, -8, -16, 8, 4, -4];
export const soundIds = [1, 2, 3, 4, 6, 8, 9, 10, 11, 14, 15, 16, 17];
export const tasks: Record<number, [string, Control?, Control?]> = {
  1: [
    '试听先给 440 Hz 参考音，再按论文的平均音分移调。孔距为示意。|First hear a 440 Hz reference, then an interval from the paper. Spacing is illustrative.',
    choice('主孔对|Main holes', '1 → 2|1 → 2', '2 → 3|2 → 3'),
  ],
  2: [
    '钟号按申报书编目。试听用同一对假设音高 450 / 540 Hz，示范击区原理，所选单钟无实测录音。|Inventory from the nomination. All positions use the same illustrative 450 / 540 Hz pair. No individual measurement or recording.',
    choice('钟位 · 层 / 组 / 号|Bell · tier / group / number', ...bellNames),
    choice('教学击区|Illustrative strike', '正鼓|Central', '侧鼓|Side'),
  ],
  3: [
    '教学设定全长 220 Hz，频率与有效弦长成反比。|Assume 220 Hz at full length. Frequency varies inversely with sounding length.',
    range('琴码 · 有效长度 %|Bridge · length %', 25, 100, 100),
  ],
  4: [
    '现代算法以 220 Hz 为起点，每一步乘 2 的十二次方根。|Start at 220 Hz and multiply by the twelfth root of two per step.',
    range('步数|Steps', 0, 12, 0),
  ],
  5: [
    '在两张图上分别找鼓膜和基底膜。点击图版可放大。|Locate the eardrum and basilar membrane in different plates. Select a plate to enlarge.',
    choice('1918 年版图号|Plate · 1918', '907 · 耳道|907 · Canal', '932 · 柯蒂器|932 · Organ of Corti'),
  ],
  6: [
    '教学振幅 = 0.8 × 气路比例 + 0.12 × 支架开关。试着把两条路都关掉。|Amplitude = 0.8 × air fraction + 0.12 × support switch. Try closing both.',
    range('气路 %|Air path %', 0, 100, 80),
    choice('固体路径|Structure', '隔离|Isolated', '接通|Connected'),
  ],
  7: [
    '简支方板近似，位移取 sin(mπx) sin(nπy)。亮线表示节点，圆点表示激励，纵坐标固定为 0.35。|Simply supported approximation, sin(mπx) sin(nπy). Light lines are nodes. Drive height is fixed at 0.35.',
    range('水平阶数 m，n = 5 − m|Horizontal order m, n = 5 − m', 1, 4, 2),
    range('激励横向位置 %|Drive position %', 0, 100, 30),
  ],
  8: [
    '固定 452 Hz。独立音叉和带箱模型的相对增益分别为 0.36 和 1，指数衰减率取每秒 1.8 和 3。|452 Hz fixed. Relative gains 0.36 and 1. Exponential decay rates 1.8 and 3 per second.',
    choice('耦合|Coupling', '单音叉|Fork alone', '加共鸣箱|With box'),
  ],
  9: [
    '每孔每转一个脉冲。交替间距取平均间距的 0.6 与 1.4 倍，合成截到 4500 Hz。|One pulse per hole per turn. Alternating gaps are 0.6 and 1.4 times the mean. Synthesis stops at 4500 Hz.',
    range('转速 rpm|Speed rpm', 180, 1200, 600, 30),
    choice('孔列|Pattern', '12 孔等距|12 regular', '16 孔等距|16 regular', '12 孔交替|12 alternating'),
  ],
  10: [
    '教学复合音含 220 Hz 的前四次谐波，振幅为阶次倒数。带通幅度按 1 / √(1 + (Δf / 35 Hz)²) 计算，固定增益。图中灰柱是输入，绿柱是输出，金线是选频曲线。|Four harmonics of 220 Hz with inverse-order amplitudes. Fixed response 1 / √(1 + (Δf / 35 Hz)²). Grey bars show input, green bars output, gold the response.',
    choice('中心频率|Centre frequency', '220 Hz|220 Hz', '440 Hz|440 Hz', '660 Hz|660 Hz', '880 Hz|880 Hz'),
    choice('目标分量|Target', '保留|Present', '移除|Removed'),
  ],
  11: [
    '先听 440 Hz，再判断第二音。六次固定教学刺激相差 4、8 或 16 Hz。静音可选看数值。|Compare the second tone with 440 Hz. Six fixed trials differ by 4, 8 or 16 Hz. Reveal values for silent use.',
  ],
  12: [
    '频闪相位取一周中的时刻。峰位按对数频率移动。细线为位移包络，实线为瞬时位移。|Sample a cycle at one phase. The peak moves with log frequency. Thin line shows envelope, solid line displacement.',
    range('教学频率 Hz|Illustrative Hz', 200, 800, 400, 20),
    range('相位 °|Phase °', 0, 360, 45, 15),
  ],
  13: [
    '左端为远端，右端为活塞。移动频率时用对数插值示意峰位，窄带宽度取演讲所述范围内的 2.5 cm。|Piston at right. Peak position uses log interpolation. The narrow patch uses 2.5 cm within the reported range.',
    range('示意频率 Hz|Illustrative Hz', 200, 800, 400, 20),
    choice('观察层|View', '膜的运动|Membrane motion', '手臂的触觉|Felt on the arm', '俯视装置|Plan view'),
  ],
  14: [
    '声速取 343 m/s，频率 400 Hz。正时差表示右耳较晚收到声音。耳机可减少串音。|Assume 343 m/s and 400 Hz. Positive delay means the right ear receives sound later. Headphones reduce cross-talk.',
    range('右减左 · 声程 mm|Right − left · path mm', -171.5, 171.5, 171.5, 17.15),
    range('右减左 · 声级 dB|Right − left · level dB', -6, 6, 0),
  ],
  15: [
    '先用 240 Hz 画出沟槽，再改变相对回放速度。|Trace a 240 Hz groove, then change the relative playback speed.',
    range('速度 %|Speed %', 50, 200, 100, 10),
  ],
  16: [
    '三路正弦包络速率为 1、2、3 Hz。用它们控制不同载频，逐带比较。|Envelope rates of 1, 2 and 3 Hz modulate three carriers. Compare one band at a time.',
    { ...choice('通道|Band', '低|Low', '中|Middle', '高|High', '合成|Combined'), initial: 3 },
    choice('载频 Hz|Carriers Hz', '300 / 900 / 2100|300 / 900 / 2100', '390 / 990 / 2190|390 / 990 / 2190'),
  ],
  17: [
    '第一共振峰 500 Hz。第二峰从选定值在 350 ms 内滑至 1500 Hz。50 个谐波以高斯权重合成。|F1 is 500 Hz. F2 reaches 1500 Hz over 350 ms. Fifty harmonics use Gaussian weights.',
    range('第二共振峰起点 Hz|F2 onset Hz', 800, 2600, 2200, 100),
  ],
  18: [
    '对照耶鲁馆藏页的日记图注和学校开办记录。|Compare Yale’s manuscript caption with the account of the school opening.',
    choice('选择档案|Choose a record', '1816 · 船上|1816 · Aboard', '1817 · 学校|1817 · School'),
  ],
  19: [
    '比较声音进入耳朵之前必须经过哪些环节。|Trace what happens before sound reaches the ear.',
    choice('随身物件|Object', '耳喇叭|Trumpet', 'Medresco|Medresco'),
  ],
  20: [
    '三条轨道代表抽象通道，横向只表示先后。对照同时和错开两种编码。|Three symbolic channels show order only. Compare simultaneous and interleaved timing.',
    choice('时间安排|Timing', '同时 CA|Simultaneous CA', '交替 CIS|Interleaved CIS'),
  ],
};
