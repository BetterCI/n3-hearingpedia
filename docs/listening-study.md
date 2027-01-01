# n³ 听觉错觉博物馆第二阶段 · N3-AV-2.1

初版 2026-12-28 · v1.6.0 · 教学与可用性试测，待语音学与心理声学同行审阅

## 2.1 版记录说明

试测计划与结果中的 `parameter` 记录所选条件实际使用的参数。例如，“岩壁快门”的同时呈现为 0 ms、长延迟为 115 ms，“石子过河”的慢放为 240 ms。没有目标音的纯噪声条件没有相应的信噪比，JSON 计划中记为 `null`，结果行的 `parameter` 与 `unit` 留空。分析时请保留有效的零值。

2.0 版部分固定条件记录了默认调节值。复核旧记录时按协议版本、展品与条件核查，保留原始导出。“风停以后”在 2.1 版统一了两个适应方向与单独播放的探针波形，并使两种扫动互为左右声道交换。比较结果时请按版本分开报告。

[全馆 23 项](https://betterci.github.io/n3-hearingpedia/museum/study/) · [视听音节](https://betterci.github.io/n3-hearingpedia/museum/study/?item=av) · [语言专项](https://betterci.github.io/n3-hearingpedia/museum/study/?item=speech) · [English](https://betterci.github.io/n3-hearingpedia/museum/study/?lang=en) · [双语主持手册和空表](https://betterci.github.io/n3-hearingpedia/museum/listening/protocol.html) · [Excel](https://betterci.github.io/n3-hearingpedia/museum/listening/records.xlsx)

## 语料筛查与授权边界

目标是普通话母语者自然发音、可辨认的同步口部运动、可追溯的文件来源和允许剪辑、错配、公开分发的权利。中英文组合检索关键词包括普通话、音节、唇读、视听语料、麦格克、Mandarin、audiovisual speech、McGurk、multiple talkers、stimuli、license。交叉核对原论文、OSF 文件目录和项目许可、DataCite 记录、Harvard Dataverse 数据条目标识、机构协议与数据卡。检索不能排除另有符合条件的资源。下面按可执行决定登记。

|候选|证据与处理|
|---|---|
|Politzer-Ahles 与 Pan，2019|[论文 §2.2](https://pmc.ncbi.nlm.nih.gov/articles/PMC6502376/)说明一位普通话母语者和重复音节。[OSF 项目](https://osf.io/5ezcp/)的[元数据](https://api.osf.io/v2/nodes/5ezcp/)指向 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。仅采用同音同口型源片 BA_ba、PA_pa、KA_ka。来源、文件标识、变更和署名逐一列入 [credits](../public/museum/credits.txt)。|
|MID，Wang 等|[预印本](https://doi.org/10.64898/2026.06.09.731046)涉及 80 名普通话说话人。[数据集](https://doi.org/10.7910/DVN/KFYCQW)按 [DataCite 元数据](https://api.datacite.org/dois/10.7910/dvn/kfycqw)为受限访问及 [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)。未取得衍生物分发许可。未下载或发布音视频。[OSF 分析项目](https://osf.io/4gr5y/)可见的结果与代码没有赋予刺激再分发权。|
|中文连续语音、唇读|[CMLR](https://vipazoo.cn/CMLR.html)仅限研究用途。[CAS-VSR-W1k / LRW-1000](https://vipl.ict.ac.cn/en/resources/databases/201901/P020220816578418128272.pdf)协议第 4 条限制转交。[CN-CVS](https://cnceleb.org/)涉及申请及研究用途限制。未确认均可公开重组，排除。|
|荷兰数据存储库|[普通话声调](https://doi.org/10.34973/jvf2-zw56)与[普通话凸显度](https://doi.org/10.34973/g854-tc50)记录未核实可公开改编的逐项视频授权。行为结果不能代替视频。|
|英语演示|沿用 [Plant Yourself](https://commons.wikimedia.org/wiki/File:The_McGurk_Effect.webm) 的 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 同一人两段真实画面。声音相同，第二组口型未独立标定。英语版属于教学演示，不能与普通话作等价跨语言估计。|
|语言任务|[Google FLEURS](https://huggingface.co/datasets/google/fleurs) 验证集的普通话和美国英语平行句，CC BY 4.0。另保留 Audio-CMN 与 LibriSpeech 的原站片段及各自许可。[Tatoeba](https://tatoeba.org/en/downloads)须逐录音复核，此次未采用。纯声音语料不用于合成口型。|

公开版目前一位普通话说话人。ba、pa 是不同切片，共用同一人的 ka 画面。重复音节、镜像和改声均不能增加独立说话人数。版权许可不替代隐私、肖像、研究伦理及场地审批。未声称原作者或说话人认可本馆。研究或实体展出前按场景复核相关权利。

## 实际刺激与潜在混淆

- 原始 /ba/ 等用源文件的拼写标识，避免据此推定英语浊音类别、普通话声调或额外的 ga 口型。[原研究](https://doi.org/10.1098/rsos.181868)的材料重新剪辑后需独立筛选。[Magnotti 等，2025](https://doi.org/10.3389/fpsyg.2025.1531566)提供跨听者和刺激比较的研究背景。该文结果不能外推成本馆命中率。
- 以源时间轴估计释放时间，单位秒。ba 为 1.03、2.03、3.07，pa 为 1.48、2.42、3.40，ka 为 1.42、2.31、3.21。每次音频截取 −300 至 +480 ms，首尾各 16 ms 渐变。口部按 25 帧/秒取最近释放帧及前 7 后 11 帧，间隙保持端帧。输出 4.8 秒，三个释放标记约在 0.56、2.16、3.76 秒。估点、画面量化、编码器和设备延迟均带来误差。切换视听条件时声音逐样本相同，纯视觉条件为静音缓冲。
- 语言样本实际 WAV 文件名、平行句编号与时间区间在[离线脚本](../scripts/prepare-listening.py)与[署名文件](../public/museum/credits.txt)中相互对应。高通 75 Hz、边缘 8 ms 渐变、16 kHz PCM16，导出峰值约 0.82。播放时施加公共增益与峰值限制。软件增益和音频上下文采样率均不能推定耳边声压。
- 展品可切换材料 I / II。专项和全馆试测固定 I，尽量避免不同任务间语义提示。主材料中幻影词使用旧馆藏，其他四项使用平行句。II 互换来源。跨语言的长度、说话人、语音类别、语境及韵律未配平。双语场次要记录先听到的语言。比较初听转写时优先按语言分组，避免平行文本提示。

|任务|材料与条件|真人试测优先判断|
|---|---|---|
|音素恢复|森林 / forests 附近的摩擦段，中心约 850 / 1650 ms，默认 130 ms 噪声替换对静默缺口。展品另有叠加与原话。|请母语者和语音学人员确认切窗是否仍留有可听线索。原话可懂度与目标音的主观连续性分别编码。|
|幻影词|图、书 / small、steamers，时槽 320 / 600 ms。II 选木、轮 / wooden、wheels，320 ms。交错对同序。|两侧音箱与耳机分场，不合并。记录新词、方向与次序。切点是估计值。|
|语音变歌|游回来就没有那么困难了 / swimming back is no more difficult than normally。8 遍、间隔 250 ms。对照保留首尾，在中间各遍按 48%、28%、71% 循环切开并前后交换。|等遍数等时长，接缝和语义也会改变。锁定原话后追问首尾歌唱感 1–5。分别保存不确定。首尾回顾评分含记忆偏差。|
|言语转换|意大利 / in Italian 连播 32 遍，间隔 25 或 360 ms。|区分新听到的词形和词义变淡。较长间隔也会改变总时长。|
|正弦波语音|木轮被铁轮取代的双语句。Praat Burg 前三共振峰，步长 5 ms，窗口参数 25 ms。单听与先原声再合成。|只把未接触过原话者的首次反应当无提示基线。检查清辅音、过渡区和自动跟踪误差。按关键词保留逐字转写。|

## 主持与分析

1. 按[主持手册](../public/museum/listening/protocol.html)事先规定纳入、退出、异常、分析指标、样本量及保存期限。先向参与者说明目的、风险、撤回与保存方式。必要时取得机构审查、监护人同意及本人同意。网页同意框只确认试测意愿。所有测试记录均为空表或自动化占位输入，没有招募真人。
2. 主持人选择范围和设备。点击“高级设置”修改刺激语言、分配表号和试次安排。每人一个代号。相同配置内依入组顺序递增分配表号。将设置界面移出参与者视线，参与者试听左右声道并调低音量。全馆用有线立体声耳机。幻影词再以音箱单项复测。随时可按 Esc 停止。退出清除与提前结束保留分开操作。
3. 全馆单语 23 / 46 次、双语 29 / 58 次，语言专项单语 5 / 10 次、双语 10 / 20 次。数字分别指仅首轮和分轮。全馆麦格克只比较两个口型。视听专项单语普通话 2 / 8 次、英语 1 / 4 次、双语 3 / 12 次。每个本地包再增加 1 / 4 次。
4. 二条件逐表反转。视听专项按 0、1、3、2 的顺序逐表对条件编号加一并模 4，平衡一阶顺序。每个材料按索引错开起点。种子控制轮内顺序，尽量避免同项目连续。没有测验反馈，条件名、导览和提示位于参与者视野之外。声音与无声、视觉呈现有无等可直接察觉。主持人可知设计，不能称双盲。
5. 只在播放完成后作答。停止、切后台和媒体错误留下中断标记。每十次及轮间休息。反应时间为播放结束至锁定自由报告的时间，包含打字。最大绘制间隔来自音频时钟回调，不能当作实测视听偏差。定量时延研究另用测量麦克风、光电传感器与共同时间轴。
6. 完成或提前结束后由主持人下载。JSON 保留计划、原话和终止原因，CSV 采用 UTF-8 并对可能被解读成公式的文本加前置单引号。两者均不含素材包本体。按场次号和序号关联。试测程序仅在当前标签内存中保存记录，不上传、不记入护照。刷新或离开可能丢失，保存后在本机安全保管。网页取得公共刺激仍会请求静态资源。
7. 直接下载盲编码表（-masked.csv）。两位编码员各自只看场次、序号与原话，各自保存逐音节编码，再合并到 Coding 并保留分歧。解盲后核查纯听与原口型可辨度、无声标注、重组差异。分开报告有效人数、缺失、中断、重复和不确定。按听者聚类，不能把三个重复或同一人两套材料当作独立样本。不因未出现错觉而删除记录，不评价听力或智力。

## 扩展到多说话人

新录制先取得允许采录、剪辑、视听重组、使用范围和保存期限的明确许可，另行约定是否可公开。建议每人同机位、同增益录制多次自然 ba、pa、ka，保留完整口部与同步爆破线索。对每位说话人独立标注释放时刻，先确认一致条件的可懂度、原始同步和表情变化。中英文对照优先选择相同设备下的多位双语者，另设留出说话人复核，记录语言背景、发音类别和声调。

在受控目录使用 Python、numpy、scipy、soundfile、praat-parselmouth、opencv-python 与 imageio-ffmpeg。下列坐标和时间只是示例，须由实际录像测量。一个包对应同一人同一语种的一组 A 与 B，A 提供声画，B 仅提供画面。每段三次发音，各留 300 ms 前导与 480 ms 后沿，释放间距至少 780 ms。

```sh
python scripts/prepare-listening.py --speaker M02 --language zh --authorized --a ba.mp4 --b ka.mp4 --a-onsets 1.03 2.03 3.07 --b-onsets 1.42 2.31 3.21 --crop 260:194:290:264
```

将 M02.n3av 在“视听音节”的“高级设置”中导入，核对语种和授权。最多四个、每个不超过 5 MB，代号用大写字母和 2–4 位数字。每个包使用唯一代号，同一人跨包需在受控映射表关联。只导入可信来源。不要把包或身份对照表提交到仓库。示例包测试复用公开的 ba / ka，只测试软件。公开材料复建使用 `python scripts/prepare-listening.py --sources 目录`，目录内按署名表放置三个 WMV 与各原始 WAV。

## 复核与维护

- [协议数据](../src/museum/protocol.ts)提供中性问题、对照模式、编码维度、顺序与导出字段。更新后执行 `node scripts/listening-handout.mjs`，同步修订工作簿并检查表头、字段字典和任务页。CI 运行 `node scripts/listening-handout.mjs --check`。
- `node --test scripts/museum.test.mjs scripts/listening.test.mjs` 覆盖全部 23 件信号、口型素材、切窗、重复、声道、共振峰、分配表和 CSV 转义。`pnpm check`、`pnpm build`、`pnpm verify` 检查类型、构建和链接。
- 开启 `pnpm preview` 后，在有 Playwright 和 Chrome 的环境运行 `node scripts/museum-browser.mjs` 与 `node scripts/study-browser.mjs`。可用 PLAYWRIGHT_PATH 和 MUSEUM_PREVIEW 指定模块和带子路径的站点。浏览器按真实时长静音播放，测试脚本输入不作为研究数据。
- 仍需独立评估实际设备时延、舒适音量、不同年龄的指令理解、屏幕可见性、语音边界、主观效应与跨人复现。测不到差异同样是应保留的结果。其余展品的人工核查见[建馆记录](museum.md)。
