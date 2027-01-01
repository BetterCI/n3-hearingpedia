import { models, carriers, species, testSpanOnly, getScene, sounds, routes, type World, type Pair } from './catalog.ts';
import { distribution, phenomena, mapping } from './models.ts';
import { path } from './scene.ts';
import { references } from './evidence.ts';
import { ageChart, lossChart } from './plots.ts';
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
const graph = (id: string, label: string, size = { width: 740, height: 410 }) =>
  '<figure><canvas class="graph" width="' + size.width + '" height="' + size.height + '" id="' +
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
      check('one', t('所有条件仅左声道', 'Left only in all conditions'), p.one),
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
          '下方参数为目标直达声的几何估计。向右为正，正 ITD 表示左耳较晚，正 ILD 表示右耳高频增益较大。头影和仰角仅作示意，未使用实测 HRTF。海洋采用水中声速，其余采用空气声速。',
          'Target geometry only. Positive azimuth is right, positive ITD means left later and positive ILD means greater high-frequency gain on the right. Head shadow and elevation are approximate, without measured HRTFs. Ocean uses water sound speed, other scenes use air.',
        ),
      )
    );
  }
  if (tab === 'science') {
    const refs = routes.filter((r) => r.model !== 'raw' && p.slots.includes(r.model) && r.path.startsWith('model/'))
      .flatMap((r) => r.w.refs);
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
          '源端信噪比按空间与设备处理前的整段目标和其他轨道之和计算，增益受限时可能偏离设定值，无目标或干扰时不定义。图表以左声道为主，另列右声道波形。输出包含比较缩放，不含监听音量。dBFS 不能直接换算为耳旁声压或听阈。',
          'Source SNR uses whole-clip RMS of the target versus all other stems combined before spatial and device processing. Gain limits may change the result. Both signals are required. Plots use the left channel plus a right waveform. Output includes comparison scaling before monitor volume. dBFS cannot establish ear SPL or hearing thresholds.',
        ),
      ) +
      group(
        action('config', t('下载参数 JSON', 'Download settings JSON')),
        action('share', t('分享设置', 'Share setup')),
      ) +
      sourceList([...new Set([...w.refs, ...refs, 'space', 'room', 'speech', 'safety'])]) +
      '</div>'
    );
  }
  if (m === 'custom') {
    return (
      modelList(['custom', 'raw']) +
      para(
        t(
          '假想听觉系统。窄频带的冲激响应会拉长。分析上沿最多为 7.3 kHz，无法恢复 8 kHz 以上的输入。设定上限达到 32 kHz 时另加映射探针。',
          'Hypothetical ears. Narrow filters ring longer. The analysis edge is capped at 7.3 kHz. Input above 8 kHz cannot be recovered. A setting of 32 kHz or more adds a mapped probe.',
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
    return (
      '<div class="faces">' +
      species
        .map(
          ([id, pair], i) =>
            '<button data-go="model:' +
            id +
            '" class="' +
            (m === id ? 'selected' : '') +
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
      (a ? para('<strong>' + bi(a[1]) + ' · ' + (testSpanOnly(m) ? t('测试跨度 ', 'Test span ') : t('约 ', 'Approx. ')) + a[2] + '–' + a[3] + ' Hz</strong>　' + bi(a[4])) : '') +
      para(
        testSpanOnly(m)
          ? t('测试跨度不能代表听域。此处保留原声作参照，另加合成探针。空间线索沿用场景模型，不代表动物的听感。',
              'The tested span does not define hearing limits. The original scene is retained as context for a synthetic probe. Spatial cues use the shared scene model.')
          : t('各研究判据不同。物种示例只筛选 8 kHz 以下的场景线索，部分另加合成探针。共用场景空间模型，未重建动物的定位能力或听感。',
              'Criteria differ. Examples filter scene cues below 8 kHz and may add a synthetic probe. Shared spatial cues cannot reproduce animal localization or perception.'),
      ) +
      (['bat', 'beluga', 'dolphin'].includes(m) ? echo() : '') +
      '<div id="readout" class="readout"></div>' +
      '<details><summary>' +
      t('叠加频段与实测听阈', 'Overlay ranges and measured thresholds') +
      '</summary>' +
      species
        .map(
          ([id, name, lo, hi]) =>
            '<div class="spanbar"><span>' +
            bi(name) + (testSpanOnly(id) ? ' *' : '') +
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
          '横轴为对数频率。* 仅表示实验测试跨度。下图单列虎鲸 Yaka 水下 ABR 阈值（参考 1 μPa），不能与空气中的声压级（参考 20 μPa）或行为阈直接比较。',
          'Log frequency. * Tested span only. Yaka the killer whale’s underwater ABR thresholds (re 1 μPa) cannot be compared directly with airborne SPL (re 20 μPa) or behavioral thresholds.',
        ),
      ) +
      '<div class="plots">' +
      graph('orca', 'Szymanski et al. 1999 · AAD #30 · Yaka · ABR') +
      '</div></details>'
    );
  }
  if (m === 'raw' && ['life', 'loss', 'beyond'].includes(w.id)) {
    const index = p.slots.indexOf(w.model);
    return para(t('当前为原声，未应用下列模型。请选择模型后再调整参数。', 'Original is active. Choose the model below to edit its parameters.')) +
      (index < 0 ? modelList([w.model]) : action('lane:' + index, letter(index) + ' · ' + bi(models[w.model])));
  }
  if (m === 'age') {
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
          graph('agePlot', t('P25 虚线 · P50 实线 · P75 点线 · 加粗为所选分位数', 'P25 dashed · P50 solid · P75 dotted · selected line in bold'), ageChart) +
          para(
            t(
              '美国未经听力筛选的成人样本。每个频率取两耳较好的阈值，再按年龄组统计。P75 的阈值高于 P25，表示检测声音需要更高的听力级。两耳沿用同一组分频衰减，不能预测个人听力或随年龄的变化。',
              'Unscreened US adults. The better threshold at each frequency enters the group distribution. P75 needs a higher level for detection than P25. Both channels use the same attenuation curve. These data cannot predict individual hearing or its progression.',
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
  if (m === 'loss') {
    const choices = lang
      ? [
          'Attenuation only',
          'Slope 20–40 dB HL',
          'Slope 35–60 dB HL',
          'Slope 65–80 dB HL',
          'Steep high',
          'Low',
          'Flat',
          '4 kHz notch',
          'Left loss only',
          'Asymmetric',
        ]
      : [
          '仅衰减',
          '斜降 20–40 dB HL',
          '斜降 35–60 dB HL',
          '斜降 65–80 dB HL',
          '高频陡降',
          '低频损失',
          '平坦型',
          '4 kHz 切迹',
          '单侧 · 左耳',
          '不对称',
        ];
    return (
      para(t(
        '虚构气导听阈，仅供教学。dB HL 不是播放声压。单凭气导曲线或切迹无法判断听损类型或病因，临床评估还需结合病史、骨导和必要的掩蔽检查。',
        'Fictional air-conduction thresholds for teaching. dB HL does not set playback SPL. Air thresholds or a notch alone cannot establish type or cause. Clinical assessment also uses case history, bone conduction and masking when indicated.',
      )) +
      group(...choices.map((v, i) => action('preset:' + i, v))) +
      group(
        action('ear:0', t('编辑左耳 ×', 'Left ×'), editEar === 0),
        action('ear:1', t('编辑右耳 ○', 'Right ○'), editEar === 1),
        check('atten', t('衰减', 'Attenuation'), p.atten),
        check('recruit', t('重振近似', 'Recruitment'), p.recruit),
      ) +
      '<div class="plots">' +
      graph('audioPlot', t('右 ○ 左 × · 未掩蔽气导符号示意，拖动所选耳或用滑块', 'Right ○ Left × · unmasked air symbols for illustration. Drag or use sliders.'), lossChart) +
      params(
        ...hz.map((v, i) =>
          slider('hl' + i, v + ' Hz', p[editEar ? 'right' : 'left'][i], 'dB HL', [-10, 100, 5]),
        ),
      ) +
      '</div>' +
      params(b('smear', '频谱展宽', 'Spectral smearing'), b('blur', '包络平滑', 'Envelope smoothing', 'ms')) +
      para(
        t(
          '“仅衰减”简化示意传导衰减。重振近似依赖衰减。展宽和平滑对两耳同时生效，独立于听阈。展宽示意频率选择性下降。',
          'Attenuation alone illustrates a conductive component. Recruitment requires attenuation. Smearing and smoothing affect both ears independently of thresholds. Smearing illustrates reduced frequency selectivity.',
        ),
      )
    );
  }
  if (m === 'sonify')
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
          '所有源频率均为合成算例。振动和电磁变化是数据声化，不代表真空传声或野外录音。原声条件仅作环境参照。为便于听辨，部分脉冲间隔设有下限。',
          'All sources are synthetic. Vibration and EM changes are sonified data, not sound in vacuum or field recordings. Original provides environmental context. Some pulse intervals have a minimum for clarity.',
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
        b('snr', '源端信噪比设定', 'Requested source SNR', 'dB'),
        b('separation', '重排方位 · A 正前，B/C 左右各', 'Reposition A front, B/C either side', '°'),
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
          '选择 A、B 或 C。干扰含其余开启的语音和环境轨，源端信噪比不等于耳旁信噪比。语速调整同时改变音高。男女声按 FLEURS 标注，与图中人物无关。重复听同一句可能影响表现。',
          'Choose A, B or C. Interference includes active competing voices and ambience. Source SNR may differ from ear-level SNR. Speed changes pitch. F/M labels come from FLEURS, independent of the image. Repetition can affect performance.',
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
          slider('peaks', t('选峰上限', 'Maxima limit'), p.peaks, '', [1, p.channels, 1]),
          b('cut', '包络低通 · 每级标称', 'Envelope LP per stage', 'Hz'),
          b('base', '分析下沿', 'Analysis floor', 'Hz'),
          b('shift', '位置失配', 'Mismatch', t('半音', 'st')),
          b('spread', '邻道交互', 'Spread'),
          slider('dead', t('关闭通道 · 0 全开', 'Off channel · 0 none'), p.dead, '', [0, p.channels, 1]),
          ...(['get', 'gen'].includes(m) ? [b('width', '高斯宽度因子', 'Gaussian width', 'K')] : []),
        ) +
        para(
          t(
            '华南理工大学孟庆林等的 GET 用事件触发高斯包络音，此处为独立教学实现。GEN 改用带通噪声。双侧 CI 与噪声声码器共用相同处理，双模右耳改用六带压缩。仅演示声学线索，不能预测植入听感、言语成绩或用于调机。',
            'GET (Meng et al., SCUT) triggers Gaussian-enveloped tones. This teaching version uses bandpass noise for GEN. Bilateral CI uses the same processing as the noise vocoder. Bimodal replaces the right side with WDRC. These cues cannot predict CI perception, speech scores or guide programming.',
          ),
        )
      : para(
          t(
            '线性增益 +9 dB。六带压缩与降频采用固定参数，不做听力处方或真耳验证。骨导仅作带限示意，未模拟颅骨传递。指向性利用已知方位，降噪与远麦使用已知分轨，不能据此评估真实设备或验配效果。',
            'Linear gain +9 dB. WDRC and lowering use fixed settings without prescription or real-ear verification. Bone conduction is a bandwidth illustration only. Directionality uses known angles, suppression and remote mic use known stems. No device or fitting evaluation.',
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
      t('目标轨几何估计', 'target geometry')
    );
  }
  if (m === 'age')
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
