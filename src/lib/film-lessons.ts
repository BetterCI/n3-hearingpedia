import type {FilmPick} from './film-card';
import { filmAnchor, filmCatalog, filmSeconds } from '../data/film-catalog';
import { labCatalog } from '../data/lab-catalog';
import { url } from './paths';
import { comparisonFor } from './studio/listening-presets';

// A listening prompt is always available, including for films without a matching simulation.
const activities: Record<string, {lab?: string; task: string}> = {
  'auditory-scene-analysis': { lab: 'auditory-streaming', task: '先让高低音慢速交替，再加快速度。你从什么时候开始听到两条声流？' },
  'auditory-attention': { lab: 'cocktail', task: '保持信噪比不变，改变两个声源的相对位置。哪种设置更容易跟住目标说话人？' },
  'masking': { lab: 'masking-time', task: '把目标音从噪声中移到噪声结束之后，记录判断如何改变。' },
  'listening-effort': { lab: 'cocktail', task: '分别记录听对的关键词数和主观费力程度。两者总是一起变化吗？' },
  'spatial-hearing': { lab: 'spatial-hearing', task: '先只改到达时间差，再加入相反方向的声级差。你觉得声音移到了哪一边？' },
  'room-acoustics': { lab: 'room', task: '固定房间大小，只调混响时间。哪两个词之间的停顿最先听不清？' },
  'speech-intelligibility': { lab: 'speech-bands', task: '分别关闭低、中、高频带。记录同一句话里哪些声音最难辨认。' },
  'auditory-illusion': { lab: 'continuity', task: '交替播放静默中断、噪声填补和连续音。指出哪一段在物理上没有目标音。' },
  'timbre-perception': { lab: 'timbre', task: '先听 A、B，比较加入高次谐波后的音色。再听 B、C，只比较声音起头的快慢。' },
  'pitch-perception': { lab: 'missing-fundamental', task: '依次切换片中的 A、B、C 三种组合。试听后再看频谱，比较最低谱线、重复周期和听到的音高。' },
  'music-perception': { task: '回看片段，标出旋律听起来相同而音色有变化的时刻。你靠什么认出了这段旋律？' },
  'comparative-hearing': { lab: 'echolocation', task: '调整反射面距离，先猜回声会延迟多久，再对照模型读数。' },
  'otoacoustic-emissions': { lab: 'virtual-oae', task: '进入 DPOAE 频点，比较不同频点的信号与噪声底。用一句话说明图上比较的是哪两个量。' },
  'auditory-brainstem-response': { lab: 'abr', task: '增加叠加次数，再把目标波形幅度设为零。比较两幅图上看似有规律的峰。' },
  'shepard-scale': { lab: 'shepard', task: '尝试指出循环从哪里重新开始，再对照图中的频率轨迹。' },
  'speech-perception': { lab: 'local-reversal', task: '试着延长局部反转的时间窗。先听原句再听反转版本，理解有变化吗？' },
  'pure-and-complex-tones': { lab: 'beats', task: '先猜两音相差 4 Hz 时每秒有几次起伏，再试听并计数。' },
  'albert-bregman': { lab: 'auditory-streaming', task: '保持高低音的频差，改变速度。再用同一速度分别追踪高音和低音。' },
  'basilar-membrane': { lab: 'basilar-membrane', task: '切换两个频率，先预测振动峰值的位置，再冻结画面对照。' },
  'inner-hair-cell': { lab: 'transduction', task: '向相反方向移动相同距离，比较通道开放概率的变化幅度。' },
  'tinnitus': { task: '用片中场景辨认环境声变化和人物主观描述。哪些信息只能由当事人描述？' },
  'vocoder': { lab: 'vocoder', task: '在听到清晰原句前，记录 4、8、16 通道各能辨认的词。原句揭晓后再听，哪些词变得容易辨认？' },
  'cochlear-implant': { lab: 'virtual-ci', task: '在同一段语音上只改通道选择，观察刺激图中哪些位置发生变化。' },
  'auditory-plasticity': { task: '安排一条练过的句子和一条新句子，分别记录识别表现，讨论如何检验学习迁移。' },
  'hearing-aid': { lab: 'virtual-hearing-aid', task: '对同一段语音只改一项压缩参数，听 A/B 差异并对照输入输出曲线。' },
  'air-and-bone-conduction': { task: '用一段自己的录音描述说话和回听时的差异，再读气导与骨导的示意图。保留不录音的选项。' },
  'spectrogram': { lab: 'spectrogram', task: '试着发一个从低到高的元音，观察语谱图上哪几条线在一起上滑。' },
  'speech-audiometry': { lab: 'speech-bands', task: '用频带删减演示听到声音与认出词语的差别。你还能认出几个词？' },
  'cochlear-implant-programming-and-mapping': { lab: 'electric-range', task: '固定包络，更换教学映射并观察输出范围。这个模型没有包含哪些个体信息？' },
  'auditory-attention-decoding': { lab: 'eeg-tracking', task: '改变模拟噪声，观察相关峰位置。追问要判断正在注意哪段语音，还需比较哪些候选信号？' },
  'stream-bounce': { task: '分别回看第 6、13 和 46 秒的两点运动。哪一遍更像发生了碰撞？再静音看一次，比较自己的判断。' },
  'sound-and-texture': { lab: 'timbre', task: '先听第 38 秒的两声脆响。再到音色实验里，保持基频和起音不变，调整高频成分，听听声音的明暗怎么变。' },
  'air-column-resonance': { lab: 'spectrogram', task: '看第 56 秒开始的频谱，找出随水面上升的亮线。再用自己的声音从低音滑到高音，观察语谱图里的曲线。' },
  'doppler-effect': { task: '从第 23 秒和第 30 秒各听一次汽笛。哪一次音高在变？回看慢镜头，比较车头前方和车尾后方的波峰间距。' },
  'active-noise-cancellation': { task: '保持音量不变，对比第 47 秒和第 56 秒的低音。把反向声波稍微推迟后，两条波形相加还会得到一条水平线吗？' },
  'precedence-effect': { lab: 'precedence', task: '从第 18 秒听两次快门。再到实验里逐渐拉长反射声的延迟，哪一次开始听出两声？' },
  'auditory-distance': { lab: 'distance', task: '从第 18 秒比较两段脚步声。到实验里改变距离，再切换总电平补偿，听听远近感还在不在。' },
  'gap-detection': { lab: 'gap', task: '从第 20 秒听三段雨声，先记下自己的选择。再到间隙检测实验，试着找出噪声里更短的停顿。' },
  'binaural-unmasking': { lab: 'bmld', task: '戴上立体声耳机，从第 18 秒开始对比。做实验时保持舒适音量，只切换一侧提示音的相位，哪次更容易听见？' },
  'microphone-array': { lab: 'beam', task: '对比第 15 秒和第 58 秒的那句话。再把阵列指向从正前方移向侧面，观察哪个方向的声音会变弱。' },
  'pure-tone-audiometry': { lab: 'virtual-audiometry', task: '暂停在第 54 秒，读出红圈对应的频率和听力级。再到虚拟测听室里记录一次听阈，看看新点落在哪里。' },
  'hearing-loss': { lab: 'virtual-cases', task: '从第 46 秒看骨导标记加上后的两张图。哪张图里两排标记分得更开？再选一个虚拟病例，对比同一频率上的气导和骨导。' },
  'auditory-filter': { lab: 'auditory-filter', task: '先听第 19 秒和第 23 秒的两段噪声，再看目标音附近的频谱。进入实验后改变凹口宽度，看看还有多少噪声通过这个听觉通道。' },
  'cochlear-implant-coding-strategies': { lab: 'ci-coding', task: '暂停在第 36 秒，自己挑出最强的三个频带。再看第 56 秒的慢放，对比实验中 CIS 与 ACE 的电极刺激图。' },
  'channel-interaction': { lab: 'spread', task: '从第 53 秒看两条曲线的重叠区域。进入实验后保持扩散宽度不变，增加电极间距，看看重叠部分怎样变化。' },
  'frequency-resolution': { lab: 'frequency-jnd', task: '从第 15 秒听三轮提示音，每轮选出较高的一声。再做两声比较的实验，留意频率差缩小时哪一轮开始难以判断。' },
  'signal-detection-theory': { lab: 'detection', task: '从第 17 秒开始，记下听见提示音的号码。再到实验里试试，不太确定时也选“有”，命中和虚警各会怎样变？' },
  'speech-redundancy': { lab: 'restoration', task: '从第 11 秒听三遍广播，留意 passengers 这个词在哪里断开。再在实验里切换静默和噪声填充，比较两种缺口。' },
  'speech-enhancement-and-noise-reduction': { lab: 'denoise', task: '从第 15 秒听三个版本，分别记下站台号和背景最安静的一版。再到实验里固定噪声，比较降噪前后哪些字音发生了变化。' },
  'hearing-aid-benefit-and-outcomes': { lab: 'virtual-real-ear', task: '从第 35 秒看耳道里的测量曲线，再听外婆说出她的目标。到虚拟真耳测量室看看，曲线可以验证什么？哪些变化还需要问外婆？' },
  'adaptive-psychophysical-measurement': { lab: 'staircase', task: '先听第 24 秒起的六轮鸟鸣，记下两声靠近或拉开的时刻。去阶梯模拟里换一条规则，看台阶怎么走。' },
  'amplitude-modulation': { lab: 'am-detection', task: '听第 18 秒和第 22 秒的两个声音，再去调制检测实验，试着从音高不变的声音中找出强弱起伏。' },
  'sound-pressure-level': { task: '保持音量不变，从第 16 秒比较三组水声。如果换一个测量位置，每个喷头还都能单独测到 60 分贝吗？' },
  'nonlinearity-and-distortion': { task: '回到第 65 秒，比较电平匹配的 A 和 B。哪一声有毛刺？再看波形，试着区分录音时的输入增益和回放时的音量。' },
  'wide-dynamic-range-compression': { lab: 'compression', task: '从第 57 秒比较两种恢复速度。再到实验里改变释放时间，留意第二声鸟鸣到来时的增益。' },
  'interaural-time-difference': { lab: 'spatial-hearing', task: '戴立体声耳机，从第 10 秒核对左右。再去实验里把两边的声级调成一样，换一换先到的是哪只耳朵。' },
  'interaural-level-difference': { lab: 'spatial-hearing', task: '先听第 16 秒的三次沙筒声。实验中保持两耳同时开始，只改变声级差，比较声音偏向哪边。' },
  'active-auditory-sensing': { lab: 'hrtf', task: '从第 36 秒听甲和乙，观察俯视图里的鼻尖和浮标。再去虚拟声源实验里，对比不同方向的声音。' },
  'coherence-and-correlation': { task: '戴立体声耳机，从第 12 秒听两阵海浪。先画出各自听起来有多宽，再对照左右波形和散点图。' },
  'binaural-integration': { task: '分别记下第 14 秒、第 21 秒和第 32 秒听清的词。等到完整广播响起再核对，你是在哪一次确定答案的？' },
  'temporal-envelope': { lab: 'temporal-envelope', task: '第 36 秒起，沿着轮廓找出两声铃最响的位置。再到实验里保持载波频率不变，改变调制深度，听一听强弱起伏有什么变化。' },
  'spectrum-and-power-spectral-density': { task: '从第 26 秒听房间、海螺和空杯三段声音。再看第 64 秒的谱图，哪条曲线的峰更靠右？' },
  'harmonicity': { task: '第 23 秒先单听一个分音，再听它回到汽笛里。第 56 秒起看第四条谱线，它从哪里移到了哪里？你听到了一丝口哨声，还是觉得汽笛的音色变了？' },
  'digital-signal-processing': { lab: 'fft', task: '比较第 33 秒与第 42 秒的两组声音。再到实验里切换“单音”和“混叠”，看看在 8 kHz 采样时，两次的谱峰分别落在哪里。' },
  'confusion-matrix': { lab: 'confusion', task: '从第 13 秒开始，按顺序记下三次猜测。再到实验里，把一个非对角格的计数减一，另一个加一。总正确率和混淆的位置分别怎样变化？' },
};

// The film title may be a question rather than the term used to find it.
const filmKeywords:Record<string,string[]>={
  'stream-bounce':['流动碰撞错觉','视听整合','碰撞错觉'],
  'sound-and-texture':['薯片','酥脆感','声音与口感'],
  'air-column-resonance':['空气柱','空气柱共振','气柱共鸣','倒水'],
  'doppler-effect':['多普勒效应','多普勒频移','汽笛'],
  'active-noise-cancellation':['主动降噪','主动噪声控制','ANC','降噪耳机'],
  'precedence-effect':['优先效应','回声','快门','五山','precedence effect'],
  'auditory-distance':['听觉距离','声源距离','直达声','混响','脚步','DRR'],
  'gap-detection':['间隙检测','时间分辨力','雨声','gap detection'],
  'binaural-unmasking':['双耳去掩蔽','双耳掩蔽级差','BMLD','反相','提示音'],
  'microphone-array':['麦克风阵列','波束形成','beamforming','合影'],
  'pure-tone-audiometry':['纯音测听','听力图','听阈','dB HL','李娟娟'],
  'hearing-loss':['听力损失','听力图','气骨导差','骨振子','李娟娟'],
  'auditory-filter':['听觉滤波器','凹口噪声','频率选择性','掩蔽','鸟鸣'],
  'cochlear-implant-coding-strategies':['人工耳蜗','编码策略','八选三','ACE','CIS','魏朝刚'],
  'channel-interaction':['人工耳蜗','通道相互作用','电极','电流扩散','魏朝刚'],
  'frequency-resolution':['频率分辨率','频率差别阈','音高辨别','外婆的那张车票'],
  'signal-detection-theory':['信号检测论','命中','漏报','虚警','反应标准','外婆的那张车票'],
  'speech-redundancy':['语音冗余性','音位恢复','音素恢复','passengers','外婆的那张车票'],
  'speech-enhancement-and-noise-reduction':['语音增强','降噪','言语可懂度','站台号','外婆的那张车票'],
  'hearing-aid-benefit-and-outcomes':['助听器获益与效果评估','真耳测量','复诊','陈雪清','外婆的那张车票'],
  'adaptive-psychophysical-measurement':['自适应阶梯法','心理物理测量','黄鸟','红鸟','声音游乐园'],
  'amplitude-modulation':['幅度调制','频率调制','调幅','调频','气球','声音游乐园'],
  'sound-pressure-level':['声压级','分贝叠加','均方声压','喷泉','声音游乐园'],
  'nonlinearity-and-distortion':['数字削顶','非线性与失真','输入增益','破音','声音游乐园'],
  'wide-dynamic-range-compression':['宽动态范围压缩','WDRC','释放时间','增益恢复','陈雪清','外婆','声音游乐园'],
  'interaural-time-difference':['双耳时间差','ITD','半毫秒','船笛','海边听音记'],
  'interaural-level-difference':['双耳强度差','双耳声级差','ILD','头部声影','沙筒','海边听音记'],
  'active-auditory-sensing':['听觉主动感知','转头定位','前后混淆','浮标','海边听音记'],
  'coherence-and-correlation':['相干与相关','耳间相关','相关系数','声源宽度','海浪','海边听音记'],
  'binaural-integration':['双耳整合','交替语音','跨耳整合','码头广播','外婆','海边听音记'],
  'temporal-envelope':['时域包络','船铃','倒放','起音','衰减','绿星号','海岛声音邮局'],
  'spectrum-and-power-spectral-density':['功率谱密度','频谱','海螺','空杯','共鸣','PSD','海岛声音邮局'],
  'harmonicity':['谐波性','谐波','分音','失谐','口哨','汽笛','海岛声音邮局'],
  'digital-signal-processing':['采样混叠','数字信号处理','采样率','风车','混叠','DSP','海岛声音邮局'],
  'confusion-matrix':['混淆矩阵','正确率','听辨','答题卡','外婆','外孙女','海岛声音邮局'],
};

export const lessons = filmCatalog.map(film => {
  const activity = activities[film.slug];
  if (!activity) throw new Error('Missing film activity: ' + film.slug);
  const lab = labCatalog.find(l => l.id === activity.lab);
  if (activity.lab && !lab) throw new Error('Missing lab: ' + activity.lab);
  const article = url('concepts/' + film.concept);
  const labUrl = lab && url('lab/' + lab.id) + '?film=' + film.slug + (lab.id === 'virtual-oae' ? '#dp' : '');
  const section = (lab && comparisonFor(lab.id)?.section) ?? 'explanation';
  return { ...film, keywords:filmKeywords[film.slug]||[], observe: article + '#observe-' + film.slug, task: activity.task, lab, labUrl, section, watch: article + '#' + filmAnchor(film), read: article + '#' + section };
});
export type Lesson = typeof lessons[number];
export function toFilmPick(item:Lesson,topic:string):FilmPick{
  return {slug:item.slug,episode:item.episode,title:item.title,topic,
    seconds:filmSeconds(item.slug),watch:item.watch,practice:item.labUrl||item.observe,
    lab:item.lab?.title};
}
export function lessonFor(slug: string) {
  const item = lessons.find(f => f.slug === slug);
  if (!item) throw new Error('Unknown short film: ' + slug);
  return item;
}
