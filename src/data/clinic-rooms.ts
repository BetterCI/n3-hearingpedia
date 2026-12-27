import type { Person } from './hospital';

export type RoomKey = Person | 'balance';
export type Instrument = {
  name: string;
  lab: string;
  anchor: string;
  topic: string;
  task: string;
  x: number;
};

export type Room = {
  title: string;
  host: Person;
  tile: number;
  devices: [Instrument, Instrument];
};

function device(name: string, x: number, lab: string, anchor: string, topic: string, task: string): Instrument {
  return { name, x, lab: 'virtual-' + lab, anchor, topic, task };
}

export const rooms: Record<RoomKey, Room> = {
  xiuxia: {
    host: 'xiuxia',
    title: '听力检查室',
    tile: 0,
    devices: [
      device(
        '纯音听力计',
        410,
        'audiometry',
        '',
        'pure-tone-audiometry',
        '选一只耳朵和一个频率，调节声级并观察虚拟受试者的应答。',
      ),
      device(
        '声导抗仪',
        770,
        'immittance',
        'tymp',
        'acoustic-immittance-tympanometry',
        '切换左右耳，完成模拟扫压，比较两条鼓室图。',
      ),
    ],
  },
  wei: {
    host: 'wei',
    title: '人工耳蜗调机室',
    tile: 1,
    devices: [
      device(
        '耳蜗调机台',
        288,
        'ci-mapping',
        'map',
        'cochlear-implant-coding-strategies',
        '选中一根电极，试着改变模拟 T、C 水平，观察图上的动态范围。',
      ),
      device(
        '神经反应测试仪',
        716,
        'ci-objective',
        'ecap',
        'electrically-stimulated-auditory-nerve-models',
        '切换刺激条件，比较不同条件下的 ECAP 模拟波形。',
      ),
    ],
  },
  zhao: {
    host: 'zhao',
    title: '助听器验配中心',
    tile: 2,
    devices: [
      device(
        '真耳分析仪',
        291,
        'real-ear',
        'speech',
        'real-ear-measurement',
        '在言语响应图上调节频带增益，比较输出曲线和验配目标。',
      ),
      device(
        '助听器编程台',
        733,
        'hearing-aid',
        '',
        'hearing-aid',
        '改变一个频带的增益，观察输入与输出怎样变化。',
      ),
    ],
  },
  chen: {
    host: 'chen',
    title: '儿童听力室',
    tile: 3,
    devices: [
      device(
        '脑干反应仪',
        289,
        'abr',
        'peaks',
        'auditory-brainstem-response',
        '观察重复记录，在模拟波形上尝试标记 I、III、V 波。',
      ),
      device('耳声发射仪', 729, 'oae', 'dp', 'otoacoustic-emissions', '选择测试频点，对照耳声发射和噪声底。'),
    ],
  },
  li: {
    host: 'li',
    title: '耳内科门诊',
    tile: 4,
    devices: [
      device(
        '综合病例工作台',
        268,
        'cases',
        'case-01',
        'hearing-loss',
        '查看来访记录，挑选下一项检查，再把发现写进模拟报告。',
      ),
      device(
        '言语测听仪',
        738,
        'speech-audiometry',
        'words',
        'speech-audiometry',
        '在识词任务中记录应答，查看识别结果。',
      ),
    ],
  },
  xiaolu: {
    host: 'xiaolu',
    title: '双耳听觉实验室',
    tile: 5,
    devices: [
      device(
        '双模聆听台',
        286,
        'bimodal-bilateral-ci',
        'compare',
        'binaural-integration',
        '在相同环境中切换单耳和双模聆听条件，观察两侧输入。',
      ),
      device(
        '声源定位系统',
        724,
        'spatial-hearing',
        'field',
        'spatial-hearing',
        '拖动声源或转动头部，观察双耳线索如何改变。',
      ),
    ],
  },
  zhou: {
    host: 'zhou',
    title: '言语与噪声测试室',
    tile: 6,
    devices: [
      device(
        '噪声言语测试台',
        305,
        'speech-in-noise',
        'fixed',
        'speech-intelligibility',
        '试一次噪声中的数字听辨，换一种背景声再比较。',
      ),
      device(
        '听觉努力测试台',
        711,
        'listening-effort',
        'rating',
        'listening-effort',
        '完成一次模拟听辨，记录主观费力感。',
      ),
    ],
  },
  balance: {
    host: 'li',
    title: '前庭功能检查室',
    tile: 7,
    devices: [
      device(
        '视频头脉冲仪',
        277,
        'vestibular',
        'vhit',
        'auditory-nerve',
        '切换模拟头脉冲记录，比较头部与眼球的速度曲线。',
      ),
      device('眼震观察台', 690, 'vestibular', 'nystagmus', 'audiology', '切换模拟记录，观察眼震的快相和慢相。'),
    ],
  },
};
export const roomKeys = Object.keys(rooms) as RoomKey[];
export const instruments = roomKeys.flatMap((key) => rooms[key].devices);
export const roomDoor = { x: 500, y: 523 };
export const positionOf = (device: Instrument) => ({ x: device.x, y: 401 });
export function inRoom(x: number, y: number) {
  return x >= 102 && x <= 898 && y >= 364 && (y <= 546 || (x >= 431 && x <= 569 && y <= 575));
}
export function deviceAt(room: RoomKey, x: number, y: number) {
  return rooms[room].devices.findIndex((item) => Math.hypot(item.x - x, 401 - y) < 132);
}
