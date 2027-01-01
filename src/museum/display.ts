import { clamp, tau } from '../lib/studio/core';
import {
  crossing,
  knockTimes,
  scaleNote,
  fs,
  stepTime,
  echoLag,
  phaseTurn,
  patchCentre,
  pairSlot,
  note,
  burstTimes,
  type Pair,
  type Routing,
  type Input,
} from './sound';
import { type ID } from './catalog';
const t = (zh: string, en: string) => (document.documentElement.lang === 'en' ? en : zh);

export function paint(
  el: HTMLCanvasElement,
  id: ID,
  p: number,
  m: number,
  time: number,
  signals: Pair,
  shown: boolean,
  ear: Routing,
  input?: Input,
  lips?: HTMLImageElement,
) {
  const pen = el.getContext('2d')!;
  const ratio = Math.min(devicePixelRatio, 2);
  const width = el.clientWidth,
    height = el.clientHeight;
  if (!width || !height) return '';
  const W = 720,
    H = 420,
    X = W / 2,
    Y = H / 2;
  if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
    el.width = Math.round(width * ratio);
    el.height = Math.round(height * ratio);
  }
  pen.setTransform(el.width / W, 0, 0, el.height / H, 0, 0);
  pen.clearRect(0, 0, W, H);
  const aqua = '#96eced',
    gold = '#ffbd89',
    quiet = '#91aabf',
    dim = '#244359';
  const duration = signals[0].length / fs;
  const at = time / duration;
  const dot = (x: number, y: number, r: number, c: string) => {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(x, y, r, 0, tau);
    pen.fill();
  };
  const line = (x: number, y: number, x2: number, y2: number, c = dim, size = 2) => {
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x2, y2);
    pen.strokeStyle = c;
    pen.lineWidth = size;
    pen.stroke();
  };
  const label = (s: string, x: number, y: number, c = quiet) => {
    pen.font = '22px system-ui';
    pen.fillStyle = c;
    pen.textAlign = 'center';
    pen.fillText(s, x, y);
  };
  // One common time axis. Plot the actual min/max in each pixel column
  // so that short peaks and silence keep their place relative to the cursor.
  const wave = (y: number, side: number, end = duration) => {
    const samples = signals[side];
    const last = Math.min(samples.length, Math.round(end * fs));
    line(60, y, 60 + (600 * end) / duration, y);
    for (let i = 0, j = 0; j < last; i++) {
      const next = Math.min(last, Math.floor(((i + 1) * samples.length) / 600));
      let lo = samples[j], hi = lo;
      for (; j < next; j++) {
        lo = Math.min(lo, samples[j]);
        hi = Math.max(hi, samples[j]);
      }
      line(60 + i, y - hi * 85, 60 + i, y - lo * 85, side ? gold : aqua, 1.2);
    }
  };
  const cursor = () => line(60 + at * 600, 42, 60 + at * 600, 373, '#fff', 1.7);
  const stereo = () => {
    wave(130, 0);
    wave(295, 1);
    label('L', 33, 138, aqua);
    label('R', 33, 303, gold);
    cursor();
  };
  // The first view contains only the required visual stimulus. No plot,
  // text labels or travelling cursor are shown during a naive trial.
  if (id === 'bounce') {
    for (const d of [-1, 1]) dot(X + (d * 290 * (time - crossing)) / crossing, Y, 24, '#effaff');
    if (shown) {
      line(70, 341, 650, 341);
      const x = X + (290 * p) / 1600;
      line(X, 331, X, 351, aqua);
      if (!m) dot(x, 341, 7, gold);
      dot(70 + 580 * at, 341, 4, 'white');
    }
    return m === 1
      ? t('青线为两球重合时刻。本次静音。', 'Cyan marks overlap. This trial is silent.')
      : t('青线为两球重合时刻，橙点为短声中心。', 'Cyan marks overlap. Amber marks click centre.');
  }
  if (id === 'vent') {
    line(X - 12, Y, X + 12, Y, 'white');
    line(X, Y - 12, X, Y + 12, 'white');
    if (m !== 1)
      for (const s of knockTimes) {
        if (Math.abs(time - s - (m === 2 ? 0.5 : 0)) < 0.077) dot(X + (X * p) / 100, Y, 25, gold);
      }
    if (shown)
      for (const s of knockTimes)
        dot(60 + (s / duration) * 600, 349, 8, Math.abs(s - time) < 0.08 ? aqua : dim);
    return t(
      '十字为画面中心。下方三点标出短声的中心时刻。',
      'The cross marks the centre. The three marks show the midpoints of the sound bursts.',
    );
  }
  if (id === 'mcgurk') {
    if (lips && m !== 2) {
      const j = clamp(Math.floor((time - p / 1000) * 25), 0, 119);
      pen.drawImage(lips, (j % 10) * 320, Math.floor(j / 10) * 240, 320, 240, 80, 0, 560, 420);
    } else if (shown) stereo();
    if (m === 2) return t('只听条件。上下两排为左右声道。', 'Audio only. Left and right channels are shown.');
    if (m === 3) return t('只看 B 口型，音轨静音。', 'Mouth B only. The audio is silent.');
    return t(
      '两组口型共用 A 音轨。画面按 25 帧/秒从音频时钟取帧。',
      'Both mouths use track A. The audio clock selects frames at 25 fps.',
    );
  }
  if (!shown) return '';
  switch (id) {
    case 'shepard':
    case 'risset': {
      const glide = id === 'risset',
        n = glide ? (time / p) * 12 : Math.floor((time * 1000) / p);
      const rotation = n * (m === 2 ? -1 : 1);
      for (let i = -12; i < 13; i++) {
        const theta = ((i + rotation) * tau) / 12;
        const x = 191 + 115 * Math.cos(theta),
          y = 212 - 12.6 * i + 29 * Math.sin(theta);
        const active = i === 0;
        line(x, y, x + 48 * Math.cos(theta), y + 14 * Math.sin(theta), active ? gold : aqua, active ? 12 : 4);
        dot(x, y, active ? 7 : 3, active ? gold : quiet);
      }
      const base = (glide ? 160 : note(0) / 2) * 2 ** ((((rotation % 12) + 12) % 12) / 12);
      for (const f of [100, 400, 1600, 6400]) {
        const y = 364 - 42 * Math.log2(f / 50);
        line(465, y, 650, y);
        label(String(f), 422, y + 7);
      }
      for (let k = -3; k <= 6; k++) {
        const f = base * 2 ** k;
        if (f < 40 || f > 7150 || (m === 1 && k !== 1)) continue;
        const amp =
          m === 1 ? 1 : Math.exp(-0.5 * (Math.log2(f / (glide ? 560 : 600)) / (glide ? 0.76 : 0.9)) ** 2);
        const y = 364 - 42 * Math.log2(f / 50);
        line(465, y, 465 + 170 * amp, y, gold, 6);
      }
      label('Hz', 420, 395);
      return t(
        '左侧每圈一个八度，右侧线长表示各分量的相对幅度。',
        'One turn per octave. Bar length shows relative amplitude.',
      );
    }
    case 'tritone': {
      const n = (p + (m === 1 ? 1 : 6)) % 12;
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12,
          x = X + 141 * Math.sin(a),
          y = Y - 141 * Math.cos(a);
        const c = j === p ? aqua : j === n ? gold : quiet;
        if (j === p || j === n) line(X, Y, x, y, c, 3);
        dot(x, y, time < 1 !== (m === 2) ? (j === p ? 13 : 4) : j === n ? 13 : 4, c);
        label(String(j), X + 178 * Math.sin(a), Y + 8 - 178 * Math.cos(a), c);
      }
      return t('音级钟 · 0 是 C，12 格一个八度。', 'Pitch clock · 0 is C. Twelve ticks span an octave.');
    }
    case 'continuity':
    case 'restoration': {
      const speech = id === 'restoration',
        d = (input?.clip.length ?? 0) / fs;
      wave(276, 0);
      line(60, 121, 660, 121, aqua, 7);
      const centers = speech
        ? [
            0.2 + patchCentre(!!input?.en, input?.parallel),
            d + 0.6 + patchCentre(!!input?.en, input?.parallel),
          ]
        : [0.45, 1.35, 2.25, 3.15];
      if (speech)
        for (const [x, y] of [
          [0, 0.2],
          [0.2 + d, d + 0.6],
          [2 * d + 0.6, duration],
        ])
          line(60 + (600 * x) / duration, 121, 60 + (600 * y) / duration, 121, '#081523', 9);
      for (const c of centers) {
        const x = 60 + (600 * c) / duration,
          w = (300 * p) / 1000 / duration;
        if (m < 2) line(x - w, 121, x + w, 121, '#081523', 9);
        if (m === 0 || m === 2) line(x - w, 173, x + w, 173, gold, 15);
      }
      cursor();
      return t(
        '上方青线是目标存在的区间，橙块为噪声。下方是实际混合波形。',
        'Cyan marks target intervals. Amber marks noise. Below is the mixture.',
      );
    }
    case 'residue': {
      for (let k = 1; k <= 7; k++) {
        const x = k * 85 + 20;
        const u = time % 1.9;
        const on = (u >= 0.1 && u < 0.78 && k === 1) ||
          (u >= 0.95 && u < 1.73 && (m === 2 ? k === 2 : m === 1 || k > 1));
        line(x, 308, x, on ? 116 : 290, on ? aqua : dim, 14);
        label(String(p * k), x, 352);
      }
      return t(
        '频率（Hz）· 亮线标出该组分音，线高仅表示有无。',
        'Frequency (Hz). Lit bars indicate components, not amplitudes.',
      );
    }
    case 'stream':
    case 'octave':
    case 'scale': {
      const stream = id === 'stream',
        dt = stream ? (m === 1 ? 0.215 : 0.105) : p / 1000;
      const cells = stream ? 18 : 16,
        first = stream ? Math.min(54, Math.floor(time / dt / cells) * cells) : 0;
      for (let i = 0; i < cells; i++)
        for (let side = 0; side < (stream ? 1 : 2); side++) {
          const j = first + i,
            s = ear === 'swap' ? 1 - side : side,
            x = 60 + (i * 600) / cells;
          if (!stream && ((ear === 'left' && side) || (ear === 'right' && !side))) continue;
          if (stream && (j % 4 === 3 || (m === 2 && j % 4 === 1))) continue;
          const semis = stream
            ? j % 4 === 1
              ? p
              : 0
            : id === 'scale'
              ? scaleNote(j, s, m)
              : (m === 2 ? s : (j + (m === 1 ? 0 : s)) % 2) * 12;
          const y = (stream ? 310 : 165 + 185 * side) - semis * (stream ? 14 : 9);
          line(x, y, x + 480 / cells, y, side ? gold : aqua, Math.floor(time / dt) === j ? 15 : 6);
        }
      if (!stream) {
        label('L', 31, 115, aqua);
        label('R', 31, 300, gold);
      }
      const x = 60 + ((time / dt - first) * 600) / cells;
      line(x, 36, x, 383, 'white');
      return stream
        ? t(
            '高低是音高，空格是停顿。每屏 18 拍。',
            'Height encodes pitch. Blank means rest. 18 slots per view.',
          )
        : t(
            '实际输出 · 上排左耳，下排右耳。每排的高低代表音高。',
            'Actual output · left above, right below. Height within each row is pitch.',
          );
    }
    case 'huggins': {
      for (let i = 0; i < 600; i++) {
        const x = 60 + i,
          f = 100 + i * 1.5;
        const h = m === 2 ? (Math.abs(f - p) < 1 ? 64 : 0) : 48;
        if (ear !== 'right') line(x, 103, x, 103 - h, aqua, 1);
        if (ear !== 'left') line(x, 196, x, 196 - h, gold, 1);
        if ((ear === 'stereo' || ear === 'swap') && h > 0) {
          const r = m === 0 ? phaseTurn(f, p) / tau : 0;
          dot(x, 335 - 85 * (m === 0 && ear === 'swap' ? 1 - r : r), 1.65, aqua);
        }
      }
      label('L', 32, 95);
      label('R', 32, 185);
      label('Δφ', 31, 308);
      label('100', 72, 379);
      label('1000 Hz', 630, 379);
      if (m !== 1) line(60 + (p - 100) / 1.5, 35, 60 + (p - 100) / 1.5, 344, '#ffffff90');
      dot(60 + at * 600, 406, 3, aqua);
      if (m === 2) return t('参照纯音，竖线标出其频率。', 'The line marks the reference tone frequency.');
      if (ear === 'left' || ear === 'right')
        return t('单声道合成幅度。仅听一侧时不显示耳间相位差。', 'Single-channel magnitudes. Stereo is needed for interaural phase.');
      if (m === 1) return t('两耳噪声相同，相位差为零。', 'Identical noises have zero interaural phase difference.');
      return t(
        '上两排是合成幅度，下排是耳间相位差。横轴为 100 至 1000 Hz。',
        'Synthesis magnitudes above and interaural phase difference below, from 100 to 1000 Hz.',
      );
    }
    case 'beats': {
      for (let side = 0; side < 2; side++) {
        const c = side ? gold : aqua,
          y = side ? 290 : 137;
        let prev = 0;
        for (let i = 0; i < 560; i++) {
          const v = signals[side][Math.floor(Math.min(duration - 0.015, time) * fs + (i / 560) * 0.015 * fs)] || 0;
          line(90 + i, y - 310 * prev, 91 + i, y - 310 * v, c, 2);
          prev = v;
        }
        label(side ? 'R' : 'L', 48, y, c);
      }
      return t(
        '15 ms 波形窗口随时间移动。留意双耳波形的相对位置。',
        'Moving 15 ms window. Follow the relative timing of the two traces.',
      );
    }
    case 'bmld': {
      stereo();
      if (m === 2) return t('本次只有噪声，没有目标音。', 'Noise only. No target tones.');
      for (const s of burstTimes)
        line(60 + (600 * s) / duration, 208, 60 + (600 * (s + 0.38)) / duration, 208, gold, 7);
      return t(
        '两耳波形之间的橙线标出目标音。比较同相和反相。',
        'Amber marks target intervals between ear traces. Compare polarities.',
      );
    }
    case 'sine': {
      const d = input!.clip.length / fs;
      if (m !== 0) wave(205, 0, m === 2 ? d + 0.3 : duration);
      if (m !== 1) {
        const start = m === 2 ? d + 0.6 : 0.15;
        for (const [i, row] of input!.tracks!.slice(0, p).entries())
          row.forEach((f, j) => {
            dot(60 + ((start + j * 0.005) / duration) * 600, 350 - f * 0.068, 2.8, [aqua, gold, '#d3afff'][i]);
          });
      }
      cursor();
      if (m === 1) return t('原声波形，白线标出播放时间。', 'Speech waveform with playback cursor.');
      if (m === 2) return t('左侧是原声波形，右侧是随后合成的共振峰轨迹。', 'Speech waveform first, then the formant tracks used for synthesis.');
      return t(
        '曲线为合成用共振峰轨迹，纵轴从 0 到约 4500 Hz。',
        'Synthesis tracks span roughly 0 to 4500 Hz vertically.',
      );
    }
    case 'phantom': {
      stereo();
      const slot = pairSlot(input);
      for (let j = 0; j < 2; j++)
        if (time >= 0.1 && time < duration - 0.1 &&
            (ear === 'stereo' || ear === 'swap' || (ear === 'left') === (j === 0))) {
          const k = Math.floor(Math.max(0, time - 0.1) / slot);
          label(['A', 'B'][(k + (m === 1 ? 0 : ear === 'swap' ? 1 - j : j)) % 2], X, 53 + j * 175);
        }
      return t(
        'A 和 B 是两个真实语音切片。试着只留一个声道。',
        'A and B mark real speech cuts. Try a single channel.',
      );
    }
    case 'song':
    case 'verbal': {
      const n = m === 1 ? 1 : p;
      wave(220, 0);
      for (let i = 0; i < n; i++) {
        const x = 60 + 600 * (0.1 / duration + ((1 - 0.2 / duration) * i) / n);
        dot(x, 107, 4, x < 60 + 600 * at ? gold : quiet);
      }
      cursor();
      if (id === 'song' && m === 2)
        return t(
          '两端用原话，中间各遍从不同位置开始。',
          'Original at both ends. Interior copies start at varying cuts.',
        );
      return t('每一颗点都对应同一个切片的起点。', 'Each dot starts a copy of the same cut.');
    }
    case 'precedence': {
      const lag = echoLag(p, m);
      for (const [j, y] of [130, 287].entries()) {
        label(j ? 'R' : 'L', 55, y);
        line(95, y, 665, y);
        const x = 105 + 4500 * lag * (ear === 'swap' ? 1 - j : j);
        if (!((ear === 'left' && j) || (ear === 'right' && !j)))
          line(x, y - 60, x, y + 60, j ? gold : aqua, 10);
      }
      label('0', 106, 390);
      label('120 ms', 633, 390);
      const x = 105 + 4500 * clamp((time - 0.24) % 0.58, 0, 0.12);
      line(x, 40, x, 356, 'white');
      return t(
        '放大每组起点之后的 120 ms，亮线标记两耳起始时间。',
        'First 120 ms per pair. Bars mark ear onsets.',
      );
    }
    case 'salt':
    case 'pan':
    case 'motion': {
      const dt = stepTime(p, m),
        cycle = dt * 6 + 0.7;
      // Show physical input power balance, not a predicted spatial angle.
      line(85, Y, 635, Y);
      label('L', 55, Y + 7, aqua);
      label('R', 665, Y + 7, gold);
      const balance = (s: number) => {
        const j = Math.floor(s * fs);
        const power = (a: Float32Array) => {
          let z = 0;
          for (let i = j; i < Math.min(a.length, j + 256); i++) z += a[i] ** 2;
          return z;
        };
        const l = power(signals[0]),
          r = power(signals[1]);
        return l + r < 1e-8 ? null : 85 + (550 * r) / (l + r);
      };
      if (id === 'salt') {
        for (let j = 0; j < 6; j++) {
          const x = balance(0.2 + dt * j);
          if (x !== null)
            dot(
              x,
              75 + j * 52,
              Math.abs((time % cycle) - (0.2 + j * dt)) < dt / 2 ? 15 : 7,
              j < 3 ? aqua : gold,
            );
        }
      } else {
        for (let j = 0; j < 48; j++) {
          const x = balance(Math.max(0, (time || (id === 'pan' ? 0.3 : 0.1)) - j * 0.01));
          if (x !== null) dot(x, Y, Math.max(2, 14 - j * 0.3), 'rgba(144,232,245,' + (1 - j / 48) + ')');
        }
      }
      label('R² / (L² + R²)', X, 390);
      return t(
        '横向表示右耳能量占比，不代表实际听到的角度。',
        'Horizontal position shows right-ear energy fraction, not perceived angle.',
      );
    }
  }
}
