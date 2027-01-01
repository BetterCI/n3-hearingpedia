import type { Bi } from './catalog.ts';
import type { Method } from './speech-dsp.ts';
export const excerpts = [
  {
    id: 'sine',
    text: ['最终，木轮被铁轮所取代。', 'Eventually, wooden wheels were replaced by iron wheels.'],
  },
  { id: 'song', text: ['游回来就没有那么困难了。', 'Swimming back is no more difficult than normally.'] },
  {
    id: 'restoration',
    text: ['迦南没有大森林，所以木材非常昂贵。', 'There were no large forests in the land of Canaan.'],
  },
] as const;
type Label = { name: Bi; hint: Bi; description: Bi; unit: Bi; note: Bi; cite: string; doi: string };
export const speechLabels: Record<Method, Label> = {
  sine: {
    name: ['正弦波语音', 'Sine-wave speech'],
    hint: ['让几声口哨跟着共振峰移动。', 'Whistles follow the moving resonances of speech.'],
    description: ['共振峰', 'Formants'],
    unit: [' 条', ''],
    note: [
      '用 Praat 的 Burg 法每 5 ms 估计一次 F₁ 至 F₃，有效窗长 25 ms。按局部能量调幅，对频率积分得到连续相位。清辅音附近的轨迹可能有误。',
      'Praat estimates F₁–F₃ by the Burg method every 5 ms with a 25 ms effective window. Local energy shapes amplitude. Integrating frequency preserves phase. Tracking can fail near unvoiced sounds.',
    ],
    cite: 'Remez, Rubin, Pisoni & Carrell (1981). Speech perception without traditional speech cues.',
    doi: '10.1126/science.7233191',
  },
  atomic: {
    name: ['原子语音', 'Atomic speech'],
    hint: [
      '把一句话分成 32 个频带。每隔 10 毫秒，选出包络峰值最高的几个频带。',
      'Split speech into 32 bands. Every 10 ms, keep the bands with the strongest envelope peaks.',
    ],
    description: ['每帧保留', 'Bands kept'],
    unit: ['/32', '/32'],
    note: [
      '本站用 MATLAB 程序 AtomicSound12 离线生成。语音经预加重后，在 80–7990 Hz 按 ERB 率分成 32 带。各带包络经 50 Hz 低通平滑，再按帧内峰值跨带排序。高斯脉冲调制带内时间精细结构。默认 3/32，每秒选择 300 个时频位置。公开示例为 2/32。不能据此推断识别阈值。',
      'Rendered offline with AtomicSound12 in MATLAB. Pre-emphasized speech is split into 32 ERB-rate bands from 80 to 7990 Hz. Envelopes are low-pass filtered at 50 Hz and ranked by their peaks within each frame. Gaussian pulses modulate within-band fine structure. Our default 3/32 selects 300 time–frequency positions per second. The public example uses 2/32. These settings do not establish recognition thresholds.',
    ],
    cite: 'Kong, Zhou, Zheng & Meng (2025). Sparse representation of speech using an atomic speech model.',
    doi: '10.1121/10.0036144',
  },
  mosaic: {
    name: ['马赛克语音', 'Mosaic speech'],
    hint: [
      '把声音切成小格，每格换成能量相当的噪声。',
      'Each time–frequency tile becomes noise of matching energy.',
    ],
    description: ['格子时长', 'Tile duration'],
    unit: [' ms', ' ms'],
    note: [
      '在 100–4400 Hz 分出 17 个近似临界频带。每格先给带限噪声加 5 ms 起落沿，再按原格的均方根幅度缩放。格子越长，格内的快慢变化就越难保留。',
      'In 17 approximate critical bands from 100 to 4400 Hz, shape each noise tile with 5 ms edges and match its RMS to the original tile. Longer tiles average over more internal change.',
    ],
    cite: 'Nakajima, Matsuda, Ueda & Remijn (2018). Temporal resolution needed for auditory communication: Measurement with mosaic speech.',
    doi: '10.3389/fnhum.2018.00149',
  },
  vocoder: {
    name: ['噪声声码语音', 'Vocoded speech'],
    hint: [
      '让每个频带里的噪声跟着原话的强弱起伏。',
      'Noise in each band follows the rise and fall of the voice.',
    ],
    description: ['频带数', 'Bands'],
    unit: [' 带', ''],
    note: [
      '将 150–6000 Hz 对数分带，全波整流后串联两级 64 Hz 一阶低通提取包络，连续调制各带噪声。材料用于比较包络线索，不能代表人工耳蜗使用者的实际听感。',
      'Split 150–6000 Hz logarithmically. Rectify and smooth with two cascaded 64 Hz one-pole filters. Envelopes continuously modulate noise in each band. This illustrates envelope cues and cannot predict cochlear implant listening.',
    ],
    cite: 'Shannon, Zeng, Kamath, Wygonski & Ekelid (1995). Speech recognition with primarily temporal cues.',
    doi: '10.1126/science.270.5234.303',
  },
  interrupted: {
    name: ['间断语音', 'Interrupted speech'],
    hint: [
      '每个周期只留前一半。缺口大小会改变听感吗？',
      'Keep the first half of each cycle. Does the gap length matter?',
    ],
    description: ['中断频率', 'Interruption rate'],
    unit: [' Hz', ' Hz'],
    note: [
      '周期性开关原话，开窗占空比 50%，每次起落各 3 ms，末尾可能不足一个周期。保留时长相近，丢失的语音线索却可能不同。',
      'A periodic gate with 50% duty cycle and 3 ms edges mutes alternating half cycles. The final cycle may be partial. Similar durations can preserve different cues.',
    ],
    cite: 'Miller & Licklider (1950). The intelligibility of interrupted speech.',
    doi: '10.1121/1.1906584',
  },
  reversed: {
    name: ['局部倒放', 'Locally reversed speech'],
    hint: [
      '每一小段都倒着放，段与段之间的顺序不变。',
      'Each snippet runs backwards, but the snippets stay in order.',
    ],
    description: ['片段时长', 'Segment duration'],
    unit: [' ms', ' ms'],
    note: [
      '原话分成不重叠的短段，逐段反转采样顺序。末段单独处理，各段起落各 2 ms。边界本身也可能提供线索。',
      'Reverse the samples within each non-overlapping segment, including the short final segment. Each edge has a 2 ms ramp. Boundaries can introduce cues of their own.',
    ],
    cite: 'Saberi & Perrott (1999). Cognitive restoration of reversed speech.',
    doi: '10.1038/19652',
  },
};
