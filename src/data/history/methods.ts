import { pair } from './catalog.ts';

// Model assumptions are kept separate from the historical account.
export const methods = [
  'M282:20 有七个主孔。表 1 只支持此处列出的两项平均间隔。试听按 f = 440 × 2^(音分/1200) 计算，单位 Hz。|Seven main holes on M282:20. The two displayed means come from Table 1. The comparison uses f = 440 × 2^(cents/1200) Hz.',
  '三层依次为 6+6+7、11+12+10、3+10。展开图舍去转角，示意音用指数衰减的两个正弦分量，第二分量频率任取主频的 2.74 倍。|Groups by tier are 6+6+7, 11+12+10 and 3+10. The rack is unfolded. Two decaying sinusoids use an illustrative secondary frequency 2.74 times the main one.',
  '振动段长度比例记作 r，基频取 220/r Hz。实物肠弦音色与张力未知。|With sounding length fraction r the model plays 220/r Hz. The gut string’s timbre and tension are unknown.',
  '原书术语仅在历史层使用。现代简式 f = 220 × 2^(步数/12) Hz。纵条按频率成比例绘制。|Historical terms stay in the account. Modern shorthand f = 220 × 2^(steps/12) Hz. Bar height scales with frequency.',
  '两份数字记录的对象是书页上的图，不是组织标本。保留原文件和彩色标记，扫描日期未核。|The files document published plates, not tissue specimens. Original files and colours are retained. Scan dates are unconfirmed.',
  '两条路径按同相相加，频率取 440 Hz。未模拟泵速、残余气体成分和罩壁模态。|Paths add in phase at 440 Hz. Pump speed, residual gas composition and wall modes are omitted.',
  '图用 52 × 52 个采样点。归一化位移绝对值小于 0.1 的区域标亮。没有计算沙粒碰撞。|A 52 by 52 grid highlights absolute normalised displacements below 0.1. Grain collisions are not simulated.',
  '计算曲线为压缩显示的衰减包络示意。音叉的标称频率与今天常见的参考音分开标注。|The drawing illustrates a compressed decay envelope. The catalogue frequency is kept separate from the comparison pitch.',
  '等距脉冲率 = 孔数 × 转速 / 60。交替孔列的周期是两个不同时间间隔的和。圆盘只展示孔序。|Uniform pulse rate = holes × rpm / 60. The alternating pattern repeats after two unequal gaps. The disc shows order only.',
  '图上四个腔体对应四个教学频带，不能据此推算整套藏品的件数。金线半功率点在中心两边各 35 Hz 处。|Four cavities represent teaching bands, not the size of the historic set. The model’s half-power points lie 35 Hz either side of centre.',
  '选项箭头是本次判断，勾叉按已知频率差自动标出。题序固定，未随机化，不能用于诊断。|Arrows record your choice. Marks compare it to the known difference. Order is fixed and the exercise is not diagnostic.',
  '横向 0 到 1 从远端指向基部。教学峰位取 0.18 + 0.31 log₂(f / 200 Hz)，包络取高斯形。频闪相位只改瞬时曲线。|Position runs from apex to base. A Gaussian envelope peaks at 0.18 + 0.31 log₂(f / 200 Hz). Strobe phase changes only the instantaneous trace.',
  '讲稿描述的是宽峰和局部触感。模型用 200–800 Hz 覆盖两个八度，端点为假设。峰位随频率对数右移，图中臂感范围不表示神经测量。|The account describes a broad peak and local sensation. The two-octave span uses assumed endpoints of 200 and 800 Hz. The peak moves right with log frequency. Touch is not a neural measurement.',
  '时差以毫秒计，等于毫米声程差除以 343。两耳幅度比取 10^(声级差/20)，用同一衰减系数留出余量。|Delay in milliseconds equals path difference in mm divided by 343. Amplitude ratio is 10^(level difference/20) with shared attenuation for headroom.',
  '固定回放方向，频率与扫描速度成正比。纵向夸大沟槽位移，波形只说明因果关系。|Playback direction is fixed. Frequency scales with scan speed. Groove depth is exaggerated to illustrate causality.',
  '频带的相对幅度系数取 0.8、0.45、0.65。载波是网页测试信号，包络来自计算，图中载频已压缩。|Relative band factors are 0.8, 0.45 and 0.65. Carriers are test signals, envelopes are computed and the plot compresses carrier cycles.',
  '两条轨迹对应两组高斯谐波权重，宽度参数取 100 和 145 Hz。第二条线越高，起始频率越高。|Two tracks control Gaussian harmonic weights with widths of 100 and 145 Hz. Higher starts represent higher frequencies.',
  '用文字重排两个档案条目的角色和次序。没有复制手稿页或为日记增补语句。|A textual comparison of roles and chronology, with no manuscript reproduction or invented diary entries.',
  '比较声路与能源。方框仅为信号路径，未标声学增益、体积或电池寿命。|Compare paths and power. Blocks encode the signal path only, with no assumed gain, volume or battery life.',
  '波形与方块只说明通道间时序，三行不表示原机电极数。选择研究用处理器作为可追溯的原型，避免混合不同临床装置。|Traces and blocks illustrate timing. Three lanes are not an electrode count. A single research processor anchors the model instead of a composite implant.',
].map(pair);
