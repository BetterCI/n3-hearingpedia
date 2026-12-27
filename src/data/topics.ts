export const topicGroups = [
  {id:'perception', title:'听觉感知', short:'感知'},
  {id:'speech', title:'语音与语言', short:'语音'},
  {id:'technology', title:'听觉技术', short:'技术'},
  {id:'methods', title:'研究方法', short:'方法'},
] as const;

type Topic = {
  id:string;
  group:typeof topicGroups[number]['id'];
  title:string;
  question:string;
  note:string;
  steps:[slug:string, focus:string][];
  film:string;
  task:string;
  labs:[main:string, followUp:string];
  reflect:string;
  comparison?:string;
};

// IDs are public fragments used in bookmarks and search. The prompts describe
// what to look for in existing articles and simulations, not new measurements.
export const topics:Topic[] = [
  {
    id:'pitch-coding', group:'perception', title:'音高与周期性编码',
    question:'去掉最低的谐波，为什么还能听出原来的音高？',
    note:'先用同一组谐波比较频谱、波形与听感，再看人工耳蜗的编码策略怎样保留周期线索。',
    steps:[
      ['fundamental-frequency','看一段复合波每隔多久重复一次，找出对应的基频。'],
      ['pitch-perception','对照缺失基频的例子，比较最低谱线和听到的音高。'],
      ['temporal-fine-structure','放大波形，找出包络内部的快速振荡。'],
      ['amplitude-modulation','分清载波的频率和振幅起伏的速率。'],
      ['temporal-limits-encoder','看编码器怎样选择要保留的时间信息。'],
      ['f0-in-tfs','追踪基频线索怎样进入刺激序列。'],
    ],
    film:'pitch-perception', labs:['missing-fundamental','temporal-envelope'], comparison:'frequency-pitch',
    task:'先听完整的复合音，再关掉基频。分别记下声音的高低和音色有没有变。',
    reflect:'如果只保留偶次谐波，波形的重复周期会怎样变化？',
  },
  {
    id:'mandarin-perception', group:'speech', title:'普通话的声调与辅音',
    question:'同样是“马”，把音高曲线拉平后，你会听成哪个字？',
    note:'看《再听一遍》时，记下听过原句后多认出了哪些词。再把语境缩到单个音节，保持声母和韵母不变，只改声调轮廓，听听字义怎样变化。',
    steps:[
      ['mandarin-lexical-tone','比较“妈、麻、马、骂”的基频曲线，找出转折点。'],
      ['harmonicity','观察各次谐波怎样随基频一起移动。'],
      ['mandarin-consonants','选定一个声母，列出保持声母不变的四声音节。'],
      ['speech-intelligibility','比较单个音节和带上下文的句子各能提供哪些线索。'],
      ['confusion-matrix','把听到的声调和原声调交叉排列，找出常被混淆的一对。'],
    ],
    film:'speech-perception', labs:['mandarin-contour','virtual-mandarin-tones'],
    task:'选用同一个元音，先听有转折的轮廓，再把曲线调平。每次先记下听到的声调，再看设置。',
    reflect:'两组听者的总正确率一样，最常混淆的声调也会一样吗？',
  },
  {
    id:'sparse-speech', group:'technology', title:'声码器与稀疏语音',
    question:'只留下少数频带的强弱变化，一句话还能听懂多少？',
    note:'从一段声码器语音入手，比较按频带、按时间和按局部事件保留声音信息的做法。',
    steps:[
      ['vocoder','沿着分析、提取包络和重新合成三个环节追踪一句话。'],
      ['n-of-m-coding','对照可用的通道数和每一帧实际选中的通道数。'],
      ['channel-interaction','观察相邻通道的兴奋范围怎样重叠。'],
      ['get-vocoder','找出高斯包络音的中心频率、出现时间和持续长度。'],
      ['atomic-speech-model','看模型如何用一组局部声学事件描述语音。'],
      ['speech-reception-threshold','比较不同处理条件时，先核对阈值任务和计分单位。'],
    ],
    film:'vocoder', labs:['vocoder','programmable-vocoder'], comparison:'envelope-tfs',
    task:'先不听原句。依次试听 4、8、16 通道，每次补记新听出的词，最后再核对原句。',
    reflect:'怎样安排试听顺序，才能把通道数的影响和熟悉句子的影响分开？',
  },
  {
    id:'signal-detection', group:'methods', title:'信号检测与判断标准',
    question:'听到提示音就按键，按得更多就代表听得更准吗？',
    note:'把每次作答分成命中、漏报、虚警和正确拒绝，再比较听辨能力与作答倾向。',
    steps:[
      ['psychoacoustics','明确每一轮呈现了什么，听者需要回答什么。'],
      ['confusion-matrix','分别数出有信号和无信号时选择“有”的次数。'],
      ['signal-detection-theory','把命中率和虚警率放在一起，观察判断标准的影响。'],
      ['psychometric-function','改变刺激差异，再看表现怎样随条件变化。'],
    ],
    film:'signal-detection-theory', labs:['detection','roc'],
    task:'做两轮检测。一轮只在很确定时选“有”，另一轮拿不准也选“有”。对照两轮的命中和虚警。',
    reflect:'只知道命中率提高了，还需要哪项数据才能判断辨别能力有没有改善？',
  },
  {
    id:'frequency-analysis', group:'perception', title:'理解频率分析',
    question:'把噪声中间挖掉一段，藏在里面的提示音会更清楚吗？',
    note:'沿着耳蜗的位置组织找到频率选择性，再看研究者怎样用噪声掩蔽实验估计听觉滤波器。',
    steps:[
      ['cochlea','先找出耳蜗底部和顶部，追踪声音传入后的振动。'],
      ['tonotopy','对照频率与位置的关系，标出高频和低频区域。'],
      ['auditory-filter','比较不同带宽的滤波器各让多少噪声通过。'],
      ['masking','找到提示音和掩蔽声各自的频率范围。'],
      ['frequency-resolution','区分比较两个纯音的高低和从噪声中找出一个音。'],
    ],
    film:'auditory-filter', labs:['auditory-filter','frequency-jnd'],
    task:'保持目标频率不变，逐渐加宽噪声的凹口。观察通过滤波器的噪声变化，再试听。',
    reflect:'如果改成先后播放两个纯音，让听者选出较高的一声，测的还是同一个问题吗？',
  },
  {
    id:'speech-in-noise', group:'speech', title:'噪声中的言语理解',
    question:'背景声变小了，为什么有些字反而更难听清？',
    note:'用同一句话比较处理前后的听感，再把噪声大小、词语辨认和听觉努力分别记录。',
    steps:[
      ['masking','定位背景声与目标语音重叠的时间和频带。'],
      ['speech-redundancy','看看缺少部分声音时，听者还能调用哪些上下文线索。'],
      ['speech-enhancement-and-noise-reduction','追踪处理过程中被压低的是噪声还是语音。'],
      ['speech-intelligibility','选定要计分的关键词，核对听写结果。'],
      ['objective-speech-evaluation','比较客观指标与听者答案各能回答什么问题。'],
      ['listening-effort','在正确率相近时，进一步记录听懂所花的力气。'],
    ],
    film:'speech-enhancement-and-noise-reduction', labs:['denoise','quality'],
    task:'固定噪声，分别听原始混合声和两种降噪结果。先写下听到的词，再给背景安静程度排序。',
    reflect:'最安静的版本和听对词最多的版本相同吗？该怎样呈现这两组结果？',
  },
  {
    id:'hearing-aid-outcomes', group:'technology', title:'助听器与日常获益',
    question:'测量曲线接近目标后，怎样了解使用者在餐桌旁的体验？',
    note:'把设备输出、言语任务和使用者自述放在一起，看看三类证据分别回答什么问题。',
    steps:[
      ['hearing-aid','追踪传声器、信号处理和接收器之间的声音路径。'],
      ['hearing-aid-prescription','辨认目标曲线的输入声级和频率坐标。'],
      ['real-ear-measurement','对照目标与测量曲线，观察不同声级下的偏差。'],
      ['audibility-and-aided-audibility','分清语音进入可听范围与实际听懂词语这两项结果。'],
      ['hearing-and-hearing-aid-self-report','把日常交流目标写成一个具体场景。'],
      ['hearing-aid-benefit-and-outcomes','核对测量、行为表现和使用者反馈是否指向同一目标。'],
    ],
    film:'hearing-aid-benefit-and-outcomes', labs:['virtual-real-ear','virtual-hearing-aid'], comparison:'hearing-aid-implant',
    task:'在虚拟真耳测量室里选择一个频带，比较三种输入声级下的模拟响应与目标曲线。',
    reflect:'如果要知道一家人聚餐时有没有改善，还会向使用者追问什么？',
  },
  {
    id:'attention-decoding', group:'methods', title:'脑电与听觉注意',
    question:'两个人同时说话，怎样从脑电记录中判断听者在听谁？',
    note:'从选择性注意的行为任务出发，追踪语音包络和模拟脑电的时间关系，再设计一次独立检验。',
    steps:[
      ['auditory-attention','分清听者收到的指令和实际完成的任务。'],
      ['temporal-envelope','从两个说话者的声音中分别提取随时间变化的线索。'],
      ['electroencephalography','标出记录中的时间轴、通道与干扰来源。'],
      ['neural-speech-tracking','比较语音线索与神经响应之间的延迟。'],
      ['auditory-attention-decoding','检查训练片段和测试片段有没有重叠。'],
    ],
    film:'auditory-attention-decoding', labs:['eeg-tracking','virtual-attention-memory'],
    task:'在模拟数据中固定响应延迟，逐步增加噪声。记录相关峰的位置与设定延迟相差多少。',
    reflect:'如果只有一个说话者的相关曲线，怎样检验听者是否更注意另一位说话者？',
  },
  {
    id:'binaural-hearing', group:'perception', title:'双耳信息利用',
    question:'为什么只改变一侧耳机里的声音，就可能听见雨声中的提示音？',
    note:'先听声音偏向哪一侧，再比较双耳同时接收不同线索时，定位和检测任务各有什么变化。',
    steps:[
      ['interaural-time-difference','找出声音先到哪只耳朵，核对延迟的正负约定。'],
      ['binaural-integration','观察两耳各收到一部分信息时，听者能否拼出完整语音。'],
      ['channel-interaction','在人工耳蜗示例中，检查同一侧相邻通道的重叠。'],
      ['binaural-intelligibility-level-difference','对照不同双耳条件下的言语接收阈。'],
    ],
    film:'binaural-unmasking', labs:['bmld','spatial-hearing'],
    task:'戴立体声耳机，在舒适的低音量下保持噪声不变，只切换一耳提示音的相位。哪次更容易听到？',
    reflect:'判断声音来自哪一边和判断有没有提示音，需要记录的答案有什么不同？',
  },
  {
    id:'mandarin-basics', group:'speech', title:'普通话辅音的语音学基础',
    question:'读“八”和“趴”时，嘴唇松开后发生了什么？',
    note:'先用《看得见的鸟鸣》学会沿语谱图的横轴读时间。再打开下方的实时语谱图，读“八”和“趴”，比较从双唇放开到声带开始振动的间隔。',
    steps:[
      ['mandarin-consonants','先区分辅音和声母，再找出拼音 b、p 对应的音标。'],
      ['consonant-place-of-articulation','找出发音时形成阻碍的部位。'],
      ['consonant-manner-of-articulation','留意气流受阻和释放的过程。'],
      ['aspiration','比较释放到声带开始振动之间的时长。'],
      ['voicing','对照声带振动与送气这两条线索。'],
    ],
    film:'spectrogram', labs:['vot','spectrogram'],
    task:'保持元音不变，把送气段从短调到长。边听边对照起声时间，记下听感开始变化的位置。',
    reflect:'要让别人复现这次比较，除了起声时间，还需要报告哪些发音条件？',
  },
  {
    id:'ci-coding', group:'technology', title:'人工耳蜗与通道选择',
    question:'八个频带里只能选三个，哪些声音信息会被留下？',
    note:'跟踪一帧语音从频带分析到电极刺激的过程，再观察空间上的相互作用。',
    steps:[
      ['cochlear-implant','沿着声音处理器、编码器到电极阵列找到信号的去向。'],
      ['cochlear-implant-coding-strategies','对照每轮使用全部通道和只使用部分通道的刺激图。'],
      ['n-of-m-coding','选一帧，按包络强弱找出入选的频带。'],
      ['channel-interaction','比较不同电极间距下兴奋范围的重叠。'],
      ['cochlear-implant-sound-perception','区分模拟语音中的线索和使用者描述的听感。'],
    ],
    film:'cochlear-implant-coding-strategies', labs:['ci-coding','spread'], comparison:'hearing-aid-implant',
    task:'对同一段语音切换 CIS 和 ACE，在相同时间点对照刺激图，数一数哪些通道被选中。',
    reflect:'选出的电极数量和听者能分辨的独立线索数量，能直接画等号吗？',
  },
  {
    id:'remote-screening', group:'methods', title:'可校准的远程听力筛查',
    question:'同一个人在两台设备上得到不同结果，应该先核对什么？',
    note:'从测量条件、参考零点和任务规则三个方面，整理一份能让他人复核的筛查记录。',
    steps:[
      ['pure-tone-audiometry','看懂听力图的频率、声级单位和反应符号。'],
      ['audiometric-calibration','检查设备、耳机与参考零点之间的对应关系。'],
      ['speech-reception-threshold','核对语音材料、背景噪声以及达到阈值的判定规则。'],
      ['zodiac-in-noise','以生肖噪声测试为例，梳理远程测试中需要记录的条件。'],
    ],
    film:'pure-tone-audiometry', labs:['virtual-audiometry','reliability'], comparison:'air-bone',
    task:'在虚拟测听室中查看同一模拟案例的气导和骨导记录。再用重测模型观察整体偏移对两次结果的影响。',
    reflect:'两次结果的高低排序相同，是否足以说明两台设备测得的数值一致？',
  },
];
