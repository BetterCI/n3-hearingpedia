import {examples} from './daily-sounds.ts';

// The first three labs also support jumping to the exact A/B preset.
export type HomeDemo = {
  film: string;
  topic: string;
  question: string;
  insight: string;
  labels: string[];
  plot: string;
  compare?: boolean;
  reading?: string;
};

export const homeDemos: HomeDemo[] = [
  ...examples.map(e=>({
    film:e.film, topic:e.topic, question:e.question, insight:e.insight,
    labels:e.variants.map(v=>v.name), compare:true,
    plot:e.window===1000?'包络 · 1 s':'波形 · 15 ms',
  })),
  {
    film:'masking', topic:'听觉掩蔽', question:'噪声里还有两声嘀吗？',
    labels:['只有纯音','加入噪声'], plot:'包络 · 2 s',
    insight:'两声 800 Hz 的提示音在 A 和 B 中完全相同。B 加入了频率集中在提示音附近的噪声。保持音量不变，再听一次。',
  },
  {
    film:'spatial-hearing', topic:'声源定位', question:'声音偏向哪一边？',
    labels:['左耳先到','右耳先到'], plot:'左 / 右耳 · 8 ms',
    insight:'戴上立体声耳机试听。两耳收到的声音一样响，但一侧领先了 0.5 毫秒。上、下两条波形分别代表左耳和右耳，听到的声音可能偏向先收到信号的一侧。',
  },
  {
    film:'frequency-resolution', topic:'频率分辨', question:'第二声比第一声高吗？',
    labels:['频率相同','升高 10 Hz'], plot:'频率变化示意',
    reading:'frequency-resolution/#纯音频率辨别怎样测量',
    insight:'A 的两声都是 500 Hz。B 从 500 Hz 升到 510 Hz。想知道频差再小些还能否分辨，可以去实验中做几轮不看答案的比较。',
  },
  {
    film:'gap-detection', topic:'时间分辨', question:'这段沙沙声停过吗？',
    labels:['连续噪声','停顿 30 ms'], plot:'包络 · 1.5 s',
    insight:'两段用的是同一份噪声。B 在正中间静音了 30 毫秒。试着听声音短暂断开的瞬间，再到实验里挑战更短的间隙。',
  },
  {
    film:'shepard-scale', topic:'谢泼德音调', question:'这串音从哪里开始重复？',
    labels:['循环上行','循环下行'], plot:'参考频率示意',
    insight:'每隔 12 步，声音就回到了起点。每一步都叠加了相隔八度的分量，高低两端逐渐变弱，让相邻两轮听起来像在继续上升或下降。',
  },
  {
    film:'vocoder', topic:'声码器', question:'哪一句更容易听懂？',
    labels:['4 通道','16 通道'], plot:'语音包络 · 6 s',
    insight:'两段是同一句英语。声码器用每个频带里的强弱变化控制噪声。B 把声音分成更多频带，保留了更细的频谱线索。试着先记下听懂的词。',
  },
  {
    film:'room-acoustics', topic:'混响', question:'敲击声在哪里拖得更长？',
    labels:['原始敲击','加入混响'], plot:'声音包络',
    insight:'A 是三次短促的敲击。B 加入了模拟房间的早期反射和逐渐衰减的尾声。留意前一次敲击的尾声怎样填进下一次之前的空隙。',
  },
  {
    film:'auditory-scene-analysis', topic:'听觉流分离', question:'你听到一串音，还是两串？',
    labels:['慢速交替','快速交替'], plot:'包络 · 5.6 s',
    insight:'两段都按“低、高、低、停”重复。B 把速度加倍。试着只跟随高音，再只跟随低音，听听它们能否各自连成一条声流。',
  },
  {
    film:'auditory-illusion', topic:'听觉连续性', question:'噪声让长音连起来了吗？',
    labels:['中间静音','噪声填补'], plot:'包络 · 2 s',
    insight:'两段都去掉了中间 180 毫秒的纯音。B 只在缺口里加入噪声。如果你仍听到一条连贯的长音，就体验到了听觉连续性错觉。',
  },
];

export function speechFile(index:number) {
  return 'audio/cochlear-implant-sound-perception/noise-'+(index===0?4:16)+'.wav';
}
