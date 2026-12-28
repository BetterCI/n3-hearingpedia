import { collection, devices } from './catalog';
import { play, stop } from './audio';
import { source } from './media';
import { render, type Pair } from './sound';
import { paint } from './display';
import { $, all, assets, base, btn, lang, notice, stamp, t, translate } from './visit';

const hero = btn('#hear');
const cards = all<HTMLButtonElement>('[data-hear]');
const current = $<HTMLAnchorElement>('#current');
const intro = $<HTMLProgressElement>('#playing');
// Quick picks work on a phone speaker. The gallery also has stereo and audiovisual pieces.
const picks = collection.filter((e) => e.device === 0);
let pick = picks[0];
let active: HTMLButtonElement | undefined;

function labels() {
  hero.textContent = active === hero ? t('■ 停止', '■ Stop') : t('▶ 直接听', '▶ Listen');
  current.textContent = translate(pick.title) + ' ↗';
  current.href = base + pick.id + '/';
  for (const card of cards) {
    const e = collection.find((x) => x.id === card.dataset.hear)!;
    const playing = active === card;
    card.setAttribute(
      'aria-label',
      (playing ? t('停止 ', 'Stop ') : t('播放 ', 'Play ')) +
        translate(e.title) +
        ' · ' +
        translate(devices[e.device]),
    );
    card.classList.toggle('sounding', playing);
    card.querySelector('.cue')!.textContent = playing ? '■' : '▶';
  }
}
function listen(button: HTMLButtonElement, exhibit: (typeof collection)[number]) {
  const toggling = active === button;
  stop();
  if (toggling) return;
  notice();
  const fromHero = button === hero;
  const meter = fromHero ? intro : button.querySelector('progress')!;
  const canvas = button.querySelector('canvas');
  if (fromHero) {
    $('#quiet').hidden = true;
    current.hidden = false;
  }
  if (canvas) {
    const rect = button.getBoundingClientRect();
    if (rect.top < 72 || rect.bottom > innerHeight)
      button.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  const p = exhibit.range[3];
  let data: Awaited<ReturnType<typeof source>>, pair: Pair;
  active = button;
  meter.value = 0;
  meter.hidden = false;
  labels();
  void play(
    async () => {
      data = await source(assets, exhibit.id, lang ? 'en' : 'zh', false, 0);
      pair = render(exhibit.id, p, 0, data.input);
      return pair;
    },
    (time, duration) => {
      meter.value = time / duration;
      if (canvas) {
        canvas.hidden = false;
        paint(canvas, exhibit.id, p, 0, time, pair, false, 'stereo', data.input, data.face);
      }
    },
    (complete) => {
      active = undefined;
      if (canvas) canvas.hidden = true;
      meter.hidden = true;
      if (complete) stamp(exhibit.id);
      labels();
    },
  ).catch(() => notice('播放失败，请检查音频设备或重试。', 'Check audio output and retry.'));
}
hero.onclick = () => listen(hero, pick);
btn('#another').onclick = () => {
  const choices = picks.filter((e) => e !== pick);
  pick = choices[Math.floor(Math.random() * choices.length)];
  stop();
  listen(hero, pick);
};
for (const card of cards)
  card.onclick = () =>
    listen(
      card,
      collection.find((e) => e.id === card.dataset.hear)!,
    );
document.addEventListener('museum-settings', labels);
labels();
