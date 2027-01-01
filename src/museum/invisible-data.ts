import type { Bi } from './catalog.ts';
import type { WorldKey } from './speech-shapes.ts';

export const wings: Bi[] = [
  ['语音冗余', 'Speech redundancy'],
  ['声音纹理', 'Sound textures'],
  ['听觉世界的重建', 'Reconstructing the auditory world'],
];
export const studies: Bi[] = [
  ['信号处理', 'Signal processing'],
  ['知觉机制', 'Perception'],
  ['听觉错觉', 'Auditory illusion'],
  ['物理建模', 'Physical modelling'],
];
export type Work = {
  key: WorldKey;
  wing: number;
  kind: number;
  speech?: boolean;
  name: Bi;
  ask: Bi;
  explain: Bi;
  how: Bi;
  cite: string;
  doi: string;
  source?: string;
  concept: string;
  sounds: [string, string, string][];
};
const mit = 'https://mcdermottlab.mit.edu/downloads.html';
const git = 'https://github.com/';
export const works: Work[] = [
  {
    key: 'quilt',
    wing: 0,
    kind: 0,
    speech: true,
    name: ['声音拼贴画', 'Sound quilting'],
    ask: ['一块声音要多长，你才听得出一个词？', 'How long a patch do you need to hear a word?'],
    explain: [
      '把一段段人声缝起来，尽量藏好接缝。短片段里可能还留着说话的音色，词序却已打散。',
      'A quilt hides the joins between fragments. Short patches can preserve the colour of a voice even as words fall apart.',
    ],
    how: [
      '用 Overath 等的工具箱，按耳蜗频带包络的变化选择邻片。每档取自同一组三段录音，共 2.88 秒。原声是素材开头，各档的字词不一一对应。',
      'The quilting toolbox matches changes in cochlear envelopes across seams. Each 2.88 s quilt samples the same pool of three recordings. The reference is the start of the pool. The words vary across quilts.',
    ],
    cite: 'Overath, McDermott, Zarate & Poeppel (2015)',
    doi: '10.1038/nn.4021',
    source: mit,
    concept: 'speech-redundancy',
    sounds: [
      ...[30, 60, 120, 240, 480, 960].map((n): [string, string, string] => [
        'quilt-' + n,
        n + ' ms',
        n + ' ms',
      ]),
      ['quilt-ref', '原声', 'Source'],
    ],
  },
  {
    key: 'jitter',
    wing: 0,
    kind: 1,
    speech: true,
    name: ['失谐的人声', 'Inharmonic speech'],
    ask: ['两句话同时响起，试着跟住其中一句。', 'Can you follow one of two simultaneous phrases?'],
    explain: [
      '人声里有许多一起起伏的频率。它们常常接近同一个基频的整数倍，这有助于把一个人的声音归到一起。',
      'Voiced speech contains frequencies that rise and fall together. Their spacing at multiples of a common fundamental can help bind them into a voice.',
    ],
    how: [
      '用作者的 STRAIGHT 工具箱重合成语音。失谐版给前 30 个分音各设一个固定比例的偏移，范围为瞬时基频的 ±30%。双声混合前分别按各句的均方根归一化。谐和版也经过重合成，音质和可懂度可能一起变。',
      'Both versions use STRAIGHT resynthesis. In the inharmonic version, each of the first 30 partials shifts by a fixed fraction of the instantaneous F₀, within ±30%. Each phrase is RMS-normalized before mixing. Timbre may change along with intelligibility.',
    ],
    cite: 'Popham, Boebinger, Ellis, Kawahara & McDermott (2018)',
    doi: '10.1038/s41467-018-04551-8',
    source: mit,
    concept: 'harmonicity',
    sounds: [
      ['jitter-pair', '双声失谐', 'Two · shifted'],
      ['harm-pair', '双声谐和', 'Two · harmonic'],
      ['jitter-solo', '单声失谐', 'One · shifted'],
      ['harm-solo', '单声谐和', 'One · harmonic'],
    ],
  },
  {
    key: 'rain',
    wing: 1,
    kind: 0,
    name: ['凭空造雨', 'Rain from noise'],
    ask: ['哪一场雨听起来有一颗颗水滴？', 'In which shower can you pick out drops?'],
    explain: [
      '两场雨可以没有一滴落在同一时刻，却有相似的质感。耳朵能利用不同频段的声音怎样一起起伏。',
      'Two showers need never share the timing of a drop. The way different frequency bands fluctuate together can give both a similar texture.',
    ],
    how: [
      '本馆用衰减短音和噪声模拟雨滴。作者工具箱从噪声出发，迭代 12 轮逼近频带能量、包络统计及调制功率。对照只匹配频谱。三者均为合成声。',
      'Our rain uses decaying tones and noise bursts. Starting from noise, the texture toolbox approximates band energy, envelope statistics and modulation power over 12 iterations. Compare noise matched only in spectrum. All three sounds are synthetic.',
    ],
    cite: 'McDermott & Simoncelli (2011)',
    doi: '10.1016/j.neuron.2011.06.032',
    source: mit,
    concept: 'timbre-perception',
    sounds: [
      ['rain-fit', '重造', 'Resynthesis'],
      ['rain-noise', '只留频谱', 'Spectrum only'],
      ['rain-ref', '雨滴模型', 'Drop model'],
    ],
  },
  {
    key: 'crowd',
    wing: 1,
    kind: 2,
    name: ['消失的掌声', 'Vanishing applause'],
    ask: ['从头到尾，掌声停过吗？', 'Did the clapping ever stop?'],
    explain: [
      '如果噪声足以盖住掌声，前后掌声的质感又相似，有人会觉得掌声一直在延续。试试在噪声两端留出静音。',
      'If noise could mask the clapping and the textures on either side are similar, some listeners hear the clapping continue. Try adding silent gaps around the noise.',
    ],
    how: [
      '按论文时序自行合成。掌声持续 2 秒，白噪声替代掌声 2 秒，掌声再响 1 秒。“留缝”在噪声两边各留 200 毫秒静音。“叠加”才在噪声下保留掌声。',
      'Our simulation uses 2 s of synthetic claps, 2 s of replacing white noise and 1 s of claps. Gaps insert 200 ms of silence on either side of the noise. Only Overlay keeps claps under the noise.',
    ],
    cite: 'McWalter & McDermott (2019)',
    doi: '10.1038/s41467-019-12893-0',
    concept: 'masking',
    sounds: [
      ['crowd-mask', '遮挡', 'Mask'],
      ['crowd-gap', '留缝', 'Gaps'],
      ['crowd-mute', '去掉噪声', 'Mute noise'],
      ['crowd-full', '叠加', 'Overlay'],
    ],
  },
  {
    key: 'model',
    wing: 1,
    kind: 0,
    speech: true,
    name: ['机器耳中的世界', 'Through a model’s ear'],
    ask: ['两段声音有哪些地方相像？', 'What do these sounds have in common?'],
    explain: [
      '模型只记录某些特征。让新声音在这些特征上接近一句话，听听还有什么丢了。',
      'A model measures particular features of a voice. If a new sound comes close on those measures, what is still missing?',
    ],
    how: [
      '调用作者的时频合成程序，以简化配置迭代 12 轮，逼近耳蜗通道及调制滤波输出的统计量。匹配只是近似，听感也不能直接推断大脑活动。',
      'The authors’ spectrotemporal synthesis runs 12 iterations with a reduced filter set to approximate statistics of cochlear and modulation responses. Matching is approximate. Listening alone cannot reveal cortical activity.',
    ],
    cite: 'Norman-Haignere & McDermott (2018)',
    doi: '10.1371/journal.pbio.2005127',
    source: git + 'snormanhaignere/spectrotemporal-synthesis-v2',
    concept: 'spectrotemporal-receptive-field',
    sounds: [
      ['model-fit', '模型合成', 'Model match'],
      ['model-ref', '原声', 'Original'],
    ],
  },
  {
    key: 'repeat',
    wing: 2,
    kind: 1,
    name: ['藏在混乱里的声音', 'Hidden in repetition'],
    ask: ['听六次，找找有没有熟悉的声音。', 'Across six bursts, does anything sound familiar?'],
    explain: [
      '两种声音叠在一起，单听一次很难分开。如果其中一种每次都一样，你就多了一条可以追踪的线索。',
      'A single overlap can be hard to untangle. Repetition across changing backgrounds gives you a thread to follow.',
    ],
    how: [
      '用作者的高斯声生成器制作 310 毫秒短声。每对等均方根叠加，间隔 90 毫秒。对照保留背景顺序，每次更换目标。',
      'The authors’ Gaussian generator supplies 310 ms sounds. Each pair is mixed at equal RMS with 90 ms between pairs. The changing-target control keeps the same background sequence.',
    ],
    cite: 'McDermott, Wrobleski & Oxenham (2011)',
    doi: '10.1073/pnas.1004765108',
    source: mit,
    concept: 'auditory-scene-analysis',
    sounds: [
      ['repeat-fixed', '混合', 'Mixture'],
      ['repeat-mixed', '两声都变', 'Both vary'],
      ['repeat-only', '单听目标', 'Target alone'],
    ],
  },
  {
    key: 'spectrum',
    wing: 2,
    kind: 2,
    name: ['不存在的频率', 'The missing band'],
    ask: [
      '先听长声里的短声。哪一个尾音最像它？',
      'Listen for a short burst inside a longer sound. Which final burst matches it?',
    ],
    explain: [
      '短声只有高低两个频带。中间的频带属于长声。耳朵有时把一部分中频也归给了短声。',
      'The short target has low and high bands. The long masker supplies the middle band. You might hear the target itself as having energy in the middle too.',
    ],
    how: [
      '目标声含 400–1000 和 1600–2200 Hz 两个频带，持续 300 毫秒。1000–1600 Hz 的长声前后各多响 400 毫秒。三个按钮只改变末尾比较声的中频，起落渐变前的均方根幅度分别为单个边带的 0、0.32 和 1 倍。',
      'The 300 ms target spans 400–1000 and 1600–2200 Hz. The 1000–1600 Hz band starts 400 ms earlier and ends 400 ms later. Only the final comparison changes. Before fades its middle-band RMS is 0, 0.32 or 1 times the RMS of one flank.',
    ],
    cite: 'McDermott & Oxenham (2008)',
    doi: '10.1073/pnas.0711291105',
    concept: 'masking',
    sounds: [
      ['spectrum-empty', '尾音 A', 'Probe A'],
      ['spectrum-faint', '尾音 B', 'Probe B'],
      ['spectrum-full', '尾音 C', 'Probe C'],
    ],
  },
  {
    key: 'impact',
    wing: 2,
    kind: 3,
    name: ['听声辨物', 'What was struck?'],
    ask: ['听两下轻敲，想象物体的模样。', 'Two taps. What object comes to mind?'],
    explain: [
      '有的声音很快收住，有的留下一圈尾音。振动的频率和衰减都能提供线索。',
      'Some taps stop almost instantly. Others ring on. Both the pitches and the way they die away can be clues.',
    ],
    how: [
      '用作者公布的四组拟合参数，各取一个物体，合成十个衰减振动模式与噪声，再施加相同的敲击。尺寸、形状也不同，无法单凭它鉴定材质。',
      'One fitted object per material from the authors’ data. Their code excites ten damped modes plus noise with the same tap. Size and shape vary too, so the sound cannot uniquely identify a material.',
    ],
    cite: 'Agarwal, Traer, Schwartz & McDermott (2026)',
    doi: '10.1073/pnas.2605876123',
    source: git + 'mcdermottLab/impact-sound-perception',
    concept: 'timbre-perception',
    sounds: [
      ['hit-metal', '金属', 'Metal'],
      ['hit-wood', '木头', 'Wood'],
      ['hit-glass', '玻璃', 'Glass'],
      ['hit-ceramic', '陶瓷', 'Ceramic'],
    ],
  },
  {
    key: 'room',
    wing: 2,
    kind: 1,
    speech: true,
    name: ['不可能的房间', 'An impossible room'],
    ask: ['人没动，房间听起来变了吗？', 'The voice stays put. Does the room change?'],
    explain: [
      '墙面送回来的声音通常越来越弱。改变尾声的时间顺序，试着分辨哪些细节来自人，哪些来自房间。',
      'Reflections normally die away. When the tail changes direction in time, which details seem to belong to the speaker and which to the room?',
    ],
    how: [
      '用 Traer 的程序生成 22 个频带的指数衰减响应。保留直达声，仅将其后 1.5 秒尾声倒序，再与同一句话卷积。参数为本馆设置。',
      'Traer’s code creates a 22-band exponentially decaying response. We preserve the direct arrival and reverse only the 1.5 s tail before convolving with the same speech. Parameters are ours.',
    ],
    cite: 'Traer & McDermott (2016)',
    doi: '10.1073/pnas.1612524113',
    source: git + 'jtraer/IR_Analysis_Synthesis',
    concept: 'auditory-scene-analysis',
    sounds: [
      ['room-reverse', '倒序尾声', 'Reversed tail'],
      ['room-decay', '自然衰减', 'Decay'],
      ['model-ref', '干声', 'Dry'],
    ],
  },
  {
    key: 'rolling',
    wing: 2,
    kind: 3,
    name: ['滚动还是滑动', 'Rolling or sliding?'],
    ask: ['想象桌面上的物体。它怎样移动？', 'Picture something crossing a tabletop. How does it move?'],
    explain: [
      '滚动物体经过凸起时可能短暂腾空，再次接触时轻轻撞一下。滑动的摩擦更连续。',
      'A rolling object can lose contact over bumps and land in a sequence of tiny impacts. Sliding can sustain more continuous friction.',
    ],
    how: [
      '依论文思路自制简化的一维模型。半径 13 毫米的球受重力约束，滑动声取自同一条表面的高度变化。速度为 0.31 或 0.67 米每秒。两者共用共振板，滑动另含直接摩擦声。',
      'Our reduced 1D model uses a 13 mm radius roller under gravity and a slider driven by height changes on the same track. Speeds are 0.31 and 0.67 m/s. Both excite one resonant panel. Sliding also adds direct friction noise.',
    ],
    cite: 'Agarwal, Cusimano, Traer & McDermott (2021)',
    doi: '10.23919/DAFX51585.2021.9768225',
    concept: 'timbre-perception',
    sounds: [
      ['roll-slow', '慢滚', 'Slow roll'],
      ['slide-slow', '慢滑', 'Slow slide'],
      ['roll-fast', '快滚', 'Fast roll'],
      ['slide-fast', '快滑', 'Fast slide'],
    ],
  },
];
export function fileFor(w: Work, i: number, lang: string) {
  return w.sounds[i][0] + (w.speech ? '-' + lang : '');
}
