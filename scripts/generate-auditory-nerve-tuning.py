"""Replot published single-fiber measurements, preserving all selected source points."""
from pathlib import Path
import csv,json,hashlib,shutil
import numpy as np
import openpyxl
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.interpolate import PchipInterpolator
from scipy.optimize import brentq
ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'public/data/auditory-nerve'
SOURCE=DATA/'elife-74948-fig4-data1-v2.xlsx'
wb=openpyxl.load_workbook(SOURCE,data_only=True)
curves=[]
for label,col in [('低特征频率示例',33),('高特征频率示例',109)]:
 sheet=wb['Fig.4A'];anchor=float(sheet.cell(4,col).value)
 points=[(float(sheet.cell(r,col+1).value),80+(float(sheet.cell(r,col+2).value)-anchor)/3)
         for r in range(4,sheet.max_row+1)
         if isinstance(sheet.cell(r,col+1).value,(int,float)) and isinstance(sheet.cell(r,col+2).value,(int,float))]
 curves.append({'label':label,'sheet':'Fig.4A','start_column':col,'anchor_um':anchor,'points':points})
sheet=wb['Fig.4E']
points=[(float(sheet.cell(r,7).value),float(sheet.cell(r,8).value)) for r in range(4,sheet.max_row+1)
        if isinstance(sheet.cell(r,7).value,(int,float)) and isinstance(sheet.cell(r,8).value,(int,float))]
curves.insert(1,{'label':'中间特征频率示例','sheet':'Fig.4E','start_column':7,'points':points})
plt.rcParams.update({'font.family':'Microsoft YaHei','font.size':10,'svg.fonttype':'path','axes.unicode_minus':False,'axes.spines.top':False,'axes.spines.right':False,'savefig.dpi':170})
fig,axs=plt.subplots(1,2,figsize=(11.5,4.5),layout='constrained')
colors=['#215e83','#b75637','#457665'];rows=[]
for i,(record,color) in enumerate(zip(curves,colors),1):
 arr=np.array(sorted(record['points']));freq,threshold=arr.T
 assert np.all(np.diff(freq)>0)
 cf=float(freq[np.argmin(threshold)]);minimum=float(threshold.min())
 interpolator=PchipInterpolator(np.log2(freq),threshold,extrapolate=False)
 assert np.allclose(interpolator(np.log2(freq)),threshold)
 dense=np.geomspace(freq.min(),freq.max(),1400)
 axs[0].semilogx(dense,interpolator(np.log2(dense)),color=color,lw=1.3,label=f'CF ≈ {cf/1000:.2f} kHz')
 axs[0].scatter(freq,threshold,color=color,s=9,alpha=.8,zorder=3)
 axs[0].scatter([cf],[minimum],color=color,s=36,zorder=4)
 record['CF_Hz_from_minimum_sample']=cf;record['minimum_dB_SPL']=minimum
 rows.extend({'curve':i,'sheet':record['sheet'],'start_column_1_based':record['start_column'],'frequency_Hz':f,'threshold_dB_SPL':t} for f,t in arr)
 if i==2:
  tip=(freq>.65*cf)&(freq<1.4*cf);dense_tip=np.geomspace(.65*cf,1.4*cf,800)
  axs[1].plot(dense_tip/1000,interpolator(np.log2(dense_tip)),color=color,lw=1.5)
  axs[1].scatter(freq[tip]/1000,threshold[tip],color=color,s=17,zorder=3)
  target=minimum+10;imin=int(np.argmin(threshold))
  left=next(j for j in range(imin-1,-1,-1) if threshold[j]>=target)
  right=next(j for j in range(imin+1,len(freq)) if threshold[j]>=target)
  root=lambda x:float(interpolator(x)-target)
  fl=2**brentq(root,np.log2(freq[left]),np.log2(freq[left+1]))
  fh=2**brentq(root,np.log2(freq[right-1]),np.log2(freq[right]))
  axs[1].axhline(target,color='#657781',ls='--',lw=.8)
  axs[1].vlines([fl/1000,fh/1000],minimum,target,color='#657781',ls=':',lw=.9)
  axs[1].annotate('',xy=(fh/1000,target),xytext=(fl/1000,target),arrowprops={'arrowstyle':'<->','color':color,'lw':1.4})
  axs[1].text((fl+fh)/2000,target+2.5,'10 dB 带宽',ha='center',color=color)
  axs[1].scatter([cf/1000],[minimum],color=color,s=36,zorder=4)
  axs[1].text(.98,.96,'圆点：源数据测量点\n线：保形插值，仅辅助读图',ha='right',va='top',transform=axs[1].transAxes,fontsize=9,color='#53616b')
  axs[1].set(xlabel='刺激频率 (kHz，线性轴)',ylabel='阈值声压级 (dB SPL)',title='B  中间曲线的尖端与带宽',xlim=(.65*cf/1000,1.4*cf/1000),ylim=(minimum-3,minimum+32))
  bandwidth={'CF_Hz':cf,'minimum_dB_SPL':minimum,'fL_Hz_interpolated':fl,'fH_Hz_interpolated':fh,'Q10_interpolated':cf/(fh-fl),'criterion_dB_above_sample_minimum':10}
axs[0].set(xlabel='刺激频率 (kHz，对数轴)',ylabel='阈值声压级 (dB SPL)',title='A  南美栗鼠听神经单纤维实测曲线',ylim=(-5,100),xlim=(50,20000))
axs[0].set_xticks([100,500,1000,5000,10000],labels=['0.1','0.5','1','5','10']);axs[0].legend(loc='upper left',fontsize=9)
axs[0].text(.03,.04,'三个示例均选自 NBQX 应用前记录',transform=axs[0].transAxes,fontsize=9,color='#53616b')
out=ROOT/'public/figures/auditory-nerve';local=ROOT/'docs/drafts/assets/auditory-nerve';out.mkdir(parents=True,exist_ok=True);local.mkdir(parents=True,exist_ok=True)
for ext in ['svg','png']:
 p=out/('nerve-tuning-measured.'+ext);fig.savefig(p,bbox_inches='tight',facecolor='white')
 if ext=='svg':p.write_text('\n'.join(x.rstrip() for x in p.read_text(encoding='utf-8').splitlines())+'\n',encoding='utf-8')
 shutil.copy2(p,local/p.name)
plt.close(fig)
with (DATA/'selected-tuning-curves.csv').open('w',newline='',encoding='utf-8') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
metadata={'slug':'auditory-nerve','file':'nerve-tuning-measured.svg','source':'Perez-Flores et al., eLife 2022, Figure 4 source data 1; replot of pre-NBQX measurements','doi':'10.7554/eLife.74948','source_url':'https://cdn.elifesciences.org/articles/74948/elife-74948-fig4-data1-v2.xlsx','source_sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'license':'CC BY 4.0','species':'chinchilla','selection':[{'sheet':c['sheet'],'start_column_1_based':c['start_column'],'points':len(c['points']),'CF_Hz_from_minimum_sample':c['CF_Hz_from_minimum_sample'],'minimum_dB_SPL':c['minimum_dB_SPL'],'anchor_um':c.get('anchor_um')} for c in curves],'waterfall_conversion':'threshold_dB_SPL=80+(TC_um-anchor_um)/3; per worksheet instruction','interpolation':'PCHIP in log2 frequency, passes through all measurements; no smoothing or extrapolation','bandwidth':bandwidth}
(DATA/'replot-metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':print(json.dumps(metadata,ensure_ascii=False,indent=2))
