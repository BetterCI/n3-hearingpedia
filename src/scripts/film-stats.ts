const thresholds = [25, 50, 75, 90, 95] as const;
const labels = {
  start: '开始播放', '10s': '有效播放 10 秒', complete: '完播 95%', replay: '重播', srt: '字幕下载点击',
  p25: '进度 25%', p50: '进度 50%', p75: '进度 75%', p90: '进度 90%',
};
type Action = keyof typeof labels;
type Interval = [number, number];

// Keep a sorted union for one viewing. video.played also includes earlier replays.
function addInterval(ranges: Interval[], from: number, to: number) {
  let i = 0;
  while (i < ranges.length && ranges[i][1] < from) i++;
  const first = i;
  while (i < ranges.length && ranges[i][0] <= to) {
    from = Math.min(from, ranges[i][0]);
    to = Math.max(to, ranges[i][1]);
    i++;
  }
  ranges.splice(first, i - first, [from, to]);
}

export function observeFilm(video: HTMLVideoElement, emit: (action: Action) => void) {
  let started = false;
  let ended = false;
  let last: number | null = null;
  let seconds = 0;
  let reached = 0;
  const ranges: Interval[] = [];

  function sample() {
    if (last === null || video.seeking) return;
    const from = last;
    const to = video.currentTime;
    last = to;
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || to <= from) return;
    if (seconds < 10) {
      seconds += to - from;
      if (seconds >= 10) emit('10s');
    }
    if (reached === thresholds.length) return;
    addInterval(ranges, from, Math.min(to, duration));
    const covered = ranges.reduce((sum, [a, b]) => sum + (b - a), 0);
    while (reached < thresholds.length && covered * 100 >= thresholds[reached] * duration) {
      const pct = thresholds[reached++];
      emit(pct === 95 ? 'complete' : `p${pct}`);
    }
  }

  video.addEventListener('playing', () => {
    if (video.seeking || video.paused) return;
    if (!started || ended) {
      const replay = ended && reached === thresholds.length && video.currentTime < 2;
      started = true;
      ended = false;
      ranges.length = 0;
      seconds = 0;
      reached = 0;
      emit('start');
      if (replay) emit('replay');
    }
    last = video.currentTime;
  });
  video.addEventListener('timeupdate', sample);
  for (const event of ['pause', 'waiting']) {
    video.addEventListener(event, () => {
      sample();
      last = null;
    });
  }
  // Discard the jump even if a timeupdate arrives before the seeking handler.
  video.addEventListener('seeking', () => { last = null; });
  video.addEventListener('seeked', () => {
    if (started && !ended && !video.paused) last = video.currentTime;
  });
  video.addEventListener('ended', () => {
    sample();
    last = null;
    ended = true;
  });
  video.addEventListener('emptied', () => {
    last = null;
    started = ended = false;
  });
}

type FilmEvent = { path: string; title: string; event: true; no_session: true; referrer: '' };
type Counter = { count?: (data: FilmEvent) => void };

// The existing script loads asynchronously. Queue only the first events in memory.
export function filmSender(tracker: HTMLElement, getCounter: () => Counter | undefined) {
  const pending: FilmEvent[] = [];
  let unavailable = false;
  function send(data: FilmEvent) {
    if (unavailable) return;
    const counter = getCounter();
    if (!counter?.count) {
      if (pending.length < 32) pending.push(data);
      return;
    }
    try { counter.count(data); } catch { /* Analytics must not interrupt playback. */ }
  }
  tracker.addEventListener('load', () => pending.splice(0).forEach(send), { once: true });
  tracker.addEventListener('error', () => {
    unavailable = true;
    pending.length = 0;
  }, { once: true });
  return send;
}

const bound = new WeakSet<HTMLVideoElement>();
export function initFilmStats(tracker: HTMLElement | null, baidu: HTMLElement | null) {
  if (!tracker && !baidu) return;
  const counters = window as Window & { goatcounter?: Counter; _hmt?: unknown[][] };
  for (const section of document.querySelectorAll<HTMLElement>('[data-film]')) {
    const slug = section.dataset.film;
    const video = section.querySelector('video');
    if (!slug || !/^[a-z0-9-]+$/.test(slug) || !video || bound.has(video)) continue;
    bound.add(video);
    const name = section.querySelector('h2')?.textContent?.trim() || slug;
    const send = tracker ? filmSender(tracker, () => counters.goatcounter) : null;
    // Baidu's existing _hmt queue already handles asynchronous loading.
    let baiduEnabled = !!baidu;
    baidu?.addEventListener('error', () => { baiduEnabled = false; }, { once: true });
    const emit = (action: Action) => {
      send?.({
        path: `film.${slug}.${action}`, title: `${name} · ${labels[action]}`,
        event: true, no_session: true, referrer: '',
      });
      if (baiduEnabled) {
        try {
          counters._hmt?.push(['_trackEvent', '听觉科普短片', labels[action], name]);
        } catch { baiduEnabled = false; }
      }
    };
    observeFilm(video, emit);
    section.querySelector('[data-film-subtitles]')?.addEventListener('click', () => emit('srt'));
  }
}
