type Side = {
  name:string; english:string; slug:string; definition:string; example:string;
};
export type Comparison = {
  id:string; title:string; question:string; left:Side; right:Side;
  note:string; activity:string; labs:string[]; figure:[string,string];
  sources:[string,string][];
};
const hearing:[string,string]=['OpenStax · Hearing','https://openstax.org/books/college-physics-2e/pages/17-6-hearing'];

export const comparisons:Comparison[]=[
  {
    id:'frequency-pitch',title:'频率与音高',question:'频谱里没有 200 Hz 的成分，为什么还能听到对应的音高？',
    left:{name:'频率',english:'Frequency',slug:'sound-waves-and-propagation',
      definition:'描述周期性变化每秒重复多少次，单位为赫兹（Hz）。复合音可以包含多个频率成分。',
      example:'把 400、600、800 Hz 三个纯音叠加，波形每 5 毫秒重复一次，基频为 200 Hz。'},
    right:{name:'音高',english:'Pitch',slug:'pitch-perception',
      definition:'听者感到的声音高低。可以让听者调节一个纯音，直到两个声音听起来一样高。',
      example:'即使频谱没有 200 Hz 的谱线，听者仍可能把这个复合音与约 200 Hz 的纯音匹配。'},
    note:'读频谱时，要分清最低的频率成分、波形的基频和听者报告的音高。这个例子叫作缺失基频。',
    activity:'依次试听有基频和去掉基频的声音，分别比较音高和音色。',labs:['missing-fundamental'],
    figure:['pitch-perception','02-missing-fundamental.svg'],
    sources:[['周期性音高的时间编码综述','https://pmc.ncbi.nlm.nih.gov/articles/PMC2565322/'],hearing]
  },
  {
    id:'intensity-loudness',title:'声强与响度',question:'两种声音传递的能量一样多，听起来也一样响吗？',
    left:{name:'声强',english:'Sound intensity',slug:'sound-waves-and-propagation',
      definition:'声能通过单位面积的速率，有方向，单位为瓦每平方米（W/m²）。讨论稳态声场时常用时间平均值。',
      example:'在同一介质的平面行波中，可以用声压有效值的平方除以介质的特性阻抗，计算平均声强。'},
    right:{name:'响度',english:'Loudness',slug:'loudness',
      definition:'听者感到声音有多响。即使平均声强相同，频率、持续时间和听者的听觉特性也会影响响度。',
      example:'让听者匹配低频纯音与中频纯音的响度，两者达到等响时所需的声级可能不同。'},
    note:'分贝表示相对于参考值的级。声压级与声强级采用不同的物理量，单看一个分贝数无法确定响度。',
    activity:'用较低且舒适的音量比较两个频率，看看等响时的相对电平差。网页试听不能测量耳边的实际声强。',labs:['loudness-match'],
    figure:['loudness','loudness-equal-contours.svg'],
    sources:[['OpenStax · 声强与声级','https://openstax.org/books/college-physics-2e/pages/17-3-sound-intensity-and-sound-level'],hearing]
  },
  {
    id:'timbre-pitch',title:'音色与音高',question:'钢琴和小提琴奏同一个音，为什么仍然能分辨乐器？',
    left:{name:'音色',english:'Timbre',slug:'timbre-perception',
      definition:'帮助听者分辨声音品质的多种知觉属性。谐波的相对强弱、起音过程和随时间变化的频谱都能提供线索。',
      example:'把高次谐波调强，声音可能变亮。延长起音，声音的开头可能显得更柔和。'},
    right:{name:'音高',english:'Pitch',slug:'pitch-perception',
      definition:'听者可以排列和比较的声音高低。对许多周期性乐音，音高与基频密切相关。',
      example:'两件乐器都演奏同一个音符，音高可以很接近，听者仍能从音色分辨它们。'},
    note:'比较音色时，尽量保持音高和响度相近。只控制基频，仍可能同时改变其他听觉线索。',
    activity:'保持基频不变，分别改变谐波比例和起音时长。',labs:['timbre'],
    figure:['timbre-perception','01-spectral-cues.svg'],sources:[hearing]
  },
  {
    id:'oae-abr',title:'OAE 与 ABR',question:'耳道里的探头和头皮上的电极，各自记录什么？',
    left:{name:'耳声发射',english:'Otoacoustic emissions · OAE',slug:'otoacoustic-emissions',
      definition:'耳蜗产生并经中耳向外传出的微弱声音。耳道内的探头用传声器记录声压，提供与耳蜗外毛细胞功能相关的信息。',
      example:'查看畸变产物耳声发射时，需要把目标频点的信号与附近的噪声底一起看。'},
    right:{name:'听觉脑干反应',english:'Auditory brainstem response · ABR',slug:'auditory-brainstem-response',
      definition:'声音刺激后早期出现的听觉诱发电位。体表电极记录与听神经和脑干听觉通路活动相关的电位变化。',
      example:'反复呈现声音并叠加记录，可以观察刺激后几毫秒内的波形及其重复性。'},
    note:'两项检查反映听觉系统的不同环节。单项结果无法概括一个人的全部听觉能力，临床解释须结合完整评估。',
    activity:'分别观察模拟的耳声发射频点与脑干反应波形，比较两张图的横轴和纵轴。',labs:['virtual-oae','virtual-abr'],
    figure:['otoacoustic-emissions','oae-transfer.svg'],sources:[['NIDCD · OAE 与 ABR 的记录方法','https://www.nidcd.nih.gov/health/auditory-neuropathy']]
  },
  {
    id:'air-bone',title:'气导与骨导',question:'为什么录音里的自己和说话时听到的自己不太一样？',
    left:{name:'气导',english:'Air conduction',slug:'air-and-bone-conduction',
      definition:'空气中的声波经外耳道到达鼓膜，再通过中耳的机械传递作用于内耳。',
      example:'听别人说话或回放一段录音时，空气传播通常是主要路径。'},
    right:{name:'骨导',english:'Bone conduction',slug:'air-and-bone-conduction',
      definition:'头部振动通过多种机械途径作用于耳蜗。骨导测听用骨振器把振动传给头部。',
      example:'自己说话时，除了空气传来的声音，还能听到发声引起的头部振动所贡献的声音。'},
    note:'两条路径都能引起耳蜗响应。录音设备和回放环境也会改变音色，日常回听不能替代规范测听。',
    activity:'在虚拟测听室中切换气导和骨导，比较同一频率下的示例符号。',labs:['virtual-audiometry'],
    figure:['air-and-bone-conduction','routes.svg'],sources:[['ASHA · 听力测试方法','https://www.asha.org/public/hearing/pure-tone-testing/']]
  },
  {
    id:'hearing-aid-implant',title:'助听器与人工耳蜗',question:'声音经过设备处理，最后以什么形式传给听觉系统？',
    left:{name:'助听器',english:'Hearing aid',slug:'hearing-aid',
      definition:'常规气导助听器接收和处理声音，再由受话器向耳道输出声信号。听者利用自身的听觉功能接收这些声音。',
      example:'输入声级变化时，可以比较不同频带的增益与输出，观察压缩如何改变声级关系。'},
    right:{name:'人工耳蜗',english:'Cochlear implant',slug:'cochlear-implant',
      definition:'声音处理器把声音编码为刺激指令，植入部分通过耳蜗内的电极，用电脉冲刺激听神经纤维。',
      example:'观察电刺激图，可以看出哪些通道在某一时刻被选中，以及刺激量怎样随声音变化。'},
    note:'两类装置的输出和作用途径不同。模拟实验只用于理解信号处理，不能据此预测个体获益或选择设备。',
    activity:'在两个实验室分别观察声学输出和通道刺激图。',labs:['virtual-hearing-aid','virtual-ci'],
    figure:['cochlear-implant','cochlear-implant-system.svg'],sources:[['NIDCD · 人工耳蜗与助听器','https://www.nidcd.nih.gov/health/cochlear-implants']]
  },
  {
    id:'envelope-tfs',title:'时域包络与精细结构',question:'同一段波形里，怎样区分幅度起伏和内部振荡？',
    left:{name:'时域包络',english:'Temporal envelope · ENV',slug:'temporal-envelope',
      definition:'在给定分析频带内，描述波形幅度随时间变化的轮廓。它通常比内部振荡变化得慢。',
      example:'用每秒 5 次的正弦起伏调制 500 Hz 的纯音，观察波形外沿每秒 5 次的起伏。'},
    right:{name:'时域精细结构',english:'Temporal fine structure · TFS',slug:'temporal-fine-structure',
      definition:'给定分析频带内较快的波形振荡，包含精细的时间与相位信息。',
      example:'在同一个理想调幅例子中，若包络始终为正，去除幅度起伏后可看到 500 Hz 的载波振荡。'},
    note:'包络和精细结构与分析频带有关。改变滤波带宽，同一段声音在各频带中呈现的包络也会改变。',
    activity:'先看同一波形的分解，再试听交换包络和精细结构后的嵌合声。',labs:['temporal-envelope','chimera'],
    figure:['temporal-envelope','01-envelope-tfs-decomposition.svg'],sources:[['时域精细结构综述','https://pmc.ncbi.nlm.nih.gov/articles/PMC4003734/']]
  },
  {
    id:'fft-stft',title:'FFT 与 STFT',question:'如果一段声音先低后高，怎样看出变化发生的时刻？',
    left:{name:'快速傅里叶变换',english:'Fast Fourier transform · FFT',slug:'digital-signal-processing',
      definition:'高效计算离散傅里叶变换的一类算法。对一整段信号做一次 FFT，可以得到这段信号的复数频谱。',
      example:'只看整段的幅度谱，可以看到两个频率附近的峰，却很难判断它们各自在何时出现。'},
    right:{name:'短时傅里叶变换',english:'Short-time Fourier transform · STFT',slug:'spectrogram',
      definition:'将分析窗沿时间移动，逐帧计算加窗信号的傅里叶变换，由此描述频谱随时间的变化。',
      example:'把各帧的幅度或功率按时间排列成语谱图，就能看到低频段与高频段的先后。'},
    note:'STFT 的每一帧都可以用 FFT 计算。窗长会影响区分相邻频率和定位短暂事件的能力。',
    activity:'在频谱实验中观察单帧谱峰，再到语谱图中比较长窗和短窗。',labs:['fft','spectrogram'],
    figure:['spectrogram','01-reading.svg'],sources:[['SciPy · FFT','https://docs.scipy.org/doc/scipy/reference/generated/scipy.fft.fft.html'],['SciPy · STFT','https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ShortTimeFFT.stft.html']]
  }
];

export function comparisonsFor(slug:string){
  return comparisons.filter(pair=>pair.left.slug===slug||pair.right.slug===slug||
    (slug==='fundamental-frequency'&&pair.id==='frequency-pitch'));
}

// Accept either order, and the short name on pairs such as OAE / ABR or FFT / STFT.
export function comparisonTerms(pair:Comparison){
  const {left,right,title}=pair;
  const terms=new Set([title,left.name,right.name,left.english,right.english,'易混概念对比','区别']);
  const names=(side:Side)=>[side.name,...side.english.split(' · ').slice(1)];
  for(const a of names(left))for(const b of names(right)){
    for(const separator of ['与','和','vs','、','']){
      terms.add(a+separator+b);
      terms.add(b+separator+a);
    }
  }
  if(pair.id==='frequency-pitch')terms.add('基频');
  return [...terms];
}
