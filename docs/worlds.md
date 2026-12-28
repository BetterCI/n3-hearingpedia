# n³ Hearing Worlds · v1.9.0

[听觉世界模拟器](https://betterci.github.io/n3-hearingpedia/worlds/) · [English](https://betterci.github.io/n3-hearingpedia/worlds/?lang=en) · [课堂与展厅](https://betterci.github.io/n3-hearingpedia/worlds/?kiosk=1)

2026-12-29 教学初版。尚待听觉科学、临床、无障碍和真人试听审阅。全站发布子路径由 BASE_PATH 设定。下面的路径相对 worlds/。推荐先听清晨森林，再在餐厅换听者，最后复制一路声码器只改通道数。

## 八个世界

|地址|体验|边界|
|---|---|---|
|animal/ 万物之耳|人、犬、猫、小鼠、大象、蝙蝠、宽吻海豚、白鲸、仓鸮、金丝雀、牛蛙、大洋蟋蟀。对数频段条、回波距离与独立的虎鲸实测 ABR|听域与测试跨度分列说明。探针用人为选定的参数，不能反推感质、行为阈、精细频率或时域分辨率|
|life/ 一生的听觉|0–79 岁。20–79 岁每十岁一组，原表两性分组，七频率、三个分位数。可复制比较|仅示意外周频段变化。20 岁以下保留原声，读发育证据。不模拟认知、双耳或注意力年龄|
|loss/ 听见与听清|六频点两耳拖动、十个虚构预设，独立比较衰减、重振近似、展宽和包络平滑|传导性仅模拟衰减。切迹不确定病因。关闭衰减后不再叠加重振|
|tech/ 电子耳朵|线性、WDRC、指向、已知轨道抑制、远麦、降频、骨导带限示意、双模、双侧 CI 及五类声码器|独立教学实现，无处方、刺激电流或设备指标。双模右路使用 WDRC|
|space/ 走进声音空间|三维投影、俯视拖放，距离、高度、头向、遮挡、墙吸收、尾声与隐藏定位。任务记录环形误差|几何近似。未用个体 HRTF 或实测 BRIR。投影中波环以 1/100 速度示意传播，照片为背景|
|party/ 鸡尾酒会|三条真人句子与环境轨，选择目标、句组、干扰数、速度、空间分离、源端 SNR，关键词与即时费力自评|FLEURS 标签与图中人物无关，字幕来自转写。无引导口型、自动评分模型或标准化测验|
|beyond/ 超越人耳|蝙蝠、昆虫、须鲸、地震、火山、涌浪、结构与电磁振荡的八个数学算例|没有实测地球物理数据。A 路为环境声。B 路只生成映射后的示例，真空中没有空气声传播|
|future/ 未来的耳朵|已知方向增益、手选关注目标、2035 双语文本和 2050 多模态情境|概念叙事。没有脑电、视线检测、实时翻译或 AI 推理。分轨增益确实作用于音频|

## 声景、条件与配置

[目录](../src/worlds/catalog.ts) 同时生成独立页面、图像、站点地图和关联资源。每页提供中英标题、说明及对应场景封面。新增模型请同时更新渲染器、证据与数值检查。场景共用双耳内核，切换时重新生成缓冲区。

- scene/ 下依次有 forest 清晨森林、night 夜间虫鸣、ocean 海洋、rain 雨街、traffic 城市交通、metro 地铁、home 家庭餐桌、restaurant 多人餐厅、class 大学课堂、meeting 会议室、hall 音乐厅、hospital 候诊区。
- model/ 下有 raw、loss、age、linear、wdrc、lower、focus、denoise、remote、bone、mono、sine、noise、pulse、get、gen、bimodal、bilateral、sonify、extract、custom，以及 human、dog、cat、mouse、elephant、bat、dolphin、beluga、owl、canary、bullfrog、cricket。共 33 个可选条件，含原声、通路、变换与教学示例。
- 每个场景含三个声源，语句场景另有一条环境轨。自然声、机械声与厅内单个泛音衰减事件全部为确定性合成，无配乐。录音与导入在浏览器中替换场景声音，最多取前 6 秒单声道，文件上限 24 MB。分享和 JSON 只传参数。下载 WAV 包含当前监听增益。
- 播放需要手势。先做声道检查，保持低音量。Esc 急停，空格播放，数字 1–4 切换，表单控件保留原有键盘行为。展览模式不持久化新护照，3 分钟无操作重新载入入口，关闭录音、释放临时数据。普通模式仅持久化语言、收藏和听过的世界。静音和减少动态偏好在标签页内沿用，展览超时重置。访客手动下载的文件由设备保管。
- 一次最多四路。在模型下拉框选择另一个处理，或复制当前路仅改一项，头向、位置、语料及房间共享。盲听只打乱顺序和遮住模型，不能作为双盲研究。能量匹配采用双耳长时 RMS，改变原本电平差，不能保证等响。未匹配时共用安全余量。单耳与双耳之间的匹配可能改变保留耳的电平。

## 算法与来源核对

[双语页面引用表](../src/worlds/evidence.ts)列出作者、题名、年份、DOI 或数据库入口。核对范围为公开书目、摘要、下列全文表格、作者代码和已有站内证据库。检索覆盖 PubMed、Europe PMC、期刊站、作者仓库、Clarity 与 Museum für Naturkunde。按问题定向核查，未做系统综述或荟萃分析。

1. [场景引擎](../src/worlds/scene.ts)采用 16 kHz，与原有 studio 及 FLEURS 一致。按距离分数延迟线性插值。简化 ITD 为耳距乘侧向方向余弦再除声速，右侧声源左耳晚到。高频头影和仰角加权为教学参数。三条延迟反射与四个反馈梳状滤波器共用指定衰减时长，每个反馈系数为 0.001^(延迟秒数/RT60)。墙吸收调整湿声，房间尺度调整路径，未解真实房间边界。空气 343 m/s，海洋 1500 m/s。参考 [Wightman 与 Kistler](https://doi.org/10.1121/1.426899) 和 [Room Acoustics](https://arxiv.org/abs/2111.01900)。
2. [年龄数据](../src/worlds/ages.ts)摘取 [Humes 2023 附表 A1/A2](https://pmc.ncbi.nlm.nih.gov/articles/PMC10017936/)，CC BY-NC 4.0。按每个频率取左右耳较好阈值 PTminLR。保留 20–79 岁、P25/50/75、0.5/1/2/3/4/6/8 kHz。分位数间距表示群体离散程度。20 岁以下参考 [Ginzburg 等](https://doi.org/10.1111/cdev.14178) 的特定噪声下言语研究。商业展览或商业改编须另行核对非商业限制。
3. [LSU 的汇总表](https://www.lsu.edu/vetmed/deafness/hearingrange.php)、[仓鸮研究](https://doi.org/10.1098/rspb.2017.1584)、[牛蛙行为研究](https://doi.org/10.1121/1.392892)、[蟋蟀单神经纤维](https://doi.org/10.1523/JNEUROSCI.19-04-01508.1999) 和 [海豚诱发电位](https://doi.org/10.1121/1.2357993) 各自的测试对象与判据不同。空气参考 20 μPa，水下参考 1 μPa。仅摘录 [AAD 示例 30](https://github.com/MfN-Berlin/HIP_audiogramdb_examples/blob/master/data/Audiogram_30.csv) 中 Yaka 的 12 个独立数值点，按频率去重、kHz 转 Hz，自绘水下 ABR 曲线。[原研究](https://doi.org/10.1121/1.427121)。其余物种没有补画虚构曲线。合成映射只变换解析式，不把超声、次声频率直接交给扬声器。回波往返为 2r/c，慢放后除时间倍率。场景音频本身受 8 kHz 奈奎斯特上限限制。
4. [听损与声码器](../src/worlds/models.ts)参照 [Moore 与 Glasberg](https://doi.org/10.1121/1.407478)、[Baer 与 Moore](https://doi.org/10.1121/1.408176) 和 [Clarity MSBG](https://claritychallenge.org/clarity/_modules/clarity/evaluator/msbg/cochlea.html) 对各因素的区分。用 512 点正弦窗、半重叠、对数频率插值，衰减取正阈值的 0.58 倍，−56 至 −14 dB 数字频点幅度内逐渐回补至多 78%。对邻频功率平滑，附加时域一阶平滑，保留输入相位。这些是自定演示参数，未经临床拟合。WDRC 与高频压缩复用[助听器代码](../src/lib/hearing-aid.ts)。降噪、远麦与目标增强可访问已知轨道。源端 SNR 是空间处理前的 RMS 比，耳旁结果会随位置、设备而变。
5. CI 复用 [studio](../src/lib/studio/dsp.ts) 的带通、包络、FFT。每 2 ms 选择 n 个通道，支持移频、失活和相邻作用。根据 [Shannon 等](https://doi.org/10.1126/science.270.5234.303) 区分包络与载波。核读[华南理工大学孟庆林等与合作团队论文](https://doi.org/10.1016/j.apacoust.2023.109386)、[GETvoc.m](https://github.com/BetterCI/GETVocoder/blob/main/GETvoc.m) 及[站内核查记录](research/get-vocoder-code-2026-10-04.md)。独立实现 g(t)=exp(−πt²/D²)，D=K/fc。GET 使用连续正弦，GEN 使用带通噪声，声学事件相加。与原始 ACE 前端、分带、去加重和归一化有差异。未复制或分发 MATLAB 代码，未声称输出等价。
6. Worker 在修改后重新计算。[播放器](../src/worlds/player.ts)使用 AudioContext 时钟按相同偏移交叉渐变 35 ms，峰值余量 0.28，默认监听 0.24，最高 0.50。dBFS 无法推算耳旁声压。建议参考 [WHO 安全聆听](https://www.who.int/news-room/questions-and-answers/item/deafness-and-hearing-loss-safe-listening)。[图表](../src/worlds/plots.ts)对真实左右声道取波形、256 点 Hann 窗语谱及 32 个等 ERB 率带功率，后者是频带能量近似。投影、头像与响应动画为示意。

## 素材与复用

- [视觉素材和提示](worlds-art.md)记录内置图像工具生成方式。场景约 1.25 MB 合计，首页首图和头像先行加载，语音按场景读取，二维码库按需加载。
- 复用站内 Google FLEURS（Conneau 等）普通话与美国英语验证集切片，CC BY 4.0。文件为 public/museum/listening/ 下的 sine、song、restoration 各两段。切点、原始文件编号与署名见 [credits](../public/museum/credits.txt)。使用 [Google FLEURS](https://huggingface.co/datasets/google/fleurs) 快照 70bb2e84b976b7e960aa89f1c648e09c59f894dd 的两份 dev.tsv 核对，以上顺序普通话女、男、女，英语女、女、男。播放包含循环、重采样、混合与滤波。再分发含原录音的导出物需附来源、作者、[许可](https://creativecommons.org/licenses/by/4.0/)与改编说明。本地导入权利由用户确认。站方原创代码及素材沿用仓库现有权利声明。
- 没有采集临床数据。研究用途还需独立校准、招募、伦理及知情同意。FLEURS 句子有限，重复可产生学习效应。

## 复算与人工审阅

运行 Node 24 的 node --test scripts/worlds.test.mjs。随后执行 pnpm check、pnpm build、pnpm verify 和 pnpm preview --port 4398。安装 Playwright 的机器上运行 node scripts/worlds-browser.mjs，可设置 PLAYWRIGHT_PATH、CHANNEL 和 WORLDS_PREVIEW。截图及 JSON 写入忽略目录 artifacts/worlds/。Chrome 的静音与模拟麦克风只验证软件通路。

- 250、1000、4000 Hz 纯音在高频陡降、无重振、无展宽条件测得 −2.90、−5.84、−37.62 dB。侧向声源、18 cm 耳距在 16 kHz 的理论时差 8.397 样本，脉冲峰差 8 样本。另核对 300 Hz 相位与高低频头影。
- 平直重建对正弦、扫频、白噪声与脉冲的相对 RMS 误差小于 10⁻⁶。检查压缩拐点、调幅包络、选峰、失活、单梳状反馈系数、映射探针、全部模型有限非零、全静音、共用峰值余量、能量匹配与 WAV 长度。细节见[数值断言](../scripts/worlds.test.mjs)。
- [浏览器脚本](../scripts/worlds-browser.mjs)覆盖首屏、8 个主题、12 个声景及 33 个条件入口。对照播放偏移和音频缓冲区，验证复制参数、四路切换、响应式宽度、导入、模拟录音、下载、急停、静音、展览模式超时回首页及旧入口。

|人工复核角色|要听、看或记录的事项|
|---|---|
|听觉科学与临床同行|抽查原表、判据、参考声压、时域模型与教学表述。比较同听阈不同超阈设置，复核阈值与重振假设|
|录音与 DSP 工程师|实体耳机校准后试听三类耳机及单声道折叠，检查短循环、快速切换、输入过载、爆音、舒适度与低端手机渲染耗时|
|博物馆策展人|核对场地授权、三分钟清场、设备消毒与现场非诊断告示，确保不会把艺术图当作实测|
|交互与无障碍|在 iOS Safari、Android、读屏器和键盘上走完第一次播放至纪念卡，实扫长配置二维码|
|授课教师|先隐藏解释，固定场景与能量条件，逐项改变变量。核对投影可读性和导出配置可复算性|
|公众和青少年|观察首次能否选中声源、说出为何放大仍不清楚，并分辨真实录音、声化和未来设想|

下一阶段优先取得更多物种的可再分发原始听阈、真实多轨环境和普通话同步口型，再用带许可的个体化 HRTF、BRIR 及与参考实现逐样本比较的离线数据检验教学近似。
