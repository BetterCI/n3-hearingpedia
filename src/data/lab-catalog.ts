import { researchLabs } from './research-labs';
import { sceneLab } from './scene';
import { speechRoom } from './speech-room';
import { vestibular } from './vestibular';
import { ciMap } from './ci-map';
import { objective } from './ci-objective';
import { ciCases } from './ci-cases';
import { casebook } from './casebook';
import { abr } from './abr';
import { labs, series, type Lab } from './labs';
import { studies, groups } from './studies';
import { audiometry } from './audiometry';
import { hearingAid } from './hearing-aid';
import { realEar } from './real-ear';
import { immittance } from './immittance';
import { oae } from './oae';

export const platforms = [...studies.filter(s=>s.group==='platforms'),audiometry,immittance,oae,abr,speechRoom,vestibular,ciMap,objective,hearingAid,realEar,sceneLab,...researchLabs];
export const intros = ['跟随声音，观察中耳、耳蜗与听神经的响应。','用同一句话对比通道选择和电流扩散的影响。','设计听辨任务，亲自作答并导出逐次记录。',audiometry.intro,immittance.intro,oae.intro,abr.intro,speechRoom.intro,vestibular.intro,ciMap.intro,objective.intro,hearingAid.intro,realEar.intro,sceneLab.intro,...researchLabs.map(l=>l.intro)];
export const sections = [...groups.filter(g=>g.id!=='platforms'),...series,{id:'tools',title:'用自己的声音做实验'}];
export type Card = {
  id:string;title:string;group:string;kind:string;level:string;question:string;
  readings:readonly {slug:string;section?:string}[];extra?:string;
  art?: Lab['slug']|'spectrogram'|'basilar-membrane'|'soundgram';
};
export const entries:Card[] = [
  ...studies.filter(s=>s.group!=='platforms').map(s=>({...s,readings:[{slug:s.concept}]})),
  ...labs.map(s=>({...s,id:s.slug,art:s.slug,extra:s.english+' '+s.stage,
    kind:['fft','ci-coding'].includes(s.slug)?'模型':'试听',level:s.group==='engineering'?'进阶':'入门'})),
  {id:'spectrogram',art:'spectrogram',group:'tools',kind:'模型',level:'入门',title:'实时语谱图',question:'把一个元音拖长再升调，观察谐波线的间距。',readings:[{slug:'spectrogram'}]},
  {id:'soundgram',art:'soundgram',group:'tools',kind:'模型',level:'入门',title:'n³ SoundGram · 实时声谱图',question:'对着麦克风哼一段滑音，冻结画面，用 17 种图谱比较谐波、基频和声音的重复结构。',extra:'n3 SoundGram 声音可视化 小波 YIN 延迟相图 递归图 ACE 电极图 原子语音 3D STFT',readings:[{slug:'spectrogram'},{slug:'atomic-speech-model'},{slug:'nonlinear-dynamics'}]},
  {id:'basilar-membrane',art:'basilar-membrane',group:'tools',kind:'模型',level:'进阶',title:'基底膜 3D 仿真',question:'切换高低频纯音，旋转膜面，找出振动最强的位置。',readings:[{slug:'basilar-membrane'}]},
];

export const labCatalog: Card[] = [
  {...casebook,kind:'综合病例',question:casebook.intro,level:'',group:'platforms'},
  {...ciCases,kind:'综合病例',question:ciCases.intro,level:'',group:'platforms'},
  ...entries,
  ...platforms.map((platform, i) => ({
    id: platform.id, title: platform.title, kind: '综合实验室', group: 'platforms',
    level: '', question: intros[i],
    readings: 'readings' in platform ? platform.readings : [{slug: platform.concept}],
  })),
];
