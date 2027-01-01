export type Pair = readonly [string, string];
export type World = {
  id: string;
  name: Pair;
  question: Pair;
  answer: Pair;
  scene: string;
  model: string;
  concepts: string[];
  lab: string;
  refs: string[];
};
export const worlds: World[] = [
  {
    id: 'animal',
    name: ['万物之耳', 'Animal Hearing'],
    question: ['同一片森林，谁听得见藏在叶下的动静？', 'Who detects the rustle under the leaves?'],
    answer: [
      '先独听鸟鸣，再比较牛蛙和小鼠。换成蝙蝠时，注意第二声回波随距离怎样移动。',
      'Solo the bird. Compare the bullfrog with the mouse. Try the bat and move the echo farther away.',
    ],
    scene: 'forest',
    model: 'bat',
    concepts: ['comparative-hearing', 'active-auditory-sensing', 'auditory-filter'],
    lab: 'virtual-spatial-hearing',
    refs: ['range', 'cat', 'owl', 'frog', 'cricket', 'aad', 'database', 'dolphin'],
  },
  {
    id: 'life',
    name: ['一生的听觉', 'A Lifetime of Hearing'],
    question: ['同岁的人，会漏掉相同的声音吗？', 'Do people of the same age miss the same sounds?'],
    answer: [
      '固定年龄组，切换分位数。再听同一句话。纯音阈值只描述检测，注意、语言和记忆也会影响理解。',
      'Keep the decade fixed and change percentiles. Listen for the same words. Thresholds measure detection. Attention, language and memory also matter.',
    ],
    scene: 'home',
    model: 'age',
    concepts: ['auditory-aging', 'auditory-development', 'listening-effort'],
    lab: 'virtual-listening-effort',
    refs: ['age', 'child'],
  },
  {
    id: 'loss',
    name: ['听见与听清', 'Living with Hearing Loss'],
    question: ['把声音放大，丢失的辅音就回来了吗？', 'Can more volume bring the consonants back?'],
    answer: [
      '复制听损条件，匹配能量，只改变一路的频谱展宽。能量相同时，频率相近的成分仍可能更难区分。',
      'Duplicate the loss condition, match energy and change smearing in one copy. Nearby components may still be harder to distinguish.',
    ],
    scene: 'class',
    model: 'loss',
    concepts: ['hearing-loss', 'noise-induced-hearing-loss', 'frequency-resolution'],
    lab: 'virtual-audiometry',
    refs: ['audiometry', 'symbols', 'notch', 'moore', 'baer', 'msbg'],
  },
  {
    id: 'tech',
    name: ['电子耳朵', 'Hearing through Technology'],
    question: ['只留四条包络，你还能认出句子吗？', 'Can you follow a voice with just four envelopes?'],
    answer: [
      '先选 4 个通道，再增至 16 个，同时调整选峰数。试着分清声带振动和语句起伏。',
      'Try four channels, then sixteen. Increase the selected peaks too. Contrast voice pitch and syllable rhythm.',
    ],
    scene: 'meeting',
    model: 'noise',
    concepts: ['cochlear-implant', 'get-vocoder', 'hearing-aid', 'basilar-membrane'],
    lab: 'vocoder',
    refs: ['shannon', 'get', 'code', 'ciLimits', 'hearingAids'],
  },
  {
    id: 'space',
    name: ['走进声音空间', 'Spatial Hearing'],
    question: ['闭上眼，能找到身后的声源吗？', 'Can you find a sound behind you?'],
    answer: [
      '转头前后各猜一次。正前和正后可能有相近的耳间时差，转头会改变线索。',
      'Guess twice, turning your head the second time. Front and rear can have similar time differences until you turn.',
    ],
    scene: 'hall',
    model: 'mono',
    concepts: ['spatial-hearing', 'interaural-level-difference', 'room-acoustics'],
    lab: 'virtual-spatial-hearing',
    refs: ['space', 'room'],
  },
  {
    id: 'party',
    name: ['鸡尾酒会', 'The Cocktail Party'],
    question: ['三个人同时说话，你能跟住谁？', 'Which voice can you follow across a crowded table?'],
    answer: [
      '先独听一位说话人，再加入邻桌。保持源端信噪比，拉开方位，看关键词和费力感是否一起改变。',
      'Solo a voice, then bring in the others. Keep source SNR fixed and spread them apart. Compare your words and effort.',
    ],
    scene: 'restaurant',
    model: 'focus',
    concepts: ['auditory-attention', 'auditory-scene-analysis', 'binaural-hearing'],
    lab: 'virtual-speech-in-noise',
    refs: ['party', 'speech'],
  },
  {
    id: 'beyond',
    name: ['超越人耳', 'Beyond Human Hearing'],
    question: ['一秒钟的超声，放慢后藏着什么？', 'What lies inside a second of ultrasound?'],
    answer: [
      '改变时间倍率，读出新的载频和脉冲间隔。等比例慢放会降低频率，同时拉长时间。',
      'Change the time scale. Read the carrier and pulse interval. Slowing down lowers frequency and extends time.',
    ],
    scene: 'ocean',
    model: 'sonify',
    concepts: ['sound-waves-and-propagation', 'spectrogram', 'active-auditory-sensing'],
    lab: 'spectrogram',
    refs: ['aad', 'dolphin'],
  },
  {
    id: 'future',
    name: ['未来的耳朵', 'Future Hearing'],
    question: ['如果耳机知道你在关注谁？', 'What if your earpiece knew whom you meant?'],
    answer: [
      '手动指向一个说话人，比较原声和分轨增强。真实设备还要从混合信号中估计目标，并处理误选。',
      'Point to a speaker and compare with the isolated mix. A real device would need to estimate the target and handle errors.',
    ],
    scene: 'metro',
    model: 'extract',
    concepts: ['auditory-attention-decoding', 'artificial-hearing', 'speech-enhancement-and-noise-reduction'],
    lab: 'virtual-hearing-aid',
    refs: ['future', 'party'],
  },
];
export const sounds: Record<string, Pair> = {
  bird: ['鸟鸣', 'Birdsong'],
  water: ['溪流', 'Brook'],
  leaves: ['叶下窸窣', 'Rustle'],
  frog: ['蛙声', 'Frog'],
  bugs: ['虫鸣', 'Crickets'],
  pond: ['水面', 'Ripples'],
  whale: ['鲸声', 'Whale call'],
  click: ['咔哒声', 'Clicks'],
  surf: ['涌浪', 'Swell'],
  rain: ['雨滴', 'Rain'],
  step: ['脚步', 'Steps'],
  bus: ['公交车', 'Bus'],
  motor: ['摩托车', 'Motorbike'],
  car: ['汽车', 'Car'],
  horn: ['喇叭', 'Horn'],
  rail: ['车轮', 'Rails'],
  plate: ['杯盘', 'Dishes'],
  air: ['空调', 'Air vent'],
  paper: ['翻页', 'Pages'],
  keys: ['键盘', 'Keyboard'],
  bell: ['泛音钟', 'Chime'],
  cough: ['座椅摩擦', 'Seat'],
  chime: ['叫号提示', 'Chime'],
  a: ['说话人 A', 'Voice A'],
  b: ['说话人 B', 'Voice B'],
  c: ['说话人 C', 'Voice C'],
  local: ['本地音频', 'Local clip'],
};
export type Scene = {
  id: string;
  name: Pair;
  tracks: string[];
  xy: number[][];
  room: number;
  decay: number;
  speech: boolean;
};
const scene = (
  id: string,
  name: Pair,
  tracks: string,
  xy: number[][],
  room: number,
  decay: number,
): Scene => ({ id, name, tracks: tracks.split(' '), xy, room, decay, speech: tracks.startsWith('a ') });
export const scenes = [
  scene(
    'forest',
    ['清晨森林', 'Dawn forest'],
    'bird water leaves',
    [
      [23, 51],
      [61, 59],
      [84, 41],
    ],
    24,
    0.32,
  ),
  scene(
    'night',
    ['夜间虫鸣', 'Night pond'],
    'bugs frog pond',
    [
      [82, 46],
      [25, 49],
      [54, 69],
    ],
    18,
    0.25,
  ),
  scene(
    'ocean',
    ['海洋世界', 'Open ocean'],
    'whale click surf',
    [
      [63, 39],
      [24, 52],
      [37, 19],
    ],
    40,
    0.85,
  ),
  scene(
    'rain',
    ['雨中街道', 'Rainy street'],
    'bus step rain',
    [
      [18, 59],
      [46, 57],
      [77, 31],
    ],
    16,
    0.64,
  ),
  scene(
    'traffic',
    ['城市交通', 'City traffic'],
    'motor car horn',
    [
      [20, 67],
      [45, 42],
      [79, 48],
    ],
    19,
    0.52,
  ),
  scene(
    'metro',
    ['地铁车厢', 'Metro carriage'],
    'a b c rail',
    [
      [16, 59],
      [33, 31],
      [83, 59],
      [56, 76],
    ],
    12,
    0.68,
  ),
  scene(
    'home',
    ['家庭餐桌', 'Family dinner'],
    'a b c plate',
    [
      [17, 57],
      [50, 54],
      [81, 55],
      [35, 79],
    ],
    5,
    0.36,
  ),
  scene(
    'restaurant',
    ['多人餐厅', 'Busy restaurant'],
    'a b c plate',
    [
      [20, 55],
      [52, 60],
      [83, 54],
      [39, 80],
    ],
    11,
    0.82,
  ),
  scene(
    'class',
    ['大学课堂', 'Lecture theatre'],
    'a b c paper',
    [
      [78, 33],
      [26, 49],
      [56, 61],
      [20, 77],
    ],
    15,
    1.05,
  ),
  scene(
    'meeting',
    ['会议室', 'Meeting room'],
    'a b c keys',
    [
      [56, 22],
      [27, 57],
      [83, 56],
      [51, 78],
    ],
    7,
    0.53,
  ),
  scene(
    'hall',
    ['音乐厅', 'Concert hall'],
    'bell cough step',
    [
      [52, 65],
      [24, 74],
      [80, 59],
    ],
    29,
    1.95,
  ),
  scene(
    'hospital',
    ['医院候诊区', 'Waiting room'],
    'a b c chime',
    [
      [46, 68],
      [16, 56],
      [86, 46],
      [60, 21],
    ],
    12,
    0.97,
  ),
];
export const species: [string, Pair, number, number, Pair][] = [
  [
    'human',
    ['人类', 'Human'],
    64,
    23000,
    [
      '此处采用 LSU 比较表的近似范围，边界随测试声级与判据变化。双耳可比较到达时间和声级。',
      'This LSU comparison range depends on level and criterion. Two ears provide timing and level cues.',
    ],
  ],
  [
    'dog',
    ['犬', 'Dog'],
    67,
    45000,
    [
      '活动耳廓能改变方向增益。高频上限随个体和判据变化。',
      'Mobile pinnae change directional gain. Upper limits vary by listener and criterion.',
    ],
  ],
  [
    'cat',
    ['猫', 'Cat'],
    45,
    64000,
    [
      '耳廓随目标转动。判据很重要，两只猫在 70 dB SPL 下的研究范围为 48 Hz–85 kHz。',
      'Pinnae turn toward prey. Criterion matters. Two cats at 70 dB SPL spanned 48 Hz–85 kHz.',
    ],
  ],
  [
    'mouse',
    ['小鼠', 'Mouse'],
    1000,
    91000,
    [
      '小头部的耳间路径差短。超声叫声的频率和时序都有信息。',
      'A small head limits path differences. Ultrasonic calls vary in pitch and timing.',
    ],
  ],
  [
    'elephant',
    ['大象', 'Elephant'],
    16,
    12000,
    [
      '低沉长叫可携带远距离信息。这里仅把 16 Hz 合成信号加速。',
      'Low rumbles carry over distance. Here a synthetic 16 Hz signal is sped up.',
    ],
  ],
  [
    'bat',
    ['蝙蝠', 'Bat'],
    2000,
    110000,
    [
      '耳廓收集回波。叫声与回波的间隔给出距离，种间差异很大。',
      'Pinnae collect echoes. Call-to-echo delay conveys range. Species vary widely.',
    ],
  ],
  [
    'dolphin',
    ['宽吻海豚', 'Bottlenose dolphin'],
    10000,
    150000,
    [
      '10–150 kHz 为诱发电位测试跨度。下颌相关脂肪通路传声，短点击的回波提供距离。',
      '10–150 kHz is an evoked-potential test span. Mandibular fat pathways conduct sound. Echoes of brief clicks convey range.',
    ],
  ],
  [
    'beluga',
    ['白鲸', 'Beluga'],
    1000,
    123000,
    [
      '白鲸属于齿鲸，可用高频点击声探测目标。勿套用于须鲸。',
      'Belugas are toothed whales using high-frequency clicks. Do not generalize to baleen whales.',
    ],
  ],
  [
    'owl',
    ['仓鸮', 'Barn owl'],
    200,
    12000,
    [
      '频段取自 LSU 对鸮类的概括。Krumm 等对仓鸮实测了 0.5–12 kHz 的若干频点。面盘与不对称耳孔有助于定位。',
      'LSU gives a general owl range. Krumm et al. tested barn owls at selected frequencies from 0.5 to 12 kHz. The facial ruff and asymmetric ears aid localization.',
    ],
  ],
  [
    'canary',
    ['金丝雀', 'Canary'],
    250,
    8000,
    [
      '基底乳头分析频率。鸣唱中音节次序和间隔也提供线索。',
      'The basilar papilla analyzes frequency. Song also carries syllable order and timing.',
    ],
  ],
  [
    'bullfrog',
    ['牛蛙', 'Bullfrog'],
    100,
    3200,
    [
      '鼓膜与内耳乳头参与检测，听阈频段与叫声频谱只部分对应。',
      'Tympana and inner-ear papillae support detection. Sensitivity only partly follows calls.',
    ],
  ],
  [
    'cricket',
    ['大洋蟋蟀', 'Field cricket'],
    2000,
    40000,
    [
      '前足鼓膜。2–40 kHz 是神经研究测试区间，并非连续听域。特征频率聚集在 ≤5.5、10–12、≥18 kHz。',
      'Foreleg tympana. 2–40 kHz is the neural study span, not a continuous hearing range. CF clusters at ≤5.5, 10–12 and ≥18 kHz.',
    ],
  ],
];
// These studies report a stimulus range, not lower and upper limits of hearing.
export const testSpanOnly = (id: string) => id === 'dolphin' || id === 'cricket';
export const carriers = ['sine', 'noise', 'pulse', 'get', 'gen'];
export const models: Record<string, Pair> = {
  raw: ['原声', 'Original'],
  loss: ['听力损失', 'Hearing loss'],
  age: ['年龄组', 'Age group'],
  linear: ['线性增益', 'Linear gain'],
  wdrc: ['六带压缩', 'Six-band WDRC'],
  lower: ['高频压缩', 'Frequency lowering'],
  focus: ['指向麦克风', 'Directional mic'],
  denoise: ['降噪', 'Noise suppression'],
  remote: ['远程麦克风', 'Remote mic'],
  bone: ['骨导旁路示意', 'Conductive bypass'],
  mono: ['单耳 · 左', 'Left ear only'],
  sine: ['正弦声码器', 'Sine vocoder'],
  noise: ['噪声声码器', 'Noise vocoder'],
  pulse: ['脉冲声码器', 'Pulsed vocoder'],
  get: ['GET 教学版', 'GET study'],
  gen: ['GEN 教学版', 'GEN study'],
  bimodal: ['双模 · 左 CI', 'Bimodal · left CI'],
  bilateral: ['双侧 CI · 噪声声码', 'Bilateral CI · noise vocoder'],
  sonify: ['数据声化', 'Sonification'],
  extract: ['目标分轨增强', 'Target stem boost'],
  custom: ['设计一双耳朵', 'Build Your Own Ears'],
  ...Object.fromEntries(species.map(([id, name]) => [id, name])),
};
export const getScene = (id: string) => scenes.find((s) => s.id === id) ?? scenes[0];
export const routes = [
  ...worlds.map((w) => ({ path: w.id, w, scene: w.scene, model: w.model, name: w.name })),
  ...scenes.map((s) => ({
    path: 'scene/' + s.id,
    w: worlds[s.speech ? 5 : 4],
    scene: s.id,
    model: s.speech ? 'focus' : 'mono',
    name: s.name,
  })),
  ...Object.keys(models).map((model) => {
    const w =
      worlds[
        species.some((d) => d[0] === model)
          ? 0
          : model === 'age'
            ? 1
            : model === 'loss'
              ? 2
              : model === 'mono'
                ? 4
                : model === 'sonify'
                  ? 6
                  : model === 'extract'
                    ? 7
                    : 3
      ];
    return { path: 'model/' + model, w, scene: w.scene, model, name: models[model] };
  }),
];
