# n³ Museum of Auditory Illusions · 听觉错觉博物馆

> v1.8.0 增加[十件声音作品及复现说明](invisible.md)。
>
> v1.7.0 增加[语音冗余特别展区](speech.md)。口型、语言材料、时序和试测方法见[第二阶段记录](listening-study.md)。本页保留建馆记录，[科学复核](#科学复核)与[信号核验](#信号核验)按当前实现更新。

v1.5.0 · 2026-12-28 · 科学展签待同行审阅

[中文入口](https://betterci.github.io/n3-hearingpedia/museum/) · [English](https://betterci.github.io/n3-hearingpedia/museum/?lang=en) · [五分钟精选](https://betterci.github.io/n3-hearingpedia/museum/shepard/?tour=5) · [素材署名与许可](../public/museum/credits.txt)

参观时先调低设备音量。左右耳检查各播放两个 440 Hz 短音。建议先完整播放，自由写下观察或选“暂不确定”，再展开原理。点图可改变条件并播放，下方另有按钮、键盘可调的参数和随机盲听。随时用停止键或 Esc 停止。关闭单声道混音和空间增强。播放设备若不适合，请换展品，不要靠增大音量寻找错觉。

## 基线审查与取舍

本工作树从 BetterCI/n3-hearingpedia 的 3c43c5a 开始。该版有 175 篇内容、65 部短片和 104 项实验目录资源，未发现 AGENTS.md。原目录中旧版和未提交工作完整保留。按 README、设计说明、现有导航、搜索、站点地图和 Pages 工作流整合。使用正式 BASE_PATH 和 SITE_URL 生成链接、canonical 与纪念卡二维码。

保留“听觉幻觉”词条的原题和链接，展厅采用“听觉错觉”，限定为外部刺激引发的现象。比对了声音与错觉实验、首页信号生成、场景分析实验室和相关短片字幕，包括《雨中长音》《没有尽头的楼梯》《撞上了吗？》。旧实验适合参数讲解，有的单侧对照复制到双耳，有的用任意时间切片或要求上传媒体。展馆沿用 core 的采样率、窗、噪声与声级工具和 dsp 的 FFT，重新制作刺激，对单耳按钮只保留指定输出。麦格克不要求访客上传。言语缺口对准可辨认的摩擦段附近，避免声称任意缺口刚好对应一个完整音素。原词条、实验、短片和知识图谱保留原有地址。图谱定位使用既有 concept 参数。

## 展品与科学依据

每件展品的物理条件与数学表达式可在揭晓后的研究层展开。以下序号对应文末文献。展签区分知觉机制、现象、错觉和信号处理。采用教学改编参数，未声称严格复现论文实验。

### 1 · 永无止境的声音 / Endless sounds

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [第十三级台阶](https://betterci.github.io/n3-hearingpedia/museum/shepard/) | 谢泼德音阶 / Shepard scale | 知觉错觉 | 耳机或扬声器 | 20 |
| [光井](https://betterci.github.io/n3-hearingpedia/museum/risset/) | 谢泼德–里塞连续滑音 / Shepard–Risset glissando | 知觉错觉 | 耳机或扬声器 | 1, 20 |
| [钟面两端](https://betterci.github.io/n3-hearingpedia/museum/tritone/) | 三全音悖论 / Tritone paradox | 知觉错觉 | 耳机或扬声器 | 25, 20 |

### 2 · 大脑补全的声音 / Filling the gaps

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [雨帘之后](https://betterci.github.io/n3-hearingpedia/museum/continuity/) | 听觉连续性错觉 / Continuity illusion | 知觉错觉 | 耳机或扬声器 | 17, 18 |
| [遗失的电报](https://betterci.github.io/n3-hearingpedia/museum/restoration/) | 音素恢复范式 / Phonemic restoration | 知觉错觉 | 耳机或扬声器 | 18, 19 |
| [隐形琴弦](https://betterci.github.io/n3-hearingpedia/museum/residue/) | 缺失基频 / Missing fundamental | 知觉机制 | 耳机或扬声器 | 2 |
| [林间脚步](https://betterci.github.io/n3-hearingpedia/museum/stream/) | 听觉流分离 / Auditory streaming | 知觉机制 | 耳机或扬声器 | 3, 30 |

### 3 · 两只耳朵的秘密 / Secrets of two ears

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [换座的双子](https://betterci.github.io/n3-hearingpedia/museum/octave/) | 八度错觉（Deutsch） / Deutsch octave illusion | 知觉错觉 | 需立体声耳机 | 22, 23, 24 |
| [交织的溪流](https://betterci.github.io/n3-hearingpedia/museum/scale/) | 音阶错觉（Deutsch） / Deutsch scale illusion | 知觉错觉 | 需立体声耳机 | 21, 3 |
| [雾中灯塔](https://betterci.github.io/n3-hearingpedia/museum/huggins/) | 哈金斯音高 / Huggins pitch | 听觉现象 | 需立体声耳机 | 4 |
| [两只摆钟](https://betterci.github.io/n3-hearingpedia/museum/beats/) | 双耳节拍 / Binaural beats | 听觉现象 | 需立体声耳机 | 5 |
| [潜水来信](https://betterci.github.io/n3-hearingpedia/museum/bmld/) | 双耳去掩蔽 / Binaural unmasking | 知觉机制 | 需立体声耳机 | 6 |

### 4 · 眼睛改变了耳朵 / Listening with your eyes

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [无声的证人](https://betterci.github.io/n3-hearingpedia/museum/mcgurk/) | 麦格克效应 / McGurk effect | 知觉错觉 | 需观看屏幕 | 28, 29 |
| [夜航浮标](https://betterci.github.io/n3-hearingpedia/museum/vent/) | 腹语效应 / Ventriloquism | 知觉错觉 | 需立体声耳机和屏幕 | 7 |
| [相遇的一刻](https://betterci.github.io/n3-hearingpedia/museum/bounce/) | 声音诱导的视运动碰撞错觉 / Audiovisual stream–bounce | 知觉错觉 | 需观看屏幕 | 8 |

### 5 · 会变形的语言 / Words in flux

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [陌生的合唱](https://betterci.github.io/n3-hearingpedia/museum/phantom/) | 幻影词范式 / Phantom words | 知觉错觉 | 建议两侧音箱 | 32, 9 |
| [一句话的旅行](https://betterci.github.io/n3-hearingpedia/museum/song/) | 语音变歌错觉 / Speech-to-song illusion | 知觉错觉 | 耳机或扬声器 | 26, 27, 31 |
| [回声墨迹](https://betterci.github.io/n3-hearingpedia/museum/verbal/) | 言语转换效应 / Verbal transformation | 知觉错觉 | 耳机或扬声器 | 9, 30 |
| [三支口哨](https://betterci.github.io/n3-hearingpedia/museum/sine/) | 正弦波语音 / Sine-wave speech | 信号处理演示 | 耳机或扬声器 | 10 |

### 6 · 声音的空间魔法 / Sound in space

| 展品 | 主题 | 类型 | 设备 | 依据 |
|---|---|---|---|---|
| [岩壁快门](https://betterci.github.io/n3-hearingpedia/museum/precedence/) | 优先效应 / Precedence effect | 知觉机制 | 需立体声耳机 | 11, 12 |
| [空椅子](https://betterci.github.io/n3-hearingpedia/museum/pan/) | 幻象声源与侧化 / Phantom image and lateralisation | 知觉机制 | 需立体声耳机 | 13 |
| [石子过河](https://betterci.github.io/n3-hearingpedia/museum/salt/) | 听觉空间跳跃范式 / Auditory saltation | 知觉错觉 | 需立体声耳机 | 14, 33, 16 |
| [风停以后](https://betterci.github.io/n3-hearingpedia/museum/motion/) | 运动适应与位置后效 / Motion adaptation and positional aftereffect | 听觉现象 | 需立体声耳机 | 15 |

## 科学复核

本轮核对常设展的中英文展签、声音合成、图示、对照条件和试测记录，并对照语音特展与声音作品的处理脚本和素材。下列结论适用于本馆的教学版本。听者能否听出错觉、错觉强度以及个体差异仍需独立听辨试验。

| 项目 | 核对结果与解释范围 |
|---|---|
| 空间跳跃 | 六声的两端为 ±9 dB 耳间声级差。中间对照每步改变 3.6 dB，不能换算成等距空间位置。慢放时相邻声的起点间隔为 240 ms。参见 [Phillips 与 Hall（2001）](https://pubmed.ncbi.nlm.nih.gov/11572364/)。 |
| 运动适应 | 两个方向交换左右声道。固定中央探针的噪声样本及电平，使其在向左、向右和单独播放时逐样本一致。单次报告不能区分位置偏移与反向运动感，参见 [Ehrenstein（1994）](https://doi.org/10.1068/p231249)。 |
| 双耳听觉 | “潜水来信”标注稳态纯音与宽带噪声的标称信噪比。要定量报告掩蔽级差，还需分别估计两种相位条件的[检测阈值](https://pubmed.ncbi.nlm.nih.gov/10530018/)。缺失基频仅指测试音，前面的参照音含基频。 |
| 语音与视听 | 对齐原声提示与正弦重合成的时轴。普通话的两组声音来自同一位说话人，英语演示的第二组口型没有独立标定。不能用重复次数推断独立样本数或跨语言效应，详见[材料记录](listening-study.md)。 |
| 两个特展 | 核对包络低通、基频扰动作用的分音、共振模态数及渐变前的合成参数。[Praat Burg 分析](https://fon.hum.uva.nl/praat/manual/Sound__To_Formant__burg____.html)的 25 ms 指有效窗长，实际分析窗为 50 ms。 |
| 盲听与试测 | 展厅自由盲听每轮独立抽取，允许重复，播放时隐藏条件标签。试测页面沿用分配表。固定条件按实际数值显示和记录，不适用的参数留空，详见 [N3-AV-2.1](listening-study.md)。 |

本轮对 23 件常设展品的 71 个条件分别比较参数两端的输出。18 个固定或不适用的条件均不受滑块旧值影响。另有 5 个条件只改变画面，声音按设计保持一致。“风停以后”另查了 6 至 24 次扫动的全部 19 档。自动化检查使用以下命令。

```sh
node --test scripts/museum.test.mjs scripts/listening.test.mjs scripts/speech.test.mjs scripts/invisible.test.mjs
node scripts/listening-handout.mjs --check
```

66 项专项测试通过。浏览器测试使用静音输出，核对播放时钟、操作与记录。设备的实际声压、视听延迟和听者的知觉均需另行测量。

## 信号核验

下表来自 node --test scripts/museum.test.mjs 的默认条件。取 16 kHz 原始双声道浮点缓冲区，中文为默认语料。RMS 是整段有效值，包括静默，r(0) 是扣除均值后的零滞后相关。峰值按两耳中较大者计。输出另乘默认增益 0.14（约 −17.1 dB，最高 0.50），不折算环境声压。短促声的整段有效值很低，不能据此提高音量。所有有声及静音对照按设计测试，覆盖参数最小值、默认值和最大值。

| 展品 | 秒 | 峰值 dBFS | 左 RMS dBFS | 右 RMS dBFS | r(0) |
|---|---:|---:|---:|---:|---:|
| 第十三级台阶 | 6.24 | -13.01 | -18.63 | -18.63 | 1.00000 |
| 光井 | 9 | -14.04 | -18.89 | -18.89 | 1.00000 |
| 钟面两端 | 2 | -13.01 | -19.76 | -19.76 | 1.00000 |
| 雨帘之后 | 3.6 | -5.77 | -22.09 | -22.09 | 1.00000 |
| 遗失的电报 | 6.38 | -2.68 | -22.61 | -22.61 | 1.00000 |
| 隐形琴弦 | 3.8 | -10.03 | -20.56 | -20.56 | 1.00000 |
| 林间脚步 | 7.56 | -16.00 | -21.79 | -21.79 | 1.00000 |
| 换座的双子 | 4 | -16.00 | -19.16 | -19.16 | 0.00007 |
| 交织的溪流 | 3.84 | -16.00 | -19.16 | -19.16 | -0.00056 |
| 雾中灯塔 | 4.096 | -8.77 | -21.12 | -21.12 | 0.97943 |
| 两只摆钟 | 4 | -16.25 | -19.28 | -19.28 | -0.00386 |
| 潜水来信 | 3.6 | -14.99 | -20.29 | -20.29 | 0.99632 |
| 无声的证人 | 4.8 | -3.97 | -22.03 | -22.03 | 1.00000 |
| 夜航浮标 | 3.2 | -14.31 | -35.33 | -35.33 | 1.00000 |
| 相遇的一刻 | 3.2 | -14.31 | -40.01 | -40.01 | 1.00000 |
| 陌生的合唱 | 9.16 | -9.99 | -21.73 | -21.73 | -0.00126 |
| 一句话的旅行 | 16.76 | -2.38 | -23.16 | -23.16 | 1.00000 |
| 回声墨迹 | 20.2 | -7.78 | -22.49 | -22.49 | 1.00000 |
| 三支口哨 | 2.95 | -5.81 | -22.90 | -22.90 | 1.00000 |
| 岩壁快门 | 3.1 | -14.92 | -42.63 | -42.63 | -0.00221 |
| 空椅子 | 3 | -9.07 | -20.93 | -20.93 | 1.00000 |
| 石子过河 | 3.18 | -10.22 | -32.36 | -32.36 | 0.63028 |
| 风停以后 | 14.95 | -6.26 | -21.66 | -21.59 | 0.76879 |

共用一条音频时钟。Web Audio 在硬件采样率下重采样整个双声道 AudioBuffer。12 ms 首尾渐变与快速停声衰减独立生效。新播放取消旧的异步准备。真机编解码、耳机串扰与系统音效均可能改变结果。

- 音高组检查分量频率、循环相关、滑音跨圈和三全音比值。连续性组检查缺口为零、保留与替换之差、目标是否存在、音流节拍。双耳组验证逐槽频率、单耳静音、交换、哈金斯等幅及相位转折、目标信噪比与反相。相位检查在渐变前进行。
- 视听组以帧图集读取同一音频时间点，核对两组口型共用的音轨和 4.8 s 时长、光点刺激两耳相等及碰撞声偏移。语言组核对两种语料的切片、重复一致性与正弦轨迹。空间组检查 0、1、5、40、80 ms 延迟相关峰、声级比、跳跃两端 ±9 dB 和运动后探针相等。

## v1.5.0 建馆验收与复查

使用 Node 24，在独立工作树运行 pnpm install --frozen-lockfile、pnpm check、node --test scripts/*.test.mjs、pnpm build 和 pnpm verify。全套 428 项测试通过，包含 30 项博物馆测试。站点地图 334 个 URL，搜索目录 448 个条目，校验 55,548 个内部链接，无失效链接。另由 scripts/verify-discovery.mjs 核验展品目录、英中名称及词条、实验、短片、人物、知识地图的返回链接。23 件展品关联 9 个主题词条、9 位研究者、16 部短片和 15 项实验。人物链接按延伸阅读主题选择，发现者与原始出处另列在展签里。

桌面中文和移动英文各完成 23 件展品的播放、提交、揭晓、比较以及复位流程。另在 390 与 1440 像素宽度逐个定位 18 个相关地图节点，检查展品入口及切换与清除选择。Chrome 48 kHz 音频图中抽查左右耳检查信号，非指定通道为零，哈金斯音高两通道有输出，停止后归零。

浏览器测试使用 pnpm preview 和 node scripts/museum-browser.mjs。可用 MUSEUM_PREVIEW 指定带末尾斜杠的站点根，PLAYWRIGHT_PATH 指向本机 Playwright 包，CHANNEL 默认 chrome。截图写到被 Git 忽略的 artifacts/museum-views/。无头浏览器静音输出，实际创建 AudioContext 并推进播放时钟。测试不代表已经用真机耳机或真人听辨完成有效性研究。

## 人工试听清单

每件分别用有线立体声耳机、普通音箱或展签指定设备做一次盲听，先口述再揭晓。比较至少两个条件，记录设备、浏览器、默认音量是否舒适、哪一刻出现或消失以及没有变化的情况。不要按预期答案打分。请一名中文和一名英语熟练者审阅各自语音材料，另用手机、蓝牙和投影屏检查延迟。下列项目尚待人工审阅。

- [ ] 第十三级台阶 · 上行组合 / 单线回绕 / 下行组合。图中的楼层表示物理音级。听者可能注意到某条分量回绕。
- [ ] 光井 · 上行组合 / 单线回绕 / 下行组合。转一圈恢复的是频谱结构，相位未必相同。单线对照有意在每圈淡出。
- [ ] 钟面两端 · 相隔六格 / 相隔一格 / 调换次序。一对音不能推断母语背景或绝对音高能力。
- [ ] 雨帘之后 · 噪声替换 / 移除噪声 / 保留原声并加噪 / 完整原声。感到连续不代表脑内逐点重画了波形。静默对照也改变了边缘线索。
- [ ] 遗失的电报 · 噪声替换 / 移除噪声 / 保留原声并加噪 / 完整原声。按摩擦噪声区间定中心，长窗口会碰到相邻音。两种语言的语境不等价。
- [ ] 隐形琴弦 · 去掉第一分音 / 完整谐波列 / 只留第二分音。本例无法区分时间和频谱理论。回放失真也可能产生低频分量。
- [ ] 林间脚步 · 原速 / 放慢 / 只留低声。短序列未必出现切换，分流也不等于没听到某个音。
- [ ] 换座的双子 · 交替换耳 / 两耳相同 / 各守一侧。抑制、融合及音高与位置分开选择的解释仍有争论。
- [ ] 交织的溪流 · 交错传送 / 按音区分配 / 各走一向。按音区重排是可能听法的声学对照。左右归属没有固定答案。
- [ ] 雾中灯塔 · 窄带转相 / 两耳同噪声 / 参照纯音。图示为加窗前的合成频点。混单声道会产生物理谱谷，不能代替单耳检查。
- [ ] 两只摆钟 · 每耳一音 / 两耳均混合 / 两耳同频。听见拍动不能证明注意力、睡眠或脑节律改变。
- [ ] 潜水来信 · 目标反相 / 目标同相 / 仅噪声。左右相减只能说明差异。测量掩蔽级差还需在两种条件下估计阈值。
- [ ] 无声的证人 · 第二组口型 / 第一组口型 / 只听 / 只看。普通话用 ba 或 pa 的录音配原口型或 ka 口型。英语演示取自 The Plant Yourself Podcast，未标定第二组发音部位。蓝牙延迟与说话人都会影响结果，不能推断日常唇读获益。
- [ ] 夜航浮标 · 同步点亮 / 遮住亮点 / 晚亮半秒。耳机中线与屏幕有深度差，不能直接套用自由声场的偏移角。
- [ ] 相遇的一刻 · 有声 / 静音。声响也会捕获注意。单次回答不能区分注意和跨感觉整合。
- [ ] 陌生的合唱 · 交错 / 同序 / 单次。本站用“图、书”和英语片段另制。音箱串音属于此体验，耳机有时效果较弱。
- [ ] 一句话的旅行 · 相同片段 / 只听一遍 / 改变中间各遍的起点。教学选段没有经过听众筛选。韵律、语言经历与材料都可能影响转变。
- [ ] 回声墨迹 · 相同片段 / 只听一遍 / 加长间隔。不一定出现转换。词义变淡和真的听见另一个词要分开记录。
- [ ] 三支口哨 · 正弦重合成 / 听原声 / 原声后再听。自动共振峰可能误跟踪，尤其在清辅音处。提示后的识别不能当作无提示成绩。
- [ ] 岩壁快门 · 延迟副本 / 同时 / 长延迟。左右分耳呈现是简化类比，房间里每个声源通常会到达双耳。
- [ ] 空椅子 · 同一信号 / 分离噪声 / 正中。耳机常产生头内声像。声级差无法唯一换算为空间角度。
- [ ] 石子过河 · 仅两端 / 声级差等步变化 / 慢放两端。沿用 Phillips 和 Hall（2001）的六声和 9 dB 耳间声级差设计，脉冲形状为本站设定。听成移动不一定意味着定位到中间。
- [ ] 风停以后 · 向右扫 / 向左扫 / 仅探针。缩短的体验可能很弱。若想测量偏移，需随机方向并多次调节探针位置。

## 使用边界与扩展

教师模式默认锁住揭晓。课堂随机只在不依赖耳机或分开音箱的展品中抽取。展览模式关闭记录和收藏，闲置两分钟返回入口。它是网页展览模式，实体馆仍需配置系统级单应用锁定、输出限幅、设备清洁和现场巡检。投影全屏由浏览器管理，跨页后可能需要重新进入。使用本机存储的护照只记录展品编号，观察文字仅在当前页和主动下载的 JSON 中。无后台收集、参与者身份或临床评分。

- 目录、展签和文献分别在 src/museum/catalog.ts、guide.ts、sources.json，人物主题映射在 profiles.ts。新增稳定 ID 后补齐 sound.ts、display.ts、touch.ts 及对应测试。优先扩展同一个纯函数刺激库和双语元数据。不要复用已发布的 ID。可按展厅拆分数据与图形模块，保留类型检查及静态路由。
- scripts/museum-art.mjs 生成艺术图。scripts/prepare-museum.py 从署名文件指向的 WebM 和现有站内录音提取语音、帧图集及 Burg 轨迹。构建使用已提交的资产，不在构建时联网或依赖 Python。生成脚本需 numpy、soundfile、praat-parselmouth 和 imageio-ffmpeg。
- 优先补充经授权的普通话视听音节、不同说话人的平行句与独立听者筛选，再做实体耳机与音箱的校准试验。需要研究数据时应另行设计知情同意、招募、试次随机化、延迟校准及分析方案。当前报告只表示个人体验。

## 检索与文献

2026-12-28 按展品名、研究者及引文追溯检索，结合 Crossref 书目、PubMed 摘要、期刊页面、UC San Diego 作者资料与站内既有证据记录。重点核对作者、题名、年份、DOI、刺激条件和解释范围。1969 年 Risset 的来源为会议摘要，幻影词使用作者说明与作品集，未为其编造论文或 DOI。1999 年优先效应条目为综述。其余包括经典实验和后续研究。检索不构成系统综述或全套全文复核。

1. J. C. Risset (1969). [Pitch Control and Pitch Paradoxes Demonstrated with Computer-Synthesized Sounds](https://doi.org/10.1121/1.1973626) · 10.1121/1.1973626
2. J. F. Schouten, R. J. Ritsma, B. Lopes Cardozo (1962). [Pitch of the Residue](https://doi.org/10.1121/1.1918360) · 10.1121/1.1918360
3. Albert S. Bregman, Jeffrey Campbell (1971). [Primary auditory stream segregation and perception of order in rapid sequences of tones.](https://doi.org/10.1037/h0031163) · 10.1037/h0031163
4. E. M. Cramer, W. H. Huggins (1958). [Creation of Pitch through Binaural Interaction](https://doi.org/10.1121/1.1909628) · 10.1121/1.1909628
5. J. C. R. Licklider, J. C. Webster, J. M. Hedlun (1950). [On the Frequency Limits of Binaural Beats](https://doi.org/10.1121/1.1906629) · 10.1121/1.1906629
6. Ira J. Hirsh (1948). [The Influence of Interaural Phase on Interaural Summation and Inhibition](https://doi.org/10.1121/1.1906407) · 10.1121/1.1906407
7. David Alais, David Burr (2004). [The ventriloquist effect results from near-optimal bimodal integration](https://doi.org/10.1016/j.cub.2004.01.029) · 10.1016/j.cub.2004.01.029
8. Robert Sekuler, Allison B. Sekuler, Renee Lau (1997). [Sound alters visual motion perception](https://doi.org/10.1038/385308a0) · 10.1038/385308a0
9. Richard M. Warren (1961). [Illusory changes of distinct speech upon repetition—The verbal transformation effect](https://doi.org/10.1111/j.2044-8295.1961.tb00787.x) · 10.1111/j.2044-8295.1961.tb00787.x
10. R. E. Remez, P. E. Rubin, D. B. Pisoni, T. D. Carrell (1981). [Speech perception without traditional speech cues](https://doi.org/10.1126/science.7233191) · 10.1126/science.7233191
11. H. Wallach, E. B. Newman, M. R. Rosenzweig (1949). [The precedence effect in sound localization](https://doi.org/10.2307/1418275) · 10.2307/1418275
12. Ruth Y. Litovsky, H. Steven Colburn, William A. Yost, Sandra J. Guzman (1999). [The precedence effect](https://doi.org/10.1121/1.427914) · 10.1121/1.427914
13. William A. Yost (1981). [Lateral position of sinusoids presented with interaural intensive and temporal differences](https://doi.org/10.1121/1.386775) · 10.1121/1.386775
14. Christine D. Bremer, John B. Pittenger, Rik Warren, James J. Jenkins (1977). [An Illusion of Auditory Saltation Similar to the Cutaneous "Rabbit"](https://doi.org/10.2307/1421738) · 10.2307/1421738
15. Walter H Ehrenstein (1994). [Auditory Aftereffects following Simulated Motion Produced by Varying Interaural Intensity or Time](https://doi.org/10.1068/p231249) · 10.1068/p231249
16. Susan E Boehnke, Dennis P Phillips (2005). [Auditory Saltation in the Vertical Midsagittal Plane](https://doi.org/10.1068/p5140) · 10.1068/p5140
17. Lars Riecke, A. John van Opstal, Rainer Goebel, Elia Formisano (2007). [Hearing Illusory Sounds in Noise: Sensory-Perceptual Transformations in Primary Auditory Cortex](https://doi.org/10.1523/JNEUROSCI.2713-07.2007) · 10.1523/JNEUROSCI.2713-07.2007
18. Richard M. Warren (1970). [Perceptual Restoration of Missing Speech Sounds](https://doi.org/10.1126/science.167.3917.392) · 10.1126/science.167.3917.392
19. Matthew K. Leonard, Maxime O. Baud, Matthias J. Sjerps, Edward F. Chang (2016). [Perceptual restoration of masked speech in human cortex](https://doi.org/10.1038/ncomms13619) · 10.1038/ncomms13619
20. Roger N. Shepard (1964). [Circularity in Judgments of Relative Pitch](https://doi.org/10.1121/1.1919362) · 10.1121/1.1919362
21. Diana Deutsch (1975). [Two-channel listening to musical scales](https://doi.org/10.1121/1.380573) · 10.1121/1.380573
22. Diana Deutsch (1974). [An auditory illusion](https://doi.org/10.1038/251307a0) · 10.1038/251307a0
23. Christopher D. Chambers, Jason B. Mattingley, Simon A. Moss (2002). [The octave illusion revisited: Suppression or fusion between ears?](https://doi.org/10.1037/0096-1523.28.6.1288) · 10.1037/0096-1523.28.6.1288
24. Diana Deutsch (2004). [The octave illusion revisited again.](https://doi.org/10.1037/0096-1523.30.2.355) · 10.1037/0096-1523.30.2.355
25. Diana Deutsch (1986). [A Musical Paradox](https://doi.org/10.2307/40285337) · 10.2307/40285337
26. Diana Deutsch, Trevor Henthorn, Rachael Lapidis (2011). [Illusory transformation from speech to song](https://doi.org/10.1121/1.3562174) · 10.1121/1.3562174
27. Kankamol Jaisin, Rapeepong Suphanchaimat, Mauricio A. Figueroa Candia, Jason D. Warren (2016). [The Speech-to-Song Illusion Is Reduced in Speakers of Tonal (vs. Non-Tonal) Languages](https://doi.org/10.3389/fpsyg.2016.00662) · 10.3389/fpsyg.2016.00662
28. Harry McGurk, John MacDonald (1976). [Hearing lips and seeing voices](https://doi.org/10.1038/264746a0) · 10.1038/264746a0
29. Kristin J. Van Engen, Zilong Xie, Bharath Chandrasekaran (2017). [Audiovisual sentence recognition not predicted by susceptibility to the McGurk effect](https://doi.org/10.3758/s13414-016-1238-9) · 10.3758/s13414-016-1238-9
30. Daniel Pressnitzer, Jean-Michel Hupé (2006). [Temporal Dynamics of Auditory and Visual Bistability Reveal Common Principles of Perceptual Organization](https://doi.org/10.1016/j.cub.2006.05.054) · 10.1016/j.cub.2006.05.054
31. Yan Chen, Adam Tierney, Peter Q. Pfordresher (2025). [Speech-to-song transformation in perception and production](https://doi.org/10.1016/j.cognition.2024.105933) · 10.1016/j.cognition.2024.105933
32. Diana Deutsch (2003). [Phantom Words and Other Curiosities (Philomel Records) · UC San Diego](https://deutsch.ucsd.edu/psychology/pages.php?i=211)
33. D. P. Phillips, S. E. Hall (2001). [Spatial and temporal factors in auditory saltation](https://doi.org/10.1121/1.1396329) · 10.1121/1.1396329
