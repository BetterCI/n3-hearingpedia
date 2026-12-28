import type { ID, Bi } from './catalog';
import { clamp } from '../lib/studio/core';
import type { Routing } from './sound';

type Change = { p?: number; m?: number; ear?: Routing };
type Action = { hint: Bi; act: (x: number, y: number, m: number) => Change };
const patch: Action = {
  hint: ['点按图形，移除或放回噪声。', 'Tap to lift or replace the noise.'],
  act: (_, __, m) => ({ m: m === 1 ? 0 : 1 }),
};
const solo: Action = {
  hint: ['点上、下两排分听左右耳，点中间恢复。', 'Tap a row to solo it. Tap the middle to reunite.'],
  act: (_, y) => ({ ear: y < 180 ? 'left' : y > 240 ? 'right' : 'stereo' }),
};
const direction: Action = {
  hint: ['点左半边下行，点右半边上行。', 'Tap left to descend or right to ascend.'],
  act: (x) => ({ m: x < 360 ? 2 : 0 }),
};
const reference: Action = {
  hint: ['点按图形，在原声和重复间切换。', 'Tap to switch between one copy and repeats.'],
  act: (_, __, m) => ({ m: m === 1 ? 0 : 1 }),
};
// Coordinates live in the same 720 × 420 space as the plot. The controls
// below the canvas offer the same choices without spatial pointing.
export const actions: Record<ID, Action> = {
  shepard: direction,
  risset: direction,
  tritone: {
    hint: ['点钟面选择起始音级。', 'Tap the dial for a starting pitch.'],
    act: (x, y) => ({ p: (12 + Math.round((6 * Math.atan2(x - 360, 210 - y)) / Math.PI)) % 12 }),
  },
  continuity: patch,
  restoration: patch,
  residue: {
    hint: [
      '点第一根谱线开关基频，点第二根单听。',
      'Tap bar one to toggle the fundamental, bar two to solo it.',
    ],
    act: (x, _, m) => ({ m: x > 147 ? 2 : m === 1 ? 0 : 1 }),
  },
  stream: {
    hint: ['点上方拉大音程，点下方缩小。', 'Tap higher or lower to change spacing.'],
    act: (_, y) => ({ p: (310 - y) / 14 }),
  },
  octave: solo,
  scale: solo,
  phantom: solo,
  beats: solo,
  huggins: {
    hint: ['沿频率轴选转相中心。', 'Pick a phase centre along the frequency axis.'],
    act: (x) => ({ p: 100 + (x - 60) * 1.5, m: 0 }),
  },
  bmld: {
    hint: ['点按图形，翻转右耳目标极性。', 'Tap to flip right target polarity.'],
    act: (_, __, m) => ({ m: m === 1 ? 0 : 1 }),
  },
  mcgurk: {
    hint: ['点按画面遮住或恢复口型。', 'Tap to hide or restore mouth B.'],
    act: (_, __, m) => ({ m: m === 2 ? 0 : 2 }),
  },
  vent: {
    hint: ['点按屏幕设置亮点横坐标。', 'Tap to position the light.'],
    act: (x) => ({ p: (x - 360) / 3.6, m: 0 }),
  },
  bounce: {
    hint: ['点时间轴设置短声位置。', 'Place the click on the timeline.'],
    act: (x) => ({ p: ((x - 360) / 290) * 1600, m: 0 }),
  },
  song: reference,
  verbal: reference,
  sine: {
    hint: ['点按在原声与口哨之间切换。', 'Tap to alternate speech and whistles.'],
    act: (_, __, m) => ({ m: m === 1 ? 0 : 1 }),
  },
  precedence: {
    hint: ['点时间轴改变延迟。', 'Tap the time axis to move the echo.'],
    act: (x) => ({ p: (x - 105) / 4.5, m: 0 }),
  },
  pan: {
    hint: ['点按横轴重新放置声像。', 'Tap to reposition the image.'],
    act: (x) => ({ p: 10 * Math.log10(clamp(x - 85, 1, 549) / clamp(635 - x, 1, 549)), m: 0 }),
  },
  salt: {
    hint: ['点按比较两端与逐步移动。', 'Tap to compare endpoints and steps.'],
    act: (_, __, m) => ({ m: m === 1 ? 0 : 1 }),
  },
  motion: {
    hint: ['点左或右半边切换风向。', 'Tap left or right to choose the sweep.'],
    act: (x) => ({ m: x < 360 ? 1 : 0 }),
  },
};
