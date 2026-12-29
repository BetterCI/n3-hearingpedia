# 听觉科学史博物馆

**AI 整理，暂未专业审核，仅供了解参考。**

[中文大厅](https://betterci.github.io/n3-hearingpedia/history/) · [English](https://betterci.github.io/n3-hearingpedia/history/en/) · [时间长廊](https://betterci.github.io/n3-hearingpedia/history/timeline/) · [仪器工坊](https://betterci.github.io/n3-hearingpedia/history/workshop/)

本次发布包括 11 个历史展厅、白色过渡空间、6 个未来场景、20 件重点展品和 6 条路线。时间长廊按事件去重，收录 222 个事件，另有 7 条背景记录。展品和文献保留作者与原始出处。未来展陈单独标识为想象。

## 依据与限度

- [20 件重点展品的证据与复原等级](evidence.md) · [图像、录音和授权](media.md)
- [58 件仪器的馆藏记录](register/instruments.csv) · [部件、输入、读数与假设](register/models.csv)
- [36 项实验与原论文](register/experiments.csv) · [仿真参数和对照](register/simulations.csv)

三维模型由程序生成。外观为 D 级推测，功能为 C 级原理仿真，内部位置为示意。未做实物测绘或声学校准。三维仪器全程无声。部分经典实验提供可选教学声音，使用时请先调低音量。本馆不提供医疗建议、听力评估或设备验配。

## 复测

沿用母站的 Node 24 与 pnpm 流程。执行 `pnpm check`、`node --test scripts/history*.test.mjs`、`pnpm build`、`pnpm verify`。发布检查逐页核对双语提示、规范链接、搜索范围、站点地图、来源与后备资源。通过软件测试只说明程序行为符合预设。

本机预览可用 `pnpm preview --port 4351`。浏览器回归脚本为 `scripts/history-browser.mjs`、`scripts/history-lab-browser.mjs`、`scripts/history-model-browser.mjs`，使用 Playwright 与 Chrome。环境变量 HISTORY_CHROME 可指定 Chrome 路径，HISTORY_PORT 可指定预览端口。使用 Python、OpenCV 与 NumPy 运行 `python scripts/history-assets.py dist /n3-hearingpedia` 核对二维码与媒体摘要。三维图形不可用时可读装配图、拆分图和对照读数。
