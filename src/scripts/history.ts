import { diagram } from '../lib/history-diagram';
import { render } from '../lib/history-models';
import { tests } from '../data/history/tasks';
import type { routes as guideRoutes } from '../data/history/guide';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s);
const all = <E extends HTMLElement = HTMLElement>(s: string) => Array.from(document.querySelectorAll<E>(s));
const on = (s: string, cb: () => void) => $(s)?.addEventListener('click', cb);
const L = document.documentElement.lang === 'en' ? 1 : 0;
const t = (zh: string, en: string) => (L ? en : zh);
const { base = '', asset = '', section } = document.body.dataset;
const go = (s: string) => location.assign(base + s + '/');
const params = new URLSearchParams(location.search);
const note = (text: string) => {
  const out = $('#status')!;
  out.textContent = text;
  setTimeout(() => {
    if (out.textContent === text) out.textContent = '';
  }, 3400);
};
const switcher = $<HTMLAnchorElement>('#switch');
if (switcher)
  switcher.onclick = () => {
    switcher.search = location.search;
    switcher.hash = location.hash;
  };
const menu = $('.menu');
const toggleMenu = (show: boolean) => {
  menu?.setAttribute('aria-expanded', String(show));
  $('#primary')?.classList.toggle('open', show);
};
on('.menu', () => toggleMenu(menu?.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    toggleMenu(false);
    document.body.classList.remove('teach');
    stopSound();
  }
});
on('#random', () => go('exhibit/' + String(1 + Math.floor(Math.random() * 20)).padStart(2, '0')));

type Hit = { path: string; title: [string, string]; body: string };
const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const query = $<HTMLInputElement>('#query');
const finder = $<HTMLDialogElement>('#finder');
let records: Hit[] = [];
function search() {
  const q = normal(query!.value.trim()),
    list = $('#results')!;
  list.replaceChildren();
  const hits = records.filter((r) =>
    q.split(/\s+/).every((word) => normal(r.title.join(' ') + ' ' + r.body).includes(word)),
  );
  if (q)
    hits.sort(
      (a, b) => Number(normal(b.title.join(' ')).includes(q)) - Number(normal(a.title.join(' ')).includes(q)),
    );
  for (const h of hits) {
    const link = document.createElement('a');
    link.href = base + h.path;
    link.textContent = h.title[L];
    list.append(link);
    link.onclick = () => finder?.close();
  }
  if (!hits.length) list.textContent = t('没有匹配记录', 'No matching records');
}
on('#find', async () => {
  finder!.showModal();
  query!.focus();
  try {
    if (!records.length) records = await (await fetch(finder!.dataset.index!)).json();
    search();
  } catch {
    $('#results')!.textContent = t('索引暂不可用，请浏览展厅。', 'Index unavailable. Browse the galleries.');
  }
});
query?.addEventListener('input', search);

let ctx: AudioContext | undefined, source: AudioBufferSourceNode | undefined;
let clips: HTMLAudioElement[] = [];
let epoch = 0;
const volume = $<HTMLInputElement>('#volume');
function stopSound() {
  epoch++;
  source?.stop();
  source?.disconnect();
  source = undefined;
  clips.forEach((el) => {
    el.pause();
    el.currentTime = 0;
  });
  clips = [];
}
window.addEventListener('pagehide', stopSound);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopSound();
});
all('[data-stop]').forEach((btn) => (btn.onclick = stopSound));
volume?.addEventListener('input', () => clips.forEach((el) => (el.volume = Number(volume.value) / 100)));
all('[data-audio]').forEach(
  (btn) =>
    (btn.onclick = async () => {
      stopSound();
      const ticket = epoch;
      const tracks = btn.dataset.audio === 'both' ? ['leaves', 'cafe'] : [btn.dataset.audio];
      try {
        clips = tracks.map((id) => new Audio(asset + id + '.wav'));
        await Promise.all(
          clips.map((el) => {
            el.volume = Number(volume?.value ?? 18) / 100;
            return el.play();
          }),
        );
      } catch {
        if (ticket === epoch) {
          stopSound();
          note(t('未能播放。请参阅文字说明。', 'Playback unavailable. See the text description.'));
        }
      }
    }),
);
all('[data-choice]').forEach(
  (btn) =>
    (btn.onclick = () => {
      stopSound();
      const parent = btn.closest('[data-fiction]')!;
      parent
        .querySelectorAll<HTMLElement>('[data-choice]')
        .forEach((el) => el.setAttribute('aria-pressed', String(el === btn)));
      parent
        .querySelectorAll<HTMLElement>('[data-consequence]')
        .forEach((el) => (el.hidden = el.dataset.consequence !== btn.dataset.choice));
    }),
);

const prefix = 'n3.hearing.history.1';
let kiosk = false,
  storageOK = true;
try {
  kiosk = sessionStorage.getItem(prefix + '.mode') === '1';
} catch {
  storageOK = false;
}
const storeKey = prefix + (kiosk ? '.visit' : '.personal');
let visit: { seen: string[]; saved: string[] } = { seen: [], saved: [] };
try {
  const data = JSON.parse((kiosk ? sessionStorage : localStorage).getItem(storeKey) || '{}');
  if (Array.isArray(data?.seen) && Array.isArray(data?.saved)) visit = data;
} catch {
  storageOK = false;
}
const persist = () => {
  try {
    (kiosk ? sessionStorage : localStorage).setItem(storeKey, JSON.stringify(visit));
  } catch {
    note(t('本次无法保存进度', 'Progress cannot be saved'));
  }
};
const resetKiosk = () => {
  stopSound();
  sessionStorage.removeItem(prefix + '.visit');
  location.replace(base);
};
if (kiosk) {
  const exit = document.createElement('button');
  exit.id = 'exit';
  exit.textContent = t('退出展览模式', 'Leave kiosk');
  exit.onclick = () => {
    sessionStorage.removeItem(prefix + '.mode');
    resetKiosk();
  };
  document.body.append(exit);
  let timer = 0;
  const tick = () => {
    clearTimeout(timer);
    timer = window.setTimeout(resetKiosk, 180000);
  };
  ['keydown', 'pointerdown', 'pointermove', 'wheel', 'scroll', 'touchstart'].forEach((e) =>
    document.addEventListener(e, tick, { passive: true }),
  );
  tick();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
}
on('#kiosk', () => {
  if (!storageOK) {
    note(t('会话存储不可用', 'Session storage unavailable'));
    return;
  }
  sessionStorage.setItem(prefix + '.mode', '1');
  resetKiosk();
});
if (section === 'passport') {
  $('#count')!.textContent =
    visit.seen.length + ' / 20　 ·　 ' + visit.saved.length + ' ' + t('件收藏', 'saved');
  $<HTMLProgressElement>('#progress')!.value = visit.seen.length;
  const stamps = all('[data-stamp]');
  stamps.forEach((el) => {
    const id = el.dataset.stamp!;
    el.classList.toggle('seen', visit.seen.includes(id));
    el.querySelector('span')!.textContent =
      (visit.seen.includes(id) ? ' ✓' : '') + (visit.saved.includes(id) ? ' ★' : '');
  });
  let saved = false;
  on('#saved', () => {
    saved = !saved;
    $('#saved')!.textContent = saved ? t('全部', 'All') : t('只看收藏', 'Saved only');
    stamps.forEach((el) => (el.hidden = saved && !visit.saved.includes(el.dataset.stamp!)));
  });
}
const exhibit = $('[data-exhibit]');
if (exhibit) {
  const id = exhibit.dataset.exhibit!,
    n = +id;
  if (!visit.seen.includes(id)) {
    visit.seen.push(id);
    persist();
  }
  const mark = () => {
    $('#save')!.textContent = visit.saved.includes(id) ? t('★ 已收藏', '★ Saved') : t('☆ 收藏', '☆ Save');
  };
  mark();
  on('#save', () => {
    if (visit.saved.includes(id)) visit.saved = visit.saved.filter((x) => x !== id);
    else visit.saved.push(id);
    persist();
    mark();
  });
  const hall = all('[data-hall]').find((x) => x.dataset.hall === params.get('hall'));
  if (hall) {
    hall.parentElement!.prepend(hall);
    hall.classList.add('origin');
  }
  const routes: typeof guideRoutes = JSON.parse(document.body.dataset.routes || '[]');
  const route = routes.find((r) => r.slug === params.get('route') && r.order.includes(id));
  const next = $<HTMLAnchorElement>('#next')!;
  if (route) {
    const index = route.order.indexOf(id),
      other = route.order[index + 1];
    next.href =
      base +
      (other ? 'exhibit/' + other + '/?route=' + route.slug : route.slug === 'all' ? 'century/' : 'routes/');
    next.textContent =
      route.label[L] +
      ' · ' +
      (index + 1) +
      ' / ' +
      route.order.length +
      '　' +
      (other ? t('下一站', 'Next stop') : route.slug === 'all' ? '2101' : t('路线', 'Routes')) +
      ' →';
  } else if (id === '20') {
    next.href = base + 'century/';
    next.textContent = t('缺席的世纪', 'The Missing Century') + ' →';
  }
  on('#teach', () => {
    const state = document.body.classList.toggle('teach');
    $('#teach')!.textContent = state ? t('退出课堂', 'Exit classroom') : t('课堂演示', 'Classroom');
    $<HTMLDetailsElement>('#reveal')!.open = !state;
    $('#reveal')!.nextElementSibling?.toggleAttribute('open', !state);
  });
  on('#screen', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      note(t('请使用浏览器的全屏功能', 'Use browser full screen'));
    }
  });
  document.addEventListener('fullscreenchange', () => {
    $('#screen')!.textContent = document.fullscreenElement
      ? t('退出全屏', 'Exit full screen')
      : t('全屏', 'Full screen');
  });
  on('#copy', async () => {
    try {
      await navigator.clipboard.writeText($('.address')!.textContent!);
      note(t('已复制', 'Copied'));
    } catch {
      window.getSelection()?.selectAllChildren($('.address')!);
      note(t('链接已选中，可手动复制', 'Address selected for copying'));
    }
  });
  on('#postcard', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1500;
    canvas.height = 920;
    const c = canvas.getContext('2d')!;
    const image = new Image();
    image.src = asset + 'atrium.webp';
    await image.decode();
    c.fillStyle = '#102326';
    c.fillRect(0, 0, 1500, 920);
    c.drawImage(image, 0, 0, 1500, 600);
    c.fillStyle = '#eed5a2';
    c.font = '32px Georgia';
    c.fillText('n³   /   Museum of Hearing History      ·      ' + id, 66, 694);
    c.fillStyle = 'white';
    c.font = '54px serif';
    c.fillText($('h1')!.textContent!, 66, 786, 1100);
    c.font = '23px sans-serif';
    c.fillText($('.address')!.textContent!, 66, 858, 1100);
    c.fillStyle = '#ffe8b6';
    c.font = 'bold 23px sans-serif';
    c.fillText($('[data-review-notice]')!.textContent!, 66, 898, 1100);
    const qr = $<HTMLImageElement>('#share img')!;
    await qr.decode();
    c.drawImage(qr, 1210, 648, 220, 220);
    const dl = document.createElement('a');
    dl.download = 'Hearingpedia-' + id + '.png';
    dl.href = canvas.toDataURL();
    dl.click();
  });
  const inputs = all<HTMLInputElement | HTMLSelectElement>('[data-param]'),
    defaults = inputs.map((el) => el.value);
  let trial = 0;
  const values = () => [
    n === 11 ? (tests[trial] ?? 0) : Number(inputs[0]?.value ?? 0),
    Number(inputs[1]?.value ?? 0),
  ];
  const draw = () => {
    stopSound();
    const [a, b] = values(),
      d = diagram(n, a, b, L);
    if (n === 5) {
      const file = asset + (a ? 'Gray932.png' : 'Gray907.png');
      const img = $<HTMLImageElement>('#visual img')!;
      img.src = file;
      img.alt = d.value;
      $<HTMLAnchorElement>('#visual a')!.href = file;
    } else $('#visual')!.innerHTML = d.svg;
    $('#reading')!.textContent = d.value;
    inputs.forEach((el) => {
      if (el.nextElementSibling) el.nextElementSibling.textContent = el.value;
    });
    if (n === 11) {
      $('#trial')!.textContent = trial < 6 ? '440 Hz → ' + (440 + a) + ' Hz' : '✓';
      $('#reading')!.textContent =
        trial < 6
          ? t('第 ', 'Trial ') + (trial + 1) + ' / 6'
          : t('已完成 · 正确 ', 'Finished · correct ') + all('#ledger .right').length + ' / 6';
      all<HTMLButtonElement>('[data-answer],#play').forEach((el) => (el.disabled = trial === 6));
    }
  };
  inputs.forEach((el) => el.addEventListener('input', draw));
  all('[data-answer]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const match = Math.sign(tests[trial]) === Number(btn.dataset.answer),
          row = document.createElement('li');
        row.textContent =
          440 + tests[trial] + ' Hz · ' + (btn.dataset.answer === '1' ? '↑' : '↓') + (match ? ' ✓' : ' ×');
        row.classList.toggle('right', match);
        $('#ledger')!.append(row);
        trial++;
        draw();
      }),
  );
  on('#swap', () => {
    inputs.forEach((el) => (el.value = String(-Number(el.value))));
    draw();
  });
  on('#reset', () => {
    trial = 0;
    $('#ledger')?.replaceChildren();
    inputs.forEach((el, i) => (el.value = defaults[i]));
    draw();
  });
  on('#zoom', () => {
    const zoom = $('#visual')!.classList.toggle('zoom');
    $('#zoom')!.setAttribute('aria-pressed', String(zoom));
    $('#zoom')!.textContent = zoom ? t('缩小 −', 'Fit −') : t('放大 ＋', 'Enlarge ＋');
  });
  on('#play', async () => {
    stopSound();
    const ticket = epoch;
    try {
      ctx ??= new AudioContext();
      await ctx.resume();
      if (epoch !== ticket) return;
      const [a, b] = values();
      const samples = render(n, a, b, ctx.sampleRate);
      const buffer = ctx.createBuffer(samples.length, samples[0].length, ctx.sampleRate);
      samples.forEach((v, i) => buffer.getChannelData(i).set(v));
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
    } catch {
      note(t('音频不可用，可查看图示', 'Sound unavailable. Use the visual.'));
    }
  });
  draw();
}

const rail = $('#rail');
if (rail) {
  const events = all('.event');
  const period = $<HTMLSelectElement>('#period')!,
    region = $<HTMLSelectElement>('#region')!,
    hall = $<HTMLSelectElement>('#timeline-hall')!,
    word = $<HTMLInputElement>('#timeline-word')!,
    only = $<HTMLInputElement>('#only-events')!;
  const filter = () => {
    const q = normal(word.value.trim());
    let count = 0;
    for (const el of events) {
      const d = el.dataset;
      el.hidden =
        (period.value !== '0' && period.value !== d.period) ||
        (!!region.value && region.value !== d.region) ||
        (!!hall.value && !d.halls?.split(' ').includes(hall.value)) ||
        (only.checked && d.context === 'yes') ||
        (!!q && !normal(d.terms ?? '').includes(q));
      if (!el.hidden) count++;
    }
    $('#timeline-total')!.textContent = count + ' / ' + events.length;
    $('#none')!.hidden = count > 0;
    rail.scrollLeft = 0;
  };
  [period, region, hall, word, only].forEach((el) => el.addEventListener('input', filter));
  on('#clear-rail', () => {
    period.value = '0';
    word.value = region.value = hall.value = '';
    only.checked = false;
    filter();
  });
  on('#view-rail', () => {
    const list = rail.classList.toggle('vertical');
    const button = $('#view-rail')!;
    button.setAttribute('aria-pressed', String(list));
    button.textContent = list ? t('切换为横轴', 'Show timeline') : t('切换为列表', 'Show list');
  });
  filter();
  $<HTMLInputElement>('#scale')!.oninput = (e) =>
    rail.style.setProperty('--event', (e.target as HTMLInputElement).value + 'px');
  let x = 0,
    left = 0,
    dragging = false,
    pressed = false;
  rail.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse' || rail.classList.contains('vertical')) return;
    e.preventDefault();
    x = e.clientX;
    left = rail.scrollLeft;
    pressed = true;
    dragging = false;
  };
  rail.onpointermove = (e) => {
    if (!pressed) return;
    if (Math.abs(x - e.clientX) > 6) {
      dragging = true;
      rail.setPointerCapture(e.pointerId);
      rail.scrollLeft = left + x - e.clientX;
    }
  };
  window.addEventListener('pointerup', () => {
    pressed = false;
    setTimeout(() => (dragging = false), 20);
  });
  rail.addEventListener(
    'click',
    (e) => {
      if (dragging) e.preventDefault();
    },
    true,
  );
}
const filter = $<HTMLInputElement>('#filter');
if (filter) {
  filter.oninput = () =>
    all('[data-card]').forEach(
      (a) =>
        (a.hidden = !normal([a.textContent, a.dataset.terms].join(' ')).includes(
          normal(filter.value.trim()),
        )),
    );
  const chart = (id: string, points: number[]) => {
    $(id)!.innerHTML =
      '<svg viewBox="0 0 320 100" aria-hidden="true"><polyline fill="none" stroke="#e8b574" stroke-width="2" points="' +
      points.map((v, i) => (i * 318) / Math.max(points.length - 1, 1) + ',' + (90 - 80 * v)).join(' ') +
      '"/></svg>';
  };
  const band = $<HTMLInputElement>('#band')!;
  const plot = () => {
    const w = Number(band.value);
    const peaks = Array.from(
      { length: 240 },
      (_, i) => Math.exp(-((((i - 90) * 2) / w) ** 2)) + Math.exp(-((((i - 150) * 2) / w) ** 2)),
    );
    chart(
      '#spec',
      peaks.map((v) => v / Math.max(...peaks)),
    );
    $('#bw')!.textContent = w + ' Hz · ' + t('双峰高斯示意，非原谱', 'Illustrative Gaussian peaks');
  };
  band.oninput = plot;
  plot();
  let pen = [0.5];
  chart('#pen', pen);
  all('[data-pen]').forEach(
    (b) =>
      (b.onclick = () => {
        const step = Number(b.dataset.pen);
        if (!step) pen = [0.5];
        else pen.push(Math.min(1, Math.max(0, pen[pen.length - 1] + step / 20)));
        pen = pen.slice(-40);
        chart('#pen', pen);
        $('#penout')!.textContent = String(Math.round(pen[pen.length - 1] * 20));
      }),
  );
}

// Entries are static anchors. A direct link must remain usable after a filter was applied.
for (const field of all<HTMLInputElement>('[data-lookup]')) {
  const id = field.dataset.lookup!;
  const rows = all('[data-entry="' + id + '"]');
  const narrow = $<HTMLSelectElement>('[data-narrow="' + id + '"]');
  const summary = $('[data-summary="' + id + '"]')!;
  const corpus = rows.map((row) => normal(row.textContent + ' ' + (row.dataset.terms ?? '')));
  const update = () => {
    const query = normal(field.value.trim()).split(/\s+/);
    let count = 0;
    rows.forEach((row, i) => {
      row.hidden =
        !!(narrow?.value && row.dataset.group !== narrow.value) ||
        !query.every((term) => corpus[i].includes(term));
      if (!row.hidden) count++;
    });
    summary.textContent = (count ? count : t('没有匹配记录', 'No matches')) + ' / ' + rows.length;
  };
  const clear = () => {
    field.value = '';
    if (narrow) narrow.value = '';
    update();
  };
  field.addEventListener('input', update);
  narrow?.addEventListener('change', update);
  on('[data-clear="' + id + '"]', clear);
  const reveal = () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.hidden && rows.includes(target)) {
      clear();
      target.scrollIntoView();
    }
  };
  update();
  reveal();
  window.addEventListener('hashchange', reveal);
}

const pairView = $('#pair-view');
if (pairView) {
  const chosen: HTMLElement[] = [];
  const show = () => {
    note('');
    pairView.replaceChildren();
    $('#comparison')!.hidden = chosen.length === 0;
    for (const row of chosen) {
      const preview = document.createElement('article');
      const link = document.createElement('a');
      link.href = '#' + row.id;
      link.textContent = row.querySelector('h3')!.textContent + ' ↗';
      preview.append(link);
      row.querySelectorAll('strong,p').forEach((child) => preview.append(child.cloneNode(true)));
      pairView.append(preview);
    }
    for (const button of all('[data-compare]')) {
      const active = chosen.includes(button.closest('article')!);
      button.textContent = active ? t('移出对比', 'Remove') : t('加入对比', 'Compare');
      button.setAttribute('aria-pressed', String(active));
    }
  };
  for (const button of all('[data-compare]')) {
    button.hidden = false;
    button.onclick = () => {
      const row = button.closest('article')!;
      const index = chosen.indexOf(row);
      if (index >= 0) chosen.splice(index, 1);
      else {
        if (chosen.length === 2) chosen.shift();
        chosen.push(row);
      }
      show();
      if (index < 0 && chosen.length === 2) {
        const box = $('#comparison')!;
        box.scrollIntoView({ block: 'start' });
        box.setAttribute('tabindex', '-1');
        box.focus({ preventScroll: true });
      } else if (chosen.length === 1) note(t('再选一件进行比较', 'Choose one more instrument'));
    };
  }
  on('#clear-pair', () => {
    chosen.length = 0;
    show();
    $<HTMLInputElement>('[data-lookup="instruments"]')!.focus();
  });
}
