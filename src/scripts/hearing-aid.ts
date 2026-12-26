import { fs, db } from '../lib/studio/core';
import {
  channels,
  edges,
  hop,
  program,
  stimulus,
  gainCSV,
  monitorGains,
  mappedFrequency,
  processAudio,
  waveFile,
  type Analysis,
} from '../lib/hearing-aid';
import { createPlot, type View } from './hearing-aid-charts';
import { createPlayer } from './hearing-aid-player';

async function decode(data: ArrayBuffer) {
  const audio = await new OfflineAudioContext(1, fs, fs).decodeAudioData(data);
  const mono = new Float32Array(Math.min(audio.length, 8 * fs));
  for (let i = 0; i < audio.numberOfChannels; i++) {
    const x = audio.getChannelData(i);
    for (let j = 0; j < mono.length; j++) mono[j] += x[j] / audio.numberOfChannels;
  }
  if (!mono.length || !mono.every(Number.isFinite)) throw new Error('Invalid samples');
  return mono;
}
function download(ext: string, data: BlobPart, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = 'hearingpedia-hearing-aid.' + ext;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 15000);
}

export function initAid() {
  const root = document.getElementById('aid')!;
  const el = (id: string) => document.getElementById(id)!;
  const input = (id: string) => el(id) as HTMLInputElement;
  const buttons = (group: string) => root.querySelectorAll<HTMLButtonElement>('button[data-' + group + ']');
  const press = (group: string, value: string | number) =>
    buttons(group).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[group] === String(value))));
  const message = (text: string) => {
    el('notice').hidden = !text;
    el('notice').textContent = text;
  };
  const source = el('source') as HTMLSelectElement,
    preset = el('preset') as HTMLSelectElement;
  const seek = input('seek'),
    play = el('play') as HTMLButtonElement;
  const canvas = root.querySelector('canvas')!;
  let settings = program(),
    selected = 4,
    base = 0,
    view: View = 'spectrum';
  let clip: Float32Array | undefined,
    current: Analysis | undefined,
    duration = 0;
  let local: Float32Array | undefined,
    example: Float32Array | undefined,
    filename = '';
  let loading = 0,
    revision = 0,
    timer = 0,
    inFlight = false;
  let worker: Worker | undefined;
  const plot = createPlot(canvas, el('needle'), (fraction) => {
    if (current) listen(player.seek(fraction * duration));
  });
  function readFrame(seconds: number) {
    const target = el('frame');
    target.hidden = view !== 'gain' || !current;
    if (!current || target.hidden) return;
    const frame = current.frames[Math.min(current.frames.length - 1, Math.round((seconds * fs) / hop))];
    const value = frame.gains[selected];
    target.textContent =
      frame.time.toFixed(3) + ' s　增益 ' + (value > 0 ? '+' : '') + value.toFixed(1) + ' dB';
  }
  const player = createPlayer((seconds, active) => {
    plot.move(seconds);
    readFrame(seconds);
    seek.value = String(seconds);
    el('clock').textContent = seconds.toFixed(2) + ' / ' + duration.toFixed(2) + ' s';
    const label = active ? '暂停' : '播放';
    if (play.querySelector('span')!.textContent !== label) {
      play.querySelector('span')!.textContent = label;
      play
        .querySelector('path')!
        .setAttribute('d', active ? 'M3 1H7V15H3Z M10 1H14V15H10Z' : 'M3 1L15 8 3 15Z');
    }
  });
  function listen(promise: Promise<void>) {
    promise.catch(() => message('无法播放，请检查浏览器音频权限后再试。'));
  }
  play.onclick = () => (player.playing() ? player.pause() : listen(player.play()));
  seek.oninput = () => {
    if (current) listen(player.seek(seek.valueAsNumber));
  };
  input('loop').onchange = () => listen(player.loop(input('loop').checked));
  input('match').onchange = () => player.match(input('match').checked);
  for (const b of buttons('side'))
    b.onclick = () => {
      const side = Number(b.dataset.side);
      press('side', side);
      player.choose(side);
    };
  function draw() {
    press('view', view);
    const band = channels[selected] + ' Hz';
    const legends = {
      spectrum: ['点击图中位置跳转试听', '上下分别为原声和处理后的语谱图，共用时间轴与色标'],
      gain: [
        '橙色为输入，绿色为施加增益后，紫色为增益',
        '所选 ' + band + ' 频带的输入、频率降低前的输出和增益时间曲线',
      ],
      curve: ['橙色虚线为直通，绿色为所选频带的稳态响应', band + ' 稳态输入输出曲线'],
      lowering: [
        settings.lower ? '橙色虚线为直通，绿色为映射结果' : '开启频率降低后，观察绿色曲线的斜率变化',
        '输入频率与输出频率的关系',
      ],
    };
    el('hint').textContent = legends[view][0];
    canvas.setAttribute('aria-label', legends[view][1]);
    el('scale').hidden = view !== 'spectrum';
    readFrame(player.time());
    if (current) plot.set(current, settings, selected, view, duration);
  }
  for (const b of buttons('view'))
    b.onclick = () => {
      view = b.dataset.view as View;
      draw();
    };

  function ready(enabled: boolean) {
    for (const control of [play, seek, input('wav'), input('csv'), input('json')])
      control.disabled = !enabled;
    el('progress').hidden = enabled;
    canvas.style.opacity = enabled ? '1' : '.35';
    if (!enabled) {
      current = undefined;
      el('in-rms').textContent = el('out-rms').textContent = '—';
    }
  }
  function finish(id: number, result?: Analysis) {
    inFlight = false;
    if (id !== revision) {
      if (!timer) run();
      return;
    }
    if (!result || !clip) {
      el('progress').textContent = '处理失败，请复位或切换声源';
      return;
    }
    current = result;
    duration = clip.length / fs;
    seek.max = String(duration);
    player.set(clip, result);
    const level = (rms: number) => (rms ? db(rms).toFixed(1) + ' dBFS' : '静音');
    el('in-rms').textContent = level(result.inputRms);
    el('out-rms').textContent = level(result.outputRms);
    ready(true);
    draw();
  }
  // Keep only the newest pending setting while a worker is busy with the previous frame set.
  function run() {
    timer = 0;
    if (!clip || inFlight) return;
    if (worker) {
      inFlight = true;
      worker.postMessage({ source: clip, settings, revision });
    } else {
      try {
        finish(revision, processAudio(clip, settings));
      } catch {
        finish(revision);
      }
    }
  }
  try {
    worker = new Worker(new URL('./hearing-aid.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => finish(data.revision, data.result);
    worker.onerror = (e) => {
      e.preventDefault();
      worker?.terminate();
      worker = undefined;
      inFlight = false;
      if (!timer && !current) run();
    };
  } catch {
    worker = undefined;
  }
  function update() {
    revision++;
    player.pause();
    ready(false);
    draw();
    clearTimeout(timer);
    if (!clip) return;
    el('progress').textContent = '正在更新声音…';
    timer = window.setTimeout(run, 55);
  }

  const text = (id: string, value: string) => {
    root.querySelector('output[for="' + id + '"]')!.textContent = value;
  };
  const controls = ['knee', 'ratio', 'attack', 'release', 'cutoff', 'factor'] as const;
  const units = {
    knee: ' dBFS',
    ratio: ' ∶ 1',
    attack: ' ms',
    release: ' ms',
    cutoff: ' Hz',
    factor: ' ∶ 1',
  };
  function refresh() {
    press('band', selected);
    el('band').textContent = edges[selected] + '–' + edges[selected + 1] + ' Hz';
    el('scope').textContent = '拐点和压缩比仅作用于 ' + channels[selected] + ' Hz 带，时间参数各带共用。';
    el('mapped').textContent = settings.lower
      ? '6,000 → ' + Math.round(mappedFrequency(6000, settings)).toLocaleString('en-US') + ' Hz'
      : '关闭';
    el('copy').hidden = !settings.compress;
    for (const key of ['compress', 'lower'] as const) {
      input(key).checked = settings[key];
      el(key + '-panel').hidden = !settings[key];
    }
    settings.bands.forEach(({ boost }, i) => {
      const id = 'boost-' + i;
      input(id).value = String(boost);
      text(id, (boost > 0 ? '+' : '') + boost);
      input(id).parentElement!.classList.toggle('active', selected === i);
    });
    for (const key of controls) {
      const n = key === 'knee' || key === 'ratio' ? settings.bands[selected][key] : settings[key];
      input(key).value = String(n);
      input(key).setAttribute('aria-valuetext', n + units[key]);
      text(key, n + units[key]);
    }
  }
  function edit(note = '已修改参数，按播放键从原位置继续试听。') {
    preset.value = 'custom';
    el('change').textContent = note;
    refresh();
    update();
  }
  for (const b of buttons('band')) {
    const i = Number(b.dataset.band);
    const fader = input('boost-' + i);
    const choose = () => {
      selected = i;
      refresh();
      draw();
    };
    b.onclick = choose;
    fader.onfocus = choose;
    fader.oninput = () => {
      selected = i;
      settings.bands[i].boost = fader.valueAsNumber;
      edit();
    };
  }
  for (const key of controls)
    input(key).oninput = () => {
      const value = input(key).valueAsNumber;
      if (key === 'knee' || key === 'ratio') settings.bands[selected][key] = value;
      else settings[key] = value;
      edit();
    };
  for (const key of ['compress', 'lower'] as const)
    input(key).onchange = () => {
      settings[key] = input(key).checked;
      if (key === 'lower') view = settings.lower ? 'lowering' : 'spectrum';
      edit();
    };
  el('copy').onclick = () => {
    const { knee, ratio } = settings.bands[selected];
    settings.bands.forEach((b) => {
      b.knee = knee;
      b.ratio = ratio;
    });
    edit('已将当前拐点和压缩比应用到全部六个频带。');
  };
  function applyPreset(index: number) {
    base = index;
    preset.value = String(index);
    settings = program(index);
    el('change').textContent = settings.compress
      ? '选择频带可单独调整拐点和压缩比。'
      : '拖动推子可调整各频带的固定增益。';
    refresh();
  }
  preset.onchange = () => {
    applyPreset(Number(preset.value));
    update();
  };
  el('reset').onclick = () => {
    applyPreset(base);
    update();
  };

  const info = el('source-info'),
    defaultInfo = info.textContent;
  async function load(file?: File) {
    const id = ++loading;
    message('');
    player.pause(true);
    clip = undefined;
    duration = 0;
    revision++;
    ready(false);
    el('progress').textContent = '正在读取音频…';
    info.textContent = defaultInfo;
    const kind = file ? 'local' : source.value;
    let next: Float32Array;
    try {
      if (kind === 'local') {
        if (file) {
          if (file.size > 20 * 1024 * 1024) throw new Error('size');
          const signal = await decode(await file.arrayBuffer());
          if (id !== loading) return;
          local = signal;
          filename = file.name;
          source.querySelector<HTMLOptionElement>('[value="local"]')!.hidden = false;
        }
        next = local!;
        info.textContent = filename + ' · ' + (next.length / fs).toFixed(2) + ' s · 本地处理';
      } else if (kind === 'speech') {
        if (!example) {
          const response = await fetch(root.dataset.example!);
          if (!response.ok) throw new Error('sample');
          example = await decode(await response.arrayBuffer());
        }
        next = example;
      } else next = stimulus(kind === 'level' ? 'level' : 'sweep');
      if (id !== loading) return;
      source.value = kind;
    } catch (err) {
      if (id !== loading) return;
      source.value = 'sweep';
      next = stimulus('sweep');
      const error =
        kind === 'speech'
          ? '示例语音暂时无法加载'
          : err instanceof Error && err.message === 'size'
            ? '文件超过 20 MB'
            : '无法解码，请尝试 WAV 或 MP3';
      message(error + '。已切换为扫频信号。');
    }
    clip = next;
    update();
  }
  source.onchange = () => void load();
  el('browse').onclick = () => input('file').click();
  input('file').onchange = () => {
    const file = input('file').files?.[0];
    if (file) void load(file);
    input('file').value = '';
  };
  for (const b of buttons('task'))
    b.onclick = () => {
      const index = Number(b.dataset.task),
        step = index === 2 || index === 3;
      const keepPosition = step && source.value === 'level' && !!clip;
      selected = step ? 2 : 4;
      view = step ? 'gain' : 'spectrum';
      source.value = step ? 'level' : index === 4 ? 'sweep' : 'speech';
      player.choose(1);
      press('side', 1);
      applyPreset(index);
      if (keepPosition) update();
      else void load();
      el('bench').scrollIntoView({ block: 'start' });
    };
  el('wav').onclick = () => {
    if (current)
      download(
        'wav',
        waveFile(current.output, monitorGains(current, input('match').checked)[1]),
        'audio/wav',
      );
  };
  el('csv').onclick = () => {
    if (current) download('csv', gainCSV(current), 'text/csv;charset=utf-8');
  };
  el('json').onclick = () => {
    if (!current) return;
    const match = input('match').checked;
    const record = {
      model: 'hearingpedia-virtual-hearing-aid-v1',
      source: source.value,
      sampleRate: fs,
      duration,
      edgesHz: edges,
      settings,
      matchRms: match,
      monitorGains: monitorGains(current, match),
    };
    download('json', JSON.stringify(record, null, 2), 'application/json');
  };
  refresh();
  void load();
}
