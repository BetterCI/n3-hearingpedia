import { mixSpeech } from '../lib/speech-room';
export function initListening() {
  const get = (id: string) => document.getElementById(id)!;
  const play = get('play') as HTMLButtonElement,
    stop = get('stop') as HTMLButtonElement,
    slider = get('snr') as HTMLInputElement;
  const status = get('playback');
  let context: AudioContext | undefined, source: AudioBufferSourceNode | undefined;
  let buffer: AudioBuffer | undefined,
    version = 0;
  function cancel() {
    version++;
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = undefined;
    }
    play.disabled = false;
    stop.disabled = true;
    status.textContent = '约 6 秒';
  }
  function update() {
    cancel();
    const snr = Number(slider.value);
    get('snr-value').textContent = (snr > 0 ? '+' : '') + snr + ' dB SNR';
    get('arithmetic').textContent =
      `算例 · 假设噪声为 65 dB SPL，言语为 ${65 + snr} dB SPL，两者相差 ${snr} dB。`;
  }
  play.onclick = async () => {
    cancel();
    const ticket = version;
    play.disabled = true;
    stop.disabled = false;
    status.textContent = '正在加载…';
    try {
      const ctx = (context ??= new AudioContext());
      await ctx.resume();
      if (!buffer) {
        const res = await fetch(play.dataset.src!);
        if (!res.ok) throw Error('audio');
        const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
        if (ticket !== version) return;
        buffer = decoded;
      }
      if (ticket !== version) return;
      const { output } = mixSpeech(buffer.getChannelData(0), Number(slider.value));
      const sound = ctx.createBuffer(1, output.length, buffer.sampleRate);
      sound.getChannelData(0).set(output);
      const node = (source = ctx.createBufferSource());
      node.buffer = sound;
      node.connect(ctx.destination);
      node.onended = () => {
        if (ticket === version) {
          node.disconnect();
          source = undefined;
          cancel();
          status.textContent = '播放结束';
        }
      };
      node.start();
      status.textContent = '播放中';
    } catch {
      if (ticket === version) {
        cancel();
        status.textContent = '无法播放，请重试';
      }
    }
  };
  slider.oninput = update;
  stop.onclick = cancel;
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel();
  });
  update();
  return cancel;
}
