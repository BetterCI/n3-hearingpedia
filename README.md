# n³ Hearingpedia

**An AI-native Knowledge System for Hearing Science**

面向学生、研究者与专业读者的听觉科学知识网络，连接机制、感知、工程与临床方法。

网站地址：<https://betterci.github.io/n3-hearingpedia/>

## v1.10.0 · 听觉科学史博物馆

**AI 整理，暂未专业审核，仅供了解参考。**

[听觉科学史博物馆](https://betterci.github.io/n3-hearingpedia/history/)提供中英文展览。可沿时间长廊查阅 222 项历史事件，到仪器工坊拆分 58 件三维教学模型，或动手重做 36 项经典实验的教学仿真。展品分别说明原始资料、复原方法与局限。见[馆藏与验证说明](docs/research/hearing-history/README.md)。

## v1.9.0 · 听觉世界模拟器

[开始聆听](https://betterci.github.io/n3-hearingpedia/worlds/) · [English](https://betterci.github.io/n3-hearingpedia/worlds/?lang=en) · [展览模式](https://betterci.github.io/n3-hearingpedia/worlds/?kiosk=1) · [依据、许可和试听表](docs/worlds.md)

八个主题共用十二个声音场景。先以低音量试听，再用 A–D 切换条件。支持双语语句、听力图编辑、三维声场投影、声码器事件图、能量匹配及本地音频。研究模式显示计算参数，模型尚待专业审阅。

## v1.8.0 · 听觉错觉博物馆

[直接听](https://betterci.github.io/n3-hearingpedia/museum/) · [English](https://betterci.github.io/n3-hearingpedia/museum/?lang=en)

[听见看不见的世界](https://betterci.github.io/n3-hearingpedia/museum/invisible/) · [English](https://betterci.github.io/n3-hearingpedia/museum/invisible/?lang=en) · [作品、论文和生成方法](docs/invisible.md)

十件声音作品，三个主题。点封面直接听，点按钮比较，点标题可分享单件网址。七件调用研究者公开的合成代码，另三件依据论文独立实现。四件语音作品提供普通话和英语。

[语音冗余特别展区](https://betterci.github.io/n3-hearingpedia/museum/speech/) · [English](https://betterci.github.io/n3-hearingpedia/museum/speech/?lang=en) · [算法与听辨说明](docs/speech.md)

用同一句普通话或英语对比正弦波、原子、马赛克、噪声声码、间断和局部倒放语音。点封面即可播放，点“原声”对照。原子语音由 [AtomicSound12](https://github.com/BetterCI/AtomicSound) 生成，默认每帧从 32 个频带中保留 3 个。

点首页播放按钮或展品封面就能听。点标题看详情，听感记录和原理说明都可以跳过。以下入口用于正式试测。

[聆听与观察](https://betterci.github.io/n3-hearingpedia/museum/study/) · [English](https://betterci.github.io/n3-hearingpedia/museum/study/?lang=en) · [双语主持手册与空表](https://betterci.github.io/n3-hearingpedia/museum/listening/protocol.html) · [记录工作簿](https://betterci.github.io/n3-hearingpedia/museum/listening/records.xlsx)

全馆 23 项可独立试测。麦格克效应新增同一位普通话母语者的 ba、pa 和 ka 口型，可在本机导入已获授权的额外说话人。五项语言任务新增中英平行选段。两种语言的材料与设备条件有别，主观效应待真人验证。见[语料许可、操作方法与验证边界](docs/listening-study.md)。

## v1.5.0 · 听觉错觉博物馆

[进入博物馆](https://betterci.github.io/n3-hearingpedia/museum/) · [English](https://betterci.github.io/n3-hearingpedia/museum/?lang=en) · [五分钟精选](https://betterci.github.io/n3-hearingpedia/museum/shepard/?tour=5)

六个展厅、23 件双语展品。可自由播放、记录听感、改变条件和阅读研究出处。先调低设备音量，按展签选择立体声耳机或音箱。体验因人而异，不作听力或智力评价。护照与收藏仅保存在本机。展签为待专业审阅的教学内容。

[建设与核验记录](docs/museum.md)收录展品目录、文献、设备注意事项、人工试听清单与扩展方法。素材署名见 [credits.txt](public/museum/credits.txt)。运行 `node --test scripts/museum.test.mjs` 复核信号。构建后可用 Playwright 运行 [浏览器检查](scripts/museum-browser.mjs)。

## v1.4.0 · 研究专题导读

[研究专题](https://betterci.github.io/n3-hearingpedia/topics/)按听觉感知、语音与语言、听觉技术和研究方法组织 12 个专题。可以按方向筛选，用词条、短片或实验名称搜索，再从具体问题进入阅读和实验。例如在[音高与周期性编码](https://betterci.github.io/n3-hearingpedia/topics/#pitch-coding)中，先听去掉基频后的声音，再结合频谱和波形理解听感。

目录的 `q` 和 `group` 参数保留搜索词与方向。专题链接使用固定锚点，调整标题或排序时请保留已有 ID。导读在 `src/data/topics.ts` 中维护，`src/lib/topic-guides.ts` 将其与短片、实验及概念对比关联。运行 `node --test scripts/topics.test.mjs` 检查专题配置，构建后运行 `pnpm verify` 核对阅读顺序、跳转目标和搜索索引。

## v1.3.1 · 首页试听与短片随机推荐

[首页](https://betterci.github.io/n3-hearingpedia/)提供 12 个听觉演示。点击 A 或 B 试听，点「换一个」切换主题，正在播放的声音随即停止。声源定位适合用立体声耳机体验。声码器示例使用站内已有的两段语音，点击后才加载，其余示例在浏览器内合成。

每次展示 3 部短片，点「换一组」可换片，不影响当前试听。两处推荐各自打乱顺序，同一标签页内尽量避免重复。浏览器禁用会话存储时，轮换记录只在当前页面有效。

演示内容和声音生成分别在 `src/lib/home-demos.ts` 和 `src/lib/demo-audio.ts` 中维护。运行 `node --test scripts/home-demos.test.mjs scripts/home-rotation.test.mjs` 检查信号和轮换规律，构建后用 `pnpm verify` 检查短片、实验和原理链接。

## v1.3.0 · 术语速查、概念对比与科学插图馆

从[中英文术语表](https://betterci.github.io/n3-hearingpedia/glossary/)查释义，到[易混概念对比](https://betterci.github.io/n3-hearingpedia/compare/)看差别，或在[科学插图馆](https://betterci.github.io/n3-hearingpedia/gallery/)找配图和原文出处。

### 加载与滚动

首页和短片目录用 `picture` 按需选择 480、800、1152 像素宽的 WebP 封面。构建时由 Sharp 从各短片的 `cover.jpg` 自动生成，原图继续用于视频海报和兼容回退。新增短片仍沿用原来的素材目录和短片清单。

首页随机插图在接近视口时加载 `discovery-figures.json`。插图馆预先展示第一页，首次放大、筛选、翻页或打开带参数的链接时加载 `gallery-index.json`。概念、短片和实验目录使用浏览器的 `content-visibility` 跳过远离视口的卡片渲染，保留所有链接及可搜索文本。

构建后运行 `pnpm verify` 检查缩略图、插图索引和原文链接。比较体积时分别统计 HTML、指定尺寸图片和延迟请求的索引，不能把 HTML 的降幅当作整页加载时间的降幅。

### 全站导航和阅读入口

全站主导航由 `src/data/navigation.ts` 提供，首页和目录与三个查阅页面共用 `ReferenceLinks.astro`。桌面端可用 Tab 进入展开的查阅菜单、Esc 关闭并返回按钮，Ctrl K 或 ⌘ K 打开搜索。窄屏按用途分组，向下滚动一屏后可通过顶栏回到正文起点，已选对比主题和筛选条件保持不变。

修改导航后先构建，再运行 `pnpm verify`，检查主导航、各类文章所属栏目和查阅工具之间的链接。手动复查手机竖屏、横屏、键盘打开和关闭菜单以及搜索框的焦点。

### 科学插图馆

在 `/gallery/` 按中英文关键词、主题、图片类型、原文和图注中的 CC 许可标记筛选插图。词条中的“本篇图集”打开对应的筛选结果。打开大图后可以复制地址分享，点击出处可回到原文中的图片。

构建时由 `src/lib/figure-catalog.ts` 读取正文插图，按文件内容去重并保留每处图注、署名和原文链接。人物肖像、书封和史料截图留在原文。CC 标记只说明图注中提及该许可，具体适用范围请查阅原始来源。运行 `node --test scripts/gallery.test.mjs` 检查提取规则，构建后运行 `pnpm verify` 检查图片和原文定位。

### 术语速查与概念对比

词条正文中的术语链接默认打开速查卡，关掉文章顶部的“术语速查”即可直接跳转。中英文术语表位于 `/glossary/`，支持查询参数 `q` 和 `letter`。释义来自现有专业词条的首句，图示优先使用词条内已有的本地矢量图。人物和基础课程保留原链接。

易混概念对比位于 `/compare/`，每组使用独立锚点，例如 `#oae-abr`。在 `src/data/comparisons.ts` 中维护对照内容、来源和实验入口。运行 `node --test scripts/term-preview.test.mjs` 验证提取逻辑，构建后运行 `pnpm verify` 检查速查内容、配图和跳转目标。

## v1.2.0 · 搜索、导航与词条阅读

首页输入时给出跨类型建议。在其他页面点击页顶搜索或按 Ctrl / ⌘ + K，使用方向键选择建议，直接回车进入全站搜索。搜索建议和完整目录都由 `src/lib/search-catalog.ts` 生成，详情页的正文索引由 Pagefind 在构建时生成。概念目录可组合使用 `q`、`area`、`domain`、`film=1` 和 `lab=1`，例如[同时带短片与实验的测量词条](https://betterci.github.io/n3-hearingpedia/explore/?area=measurement&film=1&lab=1)。

词条目录随阅读位置显示当前小节，插图可以放大，点正文引文可预览出处。短片按期数或名称查找，实验按条件筛选。搜索与筛选无需登录，不建立个人学习档案。

## v1.1.0 · 从试听到对照实验

首页试听与拍频、音色、缺失基频实验共用 `src/lib/studio/listening-presets.ts` 中的预设。可用 `?compare=A`、`?compare=B` 或 `?compare=C` 直接打开某一组。复位会恢复进入实验时的参数。选组不会自动播放，试听和切换不需要账号。详见[更新记录](CHANGELOG.md)。

短片目录由 `src/data/film-catalog.ts` 生成，`src/lib/film-lessons.ts` 维护每部短片的观察题和可选实验。新实验从 `src/data/lab-catalog.ts` 进入实验目录和站内搜索。导航栏的全站搜索可以按类型或学科浏览，生产构建会额外提供 Pagefind 正文检索。

运行 `node --test scripts/*.test.mjs` 检查实验、搜索与试听逻辑。执行 `pnpm check`、`pnpm build`、`pnpm verify` 后运行 `pnpm preview` 检查正文检索、短片跳转和实验返回。音频示例和虚拟检查仅用于教学。

## 为什么建立这个项目

听觉科学的概念跨越机制、感知与工程。项目以一个概念一页解释、每个概念连接其他概念的方式，组织前置知识、研究方法及可追溯文献。

## v0.6.1 · 四篇深度词条更新

新增外耳与中耳传声、双耳强度差、声导抗与鼓室测量、真耳测量四篇深度词条，配16幅原创教学图，并补充文献、知识关系和完整学习路线。首页保留8篇精选词条及三条4步入门路线，详见[更新记录](CHANGELOG.md)与[发布核对记录](docs/research/four-depth-release-2026-10-12/README.md)。

## 当前内容

本轮近十天文献扩充见 [选词与核验记录](docs/research/monitor-expansion-2026-10-04.md)、[来源映射](docs/research/monitor-expansion-2026-10-04.json)和[逐词条证据映射](docs/research/wiki-evidence-map.json)。[v0.4 百科重构](docs/research/wiki-restructure-2026-10-04.md)与 [v0.3 深度扩写](docs/research/depth-expansion-2026-10-04.md)保留为历史版本。

<!-- site-statistics:start -->
- 175 个百科词条：126 个概念与领域词条、24 个人物词条、25 篇基础课程；概念与领域词条中有 107 篇深度词条。
- 7 个知识层面、22 种词条类型、1257 条带说明的知识关系。
- 2503 项登记参考来源、13 个学科索引、29 条学习路径（3 条入门路线、26 条完整路线）。登记来源数量不代表已完成科学审阅。
- 审阅状态：175 篇待审阅、0 篇已审阅、0 篇稳定、0 篇待更新。
<!-- site-statistics:end -->

词条提供百科导言、术语信息框、分级目录、定义、机制、方法、应用边界与研究沿革。教学图注明模型与实测的区别，参考文献注明引用用途与核验范围。

- [人工耳蜗](src/content/concepts/cochlear-implant.md)：系统流程图、临床使用配置、个体映射、双耳听觉及八个研究方向，27 项来源支持；保留成人、儿童、EAS 和个体化调机的任务及证据差异。见[扩写核验记录](docs/research/cochlear-implant-expansion-2026-10-05.md)。
- [人工耳蜗信号处理策略](src/content/concepts/cochlear-implant-coding-strategies.md)：六个厂商／系统系列的官方临床目录、策略对照表、六个已核实代码仓库及十三个研究方向；明确版本、旧设备兼容与仿真证据边界。见[核验记录](docs/research/ci-coding-strategies-2026-10-04.md)。
- 新增听力损失、助听器、响度、动态范围、外毛细胞、ABR、AEP、EEG、听觉注意、语音神经跟踪、听觉可塑性、聆听努力、噪声性听力损失、耳蜗突触病变、共振峰、空间听觉。
- [比较听觉](src/content/concepts/comparative-hearing.md)：以仓鸮、蝙蝠、寄生蝇和鸟类毛细胞再生连接人类机制研究、仿生工程与听觉修复，设常用动物模型专节，含三张原创教学图、25项来源及独立[阅读预览](docs/drafts/comparative-hearing-preview.html)。检索与验证范围见[记录](docs/research/comparative-hearing-2026-10-10/README.md)。
- 主题覆盖时域精细结构、音高、基频、谐波性、振幅调制、通道相互作用、ITD、SRT、纯音测听、校准、普通话声调、混淆矩阵、双耳整合、n-of-m、TLE、F0inTFS、GET、ASM、ZIN、BILD。
- [调研与证据记录](docs/research/meng-zhou-literature-and-batch-2.md)及[第二批目录](docs/research/second-batch-catalog.json)保留来源、选词理由与审阅状态。
- 学科入口作为交叉索引；无独立词条的领域如实显示 0。
- 节点完整的学习路径、研究专题和 Three.js 动态三维知识地图。支持旋转、缩放、暂停、概念定位、层面与关系筛选、全屏与退出全屏，以及从词条进入所选节点。
- KaTeX 公式、Pagefind 中文／英文搜索、移动端导航。
- 文献 DOI、引用用途与核验范围。词条分别标注审阅状态；预印本单独标注未同行评审。
- [互动实验](https://betterci.github.io/n3-hearingpedia/lab/)包含 79 个单项实验、19 个综合实验室、虚拟听力学综合病例中心和人工耳蜗综合病例库。自动文献跟踪尚未启用。

Tonotopy 的中文统一使用 **频位映射关系**。

Temporal 在信号表征与编码术语中优先译为“时域”：时域包络、时域精细结构、时域限制编码器、时域周期性等；时间差、时间延迟、时长和实际时间过程保留对应含义。Mandarin lexical tone 统一译为 **普通话汉语声调**。术语与图示更新见 [记录](docs/research/terminology-and-fullscreen-2026-10-04.md)。

基底膜新增[深度词条](src/content/concepts/basilar-membrane.md)，配有可调频率的行波教学动画与 `/lab/basilar-membrane/` 三维声音实验；模型参数、科学性核验与验证记录见 [记录](docs/research/basilar-membrane-2026-10-30/README.md)。

## 本地运行

需要 Node.js 24 和 pnpm 11.19.0（与 CI 一致）。

    pnpm install --frozen-lockfile
    pnpm dev

默认地址：<http://127.0.0.1:4321/n3-hearingpedia/>

搜索索引在构建后生成。测试完整搜索使用生产预览：

    pnpm check
    pnpm build
    pnpm verify
    pnpm preview

页面链接、资源和搜索包统一处理仓库子路径。若使用其他部署地址，通过环境变量覆盖 SITE_URL（站点 origin）和 BASE_PATH（路径前缀）；构建、验证与预览应使用相同配置。默认分别为 https://betterci.github.io 和 /n3-hearingpedia。

## 搜索引擎站点地图

每次构建自动生成 [sitemap.xml](https://betterci.github.io/n3-hearingpedia/sitemap.xml)，涵盖全部已发布词条（包括如实标记待审阅的词条）、学科目录和静态内容入口。新增 `.astro` 静态页面、词条或学科会自动进入地图；搜索页、分享页、404、合并跳转和下载资源不进入地图。未来增加其他动态内容路由时，需在 `src/pages/sitemap.xml.ts` 中扩展对应数据源。

词条的 `lastmod` 直接使用 `last_updated`，并在构建时检查日期格式；其他页面省略修改日期，避免定时构建把未变内容标成新更新。页面 head 提供地图发现链接。`pnpm verify` 检查地图覆盖范围、实际生成页面、canonical、重复网址、排除页面与日期一致性。

发布后可将上述完整地图地址提交给搜索引擎站长平台。地图帮助发现网址，不保证收录；当前项目部署在子目录，不在此目录生成无效的 `robots.txt`。如需通过 robots 声明地图，应在 `https://betterci.github.io/robots.txt` 中设置。

## 普通话辅音语音学基础

2026-10-09 新设同级类目 **普通话辅音感知**。语音学入门内容按阅读主题合并为5篇：普通话辅音、辅音的发音部位、辅音的发音方式、送气与不送气、清音与浊音。声母与音标集中在总论，各音类保留部位或方式小节；旧标题保留为检索别名，9个旧网址跳转到对应小节。学习路径、专题和知识地图同步收拢，全部内容仍为待审阅草稿。来源见[核读记录](docs/research/mandarin-phonetics-2026-10-09/research-notes.md)，合并范围与验收见[合并记录](docs/research/mandarin-phonetics-consolidation-2026-10-09/research-notes.md)。

五篇另按贡献规范补齐自足导言、观察方法、应用与边界，各配一张原创教学SVG和PNG预览，保留生成代码、参数与逐项证据。[联合交稿说明](docs/research/mandarin-phonetics-guide-2026-10-09/submission.md)记录实际核读范围与未完成的专业审阅。

## 版本与统计核对

README 的统计区块由当前词条及数据定义自动生成。更新内容后运行 `pnpm stats:update`；`pnpm check` 会阻止过时统计进入发布流程。

每次构建生成 `/site-version.json`（位于部署子路径内），记录项目版本、源码提交、未提交修改状态、构建时间和内容统计。正式站点的记录可用于与 GitHub 部署及本地 `git rev-parse HEAD` 核对。源码归档无法读取 Git 时，提交及工作区状态明确记录为 null。

发布基线、独立工作区与旧草稿的处理方式见 [版本维护说明](docs/version-maintenance.md)。

## 从首页开始学习

首页提供搜索、8 篇精选深度词条、主题入口与三条 4 步入门路线：声音如何变成听觉、理解人工耳蜗、读懂听力测量。精选词条覆盖声学基础、听觉机制、感知、测量、康复技术与计算模型，由 `src/data/homepage.ts` 维护固定顺序。完整词条目录在 Explore；研究人物与研究专题保留独立入口。

学习页区分入门路线和完整路线。入门路线注明目标、阅读准备、重点章节及选读词条；完整路线可按需展开。从路线进入词条时，地址中的 `path` 参数保留路线，页面显示当前步骤、本步目标及上下步骤。未启用 JavaScript 时仍可阅读词条，并通过学习页选择后续步骤。

## 词条分享图片

每个词条的「帮助完善这个词条」右侧有「词条分享」文字链接，点击后在当前页面的小窗中显示分享图，支持复制、保存、关闭及 Esc 退出。图片在首次打开时生成，宽 1080 像素，包含中英文名称、简介、分类、前四项关键事实、更新时间、审阅状态及原词条二维码。内容直接读取词条元数据，文字较长时自动换行并增加图片高度。原有 `/share/词条slug/` 地址继续可用。

电脑上点击「复制图片」后可粘贴到微信聊天；手机上可保存图片、长按图片保存，或在支持的浏览器中使用系统分享菜单。图片剪贴板需要 HTTPS（本机 localhost 也可）及浏览器支持，复制不可用或被拒绝时页面提示保存方式。二维码按 `SITE_URL` 和 `BASE_PATH` 指向正式词条，独立分享页不进入 Pagefind 搜索索引。

## 新增词条

潜在合作者可先阅读[词条编写规范与协作模板](docs/contributor-kit/README.md)，分别按基础词条或深度词条的要求提交正文、文献和图片。网站“参与贡献”页提供[在线规范](https://betterci.github.io/n3-hearingpedia/contribute/writing-guide/)与可下载模板，包内附 AI 辅助撰写提示词、交稿清单及网站接入说明。

深度词条的结构、内容深度、配图格式和验收要点见[早期经验与撰写参照](docs/in-depth-entry-writing-guide.md)，其中保留历史样本统计与可复用的起草骨架。

1. 在 src/content/concepts/ 新建 Markdown 文件，可以复制一个已有词条。
2. 填写 title、english、slug、summary、categories、tags、status、日期、作者、references 和 order；添加 knowledge_area、kind 与至少两项 key_facts。batch 仅保留来源批次，不用于公众导航。
3. categories 使用 [学科定义](src/data/domains.ts) 的 ID；knowledge_area 和 kind 使用 [知识体系](src/data/knowledge.ts) 的定义；slug 与文件名保持一致。
4. 在 [文献定义](src/data/references.ts) 中登记文献，并在 references 中填写对应 ID。
5. 正文引用使用 `[1](#ref-文献ID "来源标题")`，编号与 references 的顺序一致。正文概念链接使用 `../词条slug/`。
6. 在 [关系定义](src/data/relations.ts) 登记关联，每条包含 source、target、type 与 note；同一条关系只登记一次，页面自动显示正向与反向描述。
7. 运行 check、build、verify，检查页面后提交 PR。

更新 [证据映射](docs/research/wiki-evidence-map.json) 的字符数、章节数、文献与交叉链接。验收检查校验关系端点、重复关系、类型循环、测量与分析对象、学习路径、编号引文、页面资源与搜索索引。学习路径定义在 [paths.ts](src/data/paths.ts)。

关系类型包括 subtype（属于类型）、describes（表征）、mechanism（机制联系）、measured-by（测量）、analyzed-by（分析）、application（应用）和 related（概念联系）。方向由定义决定；机制联系与概念联系为对称关系。学习顺序单独组织。知识分类是本网站的编辑框架，不宣称为统一学科本体；地图位置、连线动画不编码因果效应、证据强弱或解剖距离。

## 内容与科学审阅

新词条及 AI 草稿默认 Draft。Reviewed 或 Stable 必须提供实际 reviewer 和 reviewed_at，构建会检查这两个字段。实质论断改变后，应重新审阅；旧记录不能自动覆盖新版本。

last_updated 是词条修改日期；literature_checked_at 是记录过检索范围的文献检查日期；reviewed_at 是专业审阅日期。三者不能互相代替。

参考文献中 access 区分全文、摘要、书目和官方方法文档，supports 说明引用用途。书目信息已核验不代表科学论断已核验。AI 生成文字不能作为引用来源。

写作以百科导言为入口，随后分层解释定义、机制、测量和应用。章节按概念性质调整，避免为了统一模板制造空栏目。术语信息框记录稳定事实；方法参数注明版本和条件。研究沿革是有来源的发展线索，不是完整历史。公式定义变量与单位，分析示例明确区分推导、教学假设和实测数据。

## AI 辅助文献更新

先由贡献者提供与研究问题相关的论文，AI 协助形成草稿；之后再考虑主题检索。更新记录模板位于 [docs/update-proposal-template.md](docs/update-proposal-template.md)。

流程：论文输入 → 核验与筛选 → 对应词条 → 逐项引用与修改草稿 → 专业审阅 → 合并发布。

基础概念保留经典证据，新论文补充研究进展、边界条件与争议。不将单篇新论文自动视为替代共识的依据，不声称有限检索覆盖全部最新研究。

## GitHub Pages 部署

目标仓库：<https://github.com/BetterCI/n3-hearingpedia>，主分支为 main。

1. 仓库 Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。
2. 推送到 main，工作流检查类型、构建页面、生成搜索索引并验证内部链接。
3. build 成功后，deploy 发布 GitHub Pages。PR 仅进行构建验证，不发布。

工作流位于 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)。如果更改账户或仓库名，同时更新工作流的 SITE_URL、BASE_PATH，以及站点与 README 中的 GitHub 链接。

## 目录

    src/content/concepts/    Markdown 词条
    src/content.config.ts   元数据校验
    src/data/domains.ts     13 个学科索引
    src/data/knowledge.ts   知识层面与概念类型
    src/data/relations.ts   单一关系数据源
    src/data/paths.ts       学习路径
    src/data/references.ts  文献与核验范围
    src/pages/              页面与动态词条路由
    src/layouts/            统一网站布局
    src/styles/             响应式样式
    src/scripts/            三维地图与浏览器交互
    docs/                   编辑及更新记录
    scripts/verify.mjs      构建产物的链接、公式与索引检查

## 如何贡献

通过 Fork / Pull Request 提交，附修改目的、对应证据和待核实项。项目维护者协调作者与审阅者。代码和原创内容的开放许可证尚待项目维护者确定；第三方论文与其他资料保留原有权利。

## 综合实验室与病例练习

基础听觉研究区由场景分析、普通话声调感知、听觉计算模型、听觉注意与记忆、音乐感知、听觉脑电六间实验室组成。行为任务分别保存模拟和本人记录，导出表中的 setup_ 列表示探索参数，实际试次条件由因素列和 variant 决定。计算任务可冻结一组参数并导出对照数据。CARFAC 和 Carney 使用站内复现实验的预计算输出，脑电任务使用合成信号。可运行 `node --test scripts/scene.test.mjs scripts/tones.test.mjs scripts/models.test.mjs scripts/attention.test.mjs scripts/music.test.mjs scripts/eeg.test.mjs` 复查。

- 虚拟听觉场景分析实验室（`lab/virtual-auditory-scene/`）提供八组听觉分组与注意实验。可复用随机种子，分别导出本人报告和教学模拟数据，附 Python 3 分析示例。测试命令为 `node --test scripts/scene.test.mjs`。

[虚拟言语测听室](src/pages/lab/virtual-speech-audiometry.astro) 的 `#pi`、`#srt`、`#words`、`#noise` 依次提供识别曲线、安静阈值追踪、识词计分与噪声下练习。可用 `?case=07&ear=1#pi` 载入第七例左耳。朗读试听使用站内署名录音与合成噪声，不参与模拟计分。用 `node --test scripts/speech-room.test.mjs` 检查[言语模型](src/lib/speech-room.ts)、词条示例、计分区间与混音。

[虚拟前庭功能检查室](src/pages/lab/virtual-vestibular.astro) 的 `#nystagmus`、`#vhit`、`#caloric`、`#vemp` 提供眼位回放和慢相测速、水平头脉冲面积增益、双温四项反应与颈肌及眼肌电位对照。四道判读题和 CSV 都使用[合成数据](src/lib/vestibular.ts)，无摄像头、声音或真实刺激。用 `node --test scripts/vestibular.test.mjs` 复核单位、方向、积分和无效值处理。

[虚拟人工耳蜗调机室](src/pages/lab/virtual-ci-mapping.astro) 的 `#map`、`#bands`、`#curve`、`#listen` 可编辑 12 个模拟电极的 T/C 水平，切换频带重分配方式，比较压缩曲线和两套声码器结果。复用站内已署名的英文朗读和固定噪声载波。教学相对值与 CSV 均不可用于设备编程。用 `node --test scripts/ci-map.test.mjs` 检查[模型](src/lib/ci-map.ts)、分频、静音与 A/B 重建。

[虚拟人工耳蜗客观检查室](src/pages/lab/virtual-ci-objective.astro) 的 `#impedance`、`#ecap`、`#growth`、`#artifact` 提供模拟阻抗复测、双次 ECAP 波形与 N1/P2 标记、振幅增长与阈值外推、前向掩蔽相减。`#recovery`、`#soe` 和 `#eabr` 分别演示双脉冲神经恢复、空间掩蔽半高全宽和独立的脑干重复记录。[扩展模型](src/lib/ci-objective-advanced.ts)使用教学参数，缺少可靠 ECAP 参考时不计算归一化曲线，电极缺测时不跨越缺口插值。与调机室通过链接传递模拟方案 B 和所选电极，不回写阈值。用 `node --test scripts/ci-objective.test.mjs` 检查[模型](src/lib/ci-objective.ts)、拟合边界、伪迹、CSV 和参数校验。

[人工耳蜗综合病例库](src/pages/lab/virtual-ci-cases.astro) 用 `#case-01` 至 `#case-06` 指向六例虚构随访。每例按[同一组参数](src/data/ci-visits.ts)展示阻抗、ECAP、SOE、eABR、调机方案与单侧声场识词。单项练习链接带入相应参数的副本，识词答对数独立预设。第 1 例需要复测阻抗，第 6 例可对照上次与本次成绩。与原病例中心共用[判读与学习记录](src/lib/case-session.ts)。用 `node --test scripts/ci-cases.test.mjs scripts/casebook.test.mjs` 检查考题、记录一致性、跨室链接和计分。

[虚拟听力学综合病例中心](src/pages/lab/virtual-cases.astro) 用 `#case-01` 至 `#case-07` 指向七组虚构成人资料。[题目与报告参数](src/data/casebook.ts) 由 [病例逻辑](src/lib/casebook.ts) 关联已有的气骨导、鼓室图、DPOAE、短声 ABR 和言语测听模型。每题选两份报告和两项判断，首次作答计入总成绩。练习进度和复测仅保留在页面内，可下载历次判读 CSV。用 `node --test scripts/casebook.test.mjs` 检查跨项目数据、质量控制、计分和导出。
