import { check, render, type Pair } from './sound';
import { loadSet, source, type LocalSet, type Source } from './media';
import {
  protocol,
  schedule,
  tasks,
  byID,
  isLanguage,
  csv,
  type Row,
  type Config,
  type Trial,
} from './protocol';
import { paint } from './display';
import { play, stop, volume } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const val = (id: string) => $<HTMLInputElement>(id).value;
const button = (id: string) => $<HTMLButtonElement>(id);
const en = () => document.documentElement.lang === 'en';
const t = (zh: string, english: string) => (en() ? english : zh);
const base = document.body.dataset.assets!;
const warn = (msg = '') => {
  $('alert').textContent = msg;
};
const token = () => (crypto.getRandomValues(new Uint32Array(1))[0] % 99999999) + 1;
const setup = $<HTMLFormElement>('setup');
const canvas = $<HTMLCanvasElement>('visual');
const session = $<HTMLInputElement>('session');
const link = $<HTMLAnchorElement>('return');
const scope = $<HTMLSelectElement>('scope');
let sets: LocalSet[] = [],
  plan: Trial[] = [],
  rows: Row[] = [],
  config: Config;
let index = 0,
  active = false,
  completed = false,
  submitted = false,
  loading = false,
  inSession = false;
let attempts = 0,
  interruptions = 0,
  maxGap = 0,
  elapsed = 0,
  finished = 0,
  latency = 0,
  rate = 0;
let verbatim = '',
  status = '',
  stopType = 'normal';
const tested = new Set<string>();
const current = () => plan[index];
const bySpeaker = () => ['av', 'mcgurk'].includes(scope.value);
const setupReading = () => ({
  scope: scope.value as Config['scope'],
  language: val('language') as Config['language'],
  list: +val('list'),
  seed: +val('seed'),
  paired: val('design') === 'paired',
  extras: bySpeaker() ? sets.map(({ code, language }) => ({ code, language })) : [],
});
function show(which: string) {
  for (const name of ['setup', 'consent', 'trial', 'pause', 'end']) $(name).hidden = name !== which;
  warn();
  scrollTo(0, 0);
}
function settings() {
  if (inSession) return;
  const draft = setupReading(),
    order = schedule(draft);
  const needPhones = order.some((x) => [1, 4].includes(byID(x.id).device));
  const needSpeakers = order.some((x) => byID(x.id).device === 3);
  const bad = needPhones && val('device') === 'speakers';
  $('advice').textContent = [
    bad
      ? t(
          '此范围需要立体声耳机，请更换设备或缩小范围。',
          'Stereo headphones required. Change device or task.',
        )
      : needPhones
        ? t('本组需要立体声耳机。', 'Use stereo headphones.')
        : '',
    needSpeakers
      ? t(
          '幻影词优先用两侧音箱。全馆耳机结果请单独标明。',
          'Spaced speakers preferred for phantom words. Flag headphone trials separately.',
        )
      : '',
    val('device') === 'wireless' ? t('无线延迟会影响视听同步。', 'Wireless delay can affect AV sync.') : '',
  ]
    .filter(Boolean)
    .join(' ');
  const blocks = new Set(order.map((q) => q.block)).size;
  $('plan').textContent =
    order.length +
    t(' 个试次 · ', order.length === 1 ? ' trial · ' : ' trials · ') +
    blocks +
    t(' 轮', blocks === 1 ? ' block' : ' blocks');
  $('packs').hidden = !bySpeaker();
  $('loaded').textContent = sets.map((s) => s.code + ' · ' + s.language).join(', ');
  button('handoff').disabled = loading || bad || active;
  $('gain').textContent = val('level') + '%';
}
function channelLabels() {
  for (const ear of document.querySelectorAll<HTMLButtonElement>('[data-ear]')) {
    const side = ear.dataset.ear!;
    ear.textContent =
      (side === 'left' ? t('左耳试音', 'Left ear') : t('右耳试音', 'Right ear')) +
      (tested.has(side) ? ' ✓' : '');
  }
}
function translate() {
  channelLabels();
  $('locale').textContent = t('EN', '中文');
  document
    .querySelectorAll<HTMLOptionElement>('[data-zh-label]')
    .forEach((o) => (o.textContent = (en() ? o.dataset.enLabel : o.dataset.zhLabel)!));
  settings();
}
$('locale').onclick = () => {
  document.documentElement.lang = en() ? 'zh-CN' : 'en';
  translate();
};
scope.value = new URL(location.href).searchParams.get('item') || 'all';
if (!scope.value) scope.value = 'all';
$<HTMLInputElement>('seed').value = String(token());
session.value = 'S' + String(token()).padStart(8, '0');
$<HTMLSelectElement>('language').value = en() ? 'en' : 'zh';
setup.addEventListener(
  'invalid',
  (event) => {
    if ((event.target as HTMLElement).closest('#advanced')) $<HTMLDetailsElement>('advanced').open = true;
  },
  true,
);
setup.oninput = () => {
  settings();
  warn();
};
$('level').oninput = volume;
$('device').onchange = () => {
  tested.clear();
  channelLabels();
  $<HTMLInputElement>('checked').checked = false;
};
$('local').onchange = async () => {
  loading = true;
  sets = [];
  settings();
  try {
    const files = Array.from($<HTMLInputElement>('local').files || []);
    if (files.length > 4) throw Error('Capacity');
    for (const f of files) sets.push(await loadSet(f));
    if (new Set(sets.map((v) => v.code)).size !== sets.length) throw Error('Duplicate');
  } catch {
    sets = [];
    $<HTMLInputElement>('local').value = '';
    warn(
      t(
        '素材不合规、代号重复或超过四个。请重新选择。',
        'Invalid pack, duplicate code or more than four files. Select again.',
      ),
    );
  } finally {
    loading = false;
    settings();
  }
};
for (const ear of document.querySelectorAll<HTMLButtonElement>('[data-ear]')) {
  ear.onclick = () => {
    if (inSession) return;
    stop();
    active = true;
    settings();
    warn();
    const side = ear.dataset.ear as 'left' | 'right';
    void play(
      async () => check(side),
      () => {},
      (done) => {
        active = false;
        if (done) {
          tested.add(side);
          channelLabels();
        }
        settings();
      },
    ).catch(() => warn(t('请检查输出设备。', 'Check playback device.')));
  };
}
setup.onsubmit = (event) => {
  event.preventDefault();
  if (active || loading || button('handoff').disabled) return;
  if (tested.size !== 2) return warn(t('请先完整播放左右试音。', 'Play both ear checks to the end.'));
  config = setupReading();
  if (
    config.extras.length &&
    (!$<HTMLInputElement>('permission').checked ||
      config.extras.some((x) => config.language !== 'both' && x.language !== config.language))
  )
    return warn(
      t('请确认授权，并选择与包匹配的刺激语言。', 'Confirm permission and match the pack language.'),
    );
  plan = schedule(config);
  inSession = true;
  history.replaceState(null, '', location.pathname);
  link.removeAttribute('href');
  link.setAttribute('aria-disabled', 'true');
  $('locale').hidden = true;
  $('count').textContent =
    plan.length +
    t(
      ' 次观察，可随时停止。',
      plan.length === 1 ? ' observation. Stop at any time.' : ' observations. Stop at any time.',
    );
  show('consent');
};
$('consent').onsubmit = (e) => {
  e.preventDefault();
  newTrial();
};
function newTrial() {
  show('trial');
  button('run').disabled = false;
  completed = submitted = active = false;
  attempts = interruptions = maxGap = elapsed = finished = latency = rate = 0;
  verbatim = status = '';
  $('position').textContent = t('观察 ', 'Trial ') + (index + 1) + ' / ' + plan.length;
  $('ask').textContent = tasks[current().id].prompt[Number(en())];
  $('ask').focus({ preventScroll: true });
  $('message').textContent = t(
    '可按 Esc 停止。请在播放结束后回答。',
    'Esc stops playback. Respond after it ends.',
  );
  $<HTMLProgressElement>('progress').value = 0;
  $('open-reply').hidden = false;
  $('follow').hidden = true;
  for (const id of ['reply', 'notes', 'confidence', 'first', 'last']) $<HTMLInputElement>(id).value = '';
  $<HTMLTextAreaElement>('reply').disabled = button('lock').disabled = button('unsure').disabled = true;
  canvas.hidden = true;
  $('cross').hidden = false;
}
$('run').onclick = () => {
  if (active || completed || submitted || !inSession) return;
  active = true;
  button('run').disabled = true;
  const q = current();
  const parameter = q.parameter ?? byID(q.id).range[3];
  let s: Source,
    pair: Pair,
    last = -1;
  const visual = byID(q.id).h === 3;
  $('message').textContent = t('准备中…', 'Preparing…');
  void play(
    async () => {
      s = await source(
        base,
        q.id,
        q.language,
        q.alternate,
        q.mode,
        sets.find((v) => 'local/' + v.code === q.code),
      );
      if (s.key !== q.code) throw Error('Missing source');
      pair = render(q.id, parameter, q.mode, s.input);
      return pair;
    },
    (at, duration, sampleRate) => {
      if (last < 0) {
        attempts++;
        elapsed = duration;
        rate = sampleRate;
        $('message').textContent = t('播放中', 'Playing');
      } else if (visual) maxGap = Math.max(maxGap, Math.round((at - last) * 1000));
      last = at;
      if (visual) {
        canvas.hidden = false;
        $('cross').hidden = true;
        paint(canvas, q.id, parameter, q.mode, at, pair, false, 'stereo', s.input, s.face);
      }
    },
    (done) => {
      active = false;
      canvas.hidden = true;
      $('cross').hidden = false;
      if (!done) {
        interruptions++;
        button('run').disabled = false;
        $('message').textContent = t(
          '本次中断已标记。请重新播放或跳过。',
          'Interruption flagged. Restart or skip.',
        );
        return;
      }
      completed = true;
      finished = performance.now();
      $<HTMLTextAreaElement>('reply').disabled = button('unsure').disabled = false;
      $('message').textContent = t('请独立回答。', 'Respond independently.');
      $('reply').focus({ preventScroll: true });
    },
  ).catch(() =>
    warn(t('本次未完成，请检查素材或设备再重试。', 'Not completed. Check media or device and retry.')),
  );
};
$('reply').oninput = () => (button('lock').disabled = !val('reply').trim() || !completed);
function lock(unsure: boolean) {
  if (!completed || submitted) return;
  latency = Math.round(performance.now() - finished);
  verbatim = val('reply').trim();
  status = unsure ? 'unsure' : 'answered';
  submitted = true;
  $('open-reply').hidden = true;
  $('follow').hidden = false;
  const song = current().id === 'song';
  $('quality').hidden = !song;
  for (const id of ['first', 'last']) $<HTMLSelectElement>(id).required = song;
  $('confidence').focus({ preventScroll: true });
}
$('lock').onclick = () => lock(false);
$('unsure').onclick = () => lock(true);
function record(state: string) {
  const q = current(),
    item = byID(q.id);
  rows.push({
    protocol,
    session: session.value,
    list: config.list,
    seed: config.seed,
    scope: config.scope,
    design: config.paired ? 'paired' : 'first',
    interface: en() ? 'en' : 'zh',
    languages: config.language,
    device: val('device'),
    proficiency: val('proficiency'),
    experience: val('experience'),
    trial: index + 1,
    block: q.block,
    item: q.id,
    source: q.code,
    stim_language: isLanguage(q.id) ? q.language : '',
    mode: q.mode,
    condition: item.conditions[q.mode][1],
    parameter: q.parameter ?? '',
    unit: q.parameter === null ? '' : item.range[4],
    route: 'stereo',
    gain_pct: +val('level'),
    rate_hz: rate || '',
    seconds: elapsed || '',
    attempts,
    interruptions,
    max_frame_gap_ms: item.h === 3 && attempts ? maxGap : '',
    reply_ms: submitted ? latency : '',
    status: state,
    response: submitted ? verbatim : '',
    confidence: submitted ? val('confidence') : '',
    first_rating: submitted ? val('first') : '',
    last_rating: submitted ? val('last') : '',
    notes: submitted ? val('notes') : '',
  });
}
function advance(state: string) {
  stop();
  record(state);
  index++;
  if (index === plan.length) return end('normal');
  if (current().block !== plan[index - 1].block || index % 10 === 0) {
    $('pause-title').textContent = index + ' / ' + plan.length + t(' 已记录', ' recorded');
    show('pause');
  } else newTrial();
}
$('follow').onsubmit = (event) => {
  event.preventDefault();
  if (submitted) advance(status);
};
$('skip').onclick = () => {
  if (confirm(t('跳过并标记这个试次？', 'Mark this trial as skipped?'))) advance('skipped');
};
$('resume').onclick = newTrial;
$('finish').onclick = () => {
  if (!confirm(t('提前结束并保留已提交的记录？', 'End and retain submitted records?'))) return;
  stop();
  if (attempts || interruptions) record('incomplete');
  end('early');
};
$('endbreak').onclick = () => end('early');
function end(reason: string) {
  stop();
  stopType = reason;
  sets = [];
  show('end');
  $('summary').textContent =
    rows.length +
    ' / ' +
    plan.length +
    t(' 条记录，其中跳过或未完成 ', ' records. Skipped or incomplete: ') +
    rows.filter((r) => ['skipped', 'incomplete'].includes(String(r.status))).length;
}
function save(json: boolean, masked = false) {
  const body = json
    ? JSON.stringify({ protocol, session: session.value, config, stopType, plan, rows }, null, 2)
    : csv(rows, masked);
  const a = document.createElement('a');
  a.download = 'n3-' + session.value + (json ? '.json' : masked ? '-masked.csv' : '.csv');
  a.href = URL.createObjectURL(
    new Blob([body], { type: json ? 'application/json' : 'text/csv;charset=utf-8' }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('csv').onclick = () => save(false);
$('json').onclick = () => save(true);
$('coding').onclick = () => save(false, true);
document.querySelectorAll<HTMLButtonElement>('[data-discard]').forEach(
  (b) =>
    (b.onclick = () => {
      if (
        !$('consent').hidden ||
        confirm(
          t(
            '清除本场全部记录？未下载的记录无法找回。',
            'Erase all records from this session? Unsaved entries cannot be recovered.',
          ),
        )
      ) {
        stop();
        inSession = false;
        rows = [];
        sets = [];
        plan = [];
        setup.reset();
        location.replace(location.pathname + '?lang=' + t('zh', 'en'));
      }
    }),
);
window.addEventListener('beforeunload', (e) => {
  if (inSession && rows.length) {
    e.preventDefault();
  }
});
window.addEventListener('pagehide', () => {
  if (inSession) {
    stop();
    sets = [];
    rows = [];
    plan = [];
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted && inSession) location.reload();
});
translate();
