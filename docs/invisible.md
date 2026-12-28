# 听见看不见的世界

[中文](https://betterci.github.io/n3-hearingpedia/museum/invisible/) · [English](https://betterci.github.io/n3-hearingpedia/museum/invisible/?lang=en) · [研究组演示索引](https://mcdermottlab.mit.edu/sounds.html) · [研究工具下载](https://mcdermottlab.mit.edu/downloads.html)

点封面试听，再点一次停止。点任一条件直接重播。语音作品右侧可切换普通话和英语。点标题进入独立页面，按空格可播放或停止，Esc 全局停止。模式菜单可隐藏条件名称与说明。每件作品使用独立的曲面投影，光迹的位置代表进度，亮度取自输出波形 40 毫秒窗口内的均方根。开启减少动效时只保留进度条。

本展由 n³ Hearingpedia 独立制作。以下七件作品调用研究者发布的代码，三件作品由本馆根据论文实现。每件均有本馆自己的材料或参数。原论文针对特定人群和任务，参观结果不能直接与论文数据比较。特展不改变原有 23 件展品的护照计数或盲测题库。

## 作品与方法

|展区与作品|论文|使用的程序及本馆调整|
|---|---|---|
|语音冗余 · [声音拼贴画](https://betterci.github.io/n3-hearingpedia/museum/invisible/quilt/)|[Overath, McDermott, Zarate & Poeppel, 2015](https://doi.org/10.1038/nn.4021)|Sound Quilting 1.3 的 `generate_quilt`。以 30 ms 为单位，按边界包络变化拼接 30、60、120、240、480、960 ms 片段，每个样本 2.88 s。对照取素材池开头，拼贴之间文本有别。|
|语音冗余 · [失谐的人声](https://betterci.github.io/n3-hearingpedia/museum/invisible/jitter/)|[Popham, Boebinger, Ellis, Kawahara & McDermott, 2018](https://doi.org/10.1038/s41467-018-04551-8)|Sinusoidal STRAIGHT 1.0 的 `Straight_excitation_variants_resynthesis`。前 30 个分音各用独立的固定偏移，频率为 (k + δₖ) F₀，δₖ 在 ±0.3 之间。双声混合两段等均方根语音。|
|声音纹理 · [凭空造雨](https://betterci.github.io/n3-hearingpedia/museum/invisible/rain/)|[McDermott & Simoncelli, 2011](https://doi.org/10.1016/j.neuron.2011.06.032)|Sound Texture Synthesis 1.7 的 `run_synthesis`。以合成雨滴为目标，使用演示约束与 12 次迭代。另取频谱匹配噪声作对照。三段播放前统一均方根。|
|声音纹理 · [消失的掌声](https://betterci.github.io/n3-hearingpedia/museum/invisible/crowd/)|[McWalter & McDermott, 2019](https://doi.org/10.1038/s41467-019-12893-0)|独立实现。用 42 路不等间隔的带通噪声脉冲模拟掌声。白噪声电平约为掌声均方根的 2.8 倍，替换第 2 至第 4 秒。另有 200 ms 缝隙、移除噪声和连续叠加三种对照。|
|声音纹理 · [机器耳中的世界](https://betterci.github.io/n3-hearingpedia/museum/invisible/model/)|[Norman-Haignere & McDermott, 2018](https://doi.org/10.1371/journal.pbio.2005127)|[spectrotemporal-synthesis-v2](https://github.com/snormanhaignere/spectrotemporal-synthesis-v2/tree/13a2d8f3b9c833f7b52a5677224242b98609e85f)。用简化滤波器组、16 kHz、2.5 s、12 轮优化。省略作图及事后直方图诊断。只演示部分统计量近似匹配。|
|听觉世界的重建 · [藏在混乱里的声音](https://betterci.github.io/n3-hearingpedia/museum/invisible/repeat/)|[McDermott, Wrobleski & Oxenham, 2011](https://doi.org/10.1073/pnas.1004765108)|Gaussian Sound 1.1 的 `generate_gauss_sounds`。频率和时间相关长度为 13.3 与 15.3 个网格单位，粉红谱选项。每次 310 ms，间隔 90 ms。相同声源和变化声源等均方根叠加。|
|听觉世界的重建 · [不存在的频率](https://betterci.github.io/n3-hearingpedia/museum/invisible/spectrum/)|[McDermott & Oxenham, 2008](https://doi.org/10.1073/pnas.0711291105)|独立实现。300 ms 双边带短声与 1.1 s 中频声重叠。混合物中有中频能量，问题在于它属于哪个声源。固定标准声，只改变后一个比较声的中频幅度。|
|听觉世界的重建 · [听声辨物](https://betterci.github.io/n3-hearingpedia/museum/invisible/impact/)|[Agarwal, Traer, Schwartz & McDermott, 2026](https://doi.org/10.1073/pnas.2605876123)|[impact-sound-perception](https://github.com/mcdermottLab/impact-sound-perception/tree/d632128714a8e294c180dbd899db3a79d505ca9e) 的 `synthesize_ir_from_fitted_modes` 和 `generate_impact_sound`。从四个 `data/modes_plot/*_1_modes.mat` 各取首个物体，噪声衰减下限为 3 ms。10 g、10⁶ N/m、1 m/s，重复两击。样本包含几何形状和衰减差异。|
|听觉世界的重建 · [不可能的房间](https://betterci.github.io/n3-hearingpedia/museum/invisible/room/)|[Traer & McDermott, 2016](https://doi.org/10.1073/pnas.1612524113)|[IR_Analysis_Synthesis](https://github.com/jtraer/IR_Analysis_Synthesis/tree/a5e1de17e372dbe2468aaac46b4671f2a035cfe1) 的 `hMakeSynth`。22 个频带从低到高衰减 42 至 100 dB/s。保留直达声，比较尾声顺放、倒序与干声。|
|听觉世界的重建 · [滚动还是滑动](https://betterci.github.io/n3-hearingpedia/museum/invisible/rolling/)|[Agarwal, Cusimano, Traer & McDermott, 2021](https://doi.org/10.23919/DAFX51585.2021.9768225)|独立简化为一维粗糙表面上的重力碰撞与连续摩擦。滚动半径 13 mm，接触轮廓用圆弧包络近似。两种速度，两种运动，共用六模态共振板。|

## 来源、许可与复现

浏览器仅在操作后请求所选的 WAV。51 个文件包含 53 种试听组合，两个房间干声与模型合成对照各共用同一文件。两声道复制同一单声道缓冲区。网页不需要 MATLAB，不调用外部音频服务。

语音来自 Google FLEURS（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），语言间为独立录制。素材编号、作者出处、改编和权利说明详见[声音署名](../public/museum/credits.txt)。雨声、掌声、接触声和遮挡噪声由程序生成。未转载演示录音、第三方源代码或拟合数据文件。上游发布条款各异，公开可读不代表可以再分发。特别是撞击声仓库未授予统一的软件许可，另行复用上游程序或数据前应向原作者核实。本站无研究组或 MIT 背书。

复现时使用独立的 `artifacts/mcd/` 工作目录，避免把第三方工具箱加入版本库。以下路径均相对于仓库根目录。

1. 用 [FLEURS 固定版本](https://huggingface.co/datasets/google/fleurs/tree/70bb2e84b976b7e960aa89f1c648e09c59f894dd) 准备 `scripts/invisible/pool.py` 所列 6 个完整 WAV，按原编号放到 `artifacts/phase2/`。其它语音输入使用已签入的 `public/museum/listening/` 节选。
2. 从[研究组下载页](https://mcdermottlab.mit.edu/downloads.html)分别将拼贴、失谐、纹理和高斯声音工具箱解压至 `artifacts/mcd/{quilt,inharmonic,texture,gauss}/`。保留各自 MATLAB 根目录，见 [make_collection.m](../scripts/invisible/make_collection.m)。按上表固定提交将模型匹配、撞击和混响程序分别放入 `artifacts/mcd/{model,impact,reverb}/`。只需要 MATLAB 代码及上列四份数值参数。纹理优化器使用模型匹配仓库附带的 Rasmussen `minimize.m`。
3. 在空的输出目录开始。依次用 Python 运行 `scripts/invisible/pool.py`、`scripts/invisible/textures.py` 和 `scripts/invisible/prepare.py`。依赖 NumPy、SciPy 与 SoundFile。脚本同时制作低方差通道校准所需的粉红噪声。
4. 在 MATLAB 中从仓库根目录运行下面的命令。本次使用 R2024a 与信号处理工具。合成有随机过程，平台及版本可能影响末位数值。模型工具箱会自动读取已有迭代检查点。

```matlab
addpath(fullfile(pwd,'scripts','invisible'))
for job = {'gauss','voice','quilt','impact','reverb','texture','model'}
    make_collection(job{1})
end
```

5. 用 `python scripts/invisible/render.py` 混音、重采样、加淡入淡出并导出 16 kHz 单声道 PCM16。用 `node scripts/speech-art.mjs --world` 绘制十件作品。构建与部署流程直接使用成品。

## 检查与试听

- `node --test scripts/invisible.test.mjs` 检查文件、封面、边缘、峰值、均方根、相关性、掩蔽时间、频谱与尾声。音频峰值低于数字满幅的 0.72，设备耳边声压仍取决于具体硬件。
- `pnpm build`、`pnpm verify` 验证页面、链接、双向入口与索引。预览服务器启动后，使用 Playwright 和 Chrome 运行 `node scripts/invisible-browser.mjs`。可用 `MUSEUM_PREVIEW` 指定带末尾斜杠的站点根路径，`PLAYWRIGHT_PATH` 指向 Playwright。检查桌面、平板和手机上的真实 Web Audio 缓冲区、触控、键盘、动效与互斥停止。静音浏览器不测耳机声压。
- 真人试听尚待开展。首次听前可隐藏条件名称，交替呈现对照，记录所用语言、设备、顺序与自由报告。分别检查可辨认的词、双声跟随、雨滴质感、掌声连续性、模型残留线索、重复声源辨认、中频匹配、材质感、混响自然度和运动感。避免先展示解释，不根据体验成功与否评分。
