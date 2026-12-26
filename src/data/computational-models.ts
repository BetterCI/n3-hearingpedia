// Coverage describes the local article text, not scientific review or successful execution.
export type ModelCoverage = 'entry' | 'section' | 'gap';
export interface ComputationalModel {
  id: string;
  name: string;
  coverage: ModelCoverage;
  input: string;
  output: string;
  purpose: string;
  boundary: string;
  slugs: string[];
  source?: string;
  next: string;
  priority?: 'first' | 'later';
}
export const coverageLabels: Record<ModelCoverage, string> = {
  entry: '已有独立词条', section: '已有相关章节', gap: '待补充模型内容',
};
const amt = (name: string) => `https://www.amtoolbox.org/amt-1.6.0/doc/models/${name}.php`;
export const modelGroups: { id: string; title: string; question: string; models: ComputationalModel[] }[] = [
  { id: 'front-end', title: '耳蜗滤波与听觉前端', question: '声音怎样变成沿频率分布的内部表征？', models: [
    { id: 'roex', name: '圆化指数（roex）模型', coverage: 'section', input: '频率偏离与滤波形状参数', output: '功率权重与带宽', purpose: '拟合掩蔽数据，估计听觉滤波器。', boundary: '功率曲线没有唯一规定相位和时域波形。', slugs: ['auditory-filter', 'masking'], next: '保留在听觉滤波器词条，补拟合实例。' },
    { id: 'gammatone', name: '伽马音（Gammatone）滤波器组', coverage: 'section', input: '声学波形与滤波参数', output: '多频带时域波形', purpose: '构建听觉频谱、包络与精细结构前端。', boundary: '固定参数线性实现不自带耳蜗压缩。', slugs: ['auditory-filter', 'temporal-envelope'], source: amt('hohmann2002'), next: '可独立成篇，比较分析、合成、带宽和延迟。' },
    { id: 'gammachirp', name: '压缩性／动态伽马啁啾滤波器组', coverage: 'section', input: '标定声压及声级控制', output: '随声级改变的通道响应', purpose: '模拟滤波非对称性与压缩。', boundary: '解析形式、压缩性结构与动态版本需分别说明。', slugs: ['auditory-filter', 'outer-hair-cell'], source: 'https://github.com/AMLAB-Wakayama/gammachirp-filterbank', next: '补版本对照与听力损失参数解释。' },
    { id: 'drnl', name: '双共振非线性（DRNL）模型', coverage: 'section', input: '声学波形及支路参数', output: '线性、非线性支路合成响应', purpose: '描述局部耳蜗非线性与抑制。', boundary: '参数的物种与刺激条件需要核对。', slugs: ['auditory-filter', 'basilar-membrane'], source: amt('lopezpoveda2001'), next: '补支路结构图及与线性前端的对照。' },
    { id: 'carfac', name: 'Lyon CARFAC 耳蜗模型', coverage: 'entry', input: '声学波形与级联状态', output: '基底膜相关响应及神经活动表征', purpose: '通过非对称谐振器级联和快速压缩构建听觉前端。', boundary: 'v1、v2 的结构不同；内部活动不是直接记录的神经尖峰。', slugs: ['carfac-cochlear-model', 'basilar-membrane', 'auditory-filter'], source: amt('lyon2024'), next: '比较不同版本的级联结构、增益控制和输出。' },
  ] },
  { id: 'periphery', title: '毛细胞、听神经与脑干', question: '从声压到神经放电和诱发电位，中间有哪些变换？', models: [
    { id: 'zilany', name: 'Zilany–Bruce–Carney 外周模型', coverage: 'section', input: '标定声压、特征频率与纤维参数', output: '内毛细胞、突触及神经响应', purpose: '研究非线性、适应、相位锁定和损伤条件。', boundary: '功能参数不能直接解释为细胞存活百分比。', slugs: ['auditory-nerve', 'inner-hair-cell', 'hearing-loss'], source: amt('zilany2014'), next: '优先独立成篇，区分 2009、2014 版本。', priority: 'first' },
    { id: 'bruce', name: 'Bruce 2018 突触与听神经模型', coverage: 'section', input: '声压、频率及突触／纤维设置', output: '神经图、平均放电率与统计量', purpose: '研究释放位点、适应与随机放电统计。', boundary: '需区分突触输出、平均率与单次随机事件。', slugs: ['inner-hair-cell', 'auditory-nerve'], source: amt('bruce2018'), next: '与 Zilany 模型建立版本和机制对照。' },
    { id: 'verhulst', name: 'Verhulst 人类外周—脑干模型', coverage: 'section', input: '声学刺激、耳蜗及神经群体参数', output: '机械、神经及合成诱发响应', purpose: '连接外周机制与 ABR、包络跟随反应。', boundary: '群体缩放和读出规则影响电位预测，不是完整皮层模型。', slugs: ['auditory-pathway', 'auditory-brainstem-response', 'auditory-evoked-potential'], source: 'https://github.com/HearingTechnology/Verhulstetal2018Model', next: '优先独立成篇，明确各阶段输出与版本。', priority: 'first' },
    { id: 'carney', name: 'Carney 2015 脑干调制处理模型', coverage: 'entry', input: '听神经输出与最佳调制频率', output: '耳蜗核及下丘相关模型响应', purpose: '连接外周编码与脑干调制选择性。', boundary: '需要指定外周输入与读出，不等同于完整中枢通路。', slugs: ['carney-brainstem-modulation-model', 'auditory-pathway', 'amplitude-modulation'], source: amt('carney2015'), next: '与外周模型对照，检查调制选择性的读出方式。' },
  ] },
  { id: 'modulation', title: '适应、调制与时域检测', question: '内部起伏怎样转化为检测与掩蔽预测？', models: [
    { id: 'dau', name: 'Dau 1996／1997 感知模型', coverage: 'section', input: '声学波形及参考／目标条件', output: '适应及调制通道表征', purpose: '解释调制检测与调制掩蔽。', boundary: '内部表征还需要决策与内部噪声才能生成阈值。', slugs: ['amplitude-modulation', 'temporal-resolution', 'temporal-envelope'], source: amt('dau1997'), next: '优先独立成篇，梳理前端、适应环和观察者。', priority: 'first' },
    { id: 'epsm', name: 'Ewert–Dau 包络功率谱模型（EPSM）', coverage: 'section', input: '目标与背景的包络起伏', output: '调制频带能量相关表征', purpose: '研究调制频率选择性与掩蔽。', boundary: '对调制检测的验证不能直接推广为言语识别预测。', slugs: ['temporal-resolution'], source: amt('ewert2000'), next: '补统一中英文名称及与 Dau 模型的区别。' },
    { id: 'casp', name: 'CASP 计算听觉信号处理与感知模型', coverage: 'gap', input: '标定声压波形', output: '随时间、声学频率和调制频率变化的内部表征', purpose: '连接非线性前端、适应与感知任务。', boundary: '内部表征不等于行为正确率，需配套决策。', slugs: ['auditory-filter', 'temporal-resolution'], source: amt('paulick2024'), next: '新增框架介绍，明确原始模型与所用实现版本。', priority: 'later' },
  ] },
  { id: 'binaural', title: '双耳处理与空间听觉', question: '两耳线索如何支持侧化、定位与空间去掩蔽？', models: [
    { id: 'jeffress', name: 'Jeffress 延迟线—符合检测模型', coverage: 'section', input: '双耳时域信号与内部延迟', output: '符合检测活动分布', purpose: '理解耳间时间差的经典计算假设。', boundary: '经典结构不能直接概括所有哺乳动物的空间编码。', slugs: ['lloyd-jeffress', 'interaural-time-difference', 'binaural-hearing'], next: '从人物词条中抽出模型结构与证据边界。' },
    { id: 'ec', name: 'Durlach 均衡—抵消（EC）模型', coverage: 'section', input: '双耳目标与掩蔽信号', output: '均衡抵消后的检测线索', purpose: '解释双耳解掩蔽。', boundary: '理想抵消演示与含内部误差的完整模型不同。', slugs: ['binaural-hearing', 'binaural-intelligibility-level-difference'], next: '优先独立成篇，区分检测 BMLD 与言语 BILD。', priority: 'first' },
    { id: 'lindemann-dietz', name: 'Lindemann／Dietz 双耳模型', coverage: 'section', input: '双耳时域信号', output: '双耳活动表征或方向相关估计', purpose: '比较互相关、抑制及可靠性线索的作用。', boundary: '两者结构与输出不同，方向估计不能代替言语理解。', slugs: ['binaural-hearing', 'spatial-hearing'], source: amt('dietz2011'), next: '按模型分别补处理流程与读出方法。' },
    { id: 'breebaart', name: 'Breebaart 2001 双耳检测模型', coverage: 'section', input: '标定双耳声压', output: '兴奋—抑制单元表征', purpose: '研究双耳检测及掩蔽级差。', boundary: '检测性能需要后续决策，不能由活动值直接读出。', slugs: ['binaural-integration', 'masking', 'interaural-level-difference'], source: amt('breebaart2001'), next: '整合分散内容，与 EC 和互相关路线比较。' },
    { id: 'baumgartner', name: 'Baumgartner 矢状面定位模型', coverage: 'section', input: '目标方向传递函数与听者模板', output: '报告角度概率分布', purpose: '研究上下、前后定位及耳廓频谱线索。', boundary: '不直接预测距离或完整头动场景。', slugs: ['spatial-hearing', 'jens-blauert'], source: amt('baumgartner2014'), next: '补 HRTF／DTF、模板匹配与概率误差指标。' },
    { id: 'dynamic-localization', name: '贝叶斯动态定位模型', coverage: 'section', input: '随头动变化的空间线索与先验', output: '位置后验或行为预测', purpose: '研究主动聆听与动态空间推断。', boundary: '推断位置与选择最优头动是不同问题。', slugs: ['active-auditory-sensing'], source: amt('mclachlan2021'), next: '整理既有动态模型章节，区分不同年份框架。' },
  ] },
  { id: 'loudness-pitch', title: '响度与音高', question: '频谱和时域信息怎样映射为知觉量？', models: [
    { id: 'loudness', name: 'Zwicker／Moore–Glasberg 响度模型', coverage: 'section', input: '声压频谱或时域波形', output: '比响度、总响度及其时间变化', purpose: '比较声级、频谱和双耳整合的知觉效应。', boundary: '两系列采用的尺度和实现不同；宋与声压分贝不可互换。', slugs: ['loudness', 'eberhard-zwicker', 'dynamic-range'], source: amt('moore2016'), next: '优先建立模型对照词条，核对时变、双耳及标准版本。', priority: 'first' },
    { id: 'pitch', name: '音高的谱模式与时域周期模型', coverage: 'section', input: '频谱或听觉前端的周期表征', output: '候选周期、音高或显著性', purpose: '比较谐波模板和时域周期性解释。', boundary: '声学 F0 提取器不自动等于听者音高模型。', slugs: ['pitch-perception', 'harmonicity', 'fundamental-frequency'], next: '补代表性模型、缺失基频和可分辨谐波的对照。', priority: 'later' },
    { id: 'aim', name: '听觉图像模型（AIM）', coverage: 'gap', input: '经过听觉前端处理的声音', output: '稳定化的听觉图像表征', purpose: '补充周期性和音色的内部表征路线。', boundary: '历史软件发布可核查；当前维护及运行兼容性待核实。', slugs: ['pitch-perception', 'harmonicity'], source: 'https://www.auditory.org/postings/2003/221.html', next: '补框架介绍，再核对论文、版本与代码可用性。', priority: 'later' },
  ] },
  { id: 'speech', title: '言语可懂度与设备评价', question: '内部表征怎样与言语表现或处理质量联系起来？', models: [
    { id: 'speech-metrics', name: 'SII／STI／STOI／ESTOI 预测指标', coverage: 'section', input: '频带信息、调制传递或参考／处理语音', output: '各方法定义的可懂度相关指标', purpose: '为不同声学条件提供预测基线。', boundary: '这些指标不属于同一种机制模型，输入和适用范围不同。', slugs: ['speech-intelligibility-models', 'speech-intelligibility', 'room-acoustics'], next: '分别建立指标词条，明确标准和参考信号要求。' },
    { id: 'sepsm', name: 'sEPSM／多分辨率 sEPSM', coverage: 'entry', input: '语音与噪声的调制域表征', output: '包络信噪比及任务相关预测', purpose: '把调制处理连接到噪声中言语可懂度。', boundary: '与 Ewert 的基础 EPSM 不同，需核对时间分辨率和读出。', slugs: ['speech-envelope-power-spectrum-model', 'speech-intelligibility', 'temporal-resolution'], source: amt('joergensen2013'), next: '比较单分辨率与多分辨率的计算步骤。' },
    { id: 'relano', name: 'Relaño-Iborra 2019 言语预测模型', coverage: 'gap', input: '干净模板及含噪语音', output: '调制通道与时间窗的相关度', purpose: '通过非线性前端构建言语内部表征并比较。', boundary: '适应阶段的预处理影响结果；相关度不是直接识别率。', slugs: ['speech-intelligibility', 'auditory-filter'], source: amt('relanoiborra2019'), next: '与 sEPSM 对照前端、相关读出和听力配置。', priority: 'later' },
    { id: 'jelfs', name: 'Jelfs／Lavandier 双耳言语模型', coverage: 'section', input: '目标与干扰的双耳脉冲响应等', output: '空间去掩蔽收益及其分量（dB）', purpose: '连接较好耳聆听、双耳解掩蔽与言语任务。', boundary: '预测收益不是任意语料的绝对 SRT，多个干扰输入有特定约定。', slugs: ['binaural-hearing', 'speech-reception-threshold'], source: amt('jelfs2011'), next: '优先独立成篇，贯通双耳机制与噪声中言语。', priority: 'first' },
    { id: 'haspi', name: 'HASPI／HASQI', coverage: 'section', input: '参考语音、处理信号及听力相关配置', output: '可懂度／质量相关指标', purpose: '评价助听处理引入的失真与可听信息。', boundary: 'HASPI 与 HASQI 的预测目标不同，需区分版本和听者验证范围。', slugs: ['objective-speech-evaluation', 'hearing-aid', 'speech-intelligibility'], next: '补独立对照，区分可懂度与主观质量。' },
    { id: 'fade', name: 'FADE 功能性听觉表现预测', coverage: 'section', input: '任务语料、噪声及听觉特征配置', output: '识别表现与阈值预测', purpose: '以识别系统模拟指定言语测试。', boundary: '模型识别器、语言语料和真人听者不能直接等同。', slugs: ['speech-reception-threshold'], next: '整理独立词条，注明训练条件与材料依赖。' },
  ] },
  { id: 'cortex', title: '皮层编码与数据拟合', question: '如何从刺激特征预测神经响应？', models: [
    { id: 'trf', name: 'TRF／mTRF 编码与解码模型', coverage: 'section', input: '声音特征与神经记录', output: '响应预测或刺激特征重建', purpose: '估计语音跟踪、滞后响应与注意相关关系。', boundary: '需独立测试集；预测相关不证明因果或唯一神经发生源。', slugs: ['neural-speech-tracking', 'auditory-attention', 'auditory-evoked-potential'], next: '独立介绍编码、解码、正则化与交叉验证。' },
    { id: 'strf', name: '谱时感受野（STRF）与线性—非线性模型', coverage: 'entry', input: '时频刺激特征及神经响应', output: '神经响应预测与感受野权重', purpose: '补齐从听觉频谱到皮层响应的基础编码模型。', boundary: '权重依赖刺激和估计方法，线性成分不能解释全部非线性。', slugs: ['spectrotemporal-receptive-field', 'auditory-pathway', 'neural-speech-tracking'], source: 'https://www.jneurosci.org/content/jneuro/20/6/2315.full.pdf', next: '对照线性模型与加入非线性后的验证表现。' },
  ] },
  { id: 'implant', title: '人工耳蜗与电刺激', question: '声学模拟与电极—神经接口分别模拟什么？', models: [
    { id: 'vocoders', name: '声码器／GET／原子语音模型', coverage: 'entry', input: '语音波形与分析／合成设置', output: '重合成声学信号或稀疏表示', purpose: '研究信息保留、时频权衡与编码策略。', boundary: '声学模拟不直接复制植入者的电极—神经接口。', slugs: ['vocoder', 'get-vocoder', 'atomic-speech-model', 'cochlear-implant-coding-strategies'], next: '复用已有词条，明确表征模型与听觉生理模型的区别。' },
    { id: 'electric-nerve', name: '电刺激听神经模型（如 aLIFP）', coverage: 'entry', input: '双相电脉冲、脉宽及间隔', output: '神经放电概率或事件相关预测', purpose: '补足编码策略与实际神经接口之间的计算环节。', boundary: '声压与电流单位不同；纤维模型不等于完整电场及群体模型。', slugs: ['electrically-stimulated-auditory-nerve-models', 'cochlear-implant', 'channel-interaction', 'auditory-nerve'], source: amt('felsheim2024'), next: '进一步比较体积导体和多纤维模型。' },
  ] },
];
