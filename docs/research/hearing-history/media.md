# 音像来源、署名与复用范围

[返回交付记录](README.md) · [逐件复原等级](evidence.md) · [公开资源目录](../../../public/history/)

### 经典实验的教学刺激

[实时仿真](register/simulations.csv)中的 01、07、23、28 号取用母站已有的[普通话录音库](../../../public/audio/speech-in-noise/mandarin.wav)，仅在主动试听时加载。原词“图书馆”由 Yue Tan 录制，来自 [Audio-CMN](https://github.com/hugolpz/audio-cmn)。完整作者及母站处理步骤见[许可文件](../../../public/audio/speech-in-noise/LICENSE.txt)。截取、加噪、门控和声码器处理形成的教学音频继续使用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。这里没有使用原实验的录音。

02、04、05、06、14、20、33 号使用[程序合成](../../../src/lib/history-labs/audio.ts)的噪声或短音。其余 25 项以静音图表呈现。编号依照[仿真清单](register/simulations.csv)顺序，与首期重点展品编号分开。下方首期目录的十份文件保持不变。

### 首期媒体

本轮于 2026 年 12 月 29 日（本机）核对。受限档案只在展签中给出题名、定位和原始链接。未将外部音像档案的浏览权限当作转载许可。本站参考图与说明不可用来认定实物比例或现场原貌。

## 虚拟展陈与档案图版

| 本地文件 | 创作或来源 | 本次用途与处理 |
| --- | --- | --- |
| [atrium.webp](../../../public/history/atrium.webp) | n³ Hearingpedia，使用 OpenAI 图像生成工具创作的虚构展厅 | 首页、母站入口、分享预览与明信片。铜管雕塑与建筑均为想象。转为 WebP |
| [future.webp](../../../public/history/future.webp) | n³ Hearingpedia，使用 OpenAI 图像生成工具创作的未来展陈 | 未来终展及分享预览。耳廓雕塑为艺术想象，不是解剖标本。转为 WebP |
| [Gray907.png](../../../public/history/Gray907.png) | [Gray · Anatomy of the Human Body，1918，图 907](https://commons.wikimedia.org/wiki/File:Gray907.png) | Wikimedia Commons 标注公共领域。保留原文件。展示外耳道和中耳关系 |
| [Gray932.png](../../../public/history/Gray932.png) | [Gray · Anatomy of the Human Body，1918，图 932](https://commons.wikimedia.org/wiki/File:Gray932.png) | Wikimedia Commons 标注公共领域。保留原文件和彩色标记。展示柯蒂器示意 |

两份图版的数字化采集日未核实。A 级指可追溯的图版记录。其余展品使用本项目[原创示意图](../../../src/lib/history-diagram.ts)，网页明信片只使用大厅图、展名、链接和站内生成的二维码，不导出第三方馆藏图片。

## 终展与 2150 年的分离声源

以下均为当代录音的节选或教学改编。每个声源独立保留其许可。署名和来源也见未来馆的“录音、处理与许可”。试听不自动开始，默认播放器音量取 18%。除人声拼接外取前 7 秒或文件实际长度中较短者，单声道 24 kHz PCM，超过 6.6 秒的部分用 0.4 秒淡出。无音乐床，无历史人物配音。2150 年的对比只并播风声与咖啡馆环境录音。

| 文件 | 原始来源、作者与许可证 | 性质与范围 |
| --- | --- | --- |
| [leaves.wav](../../../public/history/leaves.wav) | [Wind in Swedish pine forest at 25 mps.ogg](https://commons.wikimedia.org/wiki/File:Wind_in_Swedish_pine_forest_at_25_mps.ogg) · W.carter · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 瑞典松林里的风由远及近。 |
| [rain.wav](../../../public/history/rain.wav) | [Rain.ogg](https://commons.wikimedia.org/wiki/File:Rain.ogg) · ジダネ · [公共领域](https://creativecommons.org/publicdomain/mark/1.0/) | 连续的雨声。屋檐是场景想象。 |
| [laugh.wav](../../../public/history/laugh.wav) | [Baby Laugh.ogg](https://commons.wikimedia.org/wiki/File:Baby_Laugh.ogg) · reinsamba · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 几声短促的笑，随后安静。 |
| [call.wav](../../../public/history/call.wav) | [Audio-CMN，64k/hsk](https://github.com/hugolpz/audio-cmn/tree/master/64k/hsk) · Audio-CMN (2015) · Yue Tan, Nicolas Vion, Hugo Pierre Lopez · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | “孩子，回来。”由两个普通话词语拼接，母亲是虚构角色。 |
| [cafe.wav](../../../public/history/cafe.wav) | [Cafe ambiance.ogg](https://commons.wikimedia.org/wiki/File:Cafe_ambiance.ogg) · Marble Toast · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 咖啡馆里交叠的人声。人物关系为想象。 |
| [steps.wav](../../../public/history/steps.wav) | [Concrete Steps 2.ogg](https://commons.wikimedia.org/wiki/File:Concrete_Steps_2.ogg) · Pwaivers · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 水泥地上的两声轻响，距离为想象。 |

呼唤素材采用 [Audio-CMN 项目](https://github.com/hugolpz/audio-cmn)中的 `64k/hsk/cmn-孩子.mp3` 与 `64k/hsk/cmn-回来.mp3`。署名 Audio-CMN (CC BY-SA 4.0, 2015), Yue Tan, Nicolas Vion, Hugo Pierre Lopez。两段转单声道、重采样后以 150 毫秒静音相接，改编沿用 CC BY-SA 4.0。“母亲”是策展情境，与录音者身份无关。雨声未核实具体屋檐，脚步距离与人物关系由场景设定。

## 教学信号

[生成函数](../../../src/lib/history-models.ts)在浏览器内按设备采样率生成 1.1 秒非音乐测试信号。渐入与渐出分别约 18 ms 和 40 ms，数字幅度限制在 ±0.16 内。参数、替代关系和误差边界见[操作设定](../../../src/data/history/tasks.ts)与[模型说明](../../../src/data/history/methods.ts)。标称音高、频带增益、主观听感和耳边声压不可互相替代。没有原钟、原音叉或古笛的实测音色复原。

## 待授权或待核

- 夏威夷大学的模型照片和诺奖图版、昆士兰大学的器物与历史目录图、湖北省博物馆的编钟扫描及原件录音，目前仅给出定位与链接。取得具体文件和对应使用范围后才能替换现有图解。
- 尚无经核定的历史人物配音或可发布的全馆英式英语纪录片旁白。本版采用中英文静态解说和声音文字说明。早期生成环境声的尝试未能保存文件，站内没有引用该生成任务或临时下载地址。
- 模型缺少实物测绘、标尺和材料校准。未经专家审核的原创艺术呈现不能升级为 B 级。

## 资源完整性

| 文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| atrium.webp | 225968 | `ccd089b6f0bdac6c2f89f12a85ddf91bdf12312ee6c78ca4c3a7e79923984237` |
| cafe.wav | 336078 | `370720122e3111093d1f96dad2a2823b6f921769817c391996e9617279b4598f` |
| call.wav | 115246 | `c242d20b3ab5fed3ac74f9ab5e4864e47ec2456044b2b39c141e63d41cbc3d61` |
| future.webp | 55174 | `25fd9fa0588f5c9e474703ea0a7b2bf31441ba583acb4640707718b2eb4ee69b` |
| Gray907.png | 74601 | `0c0dd467d7c1cf35395185dba5b3f8d02759a18e46d4b955bdba9af4c6c6abfa` |
| Gray932.png | 1051277 | `4c6a50d88043c165f16a9718f8d177788891857466e8af76ce4560717b8fd73c` |
| laugh.wav | 119072 | `e5b9ea20cad726574c0a3621fcf4fa81e5f8ed55b844f9bc630122c678b64174` |
| leaves.wav | 335918 | `da1c1f560c2815433350889d266fc419763a3b58461d41c0c32a5a3447d5ca78` |
| rain.wav | 336078 | `60b7d8cf96cba2fa16856aea078108f5fa86ba0ed0a7c8a973142ce8a67c8d16` |
| steps.wav | 37850 | `a96b2c3a3ff7276ea73f093df03e75c0bd8d889542f96a68ed13586ef0ea708e` |
