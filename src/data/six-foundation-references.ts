import type { Reference } from './references';

export const sixFoundationReferences: Record<string, Reference> = {
  "nerve-measured-tuning-2022": {
    "title": "Intrinsic mechanical sensitivity of mammalian auditory neurons as a contributor to sound-driven neural activity.",
    "authors": "Perez-Flores MC, Verschooten E, Lee JH, Kim HJ, Joris PX, Yamoah EN.",
    "year": "2022",
    "publication": "eLife",
    "doi": "10.7554/elife.74948",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8942473/",
    "access": "fulltext",
    "supports": "核对全文图4题注、源数据列说明、干预前记录及CC BY 4.0许可；本词条仅援引实测调谐数据，不据此推广论文机械敏感性假说。"
  },
  "oae-amt-demo2012": {
    "title": "demo_verhulst2012: Cochlear model calculating otoacoustic emissions",
    "authors": "Auditory Modeling Toolbox",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://amtoolbox.org/amt-1.6.0/doc/demos/demo_verhulst2012.php",
    "access": "documentation",
    "supports": "核对演示将启用与关闭不均匀性及非线性条件下的中耳声压作差；仅核对官方示例，未运行完整模型。"
  },
  "oae-amt-verhulst2012": {
    "title": "verhulst2012: Nonlinear time-domain cochlear model",
    "authors": "Auditory Modeling Toolbox",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://amtoolbox.org/amt-1.6.0/doc/models/verhulst2012.php",
    "access": "documentation",
    "supports": "核对非线性时域耳蜗模型的输入声级定义、机械变量及中耳声压输出；区分模型读出与临床探头记录。"
  },
  "oae-calibration-epl-2019": {
    "title": "Effects of Forward- and Emitted-Pressure Calibrations on the Variability of Otoacoustic Emission Measurements Across Repeated Probe Fits.",
    "authors": "Maxim T, Shera CA, Charaziak KK, Abdala C.",
    "year": "2019",
    "publication": "Ear and hearing",
    "doi": "10.1097/aud.0000000000000714",
    "url": "https://doi.org/10.1097/aud.0000000000000714",
    "access": "abstract",
    "supports": "摘要明确支持 FPL 输入与 EPL 输出校正的区分、重插探头变异及 DPOAE/SFOAE 改善范围；不将校正解释为直接测量耳蜗源强。"
  },
  "oae-delay-paradigms-2000": {
    "title": "On the relationships between the fixed-f1, fixed-f2, and fixed-ratio phase derivatives of the 2f1-f2 distortion product otoacoustic emission.",
    "authors": "Tubis A, Talmadge CL, Tong C, Dhar S.",
    "year": "2000",
    "publication": "The Journal of the Acoustical Society of America",
    "doi": "10.1121/1.1310666",
    "url": "https://doi.org/10.1121/1.1310666",
    "access": "abstract",
    "supports": "摘要支持固定 f1、固定 f2 与固定频率比的相位导数差别；正文 1.5 倍坐标换算是明确条件下的解析计算。"
  },
  "oae-fpl-clinical-2026": {
    "title": "Improving Distortion-Product Otoacoustic Emission Test-Retest Reliability With Forward-Pressure Level Calibration on Clinical Equipment.",
    "authors": "Lapsley Miller JA, Reed CM, Perez ZD.",
    "year": "2026（在线发表于 2025-12-26）",
    "publication": "Ear & Hearing, 47(3), 825–834",
    "doi": "10.1097/aud.0000000000001778",
    "url": "https://pubmed.ncbi.nlm.nih.gov/41449584/",
    "access": "abstract",
    "supports": "核对 PubMed 正式书目及完整摘要：两个实验各 19 名成人，重插探头、4/32 秒采集与频率相关重复性；不据同次检查结果制定长期随访界值。"
  },
  "oae-gorga-io-2003": {
    "title": "Further efforts to predict pure-tone thresholds from distortion product otoacoustic emission input/output functions.",
    "authors": "Gorga MP, Neely ST, Dorn PA, Hoover BM.",
    "year": "2003",
    "publication": "The Journal of the Acoustical Society of America",
    "doi": "10.1121/1.1570433",
    "url": "https://doi.org/10.1121/1.1570433",
    "access": "abstract",
    "supports": "摘要中的最多 278 耳、输入输出函数拟合及行为阈值预测的频率与纳入条件依赖。"
  },
  "oae-guinan-measurement-2003": {
    "title": "Medial olivocochlear efferent reflex in humans: otoacoustic emission (OAE) measurement issues and the advantages of stimulus frequency OAEs.",
    "authors": "Guinan JJ, Backus BC, Lilaonitkul W, Aharonson V.",
    "year": "2003",
    "publication": "Journal of the Association for Research in Otolaryngology : JARO",
    "doi": "10.1007/s10162-002-3037-3",
    "url": "https://doi.org/10.1007/s10162-002-3037-3",
    "access": "abstract",
    "supports": "摘要中的探测声本身激活传出活动、低声级 SFOAE 探测和中耳肌控制；不据此制定临床抑制常模。"
  },
  "oae-human-fine-structure-2015": {
    "title": "Efferent Modulation of Stimulus Frequency Otoacoustic Emission Fine Structure.",
    "authors": "Zhao W, Dewey JB, Boothalingam S, Dhar S.",
    "year": "2015",
    "publication": "Frontiers in systems neuroscience",
    "doi": "10.3389/fnsys.2015.00168",
    "url": "https://www.frontiersin.org/journals/systems-neuroscience/articles/10.3389/fnsys.2015.00168/full",
    "access": "fulltext",
    "supports": "核对公开全文方法、图2全部面板、相位与延迟单位及CC BY许可；图为两名受试者基线实测，不能用作正常范围或筛查判据。"
  },
  "oae-ototoxicity-2011": {
    "title": "Distortion-product otoacoustic emission test performance for ototoxicity monitoring.",
    "authors": "Reavis KM, McMillan G, Austin D, Gallun F, Fausti SA, Gordon JS, Helt WJ, Konrad-Martin D.",
    "year": "2011",
    "publication": "Ear and hearing",
    "doi": "10.1097/aud.0b013e3181e8b6a7",
    "url": "https://doi.org/10.1097/aud.0b013e3181e8b6a7",
    "access": "abstract",
    "supports": "摘要中的 24 名顺铂治疗患者、DPOAE 与基线及累积剂量联合模型；需独立验证。"
  },
  "oae-pulsed-io-2017": {
    "title": "Input-output functions of the nonlinear-distortion component of distortion-product otoacoustic emissions in normal and hearing-impaired human ears.",
    "authors": "Zelle D, Lorenz L, Thiericke JP, Gummer AW, Dalhoff E.",
    "year": "2017",
    "publication": "The Journal of the Acoustical Society of America",
    "doi": "10.1121/1.4982923",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC5426960/",
    "access": "fulltext",
    "supports": "核对公开全文研究对象、短脉冲方法、图3时程、图5输入—输出曲线、EDPT定义、排除符号及CC BY 4.0许可；两图为原论文人体实测，结论限于该研究样本和协议。"
  },
  "oae-tuning-shera-2002": {
    "title": "Revised estimates of human cochlear tuning from otoacoustic and behavioral measurements.",
    "authors": "Shera CA, Guinan JJ, Oxenham AJ.",
    "year": "2002",
    "publication": "Proceedings of the National Academy of Sciences of the United States of America",
    "doi": "10.1073/pnas.032675099",
    "url": "https://doi.org/10.1073/pnas.032675099",
    "access": "abstract",
    "supports": "摘要中的人体 SFOAE 与行为调谐比较；延迟解释依赖模型，不定义跨发射类型的通用转换。"
  },
  "six-amt-home": {
    "title": "Auditory Modeling Toolbox",
    "authors": "AMT contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://amtoolbox.org/",
    "access": "documentation",
    "supports": "模型与复现入口，不作为完整人类通路的保证。"
  },
  "six-asha-newborn": {
    "title": "Newborn Hearing Screening",
    "authors": "American Speech-Language-Hearing Association",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.asha.org/practice-portal/professional-issues/newborn-hearing-screening/",
    "access": "documentation",
    "supports": "核对新生儿筛查的用途、点击声参考、神经性问题边界与重症监护人群筛查方式；具体协议以当地流程和设备为准。"
  },
  "six-asha-oae": {
    "title": "Childhood Hearing Screening",
    "authors": "American Speech-Language-Hearing Association",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.asha.org/practice-portal/professional-issues/childhood-hearing-screening/",
    "access": "documentation",
    "supports": "耳声发射筛查的观察对象、技术条件和转诊解释。"
  },
  "six-bajo2013": {
    "title": "Cortical modulation of auditory processing in the midbrain.",
    "authors": "Bajo VM, King AJ.",
    "year": "2013",
    "publication": "Frontiers in neural circuits",
    "doi": "10.3389/fncir.2012.00114",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3539853/",
    "access": "fulltext",
    "supports": "核对公开全文重点机制、方法和限制段落。"
  },
  "six-bipm": {
    "title": "CIPM Recommendation 1 (CI-2001): SI units",
    "authors": "BIPM / CIPM",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.bipm.org/en/-/committees/ci/cipm/90-2001/resolution-1",
    "access": "documentation",
    "supports": "对数比值单位及参考说明。"
  },
  "six-brian": {
    "title": "Brian 2 documentation",
    "authors": "Brian contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://brian2.readthedocs.io/en/stable/",
    "access": "documentation",
    "supports": "通用脉冲神经网络仿真平台，不是已验证完整听觉通路。"
  },
  "six-carney-home": {
    "title": "Carney Lab: Auditory Neuroscience and Models",
    "authors": "Laurel Carney laboratory / University of Rochester",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.urmc.rochester.edu/labs/carney",
    "access": "documentation",
    "supports": "核对官方模型、UR_EAR 与 OSF 开源代码链接。"
  },
  "six-goldberg1969": {
    "title": "Response of binaural neurons of dog superior olivary complex to dichotic tonal stimuli: some physiological mechanisms of sound localization.",
    "authors": "Goldberg JM, Brown PB.",
    "year": "1969",
    "publication": "Journal of neurophysiology",
    "doi": "10.1152/jn.1969.32.4.613",
    "url": "https://doi.org/10.1152/jn.1969.32.4.613",
    "access": "metadata",
    "supports": "核对原始正式书目，用于历史出处；不补写不可取得的方法和结果。"
  },
  "six-heil2015": {
    "title": "Basic response properties of auditory nerve fibers: a review.",
    "authors": "Heil P, Peterson AJ.",
    "year": "2015",
    "publication": "Cell and tissue research",
    "doi": "10.1007/s00441-015-2177-9",
    "url": "https://doi.org/10.1007/s00441-015-2177-9",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-ild2004": {
    "title": "Interaural level difference processing in the lateral superior olive and the inferior colliculus.",
    "authors": "Park TJ, Klug A, Holinstat M, Grothe B.",
    "year": "2004",
    "publication": "Journal of neurophysiology",
    "doi": "10.1152/jn.00961.2003",
    "url": "https://doi.org/10.1152/jn.00961.2003",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-joris2019": {
    "title": "Early Binaural Hearing: The Comparison of Temporal Differences at the Two Ears.",
    "authors": "Joris PX, van der Heijden M.",
    "year": "2019",
    "publication": "Annual review of neuroscience",
    "doi": "10.1146/annurev-neuro-080317-061925",
    "url": "https://doi.org/10.1146/annurev-neuro-080317-061925",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-midbrain2024": {
    "title": "Midbrain encodes sound detection behavior without auditory cortex.",
    "authors": "Lee TY, Weissenberger Y, King AJ, Dahmen JC.",
    "year": "2024",
    "publication": "eLife",
    "doi": "10.7554/elife.89950",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11651653/",
    "access": "fulltext",
    "supports": "2026-10-09核对正式版本全文、方法及图1—6：小鼠短click检测、下丘皮层接收神经元钙成像、短时光遗传抑制与双侧皮层损伤的不同结果；不能由行为解码推断下丘必要性，不能泛化到人类语言理解。"
  },
  "six-mne-connectivity": {
    "title": "MNE-Connectivity documentation",
    "authors": "MNE contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://mne.tools/mne-connectivity/stable/",
    "access": "documentation",
    "supports": "连续神经信号连接分析工具，与单纤维事件统计区分。"
  },
  "six-nerve-dopamine2026": {
    "title": "Dopaminergic modulation of low- and high-spontaneous rate type I auditory nerve fiber activity.",
    "authors": "Reijntjes DOJ, Manca M, Wu JS, Vincent PFY, Sharma K, Yi E, Tate G, Psoter KJ, Glowatzki E.",
    "year": "2026",
    "publication": "Journal of neurophysiology",
    "doi": "10.1152/jn.00484.2025",
    "url": "https://doi.org/10.1152/jn.00484.2025",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-neuron": {
    "title": "The NEURON Simulator",
    "authors": "NEURON contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.neuronsimulator.org/en/latest/",
    "access": "documentation",
    "supports": "通用细胞和网络仿真平台的官方文档。"
  },
  "six-nidcd-neuropathy": {
    "title": "Auditory Neuropathy",
    "authors": "NIDCD",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.nidcd.nih.gov/health/auditory-neuropathy",
    "access": "documentation",
    "supports": "毛细胞相关输出与神经响应的互补，听神经病解释。"
  },
  "six-nist-sound": {
    "title": "Absolute Pressure Calibrations of Microphones",
    "authors": "Victor Nedzelnitsky / NIST",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://nvlpubs.nist.gov/nistpubs/sp958-lide/html/053-055.html",
    "access": "documentation",
    "supports": "声压参考和校准可追溯性；基础公式与数值示例为定义的解析计算。"
  },
  "six-nist-units": {
    "title": "Definitions of the Units Radian, Neper, Bel, and Decibel",
    "authors": "Mills IM, Taylor BN, Thor AJ / NIST",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.nist.gov/publications/definitions-units-radian-neper-bel-and-decibel",
    "access": "documentation",
    "supports": "对数比值量及其定义方程，不把幅度公式无条件推广为功率公式。"
  },
  "six-numpy": {
    "title": "numpy.mean",
    "authors": "NumPy contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://numpy.org/doc/stable/reference/generated/numpy.mean.html",
    "access": "documentation",
    "supports": "均值计算入口，不自动提供声学校准。"
  },
  "six-oae-aging": {
    "title": "Reflection- and Distortion-Source Otoacoustic Emissions: Evidence for Increased Irregularity in the Human Cochlea During Aging.",
    "authors": "Abdala C, Ortmann AJ, Shera CA.",
    "year": "2018",
    "publication": "Journal of the Association for Research in Otolaryngology : JARO",
    "doi": "10.1007/s10162-018-0680-x",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6226410/",
    "access": "fulltext",
    "supports": "既有全文重点段落支持年龄相关的两类源变化及机械不均匀性解释；不预测个体细胞数量。"
  },
  "six-oae-calibration2026": {
    "title": "Serial Monitoring of Hearing With Otoacoustic Emissions: Effects of Forward Pressure Level Calibration.",
    "authors": "Abdala C, Benjamin T, Stiepan S, Luo P, Shera CA.",
    "year": "2026（2026-08-25 在线发表）",
    "publication": "Ear and hearing",
    "doi": "10.1097/aud.0000000000001883",
    "url": "https://pubmed.ncbi.nlm.nih.gov/42647103/",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要（作者所属大学公开记录）：20 名成人、每两个月同耳测试、持续一年；离散 SPL 与扫频 FPL 范式共同改变，5 人听阈变化子组为探索性证据。"
  },
  "six-oae-model2024": {
    "title": "Something in Our Ears Is Oscillating, but What? A Modeller's View of Efforts to Model Spontaneous Emissions.",
    "authors": "Wit HP, Bell A.",
    "year": "2024",
    "publication": "Journal of the Association for Research in Otolaryngology : JARO",
    "doi": "10.1007/s10162-024-00940-7",
    "url": "https://doi.org/10.1007/s10162-024-00940-7",
    "access": "abstract",
    "supports": "正式摘要支持 SOAE 的局部振子与整体模型比较；无自发发射不等于听力异常，不把 SOAE 与全部耳鸣等同。"
  },
  "six-oae-performance": {
    "title": "Cochlear Mechanisms and Otoacoustic Emission Test Performance.",
    "authors": "Go NA, Stamper GC, Johnson TA.",
    "year": "2019",
    "publication": "Ear and hearing",
    "doi": "10.1097/aud.0000000000000625",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC6309938/",
    "access": "fulltext",
    "supports": "既有全文比较源分离前后分类性能；整体与精细结构子组的结果分别说明。"
  },
  "six-openstax-neuro": {
    "title": "7.2 How Does Acoustic Information Enter the Brain?",
    "authors": "OpenStax",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://openstax.org/books/introduction-behavioral-neuroscience/pages/7-2-how-does-acoustic-information-enter-the-brain",
    "access": "documentation",
    "supports": "核对耳蜗神经、脑干到皮层主干及图7.12；图为教学简化，书及原图声明CC BY-NC-SA 4.0。"
  },
  "six-openstax-process": {
    "title": "7.3 How Does the Brain Process Acoustic Information?",
    "authors": "OpenStax",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://openstax.org/books/introduction-behavioral-neuroscience/pages/7-3-how-does-the-brain-process-acoustic-information",
    "access": "documentation",
    "supports": "中枢处理、皮层多区域与经验作用的教学框架。"
  },
  "six-pathway-network2026": {
    "title": "Rethinking hierarchy: the auditory system as an integrated cortical-subcortical network.",
    "authors": "Lohse M, Willmore BDB, King AJ.",
    "year": "2026",
    "publication": "Nature reviews. Neuroscience",
    "doi": "10.1038/s41583-026-01045-1",
    "url": "https://doi.org/10.1038/s41583-026-01045-1",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-peterson2021": {
    "title": "A simplified physiological model of rate-level functions of auditory-nerve fibers.",
    "authors": "Peterson AJ, Heil P.",
    "year": "2021",
    "publication": "Hearing research",
    "doi": "10.1016/j.heares.2021.108258",
    "url": "https://doi.org/10.1016/j.heares.2021.108258",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  },
  "six-rutherford2021": {
    "title": "Encoding sound in the cochlea: from receptor potential to afferent discharge.",
    "authors": "Rutherford MA, von Gersdorff H, Goutman JD.",
    "year": "2021",
    "publication": "The Journal of physiology",
    "doi": "10.1113/jp279189",
    "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC8127127/",
    "access": "fulltext",
    "supports": "核对公开全文重点机制、方法和限制段落。"
  },
  "six-scipy-circle": {
    "title": "scipy.stats.circmean",
    "authors": "SciPy contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.circmean.html",
    "access": "documentation",
    "supports": "圆周平均定义、相位范围与空样本；向量强度另外按本文公式计算。"
  },
  "six-scipy-welch": {
    "title": "scipy.signal.welch",
    "authors": "SciPy contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html",
    "access": "documentation",
    "supports": "谱密度与谱缩放、窗口、频率和单位说明。"
  },
  "six-sofa": {
    "title": "Spatially Oriented Format for Acoustics (SOFA)",
    "authors": "SOFA conventions contributors",
    "year": "官方资料（2026-10-09 核验）",
    "publication": "官方文档／教材",
    "url": "https://www.sofacoustics.org/mediawiki/index.php/General_information_on_SOFA",
    "access": "documentation",
    "supports": "空间声学数据规范与资源入口，不作为神经理论；包含官方工具箱链接。"
  },
  "six-tollin2003": {
    "title": "The lateral superior olive: a functional role in sound source localization.",
    "authors": "Tollin DJ.",
    "year": "2003",
    "publication": "The Neuroscientist : a review journal bringing neurobiology, neurology and psychiatry",
    "doi": "10.1177/1073858403252228",
    "url": "https://doi.org/10.1177/1073858403252228",
    "access": "abstract",
    "supports": "核对正式书目与原始摘要，仅使用摘要明确支持的机制或结论。"
  }
};
