import { play, stop } from './audio';
import { loadSpeech, type Language } from './media';
import { lang, mode, assets, t, all, translate } from './visit';
import { illuminate } from './speech-light';
import { works, fileFor } from './invisible-data';

for (const card of all('[data-work]')) {
  const work = works.find((w) => w.key === card.dataset.work)!;
  const cover = card.querySelector<HTMLButtonElement>('.artwork')!;
  const tongue = card.querySelector<HTMLButtonElement>('.tongue');
  const choices = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-sound]'));
  const cue = cover.querySelector('.cue')!;
  const meter = cover.querySelector('progress')!;
  const canvas = cover.querySelector('canvas')!;
  const error = card.querySelector('output')!;
  let voice: Language = lang ? 'en' : 'zh',
    previous = lang;
  let selected = 0,
    active = false,
    loading = false;
  function sync() {
    const action = active ? t('停止', 'Stop') : t('播放', 'Play');
    const label = mode('hide') ? 'ABCDEFG'[selected] : work.sounds[selected][lang + 1];
    cover.setAttribute('aria-label', action + ' · ' + translate(work.name) + ' · ' + label);
    cover.setAttribute('aria-pressed', String(active));
    cover.setAttribute('aria-busy', String(loading));
    cue.textContent = loading ? '…' : active ? '■' : '▶';
    if (tongue) {
      tongue.dataset.voice = voice;
      tongue.setAttribute(
        'aria-label',
        voice === 'zh'
          ? t('普通话，切换为英语并播放', 'Mandarin, switch to English and play')
          : t('英语，切换为普通话并播放', 'English, switch to Mandarin and play'),
      );
    }
    choices.forEach((b, i) => {
      b.setAttribute('aria-current', String(selected === i));
      b.setAttribute('aria-pressed', String(active && selected === i));
      b.setAttribute('aria-label', mode('hide') ? 'ABCDEFG'[i] : work.sounds[i][lang + 1]);
    });
    if (!active || mode('still')) canvas.hidden = true;
    if (mode('hide')) card.querySelector('details')!.open = false;
  }
  function listen(index: number) {
    stop();
    error.textContent = '';
    selected = index;
    const file = fileFor(work, index, voice);
    active = loading = true;
    meter.hidden = false;
    meter.value = 0;
    sync();
    let signal: Float32Array;
    void play(
      async () => {
        const clip = (await loadSpeech(assets, 'invisible/' + file, voice, false)).clip;
        signal = clip;
        return [clip, clip];
      },
      (time, duration) => {
        if (loading) {
          loading = false;
          sync();
        }
        meter.value = time / duration;
        if (!mode('still')) {
          canvas.hidden = false;
          illuminate(canvas, work.key, signal, time);
        }
      },
      () => {
        active = loading = false;
        meter.hidden = true;
        sync();
      },
    ).catch(() => {
      error.textContent = t('声音加载失败。点图重试。', 'Sound unavailable. Tap the print to retry.');
    });
  }
  cover.onclick = () => (active ? stop() : listen(selected));
  choices.forEach((b, i) => (b.onclick = () => listen(i)));
  if (tongue)
    tongue.onclick = () => {
      voice = voice === 'zh' ? 'en' : 'zh';
      listen(selected);
    };
  document.addEventListener('museum-settings', () => {
    if (previous !== lang) {
      if (active && work.speech) stop();
      voice = lang ? 'en' : 'zh';
      previous = lang;
    }
    sync();
  });
  if (card.closest('[data-single]'))
    document.addEventListener('keydown', (e) => {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        !document.querySelector('dialog[open]') &&
        !(e.target as Element)?.closest('button,a,input,summary,textarea,select,[contenteditable]')
      ) {
        e.preventDefault();
        cover.click();
      }
    });
  sync();
}
