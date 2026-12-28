import { models, carriers, species, getScene, sounds, type World, type Pair } from './catalog.ts';
import { distribution, phenomena, mapping } from './models.ts';
import { path } from './scene.ts';
import { references } from './evidence.ts';
import { ranges, hz, type Plan } from './settings.ts';
export let lang = document.documentElement.lang === 'en' ? 1 : 0;
export const t = (zh: string, en: string) => (lang ? en : zh);
export const bi = (v: Pair) => v[lang];
export const letter = (i: number) => String.fromCharCode(65 + i);
export function toggleLang() {
  lang = 1 - lang;
  document.documentElement.lang = t('zh-CN', 'en');
  try {
    localStorage.setItem('n3:language', t('zh', 'en'));
  } catch {}
}
export const options = (entries: string[], active: number) =>
  entries
    .map((e, i) => '<option value="' + i + '" ' + (active === i ? 'selected' : '') + '>' + e + '</option>')
    .join('');
export const action = (id: string, text: string, selected = false) =>
  '<button data-go="' + id + '" aria-pressed="' + selected + '">' + text + '</button>';
export const group = (...x: string[]) => '<div class="line">' + x.join('') + '</div>';
const params = (...x: string[]) => '<div class="parameters">' + x.join('') + '</div>';
const para = (text: string) => '<p>' + text + '</p>';
const graph = (id: string, label: string) =>
  '<figure><canvas class="graph" width="740" height="410" id="' +
  id +
  '" aria-label="' +
  label +
  '"></canvas><figcaption>' +
  label +
  '</figcaption></figure>';
export function slider(key: string, name: string, value: number, unit = '', limits = ranges[key]) {
  const [a, b, s] = limits;
  return (
    '<label>' +
    name +
    '<output>' +
    Number(value.toFixed(3)) +
    ' ' +
    unit +
    '</output><input aria-label="' +
    name +
    '" data-k="' +
    key +
    '" data-u="' +
    unit +
    '" type="range" value="' +
    value +
    '" min="' +
    a +
    '" max="' +
    b +
    '" step="' +
    s +
    '"/></label>'
  );
}
export const check = (key: string, name: string, value: boolean) =>
  '<label><input type="checkbox" data-k="' + key + '" ' + (value ? 'checked' : '') + '/>' + name + '</label>';
const choose = (key: string, name: string, choices: string[], v: number) =>
  '<label>' + name + '<select data-k="' + key + '">' + options(choices, v) + '</select></label>';
export const modelChoice = (p: Plan, i: number) =>
  '<select data-slot="' +
  i +
  '" aria-label="' +
  letter(i) +
  ' ' +
  t('模型', 'Model') +
  '">' +
  Object.entries(models)
    .map(
      ([id, pair]) =>
        '<option value="' + id + '" ' + (p.slots[i] === id ? 'selected' : '') + '>' + bi(pair) + '</option>',
    )
    .join('') +
  '</select>';
export const ageLabel = (age: number) =>
  age < 3
    ? t('婴幼儿', 'Infancy')
    : age < 12
      ? t('儿童', 'Childhood')
      : age < 20
        ? t('青少年', 'Adolescence')
        : Math.floor(age / 10) * 10 + '–' + (Math.floor(age / 10) * 10 + 9);
export function sourceList(ids = Object.keys(references)) {
  return (
    '<ol class="source">' +
    ids
      .map((k) => {
        const [title, link] = references[k];
        return (
          '<li><a href="' +
          (link.startsWith('http') ? link : 'https://doi.org/' + link) +
          '" target="_blank" rel="noreferrer">' +
          title +
          ' ↗</a></li>'
        );
      })
      .join('') +
    '</ol>'
  );
}
export function condition(p: Plan, w: World, tab: string, local: boolean, editEar: number) {
  const s = getScene(p.scene),
    m = p.slots[p.active],
    a = species.find((v) => v[0] === m);
  const b = (key: keyof Plan, zh: string, en: string, unit = '') =>
    slider(key, t(zh, en), Number(p[key]), unit);
  const modelList = (ids: string[]) =>
    group(...ids.map((id) => action('model:' + id, bi(models[id]), id === m)));
  const controls = () =>
    group(
      check('one', t('仅左耳', 'Left only'), p.one),
      check('lock', t('固定朝前', 'Face forward'), p.lock),
    );
  const echo = () =>
    params(
      b('echo', '回声目标距离', 'Reflector range', 'm'),
      b('rate', '时间倍率 · log₂ 偏移', 'Speed · log₂ offset'),
      b('offset', '载频偏移', 'Carrier shift', 'Hz'),
    );
  const target = p.tracks[p.target];
  const positions = () =>
    params(
      slider('az', t('方位角', 'Azimuth'), target.az, '°', [-180, 180, 1]),
      slider('dist', t('距离', 'Distance'), target.dist, 'm', [0.5, 16, 0.1]),
      slider('el', t('仰角', 'Elevation'), target.el, '°', [-75, 75, 1]),
      slider('vol', t('轨道增益', 'Stem gain'), target.vol, '%', [0, 150, 1]),
    );
  if (tab === 'scene') {
    return (
      group(
        ...(local ? ['local'] : s.tracks).map((id, i) =>
          action('track:' + i, letter(i) + ' · ' + bi(sounds[id]), i === p.target),
        ),
      ) +
      group(
        action('mute', t('静音此轨', 'Mute stem'), target.mute),
        action('solo', t('独听', 'Solo'), p.solo === p.target),
        check('block', t('遮挡', 'Obstruction'), target.block),
        action('all', t('恢复全部', 'Restore all')),
      ) +
      positions() +
      para(
        t(
          '选中画面中的声源，拖动下方俯视图设置位置。场景图片为艺术示意。',
          'Select a marker, then drag in the overhead map to place the source. The image is illustrative.',
        ),
      ) +
      '<div class="plots"><canvas width="600" height="600" id="radar" class="graph" aria-label="空间 / Space"></canvas><div>' +
      controls() +
      params(
        b('head', '头部转角', 'Head turn', '°'),
        b('x', '听者左右', 'Listener right', 'm'),
        b('z', '听者前后', 'Listener forward', 'm'),
        b('room', '反射尺度', 'Room scale', 'm'),
        b('wall', '墙面吸收', 'Wall absorption'),
        b('decay', '尾声 RT60', 'Tail RT60', 's'),
      ) +
      '<div id="readout" class="readout"></div></div></div>' +
      para(
        t(
          '高频头影与仰角相关的高频衰减是简化线索。这里没有个人耳廓陷波或实测 HRTF。海洋采用水中声速，其余采用空气声速。',
          'Head shadow and elevation shading are simplified. No personal pinna notches or measured HRTF. Ocean uses water sound speed, other scenes use air.',
        ),
      )
    );
  }
  if (tab === 'science')
    return (
      '<div class="science">' +
      para(
        t(
          '研究视图 · 教学模型，尚待同行审阅。预计算在浏览器 Worker 中完成，图像取自缓冲区。只有切换、音量与光标实时更新。',
          'Research view · Educational models awaiting review. A browser worker renders buffers and plots use that audio. Switching, volume and cursor are live.',
        ),
      ) +
      '<code>16 kHz · stereo · ITD = d sin(θ) cos(φ) / c · ILD(high) = 16 k sin(θ) cos(φ) dB\nRT60 feedback = 10^(−3 Δt / RT60) · c = 343 / 1500 m/s\nSTFT = Hann 256 · 220 slices · ERB rate ∝ log(1 + 0.00437 f)\nGET / GEN · g(t) = exp(−π t² / D²), D = K / fc · n of m / 2 ms</code>' +
      para(
        t(
          'd 为耳距，θ 和 φ 为相对方位和仰角，k 是方向增益。距离按 1/max(0.85,r) 衰减，三次早反射与四个反馈梳状滤波器合成声尾。ERB 分带能量仅表示激励近似。',
          'd is ear spacing, θ and φ are relative azimuth and elevation, k is directional gain. Distance uses 1/max(0.85,r). Three taps and four feedback combs approximate reflections. ERB power only approximates excitation.',
        ),
      ) +
      para(
        t(
          '听损在 512 点半重叠正弦窗上处理。听阈按对数频率插值，教学衰减取正阈值的 0.58 倍。可选重振使每频点从 −56 到 −14 dB 数字幅度逐渐收回至多 78% 衰减。邻频功率平滑保留相位。独立实现，未复现 MSBG 或临床响度标定。',
          'Loss uses 512-sample sine windows with half overlap. Log-frequency interpolation, 0.58 × positive threshold attenuation. Optional recruitment restores up to 78% between −56 and −14 dB digital bin amplitude. Local power smoothing retains phase. Independent exercise without MSBG or clinical calibration.',
        ),
      ) +
      para(
        t(
          '图表显示左耳，另列右耳波形。输出电平包括比较缩放，不含监听音量。听力图不能预测全部超阈能力。',
          'Plots use the left ear plus a right waveform. Output includes comparison scaling before monitor volume. An audiogram cannot predict all supra-threshold abilities.',
        ),
      ) +
      group(
        action('config', t('下载参数 JSON', 'Download settings JSON')),
        action('share', t('分享设置', 'Share setup')),
      ) +
      sourceList([...new Set([...w.refs, 'space', 'room', 'speech', 'safety'])]) +
      '</div>'
    );
  if (m === 'custom') {
    return (
      modelList(['custom', 'raw']) +
      para(
        t(
          '假想听觉系统。窄频带的冲激响应会拉长。超出 8 kHz 的输入信息无法恢复，上限达到 32 kHz 时另加映射探针。',
          'Hypothetical ears. Narrow filters ring longer. Input above 8 kHz cannot be recovered. A ceiling of 32 kHz or more adds a mapped probe.',
        ),
      ) +
      params(
        b('low', '下限', 'Low edge', 'Hz'),
        b('high', '上限', 'Upper limit', 'Hz'),
        b('bands', '对数频带数', 'Log bands'),
        b('temporal', '包络截止', 'Envelope cutoff', 'Hz'),
        b('ratio', '压缩比', 'Compression', ':1'),
        b('dyn', '动态门限跨度', 'Gate range', 'dB'),
        b('spacing', '双耳间距', 'Ear spacing', 'm'),
        b('pinna', '方向性', 'Directionality'),
      ) +
      '<div id="readout" class="readout"></div>'
    );
  }
  if ((w.id === 'animal' && ['raw', ...species.map((v) => v[0])].includes(m)) || a) {
    const item = a || species[0];
    return (
      '<div class="faces">' +
      species
        .map(
          ([id, pair], i) =>
            '<button data-go="model:' +
            id +
            '" class="' +
            (item[0] === id ? 'selected' : '') +
            '"><i style="background-position:' +
            ((i % 4) * 100) / 3 +
            '% ' +
            Math.floor(i / 4) * 50 +
            '%"></i>' +
            bi(pair) +
            '</button>',
        )
        .join('') +
      '</div>' +
      para('<strong>' + bi(item[1]) + ' · ' + item[2] + '–' + item[3] + ' Hz</strong>　' + bi(item[4])) +
      para(
        t(
          '比较表给出约略频段，各研究的判据不同。试听只筛选 0–8 kHz 内的场景线索，部分物种另加合成探针。没有重建动物主观听觉。',
          'Ranges are approximate and criteria differ. Listen for selected scene cues below 8 kHz plus synthetic probes in some species. These do not reproduce animal perception.',
        ),
      ) +
      (['bat', 'beluga', 'dolphin'].includes(m) ? echo() : '') +
      '<div id="readout" class="readout"></div>' +
      '<details><summary>' +
      t('叠加频段与实测听阈', 'Overlay ranges and measured thresholds') +
      '</summary>' +
      species
        .map(
          ([, name, lo, hi]) =>
            '<div class="spanbar"><span>' +
            bi(name) +
            '</span><div><i style="margin-left:' +
            Math.log10(lo / 10) * 22 +
            '%;width:' +
            Math.log10(hi / lo) * 22 +
            '%"></i></div><small>' +
            lo +
            '–' +
            hi +
            ' Hz</small></div>',
        )
        .join('') +
      para(
        t(
          '横轴为对数频率。宽吻海豚与蟋蟀显示实验测试跨度。下图单列虎鲸 Yaka 水下 ABR，不能与空气中 20 μPa 参考或行为阈直接比较。',
          'Log frequency. Bottlenose dolphin and cricket show tested spans. Below, Yaka the killer whale, underwater ABR. Do not compare with airborne 20 μPa reference or behavioral thresholds.',
        ),
      ) +
      '<div class="plots">' +
      graph('orca', 'Szymanski et al. 1999 · AAD #30 · Yaka · ABR') +
      '</div></details>'
    );
  }
  if (m === 'age' || (w.id === 'life' && m === 'raw')) {
    const d = distribution(p);
    return (
      modelList(['age', 'raw']) +
      params(b('age', '年龄', 'Age', t('岁', 'yr'))) +
      group(
        choose('sex', t('原表分组', 'Table group'), [t('男性', 'Male'), t('女性', 'Female')], p.sex),
        choose('quantile', t('分位数', 'Percentile'), ['P25', 'P50', 'P75'], p.quantile),
      ) +
      '<div id="readout" class="readout"></div>' +
      (d
        ? '<div class="plots">' +
          graph('agePlot', 'P25 ○ · P50 × · P75 ○ / dB HL') +
          para(
            t(
              '美国未筛查群体，各频率取双耳较好阈值。四分位间距代表群体差异，不预测个人。只将所选阈值用于分频衰减，未模拟认知、时域或双耳老化。',
              'Unscreened US population, better threshold at each frequency. Quartiles indicate group variation. Applies band attenuation only. Cognition, timing and binaural aging are not modeled.',
            ),
          ) +
          '</div>'
        : para(
            t(
              '保留原声。婴幼儿的语言经验和注意仍在发展。Ginzburg 等的特定多人声任务中，10 岁组表现仍与年轻成人有差异。青少年不外推成人表。',
              'Audio stays unchanged. Attention and language experience develop in infancy. In the Ginzburg babble task, 10-year-olds still differed from young adults. Adult tables are not extrapolated to teens.',
            ),
          )) +
      para('Humes 2023 · NHANES · PTminLR · A1 / A2 · CC BY-NC 4.0')
    );
  }
  if (m === 'loss' || (w.id === 'loss' && m === 'raw')) {
    const choices = lang
      ? [
          'Conductive',
          'Mild SN',
          'Moderate SN',
          'Severe SN',
          'Steep high',
          'Low',
          'Flat',
          'Noise notch',
          'Unilateral',
          'Asymmetric',
        ]
      : [
          '传导性',
          '轻度感音',
          '中度感音',
          '重度感音',
          '高频陡降',
          '低频损失',
          '平坦型',
          '噪声切迹',
          '单侧',
          '不对称',
        ];
    return (
      group(...choices.map((v, i) => action('preset:' + i, v))) +
      group(
        action('ear:0', t('编辑左耳 ×', 'Left ×'), editEar === 0),
        action('ear:1', t('编辑右耳 ○', 'Right ○'), editEar === 1),
        check('atten', t('衰减', 'Attenuation'), p.atten),
        check('recruit', t('重振近似', 'Recruitment'), p.recruit),
      ) +
      '<div class="plots">' +
      graph('audioPlot', t('拖动曲线或用滑块 · 右 ○ 左 ×', 'Drag or use sliders · Right ○ Left ×')) +
      params(
        ...hz.map((v, i) =>
          slider('hl' + i, v + ' Hz', p[editEar ? 'right' : 'left'][i], 'dB HL', [-10, 100, 5]),
        ),
      ) +
      '</div>' +
      params(b('smear', '频谱展宽', 'Spectral smearing'), b('blur', '包络平滑', 'Envelope smoothing', 'ms')) +
      para(
        t(
          '虚构气导示例，不能诊断。频谱展宽用来示意选择性下降。重振依赖衰减，其他因素可独立调整。',
          'Fictional air thresholds. No diagnosis. Smearing illustrates reduced selectivity. Recruitment needs attenuation. Other effects are independent.',
        ),
      )
    );
  }
  if (m === 'sonify' || (w.id === 'beyond' && m === 'raw'))
    return (
      modelList(['sonify', 'raw']) +
      group(
        choose(
          'phenomenon',
          t('合成信号', 'Synthetic signal'),
          phenomena.map((v) => v[lang] as string),
          p.phenomenon,
        ),
      ) +
      params(
        b('rate', '相对时间倍率', 'Relative speed', 'log₂'),
        b('offset', '载频偏移', 'Carrier shift', 'Hz'),
      ) +
      '<div id="readout" class="readout"></div>' +
      para(
        t(
          '所有源频率均为合成算例。振动和电磁变化是数据声化，不代表真空传声或野外录音。A 路场景仅作环境参照。',
          'All source frequencies are synthetic examples. Vibration and EM changes are data sonification, not sound in vacuum or field recordings. A is environmental context.',
        ),
      )
    );
  if (w.id === 'future' && ['raw', 'extract', 'focus', 'remote', 'denoise'].includes(m)) {
    const ideas = [
      ['当下 · 指向性增益，按已知方位衰减侧后方。', 'Today · Directional gain uses known source angles.'],
      [
        '研究原型 · EEG 注意解码。此处手选目标替代脑信号，没有采集脑电。',
        'Research · EEG attention decoding. Your selection stands in for EEG. No brain signals collected.',
      ],
      [
        '2035 · 假想耳机用眼动选人，辅助翻译。字幕来自语料文本。',
        '2035 · Imagine gaze-selected translation. Captions use supplied transcripts.',
      ],
      [
        '2050 · 设想机器人、神经控制助听和植入设备共享环境标记。选中声源模拟一条控制指令。',
        '2050 · Imagine robots, neural aids and implants sharing scene labels. Select a source to stand in for one command.',
      ],
    ];
    return (
      group(
        ...ideas.map((_, i) =>
          action('story:' + i, [t('今天', 'Today'), t('实验室', 'Lab'), '2035', '2050'][i], p.story === i),
        ),
      ) +
      para(ideas[p.story][lang]) +
      modelList(['raw', 'focus', 'extract', 'remote', 'denoise']) +
      para(
        t(
          '分轨混音真实运行，事件名称预标。未运行 AI 识别、翻译或分离。',
          'Stem mixing runs locally. Event labels are authored. No AI recognition, translation or separation.',
        ),
      ) +
      group(action('caption', t('双语文本', 'Bilingual transcript')))
    );
  }
  if (w.id === 'party' && ['raw', 'focus', 'remote', 'extract', 'denoise', 'mono'].includes(m)) {
    if (!s.speech || local)
      return (
        para(t('需要随站语句才能比较说话人。', 'Speaker comparisons need built-in speech.')) +
        action('restaurant', t('回到餐厅', 'Use restaurant'))
      );
    const labels = lang ? ['F', 'F', 'M'] : ['女', '男', '女'];
    const pairs = [0, 1, 2].map((j) =>
      [0, 1, 2].map((i) => letter(i) + ' ' + labels[(i + j) % 3]).join(' · '),
    );
    return (
      modelList(['raw', 'focus', 'remote', 'denoise', 'extract', 'mono']) +
      group(choose('take', t('录音组合', 'Voice mix'), pairs, p.take)) +
      params(
        b('talkers', '竞争语音数', 'Competing voices'),
        b('snr', '源端目标 / 干扰', 'Source SNR', 'dB'),
        b('separation', '角间隔', 'Separation', '°'),
        b('speed', '语速与音高', 'Speed and pitch', '×'),
        b('decay', '混响', 'RT60', 's'),
      ) +
      group(
        choose(
          'voices',
          t('干扰声变速', 'Masker pitch and rate'),
          [t('原录音', 'Recorded'), t('较低', 'Lower'), t('较高', 'Higher')],
          p.voices,
        ),
        action('caption', t('文本辅助', 'Text cue')),
        action('next', t('换一句', 'Change sentence')),
      ) +
      controls() +
      para(
        t(
          '选择图中 A、B 或 C。语速调整同时改变音高。男女声按 FLEURS 标注，与图中人物无关。文本辅助没有口型。分离方位可改变双耳线索，竞争语音还会争夺注意。',
          'Choose A, B or C. Rate changes pitch. F/M from FLEURS, independent of the photo. Text only, no lip cues. Separation changes binaural cues while other words compete for attention.',
        ),
      )
    );
  }
  if (w.id === 'space' && ['raw', 'mono'].includes(m)) return condition(p, w, 'scene', local, editEar);
  return (
    modelList([
      'raw',
      'linear',
      'wdrc',
      'focus',
      'denoise',
      'lower',
      'remote',
      'bone',
      'bimodal',
      'bilateral',
      ...carriers,
    ]) +
    (carriers.includes(m) || ['bimodal', 'bilateral'].includes(m)
      ? params(
          b('channels', '通道', 'Bands'),
          slider('peaks', t('选峰数', 'Maxima'), p.peaks, '', [1, p.channels, 1]),
          b('cut', '包络截止', 'Envelope cutoff', 'Hz'),
          b('base', '分析下沿', 'Analysis floor', 'Hz'),
          b('shift', '位置失配', 'Mismatch', t('半音', 'st')),
          b('spread', '邻道交互', 'Spread'),
          slider('dead', t('失活电极 · 0 关闭', 'Off electrode · 0 none'), p.dead, '', [0, p.channels, 1]),
          ...(['get', 'gen'].includes(m) ? [b('width', '高斯宽度因子', 'Gaussian width', 'K')] : []),
        ) +
        para(
          t(
            '华南理工大学孟庆林等与合作团队的 GET 以事件触发高斯包络音。这里独立实现声学教学版，GEN 改用带限噪声。双模右耳用六带压缩。声码器不代表使用者听感或设备性能。',
            'Meng et al. at SCUT and collaborators link Gaussian tones to pulse events. Independent classroom version. GEN uses band-limited noise. Bimodal uses WDRC on the right. No prediction of CI experience or performance.',
          ),
        )
      : para(
          t(
            '线性增益 +9 dB。六带 WDRC 与降频复用本站助听器实验。骨导只演示旁路带限，未建模颅骨。指向性按已知方向加权，降噪与远麦用已知轨道，不能据此评价真实设备。',
            'Linear +9 dB. WDRC and lowering reuse the hearing-aid lab. Bone bypass is bandwidth only, no skull model. Directionality uses known angles. Denoising and remote mic use stems. No device evaluation.',
          ),
        ))
  );
}
export function readout(p: Plan, tab: string) {
  const m = p.slots[p.active],
    d = distribution(p);
  if (tab === 'scene') {
    const v = path(p, p.target, m);
    return (
      'ITD ' +
      (v.itd * 1e6).toFixed(0) +
      ' µs · ILD ' +
      v.ild.toFixed(1) +
      ' dB · ' +
      v.angle.toFixed(0) +
      '° · ' +
      v.dist.toFixed(2) +
      ' m<br/>' +
      t('直达 / 首反射', 'Direct / first reflection') +
      ' ' +
      (1000 * v.delay).toFixed(1) +
      ' / ' +
      (p.decay && p.wall < 1 ? (1000 * v.first).toFixed(1) : '—') +
      ' ms · ' +
      t('目标轨近似', 'target estimate')
    );
  }
  if (m === 'age' || (m === 'raw' && document.querySelector('[data-k=age]')))
    return (
      ageLabel(p.age) + (d ? ' · 4 kHz · P25 / 50 / 75 = ' + d.map((v) => v[4]).join(' / ') + ' dB HL' : '')
    );
  const custom =
    m === 'custom'
      ? t('耳距', 'Spacing') +
        ' ' +
        p.spacing.toFixed(2) +
        ' m · ' +
        t('时差上限', 'Max ITD') +
        ' ' +
        ((1000 * p.spacing) / (p.scene === 'ocean' ? 1500 : 343)).toFixed(2) +
        ' ms　'
      : '';
  if (
    !['bat', 'cat', 'dog', 'mouse', 'cricket', 'elephant', 'dolphin', 'beluga', 'sonify'].includes(m) &&
    !(m === 'custom' && p.high >= 32000)
  )
    return custom;
  const v = mapping(p, m);
  return (
    custom +
    t('合成探针', 'Synthetic probe') +
    ' · ' +
    v.source +
    ' Hz × ' +
    v.speed.toPrecision(4) +
    ' + (' +
    p.offset +
    ') Hz → ' +
    v.frequency.toFixed(1) +
    ' Hz · ' +
    t('脉冲间隔', 'Interval') +
    ' ' +
    (Math.max(v.echo ? v.delay / v.speed + 0.23 : 0.09, v.interval) * 1000).toFixed(0) +
    ' ms' +
    (v.echo
      ? ' · ' +
        t('往返', 'Round trip') +
        ' ' +
        (v.delay * 1000).toFixed(2) +
        ' → ' +
        ((v.delay * 1000) / v.speed).toFixed(1) +
        ' ms'
      : '')
  );
}
