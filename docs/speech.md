# 语音冗余 · Speech redundancy

[中文试听](https://betterci.github.io/n3-hearingpedia/museum/speech/) · [English](https://betterci.github.io/n3-hearingpedia/museum/speech/?lang=en)

在同一段录音上点击两种处理，再点「原声」。换一句时，先试上一轮最后听的算法。知道原句、熟悉说话人或听过同一段录音，都可能影响听懂多少。特别展区用于比较语音线索，不计入 23 件展品的盲测或护照。

## 六种处理

下表中的参数为本站教学选择。论文提供方法和研究背景。滤波器、发音人、语言、声级和任务与原研究有差别，无法直接套用识别率或阈值。

| 直达 | 听什么 | 本站处理与参考文献 |
| --- | --- | --- |
| [正弦波语音](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=sine) | 几条变化的频率能否传达语音 | 用 Praat Burg 估计 F₁–F₃，每 5 ms 取值，缺失帧插值。按局部能量加权，积分频率，合成 1、2 或 3 条正弦轨迹。跟踪误差和清辅音值得单独听辨。[Remez 等，1981](https://doi.org/10.1126/science.7233191) |
| [原子语音](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=atomic) | 只留各帧最强的少数频带，还能听出哪些词 | 用 [AtomicSound12.m](https://github.com/BetterCI/AtomicSound/blob/a23d8ad5649f910c9222380fd50a5bd3973b7797/AtomicSound12.m) 离线处理。每 10 ms 在 32 带中选出峰值最高的 1、3 或 6 带，用高斯脉冲调制带内时间精细结构。默认 3/32。研究背景见 [Kong 等，2025](https://doi.org/10.1121/10.0036144)。|
| [马赛克语音](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=mosaic) | 时间格变宽后，哪些音节更难听清 | 100–4400 Hz 的 17 个近似临界带，切成 20、80 或 160 ms 的小格。带限噪声经 5 ms 起落沿后，按格匹配原始分带信号 RMS，再叠加。有限阶滤波器会造成相邻带重叠。[Nakajima 等，2018](https://doi.org/10.3389/fnhum.2018.00149) |
| [噪声声码语音](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=vocoder) | 比较连续包络与马赛克的分格包络 | 150–6000 Hz 对数分为 2、4 或 8 带，各带全波整流后串联两级 64 Hz 低通，连续调制带限噪声。两法的频带和带宽也不同。不能用它推断人工耳蜗使用者的听感。[Shannon 等，1995](https://doi.org/10.1126/science.270.5234.303) |
| [间断语音](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=interrupted) | 缺口持续时间的作用 | 每秒 2、6 或 12 个周期，保留每个周期的前半，3 ms 起落沿。末尾可能不足一个周期。[Miller 与 Licklider，1950](https://doi.org/10.1121/1.1906584) |
| [局部倒放](https://betterci.github.io/n3-hearingpedia/museum/speech/?method=reversed) | 保持片段顺序但改变内部时序 | 每段长 30、80 或 160 ms，段内样本倒序，末段单独反转，2 ms 起落沿。分段边界也可能形成线索。[Saberi 与 Perrott，1999](https://doi.org/10.1038/19652) |

## 公开程序与本站参数

v1.7.1 的原子语音由 [BetterCI/AtomicSound](https://github.com/BetterCI/AtomicSound/tree/a23d8ad5649f910c9222380fd50a5bd3973b7797) 生成。该仓库 README 署名 Fanhui Kong、Huali Zhou、Qinglin Meng、Nengheng Zheng，说明用途为学术研究。本站仅发布处理后的 FLEURS 片段及调用脚本。上游程序和示例录音均未打包。正式论文和代码版本的条件需分别核对。

- MATLAB R2024a Update 8，Signal Processing Toolbox。按 [testAtomicSound12.m](https://github.com/BetterCI/AtomicSound/blob/a23d8ad5649f910c9222380fd50a5bd3973b7797/testAtomicSound12.m) 设定参数。示例的 `max_Ch_num` 为 2。这里分别取 1、3、6，复现脚本每次以 287 初始化并列峰的随机选择。
- 16 kHz，预加重开启，80–7990 Hz 按 ERB 率等分 32 带，Butterworth 滤波器组。取 Hilbert 包络，`env_cut` 输入为 200 Hz，主程序依每秒 100 帧将截止频率限制在 50 Hz。
- 每帧 160 点，各带独立取包络峰所在时刻，再做跨带排序。3/32 每秒选择 300 个位置，不能据此估算保留的语音信息比例。高斯窗宽随频带变化，载波为各带原有时间精细结构，关闭额外抖动与频谱扩散。
- 在项目根目录运行 MATLAB 命令 `addpath('scripts')` 和 `prepare_atomic_speech('本地的AtomicSound目录')`。只需公开仓库中上述版本的 AtomicSound12.m、mybandpassfilterbank.m、hz2erb.m、erb2hz.m。脚本检查各带输出之和、总均方根、长度和量化误差。第二个可选参数指定输出目录。
- v1.7.0 曾用浏览器内的简化合成器，按 400 帧/秒、固定窗宽及纯音载波处理。新版的变化包括选带数、帧率、取样方法、分带、窗宽和载波。跨版本试听不能单独归因于选带数。

## 展示与人工试听

- 用 `node scripts/speech-art.mjs` 生成六幅原创封面，图形投影和播放光迹共用 [几何定义](../src/museum/speech-shapes.ts)。播放头决定光迹位置，40 ms 窗的实际输出均方根幅度控制亮度。画面的颗粒数和断口数仅为艺术构图，声谱图才是刺激的时频表示。

- 普通话和英语各 3 段，取自 [Google FLEURS](https://huggingface.co/datasets/google/fleurs) 验证集，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。截取内容随语言不同，不能视作严格配平的双语刺激。[录音编号和裁切时间](../public/museum/credits.txt) · [轨迹提取](../scripts/prepare-listening.py) · [浏览器处理](../src/museum/speech-dsp.ts) · [原子语音生成](../scripts/prepare_atomic_speech.m)
- 16 kHz 单声道复制到双耳，所有版本都做 8 ms 起落沿。数字均方根幅度目标为 0.073，峰值上限 0.72，随后再由博物馆音量控制。响度和耳旁声压未做物理校准。两种噪声使用固定随机种子。声谱图为 512 点 Hann 窗，统一色标。
- 自动检查用 `node --test scripts/speech.test.mjs` 覆盖 6 段原声与 108 个处理条件。用 `node scripts/speech-browser.mjs` 在本地预览中检查点击、键盘、触控、静音启动、声道、语言、原句和参数直达。浏览器依赖与[博物馆](museum.md)一致。
- 待人工听辨。每种语言请熟练听者在安静环境、小音量下先听一个未见过的句子，写下听到的词和不确定处，再与原声核对。换一句后换一种方法，跨听者轮换首听条件。记录语言、材料、方法、参数、播放设备、重复次数、是否已知文本及原话。核查共振峰是否异常跳动、短音是否掩盖辅音和边界有无爆音。若计划参加站内盲测，应先完成盲测，避免接触重复材料。
