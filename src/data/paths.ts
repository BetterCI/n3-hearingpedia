export const introductoryPaths = [
  {
    id: 'intro-sound-hearing', title: '声音如何变成听觉', english: 'From sound to hearing',
    description: '沿着声音、耳蜗、神经通路和语音识别，建立一幅听觉过程的全景。',
    goal: '能说明物理声音、神经响应与听觉感知之间的联系和区别。',
    prerequisite: '无需先修；先读各词条导言，再读本步指定章节。',
    steps: [
      { slug: 'sound-waves-and-propagation', goal: '说明声音传播时，压力和介质运动如何变化。', sections: ['声音怎样在介质中传递', '频率、周期、波长与声速'] },
      { slug: 'cochlea', goal: '理解耳蜗怎样分析声音并产生神经输入。', sections: ['耳蜗力学与频率分析', '毛细胞的机械电转导'] },
      { slug: 'auditory-pathway', goal: '认识听觉通路中的分支、双侧联系与下行调节。', sections: ['整体组织：主干、分支与双侧联系', '下行调节：改变响应，也参与学习'] },
      { slug: 'speech-perception', goal: '区分声音中的声学线索与听者识别的语音类别。', sections: ['研究对象与解释层次', '声学线索怎样支持识别'] },
    ],
    optional: ['tonotopy', 'phase-locking', 'auditory-scene-analysis'], furtherPath: 'mechanisms',
  },
  {
    id: 'intro-cochlear-implant', title: '理解人工耳蜗', english: 'Understanding cochlear implants',
    description: '从听力损失进入人工耳蜗系统，理解声音编码与电极之间的相互作用。',
    goal: '能解释人工耳蜗的基本流程，以及声音编码为何不能保证恢复全部听觉能力。',
    prerequisite: '建议先了解耳蜗；重点读系统流程与概念，策略目录和模型按需深入。',
    steps: [
      { slug: 'hearing-loss', goal: '区分损伤类型、听阈与阈上听觉能力。', sections: ['类型、病因与病程', '阈上听觉为何重要'] },
      { slug: 'cochlear-implant', goal: '说清外部处理器、植入部件与个体映射的作用。', sections: ['定义与系统组成', '声音编码与个体映射'] },
      { slug: 'cochlear-implant-coding-strategies', goal: '理解编码策略解决什么问题，以及怎样评价策略。', sections: ['定义与知识体系', '策略评价与分析示例'] },
      { slug: 'channel-interaction', goal: '理解名义通道数量与有效独立信息之间的区别。', sections: ['定义与分类', '从电场到有效信息的不同层次'] },
    ],
    optional: ['cochlea', 'cochlear-implant-sound-perception', 'vocoder'], furtherPath: 'technology',
  },
  {
    id: 'intro-hearing-assessment', title: '读懂听力测量', english: 'Reading hearing measurements',
    description: '从评估任务出发，区分纯音、言语测试与校准分别回答的问题。',
    goal: '能读出测量对象、条件与解释边界，理解不同测试为什么需要交叉验证。',
    prerequisite: '无需临床先修；先关注测试任务和单位，具体操作与标准细节按需深入。',
    steps: [
      { slug: 'audiology', goal: '区分筛查、诊断、功能评估和干预评价。', sections: ['学科范围与评估层次', '交叉验证：处理一致与不一致'] },
      { slug: 'pure-tone-audiometry', goal: '理解听阈、听力级与听力图的解释边界。', sections: ['测量对象与基本概念', '听力图判读与解释边界'] },
      { slug: 'speech-audiometry', goal: '区分言语阈值、正确率和噪声中的测试任务。', sections: ['先分清任务与输出指标', '为什么听力图不能替代言语测试'] },
      { slug: 'audiometric-calibration', goal: '理解校准如何把数字幅度连接到实际声学输出。', sections: ['为什么听力测量需要校准', '声压级、听力级与数字幅度'] },
    ],
    optional: ['hearing-loss', 'speech-reception-threshold', 'auditory-brainstem-response'], furtherPath: 'measurement',
  },
];

export const learningPaths = [
  { id:'artificial-hearing',title:'人工听觉：从植入假体到生物修复与机器听觉',english:'Artificial hearing across interfaces',description:'从总论区分神经假体、声学助听、生物修复与机器任务，再连接评价方法。',slugs:['artificial-hearing','cochlear-implant','hearing-aid','gene-therapy-for-hearing-loss','auditory-computational-models','machine-learning','speech-intelligibility'] },
  {id:'air-bone-conduction',title:'从传声路径理解气骨导测量',english:'Air and bone conduction',description:'从外中耳力学进入骨导机制、校准、气骨导差与跨耳掩蔽。',slugs:['outer-middle-ear-transmission','air-and-bone-conduction','audiometric-calibration','pure-tone-audiometry','hearing-loss','acoustic-immittance-tympanometry']},
  {id:'coherence-correlation',title:'从相关走向频域相干',english:'Correlation and coherence',description:'从随机过程和互谱理解时延、线性联系与听觉应用中的解释边界。',slugs:['stochastic-processes','spectrum-and-power-spectral-density','coherence-and-correlation','binaural-hearing','neural-speech-tracking']},
  {id:'nonlinearity',title:'从线性系统理解非线性与失真',english:'Nonlinearity and distortion',description:'从输入输出与频谱进入压缩、谐波、互调和测量。',slugs:['signals-and-systems','nonlinearity-and-distortion','wide-dynamic-range-compression','cochlea']},
  {id:'auditory-attention-decoding',title:'听觉注意力解码：从神经跟踪到可信预测',english:'Auditory attention decoding',description:'理解注意和脑电，建立特征匹配，再核查独立验证与听觉设备中的控制效果。',slugs:['auditory-attention','electroencephalography','neural-speech-tracking','auditory-attention-decoding','speech-enhancement-and-noise-reduction','hearing-aid']},
  {id:'auditory-sensitive-periods',title:'听觉敏感期：从早期经验到功能随访',english:'Auditory development and sensitive periods',description:'先了解发育与可塑性，再区分窗口证据、输入恢复和儿童的实际功能。',slugs:['auditory-development','auditory-plasticity','auditory-development-and-sensitive-periods','cochlear-implant','cochlear-implant-programming-and-mapping','speech-audiometry']},
  {id:'ci-programming',title:'人工耳蜗调机：从参数到功能验证',english:'Cochlear implant programming and validation',description:'理解系统与编码，分清上下限、客观和行为证据，再用听觉表现验证个人MAP。',slugs:['cochlear-implant','cochlear-implant-coding-strategies','dynamic-range','cochlear-implant-programming-and-mapping','cochlear-implant-sound-perception','speech-audiometry']},
  { id:'mandarin-vowels', title:'普通话元音与韵母：从拼写到动态声学', english:'Mandarin vowels and finals', description:'区分元音与韵母，恢复拼音分析形式，再理解共振峰轨迹、声调和听者识别。', slugs:['phonetics','mandarin-consonants','mandarin-vowels-and-finals','formant','spectrogram','mandarin-lexical-tone','speech-perception'] },
  { id: "adaptive-measurement", title: "从反应曲线到自适应听觉测量", english: "Adaptive auditory measurement", description: "定义任务、目标概率与刺激坐标，再理解选点、停止、估计和误差验证。", slugs: ["psychoacoustics", "signal-detection-theory", "psychometric-function", "adaptive-psychophysical-measurement", "speech-reception-threshold", "temporal-resolution"] },
  { id:'gene-therapy',title:'从分子病因理解听觉修复与疗效评价',english:'Gene therapy and hearing outcomes',description:'从听力损失与内毛细胞突触进入基因治疗，再分别评价神经响应、行为听阈和言语功能。',slugs:['hearing-loss','inner-hair-cell','gene-therapy-for-hearing-loss','auditory-brainstem-response','pure-tone-audiometry','speech-intelligibility'] },

  { id:'acoustic-equations',title:'从声传播到时域与频域声学建模',english:'Wave equations and acoustic modelling',description:'从压力与质点运动进入守恒推导、初始条件和边界，再连接单频声场、模态、房间与器件。',slugs:['sound-waves-and-propagation','wave-equation','helmholtz-equation','room-acoustics','electroacoustic-transducer'] },
  { id:'microphone',title:'从声学接收到可解释的听觉实验输入',english:'Microphones and auditory measurements',description:'从换能原理进入声路、指向性与噪声，再用频谱、动态范围和校准连接录音、声学测量及言语评价。',slugs:['electroacoustic-transducer','microphone','spectrum-and-power-spectral-density','dynamic-range','audiometric-calibration','speech-intelligibility'] },
  { id:'electroacoustic-transducer',title:'从物理端口理解电声器件与听觉应用',english:'Electroacoustic transducers',description:'从声波和边界进入换能机制、阻抗及负载，再通过动态范围与校准理解实验刺激、助听器和实际言语评价。',slugs:['sound-waves-and-propagation','electroacoustic-transducer','dynamic-range','audiometric-calibration','pure-tone-audiometry','hearing-aid','speech-intelligibility'] },
  { id:'comparative-hearing',title:'从动物听觉理解人类机制与应用',english:'Comparative hearing & human applications',description:'从传播与双耳时间线索进入跨物种比较，再阅读空间学习、感受细胞修复与仿生助听器的证据边界。',slugs:['sound-waves-and-propagation','interaural-time-difference','active-auditory-sensing','comparative-hearing','auditory-plasticity','inner-hair-cell','outer-hair-cell','hearing-aid'] },
  { id:'mandarin-consonants',title:'普通话辅音的语音学基础',english:'Mandarin consonant phonetics',description:'从语音学总览、辅音系统和国际音标进入发音部位与方式，再分别理解送气和清浊。',slugs:['phonetics','speech-perception','mandarin-consonants','consonant-place-of-articulation','consonant-manner-of-articulation','aspiration','voicing'] },
  { id:'sound', title:'声音的物理量与时域表征', english:'Sound & representation', description:'从声波传播进入基频、谐波、共振峰、动态范围与时域表征，理解相同声音的不同表示。', slugs:['sound-waves-and-propagation','sound-pressure-level','pure-and-complex-tones','spectrum-and-power-spectral-density','phase-and-group-delay','minimum-phase-system','cepstrum','fundamental-frequency','harmonicity','formant','spectrogram','amplitude-modulation','temporal-envelope','temporal-fine-structure','dynamic-range','room-acoustics'] },
  { id:'mechanisms',title:'听觉结构、频率分析与感知',english:'Mechanisms & perception',description:'从耳蜗和主动机制进入频率分辨、音高、音色、音乐与言语知觉，再理解注意、努力与经验相关变化。',slugs:['outer-middle-ear-transmission','cochlea','basilar-membrane','outer-hair-cell','inner-hair-cell','auditory-nerve','phase-locking','auditory-pathway','auditory-cortex','tonotopy','auditory-filter','auditory-computational-models','spectrotemporal-receptive-field','carfac-cochlear-model','carney-brainstem-modulation-model','frequency-resolution','temporal-resolution','masking','loudness','auditory-scene-analysis','auditory-illusion','pitch-perception','timbre-perception','music-perception','speech-perception','speech-intelligibility','speech-redundancy','mandarin-lexical-tone','auditory-attention','listening-effort','auditory-plasticity','auditory-development','auditory-aging'] },
  { id:'binaural',title:'空间线索与双耳信息利用',english:'Spatial & binaural hearing',description:'从空间任务进入时间关系，区分整合现象和特定双耳阈值指标。',slugs:['binaural-hearing','spatial-hearing','interaural-time-difference','interaural-level-difference','binaural-integration','binaural-intelligibility-level-difference'] },
  { id:'measurement',title:'听力损失与功能评估',english:'Measurement & assessment',description:'从听力学的评估框架进入损伤状态、检测敏感度与神经响应，再比较校准、言语测听任务、阈值和测试条件。',slugs:['audiology','hearing-loss','auditory-development','auditory-aging','noise-induced-hearing-loss','cochlear-synaptopathy','tinnitus','audiometric-calibration','pure-tone-audiometry','speech-audiometry','acoustic-immittance-tympanometry','otoacoustic-emissions','auditory-evoked-potential','auditory-brainstem-response','auditory-neuropathy-spectrum-disorder','frequency-following-response','speech-intelligibility','speech-reception-threshold','zodiac-in-noise'] },
  { id:'technology',title:'助听器、人工耳蜗与声音编码',english:'Hearing technology',description:'从声学与电接口出发，比较处方目标、增益、动态范围、声音体验、临床编码、通道和时域策略。',slugs:['hearing-aid','hearing-aid-types','wide-dynamic-range-compression','hearing-aid-prescription','real-ear-measurement','speech-enhancement-and-noise-reduction','objective-speech-evaluation','speech-intelligibility-models','speech-envelope-power-spectrum-model','dynamic-range','cochlear-implant','fully-implantable-cochlear-implant','cochlear-implant-sound-perception','music-perception','cochlear-implant-coding-strategies','electrically-stimulated-auditory-nerve-models','channel-interaction','n-of-m-coding','temporal-limits-encoder','f0-in-tfs'] },
  { id:'methods',title:'行为测量、神经记录与研究模型',english:'Methods & models',description:'从心理声学的实验逻辑进入行为测量，再区分神经记录、声学模拟和分析工具，检查验证与推广范围。',slugs:['fir-and-iir-filters','power-spectral-estimation','phonetics','spectrogram','psychoacoustics','psychometric-function','auditory-illusion','auditory-computational-models','electroencephalography','neural-speech-tracking','vocoder','get-vocoder','atomic-speech-model','speech-reception-threshold','confusion-matrix','signal-detection-theory','hearing-science-journals'] },
  { id:'people-history',title:'从研究人物回顾听觉科学',english:'People & research history',description:'从梁之安、江渊声、李量、顾瑞、赵元任、邹路得、刘半农、吴宗济、林焘、马大猷、张家騄、魏荣爵、王季卿、赫尔曼·冯·亥姆霍兹、威廉·豪斯、曼弗雷德·施罗德 、简斯·布劳尔特 、哈维·弗莱彻 、阿尔伯特·布雷格曼 、Lloyd Jeffress 、Bertrand Delgutte 、James L. Flanagan 与 埃伯哈德·茨维克尔 的工作，回顾听觉生理、语音感知、临床测量、汉语语音、生理声学、听觉植入、房间声学、语音编码、空间听觉、听觉测量、知觉组织与双耳机制研究。',slugs:['liang-zhian','nelson-kiang','li-liang','gu-rui','zhao-yuanren','zou-lude','liu-bannong','wu-zongji','lin-tao','ma-dayou','zhang-jialu','wei-rongjue','wang-jiqing','hermann-von-helmholtz','georg-von-bekesy','william-f-house','manfred-r-schroeder','jens-blauert','harvey-fletcher','albert-bregman','lloyd-jeffress','bertrand-delgutte','james-l-flanagan','eberhard-zwicker'] },
  {id:'psychology-foundations',title:'心理学：从心理与行为理解可检验的解释',english:'Psychology from mind and behavior to testable explanation',description:'从构念、测量和实验进入感知、学习、认知、情绪、发展及社会文化，区分表现、机制与因果。',slugs:['psychology']},
  { id:'chinese-phonetics-foundations',title:'汉语语音学：从发音理解声韵调与语流',english:'Chinese phonetics through production and perception',description:'以普通话为主要教学对象，学习声韵调与语流变化，再联系语音测量及具体汉语方言的差异。',slugs:['chinese-phonetics'] },
  { id:'calculus-foundations',title:'微积分：从局部变化理解累积与连续模型',english:'Calculus from limits to continuous models',description:'从极限、导数与积分进入基本定理、近似、收敛、多元微分和初值问题，核对条件与数值误差。',slugs:['calculus'] },
  { id:'linear-algebra-foundations',title:'线性代数：从声音例子理解向量与矩阵',english:'Linear algebra through sound',description:'以纯音合成、频率分解、麦克风混合与反射声估计为线索，逐步学习线性代数；适合作为基础课程的配套选读。',slugs:['linear-algebra','spectrum-and-power-spectral-density','fir-and-iir-filters','electroencephalography','neural-speech-tracking'] },
  { id:'probability-theory-foundations',title:'概率论：从听觉检测与噪声理解随机性',english:'Probability through hearing and noise',description:'从一次检测反应、重复测量和噪声平均出发，学习概率分布、贝叶斯、独立性与极限定理，再连接检测模型和统计推断；作为基础课程按需选读。',slugs:['probability-theory','psychoacoustics','signal-detection-theory','confusion-matrix','spectrum-and-power-spectral-density'] },
  { id:'mathematical-statistics-foundations',title:'数理统计：从样本理解估计与推断',english:'Mathematical statistics through auditory experiments',description:'从听者阈值与正确率进入抽样分布、估计、区间、检验、功效、重采样和回归。',slugs:['mathematical-statistics'] },
  { id:'complex-analysis-foundations',title:'复变函数：从声压相位理解解析与变换',english:'Complex analysis through sound',description:'以纯音相量、复声阻抗与滤波器为线索，学习复导数、分支、复积分、级数和留数；通过收敛域与衰减振荡连接听觉研究中的变换方法。',slugs:['complex-analysis','pure-and-complex-tones','phase-and-group-delay','fir-and-iir-filters','minimum-phase-system'] },
  {id:'differential-equations-and-dynamical-systems-foundations',title:'微分方程与动力系统：从变化率理解演化结构',english:'Differential equations and dynamical systems from rates to evolution',description:'从初值和存在唯一性进入相图、能量、极限环与分岔，再核对混沌、偏微分方程和计算证据。',slugs:['differential-equations-and-dynamical-systems']},
  { id:'circuit-theory-foundations',title:'电路原理：从电压电流理解网络与响应',english:'Circuit theory from ports to response',description:'从元件与守恒进入节点分析、等效、暂态、阻抗和功率，再连接音频接口、运放及测量。',slugs:['circuit-theory'] },
  {id:'vibrations-and-acoustics-foundations',title:'振动与声学基础：从惯性弹性到声波与测量',english:'Vibrations and acoustics from inertia and elasticity to waves and measurement',description:'理解阻尼、共振、模态、声压与能流、阻抗、分贝、反射和管腔共振，核查单位与边界。',slugs:['vibrations-and-acoustics']},
  { id:'signals-and-systems-foundations',title:'信号与系统：从输入输出理解卷积与变换',english:'Signals and systems from time to frequency',description:'从信号、系统性质与初始状态进入卷积和频率响应，再以变换、采样和反馈连接听觉研究。',slugs:['signals-and-systems'] },
  { id:'digital-signal-processing-foundations',title:'数字信号处理：从规格实现并验证数字算法',english:'Digital signal processing from specifications to implementation',description:'配套信号与系统，学习谱估计、滤波、分块、STFT、多速率、有限精度和自适应处理。',slugs:['digital-signal-processing'] },
  { id:'numerical-analysis-foundations',title:'数值分析：从误差理解可靠的近似计算',english:'Numerical analysis from errors to reliable computation',description:'从浮点、条件数与稳定性进入方程求解、插值、求积、刚性与网格，用独立核对判断结果。',slugs:['numerical-analysis'] },
  {id:'optimization-methods-foundations',title:'最优化方法：从建模到最优性验证',english:'Optimization from modeling to verification',description:'定义目标与可行域，理解凸性、梯度、曲率、KKT和近端方法，再核对步长、缩放与停止条件。',slugs:['optimization-methods']},
  {id:'stochastic-processes-foundations',title:'随机过程：从时间依赖到谱与随机滤波',english:'Stochastic processes from temporal dependence to spectra and filtering',description:'配合信号与系统、数字信号处理，理解平稳、遍历、相关、谱、采样、Wiener与事件模型。',slugs:['stochastic-processes']},
  { id:'information-theory-foundations',title:'信息论：从不确定性理解编码与传输',english:'Information theory through hearing and coding',description:'用听觉检测、混淆矩阵与声音编码理解熵、互信息、信息处理极限及估计条件。',slugs:['information-theory'] },
  { id:'biophysics-foundations',title:'生物物理学：从能量与输运理解膜和细胞',english:'Biophysical foundations of computational neuroscience',description:'配合计算神经科学，从热运动、扩散与电化学进入膜、通道、电缆、力学和听觉转导。',slugs:['biophysics'] },
  { id:'computational-neuroscience-foundations',title:'计算神经科学：从神经元理解编码与网络',english:'Computational neuroscience from neurons to networks',description:'从膜、突触与脉冲进入编码解码、群体动力学和学习，再用听觉例子检验模型。',slugs:['computational-neuroscience'] },
  { id:'machine-learning-foundations',title:'机器学习：从数据理解预测与泛化',english:'Machine learning from data to generalization',description:'从任务、损失与正则化进入分类、降维和神经网络，再用分组验证和概率校准检查推广。',slugs:['machine-learning'] },
  {id:'deep-learning-foundations',title:'深度学习：从多层表示到可核对的训练与评价',english:'Deep learning from layered representations to verifiable training and evaluation',description:'与机器学习配套，理解反向传播、稳定训练、卷积、序列、Transformer与生成学习，核查掩码、泛化和延迟。',slugs:['deep-learning']},
  {id:'control-theory-foundations',title:'控制理论：从反馈理解稳定与动态设计',english:'Control theory from feedback to dynamic design',description:'从反馈、稳定、根轨迹与裕度进入PID、状态反馈、观测器和LQR，核对时延、噪声、饱和与采样条件。',slugs:['control-theory']},
  {id:'nonlinear-dynamics-foundations',title:'非线性动力学：从多稳态到振荡与混沌证据',english:'Nonlinear dynamics from multistability to oscillations and evidence for chaos',description:'配合微分方程与动力系统，理解正规形、滞后、Hopf、周期稳定、慢快振荡、同步与变分指数。',slugs:['nonlinear-dynamics']},
  {id:'wavelet-analysis-foundations',title:'小波分析：从多尺度模板到重建与推断',english:'Wavelet analysis from multiscale templates to reconstruction and inference',description:'理解连续小波、Haar、多分辨分析、滤波器组、边界、去噪和小波包，核查时频图与相干。',slugs:['wavelet-analysis']},
  { id:'mathematical-physics-methods-foundations',title:'数学物理方法：从定解问题理解场与模态',english:'Methods of mathematical physics from models to solutions',description:'从方程、边界与几何进入分离变量、特殊函数、变换及格林函数，再以能量和数值方法核验。',slugs:['mathematical-physics-methods'] },
  { id:'functional-analysis-foundations',title:'泛函分析：从空间与收敛理解算子和方程',english:'Functional analysis from spaces to operators',description:'从范数、完备与投影进入对偶、弱收敛和谱，再用测量、变分与逆问题理解稳定性。',slugs:['functional-analysis'] },
  {id:'hearing-aid-outcomes',title:'从验配目标到助听效果',english:'From fitting targets to hearing aid outcomes',description:'连接处方、输出验证、言语测试与生活结局，解释获益、误差和随访。',slugs:['hearing-aid','hearing-aid-types','hearing-aid-prescription','real-ear-measurement','audibility-and-aided-audibility','speech-audiometry','hearing-and-hearing-aid-self-report','hearing-aid-benefit-and-outcomes','listening-effort']},
];

// Single-course records preserve existing links but are not multi-step routes.
export const fullLearningPaths = learningPaths.filter(path => path.slugs.length > 1);
export const courseAnchors = new Map(
  learningPaths.filter(path => path.slugs.length === 1).map(path => [path.slugs[0], path.id]),
);

export const allLearningPaths = [
  ...introductoryPaths.map(path => ({ ...path, slugs: path.steps.map(step => step.slug) })),
  ...learningPaths,
];
