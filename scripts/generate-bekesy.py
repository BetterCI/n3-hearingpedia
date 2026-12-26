"""Original functional comparison of physical observation and listener-controlled tracking."""
from pathlib import Path
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch,FancyArrowPatch
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'public/figures/georg-von-bekesy';OUT.mkdir(parents=True,exist_ok=True)
R=ROOT/'docs/research/georg-von-bekesy-2026-10-09';R.mkdir(parents=True,exist_ok=True)
plt.rcParams.update({'font.family':'Microsoft YaHei','font.size':12,'svg.fonttype':'path'})
f,a=plt.subplots(figsize=(9,8.1));a.set(xlim=(0,10),ylim=(0,10));a.axis('off')
def box(x,y,w,h,title,sub,c):
 a.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=.03,rounding_size=.1',fc='#f8fafb',ec=c,lw=1.5));a.text(x+w/2,y+h*.72,title,ha='center',va='center',fontsize=14,fontweight='bold',color=c);a.text(x+w/2,y+h*.27,sub,ha='center',va='center',fontsize=11.5,linespacing=1.4)
def arrow(p,q,c):a.add_patch(FancyArrowPatch(p,q,arrowstyle='->',lw=1.6,mutation_scale=14,color=c))
a.text(.1,9.6,'两种实验入口：机械运动与听者反应',fontsize=17,fontweight='bold')
for x,title,sub,c in [(.35,'（a）耳蜗机械观察','观察标本，记录运动','#215e83'),(5.35,'（b）自描测听','由听者反应控制呈现','#927047')]:
 box(x,7.5,4.1,1.3,title,sub,c)
for x,c,items in [(.35,'#215e83',[('规定机械输入','刺激频率、输入幅度与标本条件'),('显微观察与比较','不同位置的振幅与相位'),('检验空间响应模式','行波及频率—位置关系')]),(5.35,'#927047',[('规定声音呈现','频率变化、声级及校准条件'),('听者持续按键／松开','听见与未听见驱动声级下降／上升'),('记录轨迹与反转','还需考虑反应时间与判断规则')])]:
  for j,(t,s) in enumerate(items):
   y=5.4-j*1.95;box(x,y,4.1,1.3,t,s,c)
   arrow((x+2.05,y+1.87),(x+2.05,y+1.35),c)
a.text(5,.25,'原创功能框图：不表示解剖尺度、实测曲线或临床诊断规则',ha='center',fontsize=11,color='#586976')
for ext in ['svg','png']:
 p=OUT/('measurement-comparison.'+ext);f.savefig(p,dpi=180,bbox_inches='tight',facecolor='white')
 if ext=='svg':p.write_text('\n'.join(l.rstrip() for l in p.read_text(encoding='utf-8').splitlines())+'\n',encoding='utf-8')
plt.close(f)
assert 2*.3==.6
(R/'figure-manifest.json').write_text(json.dumps([{'file':'measurement-comparison.svg','nature':'原创功能框图','sources':['bekesy-lecture-1961','bekesy-mechanics-2012','bekesy-automation-2018'],'limitations':'not anatomy, measured curves or a diagnostic algorithm','teaching_calculation':{'rate_db_per_second':2,'response_delay_seconds':.3,'level_offset_db':.6}}],ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
