"""Original explanatory figures; no experimental data are reconstructed."""
from pathlib import Path
import json, shutil
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/figures/active-auditory-sensing'; OUT.mkdir(parents=True,exist_ok=True)
plt.rcParams.update({'font.family':'Microsoft YaHei','font.size':14,'svg.fonttype':'path','axes.unicode_minus':False,'savefig.facecolor':'white'})
INK='#223e50'; BLUE='#286b92'; ORANGE='#b75c33'; GREEN='#367768'; GRAY='#657b88'
def canvas(title,subtitle):
    fig=plt.figure(figsize=(12.8,7.6),dpi=100)
    fig.text(.055,.93,title,fontsize=23,color=INK,weight='bold')
    fig.text(.055,.877,subtitle,fontsize=13,color=GRAY)
    return fig
def save(fig,name):
    for ext in ['svg','png']: fig.savefig(OUT/(name+'.'+ext),dpi=100)
    plt.close(fig)
def box(ax,x,y,w,h,title,body,color):
    ax.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=.012,rounding_size=.02',facecolor='#f3f7f9',edgecolor=color,lw=1.7))
    ax.text(x+w/2,y+h*.72,title,ha='center',va='center',fontsize=18,color=color,weight='bold')
    ax.text(x+w/2,y+h*.33,body,ha='center',va='center',fontsize=14,color=INK,linespacing=1.5)
def arrow(ax,start,end,label='',xy=None):
    ax.add_patch(FancyArrowPatch(start,end,arrowstyle='-|>',mutation_scale=17,lw=1.8,color=GRAY))
    if label: ax.text(*xy,label,ha='center',va='center',fontsize=12,color=GRAY)
fig=canvas('行动怎样成为听觉输入的一部分','感知—行动闭环的概念图 · 箭头表示信息或行为的联系，不代表已确定的神经通路')
ax=fig.add_axes([.055,.19,.89,.64]);ax.set(xlim=(0,1),ylim=(0,1));ax.axis('off')
box(ax,.03,.59,.35,.3,'① 选择与执行行动','转头、移动、发出点击声',BLUE)
box(ax,.61,.59,.35,.3,'② 改变入耳信号','相对方向、双耳线索、回声',ORANGE)
box(ax,.61,.06,.35,.3,'③ 形成环境估计','在哪里？哪种解释更可信？',GREEN)
box(ax,.03,.06,.35,.3,'④ 决定下一步','继续采样、换方向或停止',BLUE)
arrow(ax,(.39,.75),(.59,.75),'经身体与环境',(.49,.8))
arrow(ax,(.79,.57),(.79,.38),'整合姿态与预测',(.67,.475))
arrow(ax,(.59,.21),(.4,.21),'结合目标与代价',(.49,.27))
arrow(ax,(.2,.38),(.2,.57),'反馈改变行动',(.3,.475))
fig.text(.06,.105,'注意影响取样目标与内部处理；运动预测帮助解释自生输入。两者可以参与闭环，作用不能混为一谈。',fontsize=13,color=INK)
save(fig,'sensing-loop')

d=.18;c=343.;yaw=np.linspace(-20,20,401)
itd=lambda phi,psi:1000*d/c*np.sin(np.deg2rad(phi-psi))
assert np.isclose(itd(30,0),itd(150,0))
assert itd(30,15)<itd(30,0)<itd(150,15)
fig=canvas('一次静态歧义，怎样被转头改变','水平面远场双接收点教学模型 · d = 0.18 m，c = 343 m/s；忽略头部绕射、耳廓与声级线索')
ax=fig.add_axes([.09,.25,.42,.52]);
for phi,col,lab in [(30,BLUE,'前方候选：φ = 30°'),(150,ORANGE,'后方候选：φ = 150°')]:
    ax.plot(yaw,itd(phi,yaw),lw=3,color=col,label=lab)
ax.axvline(0,lw=1,color=GRAY,ls='--');ax.axvline(15,lw=1,color=GRAY,ls=':')
ax.scatter([0],[itd(30,0)],s=65,color=GREEN,zorder=4)
ax.set(xlim=(-20,20),ylim=(.06,.46),xlabel='头朝向 ψ（°；向左转为正）',ylabel='ITD = t右 − t左（ms）')
ax.grid(alpha=.15);ax.legend(loc='upper left',fontsize=11)
ax.spines[['top','right']].set_visible(False)
fig.text(.58,.72,'头朝向 0°',color=INK,fontsize=18,weight='bold',va='top')
fig.text(.58,.65,'两个候选方向均为 0.262 ms\n仅凭这一时刻的 ITD 无法区分。',color=INK,fontsize=15,linespacing=1.7,va='top')
fig.text(.58,.50,'向左转头 15°',color=INK,fontsize=18,weight='bold',va='top')
fig.text(.58,.43,'前方候选：0.136 ms（下降）\n后方候选：0.371 ms（上升）',color=INK,fontsize=15,linespacing=1.7,va='top')
fig.text(.58,.29,'结合转头方向，变化趋势成为新线索。\n这些数值是计算示例，不是人体实测。',color=GRAY,fontsize=13,linespacing=1.7,va='top')
fig.text(.08,.105,'几何式：Δt = (d/c) sin(φ − ψ)  ·  φ 是固定声源的世界方位；两条曲线描述两个可能声源。',fontsize=13,color=INK)
save(fig,'dynamic-itd')

fig=canvas('“运动时表现更好”还需要哪些对照？','示意实验设计 · 每行回答不同问题；被动条件与回放条件并不能同时匹配所有运动信号')
ax=fig.add_axes([.05,.2,.9,.62]);ax.axis('off');ax.set(xlim=(0,1),ylim=(0,1))
headers=['条件','声学输入','运动与姿态信息','主要比较问题']
cols=[.02,.25,.49,.73]
for x,h in zip(cols,headers):ax.text(x,.92,h,fontsize=16,weight='bold',color=INK)
rows=[
 ['静止听声','固定头朝向的输入','无任务规定的转头','作为静态基线'],
 ['主动转头','随头朝向更新','主动指令＋感觉反馈','整套运动条件的收益'],
 ['被动旋转','可匹配部分声学变化','有前庭输入；指令不同','姿态信号的贡献'],
 ['静止回放','重放主动试次的双耳声','缺少对应的实际头动','仅有动态声学够不够'],
 ['转头／声学冻结','声学不随实际头动更新','动作与输入不一致','姿态—声学一致性']]
for n,row in enumerate(rows):
    y=.78-n*.165
    ax.axhline(y+.072,color='#dce6ec',lw=1)
    for k,(x,t) in enumerate(zip(cols,row)):ax.text(x,y,t,fontsize=12.4,color=BLUE if k==0 else INK,va='center')
fig.text(.06,.105,'时长、声级、动作轨迹、任务难度、视觉提示与反应方式仍须匹配或单独记录。',fontsize=14,color=INK)
save(fig,'experimental-controls')
manifest={'created_at':'2026-10-10','license':'Original explanatory artwork for Hearingpedia','dimensions':[1280,760],
 'figures':[{'name':'sensing-loop','type':'conceptual','data':'none'}, {'name':'dynamic-itd','type':'analytic teaching calculation','assumptions':{'d_m':d,'c_m_s':c,'far_field':True,'head_diffraction':False},'values_ms':{'at_0':float(itd(30,0)),'front_at_15':float(itd(30,15)),'back_at_15':float(itd(150,15))}}, {'name':'experimental-controls','type':'conceptual experimental design','data':'none'}]}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
shutil.copy2(__file__,OUT/'generate.py')
print('Created three figures with analytic assertions passed.')
