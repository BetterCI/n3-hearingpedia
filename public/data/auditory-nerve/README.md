# 听神经调谐曲线的实测数据

来源：Perez-Flores MC, Verschooten E, Lee JH, Kim HJ, Joris PX, Yamoah EN (2022). *Intrinsic mechanical sensitivity of mammalian auditory neurons as a contributor to sound-driven neural activity*. eLife 11:e74948. DOI: https://doi.org/10.7554/eLife.74948 。

原始文件：Figure 4—source data 1，Auditory Nerve Data NBQX。下载：https://cdn.elifesciences.org/articles/74948/elife-74948-fig4-data1-v2.xlsx 。文章及数据许可 CC BY 4.0：https://creativecommons.org/licenses/by/4.0/ 。版权原作者所有；本站重绘并注明改变。

图2仅选用 NBQX 应用前的南美栗鼠听神经单纤维记录，没有绘制药物后的条件，也不据这幅图评价机械敏感性假说。

- Fig.4A：第33–35及109–111列（1起算）分别给出80 dB SPL锚点、频率及阈值瀑布坐标。按表内说明，阈值声压级=80+(瀑布坐标−锚点)/3。μm在这里是原图纵轴排版尺度，不是基底膜振幅。
- Fig.4E：第7–8列直接给出论文原图蓝色、干预前纤维的频率和阈值声压级。与全文图4e说明核对，CF约3.4 kHz。
- 三条曲线共保留175个有效数据点，没有删点、拟合平滑或范围外推。线为log2频率域的PCHIP保形插值，通过每个输入点。最小测得阈值处频率用于图例；带宽交点来自插值，仅是估计值。
- selected-tuning-curves.csv：重绘使用的点，记录源工作表和起始列。
- replot-metadata.json：完整选择规则、单位换算、文件哈希、插值与带宽估计。

生成脚本：仓库 scripts/generate-auditory-nerve-tuning.py。数据用于教学介绍，不构成人体正常参考范围。
