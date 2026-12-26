"""Reproducible teaching figures and attributed published measurements; no complete auditory model."""
from pathlib import Path
import json,shutil
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, Rectangle, FancyBboxPatch, Circle
from matplotlib.path import Path as MplPath
from matplotlib.patches import PathPatch
ROOT=Path(__file__).resolve().parents[1]; local=ROOT/'docs/drafts/assets'
plt.rcParams.update({'font.family':'Microsoft YaHei','font.size':10,'svg.fonttype':'path','axes.unicode_minus':False,'axes.spines.top':False,'axes.spines.right':False,'savefig.dpi':160})
C=['#215e83','#b75637','#457665','#8264a0']; rng=np.random.default_rng(20261009);manifest=[]
def panel(n=1,h=3.5,w=9):
 f,a=plt.subplots(1,n,figsize=(w,h),layout='constrained');return f,np.atleast_1d(a)
def save(f,s,n,params):
 d=ROOT/'public/figures'/s;d.mkdir(parents=True,exist_ok=True);l=local/s;l.mkdir(parents=True,exist_ok=True)
 for ext in ['svg','png']:
  p=d/(n+'.'+ext);f.savefig(p,bbox_inches='tight',facecolor='white')
  if ext=='svg':p.write_text('\n'.join(x.rstrip() for x in p.read_text(encoding='utf-8').splitlines())+'\n',encoding='utf-8')
  shutil.copy2(p,l/p.name)
 plt.close(f);manifest.append({'slug':s,'file':n+'.svg','source':'Original analytic or synthetic pedagogical illustration','parameters':params})
def node(ax,x,y,text):ax.text(x,y,text,ha='center',va='center',bbox={'boxstyle':'round,pad=.5','fc':'white','ec':'#8b9ba5'},fontsize=11)
def arrow(ax,x,y,u,v,color=C[0],label=None):
 ax.add_patch(FancyArrowPatch((x,y),(u,v),arrowstyle='->',mutation_scale=13,color=color,lw=1.5))
 if label:ax.text((x+u)/2,(y+v)/2+.12,label,ha='center',fontsize=9,color=color)
s='otoacoustic-emissions'
f,axs=plt.subplots(2,1,figsize=(13,8.1),gridspec_kw={'height_ratios':[1.32,1]},layout='constrained')
for ax in axs:ax.axis('off')
ax=axs[0];ax.set(xlim=(0,14),ylim=(0,5.2))
ax.text(.12,4.92,'A  耳声发射的产生与探头记录',fontsize=13,fontweight='bold',color='#263843')
# Simplified lateral ear path. Shapes show functional order, not anatomical scale.
canal=FancyBboxPatch((2.05,1.55),4.25,1.7,boxstyle='round,pad=0.04,rounding_size=.34',fc='#f4f7f8',ec='#6e8089',lw=1.4)
ax.add_patch(canal)
# Auricle contour and external opening.
ear_path=MplPath([(1.92,3.0),(1.5,3.45),(1.02,3.25),(.9,2.8),(.8,2.35),(1.1,1.6),(1.55,1.45),(1.8,1.75),(1.25,2.2),(1.5,2.48),(1.92,2.55)],
 [MplPath.MOVETO,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.CURVE4,MplPath.LINETO,MplPath.LINETO])
ax.add_patch(PathPatch(ear_path,fc='none',ec='#6e8089',lw=1.7,capstyle='round',joinstyle='round'))
ax.text(1.1,3.72,'耳廓',ha='center',fontsize=9,color='#536672')
ax.text(4.2,2.72,'外耳道',ha='center',fontsize=10,color='#536672')
# Probe sits at the ear-canal entrance; speaker and microphone are distinct.
probe=FancyBboxPatch((.18,2.03),2.23,.83,boxstyle='round,pad=.06,rounding_size=.22',fc='#e9f0f3',ec='#536b78',lw=1.4)
ax.add_patch(probe)
ax.add_patch(Circle((.55,2.61),.13,fc='#215e83',ec='white',lw=.7));ax.text(.55,2.61,'S',ha='center',va='center',fontsize=7,color='white',fontweight='bold')
ax.add_patch(Circle((.55,2.28),.13,fc='#b75637',ec='white',lw=.7));ax.text(.55,2.28,'M',ha='center',va='center',fontsize=7,color='white',fontweight='bold')
ax.text(1.35,2.45,'耳道探头',ha='center',va='center',fontsize=9,color='#263843')
ax.text(.55,1.83,'扬声器',ha='center',fontsize=8,color=C[0]);ax.text(1.05,1.83,'传声器',ha='center',fontsize=8,color=C[1])
# Tympanic membrane.
ax.plot([6.38,6.62],[1.43,3.35],color='#6e8089',lw=2.1)
ax.text(6.48,3.6,'鼓膜',ha='center',fontsize=9,color='#536672')
# Ossicles as connected small bones, then cochlea.
for x,y,r in [(6.9,2.82,.16),(7.35,2.52,.15),(7.78,2.22,.13)]:ax.add_patch(Circle((x,y),r,fc='#f5eee3',ec='#8a7560',lw=1.2))
ax.plot([6.9,7.35,7.78],[2.82,2.52,2.22],color='#8a7560',lw=2)
ax.text(7.32,3.05,'听骨链',ha='center',fontsize=9,color='#536672')
ax.add_patch(FancyBboxPatch((8.38,2.08),.3,.2,boxstyle='round,pad=.02,rounding_size=.09',fc='#f7f4ed',ec='#8a7560',lw=1.2))
ax.text(8.53,1.72,'卵圆窗',ha='center',fontsize=8,color='#536672')
# Cochlear spiral symbol.
theta=np.linspace(0,4.8*np.pi,320);rad=.06+.071*theta
ax.plot(9.85+rad*np.cos(theta),2.42+rad*np.sin(theta),color='#8a7560',lw=2.1)
ax.add_patch(Circle((9.85,2.42),.43,fc='none',ec='#8a7560',lw=1.1))
ax.text(9.85,3.12,'耳蜗',ha='center',fontsize=10,color='#536672')
ax.text(11.58,2.55,'外毛细胞相关的\n主动机械过程',ha='center',va='center',fontsize=10,color='#263843',
        bbox={'boxstyle':'round,pad=.48','fc':'#f3f7f6','ec':'#8a9b96','lw':1})
# Directional propagation arrows, separate inward stimulus and outward emission.
arrow(ax,2.35,3.76,9.55,3.76,C[0],label='刺激声向内传播')
arrow(ax,9.55,.72,2.3,.72,C[1],label='耳声发射向外传播')
arrow(ax,3.35,2.14,5.75,2.14,C[0]);arrow(ax,8.95,2.73,10.93,2.73,C[0])
arrow(ax,10.93,1.91,8.98,1.91,C[1]);arrow(ax,5.75,2.47,2.35,2.47,C[1])
ax.text(11.6,1.22,'耳道内记录是\n刺激残余、发射与噪声的混合声压',ha='center',va='center',fontsize=8.5,color='#536672')
ax.text(.2,.16,'路径方向为概念示意；耳声发射的逆向传播机制并非简单等同于前向行波原路返回。',fontsize=8.5,color='#536672')
ax=axs[1];ax.set(xlim=(0,14),ylim=(0,4.2))
ax.text(.12,3.92,'B  从混合记录中估计发射',fontsize=13,fontweight='bold',color='#263843')
def box(ax,x,y,w,h,title,subtitle,fc='white',edge='#73858e'):
 ax.add_patch(FancyBboxPatch((x,y),w,h,boxstyle='round,pad=.08,rounding_size=.12',fc=fc,ec=edge,lw=1.25))
 ax.text(x+w/2,y+h*.66,title,ha='center',va='center',fontsize=10,fontweight='bold',color='#263843')
 ax.text(x+w/2,y+h*.3,subtitle,ha='center',va='center',fontsize=8.5,color='#536672')
box(ax,.45,1.65,2.55,1.22,'呈现已校准刺激','按协议设定频率与声级','#eef4f7')
box(ax,3.55,1.65,3.1,1.22,'传声器采集波形','记录刺激残余 + OAE + 噪声','#f5f7f7')
box(ax,7.2,1.65,3.2,1.22,'质量控制与信号分析','重复平均、伪迹和噪声评估','#f5f7f7')
box(ax,10.95,1.65,2.55,1.22,'报告可分辨的响应','结合耳别、频率和测量条件','#f1f6f3')
for x1,x2 in [(3,3.55),(6.65,7.2),(10.4,10.95)]:arrow(ax,x1,2.26,x2,2.26,C[0])
ax.text(6.9,.94,r'$p_{\rm probe}(t)=p_{\rm stimulus,residual}(t)+p_{\rm OAE}(t)+n(t)+e_{\rm device}(t)$',ha='center',fontsize=12,color='#263843')
ax.text(6.9,.47,'分析方法依发射类型而异；质量不足时先检查探头、校准、噪声与中耳状态。',ha='center',fontsize=8.5,color='#536672')
save(f,s,'oae-transfer',{'functional_ear_path_schematic':True,'not_anatomical_scale':True,'probe_speaker_and_microphone_distinguished':True,'inward_stimulus_outward_emission_arrows':True,'mixed_pressure_equation':True,'signal_chain_steps':4,'anatomical_label_scope':'pinna, ear canal, tympanic membrane, ossicles, oval window, cochlea; outer-hair-cell-related active process','direction_is_schematic_not_claim_of_simple_reverse_wave':True})
f,a=panel(3,w=11.5,h=3.9);fs=48000;t=np.arange(4800)/fs;x=(np.cos(2*np.pi*1000*t)+np.cos(2*np.pi*1200*t))/2;y=x+.3*x**3
freq=np.fft.rfftfreq(len(t),1/fs);specs=[2*np.abs(np.fft.rfft(z))/len(z) for z in [x,y]]
for ax,spec,title in zip(a[:2],specs,['A  双原音输入','B  非线性输出（局部频谱）']):
 sel=(freq>=500)&(freq<=1600)&(spec>1e-5)
 ax.stem(freq[sel],spec[sel],basefmt=' ',linefmt=C[0],markerfmt='o')
 ax.set(xlabel='频率 (Hz)',ylabel='分量峰值幅度（归一化）',title=title,xlim=(650,1550),ylim=(0,.68),xticks=[800,1000,1200,1400]);ax.grid(axis='y',alpha=.18)
for ax in a[:2]:
 for hz,label in [(1000,'$f_1$'),(1200,'$f_2$')]:ax.text(hz,specs[0 if ax is a[0] else 1][int(hz*.1)]+.025,label,ha='center',color=C[0])
dp_freq=np.array([800,1400]);dp_amp=specs[1][(dp_freq*.1).astype(int)]
assert np.allclose(dp_amp,.028125,atol=1e-12) and np.max(np.abs(x))<=1
a[2].stem(dp_freq,dp_amp,basefmt=' ',linefmt=C[1],markerfmt='o')
a[2].set(xlabel='频率 (Hz)',ylabel='分量峰值幅度（归一化）',title='C  组合分量放大',xlim=(650,1550),ylim=(0,.038),xticks=[800,1000,1200,1400]);a[2].grid(axis='y',alpha=.18)
for hz,label in [(800,'$2f_1-f_2$'),(1400,'$2f_2-f_1$')]:a[2].text(hz,.0305,label,ha='center',color=C[1],fontsize=9)
a[2].text(1100,.004,'纵轴范围已放大',ha='center',fontsize=9,color='#53616b')
save(f,s,'oae-distortion',{'f1_Hz':1000,'f2_Hz':1200,'fs':fs,'duration_s':.1,'model':'y=x+0.3*x^3','spectrum_quantity':'component peak amplitude, normalized digital variable','shown_frequency_range_Hz':[650,1550],'dp_peak_amplitudes':dp_amp.tolist(),'zoom_panel_separate_y_scale':True,'no_clinical_calibration':True})
f,a=panel(2,h=3.8);phase=np.linspace(0,2*np.pi,401);mag=np.abs(1+.8*np.exp(1j*phase))
a[0].plot(np.rad2deg(phase),mag,c=C[0]);a[1].plot(np.rad2deg(phase),20*np.log10(mag),c=C[1])
for ax in a:ax.set(xlabel='两个源的相位差 (°)',xticks=[0,90,180,270,360]);ax.grid(alpha=.2)
a[0].set(ylabel='总响应的相对线幅度',title='A  线幅度',ylim=(0,2));a[1].set(ylabel='相对于单位幅度的级 (dB)',title='B  幅度级',ylim=(-16,7))
for ax,values in zip(a,[mag,20*np.log10(mag)]):
 ax.plot(180,values[200],'o',c=ax.lines[0].get_color(),ms=4)
 ax.annotate(f'{values[200]:.1f}'+(' dB' if ax is a[1] else ''),xy=(180,values[200]),xytext=(210,values[200]+(3 if ax is a[1] else .3)),arrowprops={'arrowstyle':'->','color':'#657781'},fontsize=9)
save(f,s,'oae-interference',{'source_magnitudes':[1,.8],'model':'abs(1+0.8exp(i phase))','minimum_linear':float(mag.min()),'maximum_linear':float(mag.max()),'phase_grid_includes_pi':True})
f,a=panel(h=4,w=9);freq=np.array([1,1.5,2,3,4,6]);sig=np.array([-4,-5,-2,-7,-12,-8]);noise=np.array([-14,-15,-14,-16,-15,-18]);ax=a[0]
ax.plot(freq,sig,'-',c=C[0],lw=1.1);large=freq!=4
ax.plot(freq[large],sig[large],'o',c=C[0],label='假设响应级')
ax.plot(freq[~large],sig[~large],'o',mec=C[0],mfc='white',ms=7,label='差值较小的示例点')
ax.plot(freq,noise,'o--',c=C[1],label='假设噪声底',lw=1.1)
ax.annotate('',xy=(1.5,-5),xytext=(1.5,-15),arrowprops={'arrowstyle':'<->','color':'#555','shrinkA':5,'shrinkB':5})
ax.text(1.68,-10,'差值 10 dB',fontsize=10);ax.annotate('差值 3 dB',xy=(4,-12),xytext=(3.3,-5),arrowprops={'arrowstyle':'->','color':'#657781'},fontsize=9)
ax.set_xscale('log',base=2);ax.set(xlabel='第二原音频率 $f_2$ (kHz)',ylabel='声压级 (dB SPL)',ylim=(-23,5),xticks=freq,xticklabels=['1','1.5','2','3','4','6'],title='教学示例：原音频率比 $f_2/f_1 = 1.2$')
ax.grid(axis='y',alpha=.18);ax.legend(loc='lower left',fontsize=9,ncol=3)
save(f,s,'oae-noise',{'f2_frequencies_kHz':freq.tolist(),'primary_ratio':1.2,'readout_frequencies_kHz':((2/1.2-1)*freq).tolist(),'response_dB_SPL':sig.tolist(),'noise_dB_SPL':noise.tolist(),'open_point_example_f2_kHz':4,'not_pass_criteria':True})
f,a=panel(2,h=3.8);freq=np.linspace(1,4,601);ph=-2*np.pi*freq*5 # kHz * ms
# Round only the branch coordinate to avoid floating-point sign ambiguity at ±pi.
wrapped=(np.remainder(np.round(ph/np.pi,12)+1,2)-1)*np.pi
assert np.allclose(np.exp(1j*wrapped),np.exp(1j*ph),atol=1e-12)
unwrapped=np.unwrap(wrapped);unwrapped-=unwrapped[0]
# Break a plotted line at each wrap; compute the right panel from the actual samples.
breaks=np.flatnonzero(np.abs(np.diff(wrapped))>np.pi)+1
for idx in np.split(np.arange(len(freq)),breaks):a[0].plot(freq[idx],wrapped[idx],c=C[1],lw=1.3)
recovered_ms=-np.gradient(unwrapped,freq)/(2*np.pi);assert np.allclose(recovered_ms,5,atol=1e-10)
a[0].set(xlabel='响应频率 (kHz)',ylabel='相位 (rad)',title='A  相位限制在 ±π 内',ylim=(-np.pi-.3,np.pi+.3),yticks=[-np.pi,0,np.pi],yticklabels=['−π','0','π'])
a[1].plot(freq,unwrapped,c=C[0]);a[1].set(xlabel='响应频率 (kHz)',ylabel='相对展开相位 (rad)',title='B  实际展开，首点设为零')
a[1].text(1.1,-65,'斜率 = −10π rad/kHz\n恢复延迟 = 5 ms',color=C[0],fontsize=10)
for ax in a:ax.grid(alpha=.18)
save(f,s,'oae-phase-delay',{'delay_ms':5,'analytic_phase_only':True,'phase_samples':len(freq),'wrapped_plot_breaks':len(breaks),'unwrap_method':'numpy.unwrap; subtract first value','frequency_step_Hz':5,'maximum_recovery_error_ms':float(np.max(np.abs(recovered_ms-5)))})
# A licensed published measurement is retained unchanged, separate from the teaching plots.
source_record=ROOT/'docs/research/six-foundations-2026-10-09/oae-figure-source.json'
if source_record.is_file():manifest.append(json.loads(source_record.read_text(encoding='utf-8')))
published_records=ROOT/'docs/research/six-foundations-2026-10-09/oae-published-figures.json'
if published_records.is_file():manifest.extend(json.loads(published_records.read_text(encoding='utf-8')))
s='auditory-nerve'
# Figure 2 is replotted from CC BY published source measurements, not an analytic toy curve.
import runpy
measured=runpy.run_path(str(ROOT/'scripts/generate-auditory-nerve-tuning.py'))
manifest.append(measured['metadata'])
f,a=panel();lev=np.linspace(0,100,300)
for label,base,mid,scale,maximum,c in zip(['A','B','C'],[60,10,1],[25,45,65],[5,8,10],[240,280,220],C):
 a[0].plot(lev,base+(maximum-base)/(1+np.exp(-(lev-mid)/scale)),c=c,label=f'示例 {label}：自发基线 {base} 次/s')
 a[0].axhline(base,c=c,ls=':',lw=.8,alpha=.6)
a[0].set(xlabel='输入声压级 (dB SPL)',ylabel='假设平均放电率 (次/s)',ylim=(0,310),title='固定刺激频率与统计时间窗；虚线表示自发基线');a[0].legend(fontsize=9)
save(f,s,'nerve-rate-level',{'baselines':[60,10,1],'midpoints':[25,45,65],'scales':[5,8,10],'asymptotes':[240,280,220],'formula':'base+(asymptote-base)/(1+exp(-(level-midpoint)/scale))','midpoint_not_threshold':True,'teaching_logistic_functions':True})
f,a=panel(2,h=4.3);dt=.0001;time=np.arange(0,.2,dt);onset=.02;offset=.16
rate=np.where((time>=onset)&(time<offset),80+260*np.exp(-(time-onset)/.015),20);trials=[];nerve_rng=np.random.default_rng(20261009)
for trial in range(60):
 last=-1;ts=[]
 for tt,rr in zip(time,rate):
  if tt-last>.001 and nerve_rng.random()<rr*dt:ts.append(tt);last=tt
 trials.append(np.array(ts));a[0].vlines(np.array(ts)*1000,trial+.65,trial+1.35,color=C[0],lw=.55)
counts,edges=np.histogram(np.concatenate(trials),bins=np.linspace(0,.2,41));psth=counts/(60*.005)
a[1].stairs(psth,edges*1000,color=C[1],baseline=None)
for ax in a:
 ax.axvspan(20,160,color=C[0],alpha=.06);ax.axvline(20,c='#657781',ls='--',lw=.8);ax.axvline(160,c='#657781',ls='--',lw=.8)
 ax.set(xlim=(0,200),xlabel='相对记录起点的时间 (ms)');ax.text(.5,.97,'刺激呈现：20–160 ms',transform=ax.transAxes,ha='center',va='top',fontsize=9)
a[0].set(ylabel='合成试次编号',ylim=(.3,66),title='A  60 次重复刺激的放电栅格')
a[1].set(ylabel='跨试次平均放电率 (次/s)',ylim=(0,max(psth)*1.22),title='B  同一批事件的直方图（箱宽 5 ms）')
assert all(len(ts)<2 or np.min(np.diff(ts))>.001-1e-12 for ts in trials)
assert counts.sum()==sum(len(ts) for ts in trials)
save(f,s,'nerve-adaptation',{'trials':60,'refractory_ms':1,'dt_s':dt,'onset_ms':20,'offset_ms':160,'decay_ms':15,'bin_ms':5,'seed':20261009,'conditional_event_rate_not_observed_PSTH':True,'histogram_integrates_to_event_count':True,'no_post_offset_suppression_model':True,'stochastic_teaching_process':True})
f,a=panel(2,h=4);centers=np.geomspace(150,6000,600);tones=np.array([700,2200]);weights=np.array([1,.75])
a[0].vlines(tones,0,weights,color=C[0],lw=2);a[0].scatter(tones,weights,color=C[0]);a[0].set_xscale('log')
a[0].set(xlabel='输入频率 (Hz)',ylabel='相对谱功率',title='A  相同的双频输入',ylim=(0,1.25))
for width,c,label in [(.18,C[0],'较窄的假设调谐'),(.4,C[1],'较宽的假设调谐')]:
 gain=np.exp(-.5*(np.log2(centers[:,None]/tones[None,:])/width)**2);resp=gain@weights
 a[1].semilogx(centers,resp,c=c,label=label)
a[1].set(xlabel='假设通道特征频率 (Hz)',ylabel='相对激励（任意单位）',title='B  简化滤波组的跨频位输出',ylim=(0,1.25));a[1].legend(fontsize=9)
for ax in a:ax.set_xlim(150,6000);ax.set_xticks([200,700,2200,6000],labels=['200','700','2200','6000'])
save(f,s,'nerve-population',{'input_frequencies_Hz':tones.tolist(),'input_relative_powers':weights.tolist(),'log2_widths':[.18,.4],'formula':'sum_j power_j * exp(-0.5*(log2(CF/f_j)/width)^2)','no_spike_rate_prediction':True,'same_input_different_filter_widths':True,'illustrative_only':True})
# Phase and spike count are independently controlled in this constructed example.
phase_rng=np.random.default_rng(20261010);cycles=np.array([0,1,3,4,6,7]);n_trials=12;hz=100;duration=.08
locked_phases=phase_rng.normal(np.pi/2,np.deg2rad(12),(n_trials,6))%(2*np.pi)
spread_pool=2*np.pi*(np.arange(72)+.5)/72
for attempt in range(1000):
 spread_phases=phase_rng.permutation(spread_pool).reshape(n_trials,6)
 spread_times=(cycles[None,:]+spread_phases/(2*np.pi))/hz
 if np.min(np.diff(spread_times,axis=1))>=.001:break
else:raise AssertionError('Could not construct dispersed events with minimum spacing')
locked_times=(cycles[None,:]+locked_phases/(2*np.pi))/hz
assert np.min(np.diff(locked_times,axis=1))>=.001
f=plt.figure(figsize=(10.5,8),layout='constrained');grid=f.add_gridspec(3,2,height_ratios=[1,1.5,1.25])
ax=f.add_subplot(grid[0,:]);time=np.arange(0,duration,1/48000);wave=np.sin(2*np.pi*hz*time)
assert np.max(np.abs(wave))<=1
ax.plot(time*1000,wave,c='#61727d',lw=1.2)
for boundary in np.arange(0,81,10):ax.axvline(boundary,color='#bcc5ca',ls=':',lw=.7)
ax.set(xlim=(0,80),ylim=(-1.15,1.15),ylabel='相对声压幅度',xlabel='时间 (ms)',title='A  周期刺激参照：100 Hz，周期 10 ms')
ax.set_xticks(np.arange(0,81,10));ax.set_yticks([-1,0,1])
phase_strength=[]
for j,(times,phases,label,color) in enumerate([(locked_times,locked_phases,'相位集中',C[0]),(spread_times,spread_phases,'相位分散',C[1])]):
 ax=f.add_subplot(grid[1,j]);ax.eventplot(times*1000,lineoffsets=np.arange(1,13),linelengths=.65,linewidths=.9,colors=color)
 for boundary in np.arange(0,81,10):ax.axvline(boundary,color='#bcc5ca',ls=':',lw=.7)
 ax.set(xlim=(0,80),ylim=(.2,12.8),xlabel='时间 (ms)',ylabel='合成试次编号',title=f'{"B" if j==0 else "C"}  {label}：每试次均为 6 次放电')
 ax.set_xticks([0,20,40,60,80]);ax.set_yticks([1,4,8,12])
 ax=f.add_subplot(grid[2,j]);degrees=np.rad2deg(phases.ravel());hist,bins=np.histogram(degrees,bins=np.arange(0,361,30));r=float(abs(np.mean(np.exp(1j*phases))))
 phase_strength.append(r);ax.bar(bins[:-1],hist/72,width=30,align='edge',facecolor=color,edgecolor='white',linewidth=.6)
 ax.set(xlim=(0,360),ylim=(0,.65),xticks=[0,90,180,270,360],xlabel='放电相位 (°)',ylabel='事件比例',title=f'{"D" if j==0 else "E"}  周期直方图：向量强度 R = {r:.2f}')
save(f,s,'nerve-phase-locking',{'frequency_Hz':hz,'duration_ms':80,'trials':12,'events_per_trial':6,'total_events_per_condition':72,'selected_cycles':cycles.tolist(),'phase_zero':'positive-going zero crossing of sinusoid','preferred_phase_deg':90,'phase_jitter_sd_deg':12,'vector_strengths':phase_strength,'minimum_interval_ms':1,'seed':20261010,'constructed_events_not_biophysical_model':True,'histogram_bins_deg':30})
# Anatomical original is reused unchanged from the previously verified OpenStax image.
d=ROOT/'public/figures/auditory-nerve';d.mkdir(exist_ok=True);shutil.copy2(ROOT/'public/figures/cochlea/01-openstax-cochlea.webp',d/'nerve-anatomy.webp')
manifest.append({'slug':s,'file':'nerve-anatomy.webp','source':'OpenStax Cross Section of the Cochlea, original unmodified','url':'https://openstax.org/books/anatomy-and-physiology-2e/pages/14-1-sensory-perception','license':'CC BY 4.0','reused_from':'public/figures/cochlea/01-openstax-cochlea.webp'})
s='auditory-pathway';f,a=panel(h=3.8);ax=a[0];ax.axis('off');ax.set(xlim=(0,10),ylim=(0,5))
for x,y,t in [(1,4,'左耳输入'),(1,1,'右耳输入'),(5,4,'相对时序比较'),(5,1,'兴奋 / 抑制比较'),(9,2.5,'后续群体表征')]:node(ax,x,y,t)
for x,y,u,v in [(2,4,3.7,4),(2,1,3.7,1),(2,4,3.7,1.3),(2,1,3.7,3.7),(6.4,4,8,2.8),(6.4,1,8,2.2)]:arrow(ax,x,y,u,v)
save(f,s,'pathway-binaural',{'functional_comparison_not_complete_anatomy':True})
f,a=panel(h=2.8);ax=a[0];ax.axis('off');ax.set(xlim=(0,10),ylim=(0,3))
for x,txt in [(1,'耳蜗\n声学输出'),(3.6,'听神经\n离散事件'),(6.3,'脑干\n混合电位'),(9,'皮层及网络\n混合电位')]:node(ax,x,1.5,txt)
ax.text(5,.25,'观察对象与单位不同，没有统一换算系数',ha='center',color=C[1])
save(f,s,'pathway-readouts',{'readout_categories':'acoustic, spikes, far-field potentials','not_latency_axis':True})
f,a=panel(h=3.5);ax=a[0];ax.axis('off');ax.set(xlim=(0,10),ylim=(0,4))
for x,y,t in [(1,2,'外围'),(4,2,'脑干 / 中脑'),(7,2,'丘脑'),(9,2,'皮层')]:node(ax,x,y,t)
for x,u in [(1.8,2.8),(5.2,6.4),(7.5,8.4)]:arrow(ax,x,2,u,2)
arrow(ax,8.5,2.4,4.8,2.4,C[1]);arrow(ax,3.3,1.6,1.5,1.6,C[1]);arrow(ax,6.6,2.7,7.4,2.7,C[2])
ax.text(5,3.45,'上行、下行与局部联系共同参与',ha='center')
save(f,s,'pathway-feedback',{'not_all_projections_drawn':True,'arrow_width_not_effect_size':True})
f,a=panel(h=3.5);ax=a[0];ax.axis('off');ax.set(xlim=(0,10),ylim=(0,4))
for y,method,question in [(3.3,'解剖示踪','连接是否存在'),(2,'刺激 / 任务中的记录','活动与什么相关'),(.7,'选择性失活与行为测量','特定条件下是否必要')]:
 node(ax,2,y,method);node(ax,7.5,y,question);arrow(ax,3.8,y,5.8,y)
save(f,s,'pathway-evidence',{'method_to_question_diagram':True,'no_numeric_effects_or_connectome':True})
manifest.append({'slug':s,'file':'pathway-openstax.png','source':'OpenStax Introduction to Behavioral Neuroscience, figure 7.12, original unmodified','url':'https://openstax.org/books/introduction-behavioral-neuroscience/pages/7-2-how-does-acoustic-information-enter-the-brain','license':'CC BY-NC-SA 4.0','resource':'https://openstax.org/apps/archive/20260604.144757/resources/10416d4cf70923d1443c3cc47dadeb0c06970095'})
s='interaural-level-difference';f,a=panel(2);t=np.arange(0,.02,1/48000);left=np.cos(2*np.pi*500*t);right=10**(-6/20)*left
assert max(abs(left))<=1 and max(abs(right))<=1
a[0].plot(t*1000,left,c=C[0],label='左耳 63 dB SPL');a[0].plot(t*1000,right,c=C[1],label='右耳 57 dB SPL');a[0].set(xlabel='时间 (ms)',ylabel='共同归一化幅度',ylim=(-1.05,1.05));a[0].legend(fontsize=9)
a[1].bar(['左耳','右耳'],[63,57],color=C[:2]);a[1].axhline(60,c='#888',ls=':',label='分贝算术平均 60');a[1].set(ylabel='声压级 (dB SPL)',ylim=(0,75));a[1].legend(fontsize=9)
save(f,s,'ild-levels',{'left_dB_SPL':63,'right_dB_SPL':57,'ILD_left_minus_right':6,'shared_waveform_normalization':True})
f,a=panel();ild=np.linspace(-20,20,300)
a[0].plot(ild,1/(1+np.exp(-ild/4)),c=C[0],label='左侧偏好群体');a[0].plot(ild,1/(1+np.exp(ild/4)),c=C[1],label='右侧偏好群体');a[0].set(xlabel='双耳声级差，左 − 右 (dB)',ylabel='假设归一化响应',ylim=(0,1.1));a[0].legend()
save(f,s,'ild-population',{'toy_opponent_logistic':True,'not_LSO_simulation':True})
s='phase-locking';f,a=panel(2);fr=100;tt=np.arange(0,.08,1/48000);wave=np.cos(2*np.pi*fr*tt)
locked=(np.array([0,1,3,4,6,7])+.2)/fr;uniform=np.array([.004,.012,.031,.045,.062,.076])
for ax,times,title in zip(a,[locked,uniform],['相位集中，允许跳过周期','相位分散，事件数相同']):
 ax.plot(tt*1000,wave,c='#8b9ba5',lw=1);ax.scatter(times*1000,np.cos(2*np.pi*fr*times),c=C[0],s=35);ax.vlines(times*1000,-1.02,1.02,color=C[1],lw=.7);ax.set(xlabel='时间 (ms)',ylabel='相对幅度',ylim=(-1.1,1.1),title=title)
save(f,s,'phase-raster',{'frequency_Hz':fr,'locked_times_s':locked.tolist(),'dispersed_times_s':uniform.tolist()})
f,axs=plt.subplots(1,2,figsize=(9,3.8),subplot_kw={'projection':'polar'},layout='constrained')
for ax,ph,title in zip(axs,[rng.vonmises(1.2,8,60),np.linspace(0,2*np.pi,60,endpoint=False)],['集中相位','近均匀相位']):
 ax.scatter(ph,np.ones(len(ph)),s=8,c=C[0]);z=np.mean(np.exp(1j*ph));ax.annotate('',xy=(np.angle(z),abs(z)),xytext=(0,0),arrowprops={'arrowstyle':'->','color':C[1],'lw':2});ax.set(ylim=(0,1.1),yticks=[.5,1],title=f'{title}：R = {abs(z):.2f}')
save(f,s,'phase-circle',{'events_per_condition':60,'vonmises_kappa':8,'R_computed_from_actual_samples':True})
s='sound-pressure-level';f,a=panel();p=np.geomspace(2e-6,2,500);lev=20*np.log10(p/20e-6);a[0].semilogx(p,lev,c=C[0]);a[0].scatter([20e-6,1],[0,20*np.log10(1/20e-6)],c=C[1]);a[0].annotate('20 μPa：0 dB SPL',xy=(20e-6,0),xytext=(.00007,12),arrowprops={'arrowstyle':'->'},fontsize=10);a[0].annotate('1 Pa：约 94 dB SPL',xy=(1,94),xytext=(.003,80),arrowprops={'arrowstyle':'->'},fontsize=10);a[0].set(xlabel='声压有效值 (Pa)',ylabel='声压级 (dB SPL)');a[0].grid(alpha=.2)
save(f,s,'spl-scale',{'reference_Pa':20e-6,'one_Pa_dB_SPL':float(20*np.log10(1/20e-6))})
f,a=panel();ph=np.linspace(0,np.pi-.003,400);gain=20*np.log10(np.abs(1+np.exp(1j*ph)));a[0].plot(np.rad2deg(ph),gain,c=C[0],label='等幅相干声压');a[0].axhline(10*np.log10(2),c=C[1],ls='--',label='互不相关，均方量相加');a[0].set(xlabel='同频声压相位差 (°)',ylabel='相对单源总级变化 (dB)',xticks=[0,45,90,135,180],ylim=(-35,10));a[0].legend()
save(f,s,'spl-sum',{'formula':'20log10(abs(1+exp(i phase)))','uncorrelated_gain_dB':float(10*np.log10(2)),'pi_endpoint_excluded':True})
out=ROOT/'docs/research/six-foundations-2026-10-09';out.mkdir(parents=True,exist_ok=True);(out/'figure-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'generated_or_registered_figures':len(manifest),'note':'Published measurement records are distinguished from analytic and synthetic teaching figures in the manifest; anatomy assets are separately attributed in article captions.'}))
