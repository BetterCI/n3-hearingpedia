import { chart, grid } from '../lib/studio/core';
import {
  tasks,
  type Task,
  type Setup,
  type Row,
  unit,
  stimulus,
  summary,
  fit,
  nextLevel,
} from '../lib/studio/trials';
import { charts, download } from './studio-charts';
import { player } from './studio-audio';

export function initTrials() {
  const room = document.querySelector<HTMLElement>('#trial-room');
  if (!room) return;
  const get = (id: string) => document.getElementById(id)!;
  const select = (id: string) => get(id) as HTMLSelectElement;
  const task = () =>
    (room.dataset.study === 'virtual-psychoacoustics' ? select('task').value : room.dataset.study) as Task;
  const listen = player(),
    plot = charts(get('trial-plots'), 'trials');
  const play = room.querySelector<HTMLButtonElement>('.play')!;
  const setup = get('settings') as HTMLFieldSetElement;
  const match = get('match') as HTMLInputElement,
    csv = get('csv') as HTMLButtonElement;
  const rows: Row[] = [];
  let pending: Row | undefined,
    playing = false,
    heard = false,
    epoch = 0;
  function options(): Setup {
    return {
      task: task(),
      count: +select('count').value,
      choices: +select('choices').value,
      hz: +select('trial-hz').value,
      difficulty: +select('difficulty').value,
      offset: +select('offset').value,
      reference: +select('ref-hz').value,
    };
  }
  function setupTask() {
    const t = task(),
      yes = t === 'detection',
      adjust = t === 'loudness-match';
    get('paradigm').hidden = adjust;
    get('match-box').hidden = get('ref-label').hidden = !adjust;
    get('offset-label').hidden = t !== 'masking-time';
    get('freq-label').hidden = t === 'gap';
    get('level-label').hidden = adjust || t === 'psychometric';
    const choices = select('choices');
    for (const el of choices.options)
      el.disabled = (t === 'psychometric' || t === 'frequency-jnd' || adjust) && el.value === '1';
    choices.value = yes ? '1' : '2';
    const levels =
      t === 'gap'
        ? [10, 25, 50]
        : t === 'am-detection'
          ? [10, 25, 50]
          : t === 'masking-time' || yes
            ? [-30, -20, -10]
            : [10, 25, 50];
    const caption =
      yes || t === 'masking-time'
        ? '相对噪声的纯音电平'
        : t === 'gap'
          ? '起始间隙'
          : t === 'am-detection'
            ? '起始深度'
            : '起始频差';
    get('level-label').querySelector('span')!.textContent = caption;
    select('difficulty').replaceChildren(...levels.map((x) => new Option(x + ' ' + unit(t), String(x))));
    select('difficulty').selectedIndex = 1;
    if (adjust) select('trial-hz').value = '1000';
    render();
  }
  function render() {
    const config = options(),
      t = config.task;
    const done = rows.length >= config.count,
      adjust = t === 'loudness-match',
      yes = config.choices === 1;
    const variable = ['frequency-jnd', 'gap', 'am-detection'].includes(t);
    get('prompt').textContent = done
      ? '本组已完成'
      : adjust
        ? tasks[t]
        : yes
          ? t === 'gap'
            ? '这段噪声有间隙吗？'
            : t === 'am-detection'
              ? '声音有起伏吗？'
              : tasks.detection
          : t === 'detection'
            ? '哪段噪声中有目标音？'
            : tasks[t];
    get('rule').textContent = adjust
      ? '每次调整后请重新试听。'
      : variable
        ? '连续答对两次降低一级，答错一次升一级。每级按 1.5 倍变化并限制范围。'
        : t === 'psychometric'
          ? '以 2、4、8、16、32 Hz 五种频差轮换。'
          : '噪声每轮更新，重播同一轮保持不变。';
    get('progress').textContent = rows.length + ' / ' + config.count + ' 次已记录';
    get('trial-result').textContent = summary(config, rows);
    match.disabled = playing || done;
    play.disabled = done;
    play.textContent = playing
      ? '停止试听'
      : done
        ? '已完成'
        : heard
          ? '重播本轮'
          : rows.length
            ? '播放下一轮'
            : '播放本轮';
    const labels = adjust
      ? ['记录匹配']
      : yes
        ? ['无', '有']
        : ['第一段', '第二段', '第三段'].slice(0, config.choices);
    get('answers').replaceChildren(
      ...labels.map((label, i) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.disabled = !heard || done || playing;
        b.onclick = () => {
          if (!pending || !heard || playing) return;
          const response = adjust ? 0 : yes ? i : i + 1;
          const correct = adjust ? null : +(response === pending.target);
          rows.push({ ...pending, response, correct });
          pending = undefined;
          heard = false;
          get('trial-notice').textContent = adjust ? '已记录。' : correct ? '本轮正确。' : '本轮未选中目标。';
          render();
        };
        return b;
      }),
    );
    csv.disabled = !rows.length;
    if (t === 'psychometric' && rows.length >= 5) {
      const f = fit(rows, config.choices);
      const c = chart(
        '按频差统计的正确率',
        'Hz',
        0,
        34,
        f.enough ? { 观测: f.rates, 拟合: grid(201, (x) => f.predict(x * 34)) } : { 观测: f.rates },
        [0, 1],
      );
      c.positions = [f.x, []];
      plot([c]);
    } else {
      const values = rows.map((r) =>
        yes || (!variable && !adjust && t !== 'psychometric') ? (r.correct ?? 0) : r.value,
      );
      const c = chart(
        rows.length
          ? yes || (!variable && !adjust && t !== 'psychometric')
            ? '作答 · 1 为正确'
            : '刺激条件 / ' + unit(t)
          : '作答后显示轨迹',
        '试次',
        1,
        config.count,
        rows.length ? { 记录: values } : {},
        rows.length && !(yes || (!variable && !adjust && t !== 'psychometric')) ? undefined : [-0.1, 1.1],
      );
      c.positions = [values.map((_, i) => i + 1)];
      plot([c]);
    }
  }
  function reset() {
    epoch++;
    listen.stop();
    pending = undefined;
    playing = heard = false;
    rows.length = 0;
    setup.disabled = false;
    match.value = '0';
    get('match-value').textContent = '0 dB';
    get('trial-notice').textContent = '';
    render();
  }
  match.oninput = () => {
    heard = false;
    pending = undefined;
    get('match-value').textContent = match.value + ' dB';
    render();
  };
  setup.onchange = (event) => {
    if (event.target === select('task')) setupTask();
    else render();
  };
  room.querySelector<HTMLButtonElement>('.reset')!.onclick = reset;
  play.onclick = async () => {
    if (playing) {
      epoch++;
      listen.stop();
      playing = false;
      heard = false;
      get('trial-notice').textContent = '已停止，请完整播放后作答。';
      render();
      return;
    }
    const config = options(),
      t = config.task,
      request = ++epoch;
    const seed = pending?.seed ?? Math.floor(Math.random() * 0xffffffff);
    const v = t === 'loudness-match' ? +match.value : nextLevel(config, rows);
    const { out, target } = stimulus(config, v, seed);
    pending = { trial: rows.length + 1, value: v, target, response: 0, correct: null, seed };
    playing = true;
    heard = false;
    setup.disabled = true;
    render();
    get('trial-notice').textContent = '正在播放，结束后请选择。';
    const fail = () => {
      if (request !== epoch) return;
      playing = false;
      get('trial-notice').textContent = '播放未完成，请检查音频权限后重试。';
      render();
    };
    try {
      const ok = await listen.play([out], 0.04, () => {
        if (request !== epoch) return;
        playing = false;
        heard = !document.hidden;
        get('trial-notice').textContent = heard ? '请选择你的判断。' : '页面切换中断了试听，请重播。';
        render();
      });
      if (!ok) fail();
    } catch {
      fail();
    }
  };
  csv.onclick = () => {
    const config = options();
    const data = rows.map((row) => ({ ...config, ...row, unit: unit(config.task) }));
    download(
      config.task + '-trials.csv',
      [Object.keys(data[0]).join(','), ...data.map((r) => Object.values(r).join(','))].join('\r\n'),
    );
  };
  setupTask();
}
