import { people, roster, rounds, type Person } from '../data/hospital';
import { url } from '../lib/paths';
import { desks } from '../lib/clinic-floor';
import { createWalker, directions } from './clinic-walk';
import { fieldBook } from './clinic-book';
import { rooms, type RoomKey, type Instrument } from '../data/clinic-rooms';
import { instrumentView } from './clinic-lab';
import { initClinicScreen } from './clinic-screen';

const root = document.querySelector<HTMLElement>('#hospital')!;
const exitScreen = initClinicScreen();
const get = (id: string) => root.querySelector<HTMLElement>('#clinic-' + id)!;
const actions = get('actions');
const desk = get('room').closest<HTMLElement>('.clinic-desk')!;
const lab = get('lab') as HTMLAnchorElement;
const visit = root.querySelector<HTMLButtonElement>('[data-mode=visit]')!;
const story = root.querySelector<HTMLButtonElement>('[data-mode=story]')!;
const portraits = root.querySelectorAll<HTMLButtonElement>('[data-person]');
const clues = root.querySelectorAll<HTMLButtonElement>('[data-clue]');
const notes = get('notes');
const intro = get('invite').textContent;
const walk = root.querySelector<HTMLButtonElement>('[data-mode=walk]')!;
const touch = matchMedia('(pointer: coarse), (max-width: 600px)');
const original = root.querySelector<HTMLElement>('.clinic-map')!;
const params = new URLSearchParams(location.search);
const at = roster.find((key) => key === params.get('at'));
const direct = roster.find((key) => location.hash === '#' + key);
const offline = location.protocol === 'file:';
let walking = !direct && params.get('mode') !== 'visit';
let talking = !!at;
let mapOpen = false;

let visiting: Person = at ?? direct ?? 'zhao';
let line = 0;
let onRounds = false;
let step = 0;
let replies: number[] = [];
const session = 'n3.hospital.teahouse.v1';
try {
  const saved = JSON.parse(localStorage.getItem(session) ?? 'null');
  if (
    saved &&
    Number.isInteger(saved.step) &&
    saved.step >= 0 &&
    saved.step <= rounds.length &&
    Array.isArray(saved.replies) &&
    saved.replies.length >= saved.step &&
    saved.replies.length <= Math.min(rounds.length, saved.step + 1) &&
    saved.replies.every((x: number) => x === 0 || x === 1)
  ) {
    step = saved.step;
    replies = saved.replies;
  }
} catch {
  /* Local storage is optional. */
}
const walker = createWalker(at, updateGuide, leaveConversation);
const book = fieldBook(() => ({ step, replies }), travel);
const target = () => rounds[step]?.who ?? 'zhou';
const used = new Set<Instrument>();
const monitor = instrumentView(
  (device) => {
    if (!used.has(device)) {
      used.add(device);
      updateGuide();
    }
  },
  () => walker.focus(),
  (slug) => book.open(walker.near() ?? target(), slug),
);
const questions: Record<Person, [string, string]> = {
  xiaolu: ['一边用助听器，一边用人工耳蜗，两耳怎样配合？', 'binaural-integration'],
  zhou: ['邻桌的说话声，为什么会盖住孙女的声音？', 'masking'],
  li: ['听见一个声音和听清一句话，怎么分别测？', 'speech-audiometry'],
  xiuxia: ['看一张听力图，怎样分清哪只耳朵的结果？', 'pure-tone-audiometry'],
  wei: ['耳蜗程序怎样把声音变成电刺激？', 'cochlear-implant-coding-strategies'],
  zhao: ['真耳曲线能告诉我周叔听懂了几句话吗？', 'real-ear-measurement'],
  chen: ['孩子在家和在教室里听声音有什么不同？', 'room-acoustics'],
};

function speaker(): Person {
  if (!onRounds) return visiting;
  return rounds[step]?.who ?? 'zhou';
}

function action(label: string, fn: () => void, style = 'clinic-primary') {
  const button = document.createElement('button');
  button.textContent = label;
  button.className = style;
  button.addEventListener('click', fn);
  actions.append(button);
}

function openStory() {
  exitRoom();
  walker.halt();
  walking = false;
  talking = false;
  onRounds = true;
  render();
}

function explore(who: Person) {
  exitRoom();
  walker.halt();
  walking = false;
  talking = false;
  onRounds = false;
  visiting = who;
  line = 0;
  render();
}

function summary() {
  const count = rounds.filter((stop, i) => replies[i] === stop.answer).length;
  get('chapter').textContent = '交班完成 · ' + count + ' / ' + rounds.length + ' 次选对';
  get('line').textContent = '下次我先听清孙女说什么。就算她真说「结账」，这顿茶我也请！';
  notes.hidden = false;
  notes.querySelectorAll('li').forEach((item, i) => {
    const correct = replies[i] === rounds[i].answer;
    item.querySelector('small')!.textContent = correct ? '已掌握' : '已纠正';
    item.classList.toggle('revised', !correct);
  });
  action('查看交班单 ↓', () => {
    exitScreen();
    notes.focus({ preventScroll: true });
    notes.scrollIntoView({ block: 'start' });
  });
  action(
    '重新见习',
    () => {
      step = 0;
      replies = [];
      if (walking) {
        leaveConversation();
        return;
      }
      render();
    },
    'clinic-secondary',
  );
}

function ask() {
  const stop = rounds[step];
  get('chapter').textContent = stop.title;
  get('line').textContent = stop.line;
  const choice = replies[step];
  if (choice === undefined) {
    stop.options.forEach((option, i) =>
      action(
        option,
        () => {
          replies[step] = i;
          render();
        },
        'clinic-choice',
      ),
    );
    return;
  }
  const feedback = get('feedback');
  feedback.hidden = false;
  feedback.classList.toggle('revised', choice !== stop.answer);
  feedback.textContent = (choice === stop.answer ? '✓  ' : '再想想 · ') + stop.replies[choice];
  action(
    step + 1 === rounds.length ? '和周叔道别 →' : '下一站 · ' + people[rounds[step + 1].who].name + ' →',
    () => {
      step++;
      if (walking && step < rounds.length) {
        leaveConversation();
        return;
      }
      render();
    },
  );
}

function render(moveFocus = true) {
  try {
    localStorage.setItem(session, JSON.stringify({ step, replies }));
  } catch {
    /* Session only. */
  }
  const key = speaker();
  const person = people[key];
  const done = step === rounds.length;
  const started = step > 0 || replies.length > 0;
  walk.setAttribute('aria-pressed', String(walking));
  visit.setAttribute('aria-pressed', String(!walking && !onRounds));
  story.setAttribute('aria-pressed', String(!walking && onRounds));
  get('walk').hidden = !walking;
  original.hidden = walking;
  desk.hidden = walking && !talking;
  get('guide').hidden = !walking || talking;
  get('leave').hidden = !walking;
  root.classList.toggle('walking', walking);
  root.querySelector<HTMLElement>('.walk-stick')!.hidden = talking;
  if (walking) updateGuide();
  story.textContent = done ? '见习回顾' : started && !onRounds ? '继续见习' : '今日见习';
  portraits.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.person === key)));
  get('portrait').dataset.tile = String(person.tile);
  get('room').textContent = person.room;
  get('name').textContent = person.name;
  get('role').textContent = person.role;
  get('chapter').hidden = !onRounds;
  get('feedback').hidden = true;
  get('feedback').textContent = '';
  get('clues').hidden = onRounds || key !== 'zhao';
  clues.forEach((button) => button.setAttribute('aria-pressed', String(Number(button.dataset.clue) === line)));
  notes.hidden = true;
  lab.textContent = '去做' + person.exercise + '实验 ↗';
  lab.href = url('lab/' + person.lab);
  lab.hidden = offline && !walking;
  if (walking) lab.textContent = '进入' + rooms[key].title + ' →';
  book.topics(key, key === at ? (params.get('topic') ?? undefined) : undefined);
  actions.replaceChildren();
  const startLabel = done ? '见习回顾' : started ? '继续见习' : '开始见习';
  get('start').textContent = onRounds ? '回到对话 ↑' : startLabel + ' →';
  if (walking) get('start').textContent = done ? '查看交班单' : '去找' + people[target()].name + ' →';
  get('invite').textContent = done
    ? '交班单已经写好，看看哪些线索值得再想一想。'
    : started || onRounds
      ? '第 ' + (step + 1) + ' 站 · ' + rounds[step].title + '。随时可以探访其他人，回来继续。'
      : intro;

  if (onRounds) {
    get('count').textContent = done ? '完成' : '第 ' + (step + 1) + ' / ' + rounds.length + ' 站';
    if (done) summary();
    else ask();
  } else {
    get('line').textContent = person.lines[line];
    get('count').textContent = line + 1 + ' / ' + person.lines.length;
    action(line === person.lines.length - 1 ? '从头聊聊' : '再聊一句 →', () => {
      line = (line + 1) % person.lines.length;
      render();
    });
    if (walking) action('去找' + people[target()].name, () => travel(target()), 'clinic-secondary');
    else action(startLabel, openStory, 'clinic-secondary');
  }

  book.annotate(key);
  if (moveFocus && !desk.hidden) {
    desk.scrollTop = 0;
    const box = desk.getBoundingClientRect();
    if (!document.documentElement.classList.contains('clinic-screen') &&
        (box.top < 85 || box.bottom > window.innerHeight)) desk.scrollIntoView({ block: 'nearest' });
    const firstAction = actions.querySelector('button')!;
    firstAction.focus({ preventScroll: true });
    if (firstAction.getBoundingClientRect().bottom > box.bottom) firstAction.scrollIntoView({block:'nearest'});
  }
}

function showRoom(key: RoomKey) {
  const room = rooms[key];
  const index = walker.active(),
    nearby = room.devices[index];
  get('suite').textContent = room.title;
  get('used').textContent = '已操作 ' + room.devices.filter((d) => used.has(d)).length + ' / 2';
  get('prompt').textContent = nearby
    ? '已到达' + nearby.name + (touch.matches ? '。点仪器开始操作。' : '。按 E 打开操作界面。')
    : '这里有两台仪器。选一台走过去，或' + (touch.matches ? '拖动摇杆' : '用方向键') + '靠近。';
  get('interact').querySelector('kbd')!.textContent = 'E';
  get('interact').querySelector('span')!.textContent = nearby ? '操作' + nearby.name : '前往左侧仪器';
  get('enter').querySelector('span')!.textContent = '回中庭';
  get('annex').hidden = key !== 'li' && key !== 'balance';
  get('annex').textContent = key === 'li' ? '进前庭检查室 →' : '回耳内科 →';
  get('room-term').textContent = nearby ? '查相关词条' : '查左侧仪器词条';
  room.devices.forEach((device, i) => {
    const btn = root.querySelector<HTMLButtonElement>('[data-device="' + i + '"]')!;
    btn.querySelector('strong')!.textContent =
      (used.has(device) ? '✓ ' : '') + (i === 0 ? '左 · ' : '右 · ') + device.name;
    btn.querySelector('span')!.textContent = device.task;
    btn.toggleAttribute('data-here', i === index);
    root.querySelector('[data-machine="' + i + '"]')!.toggleAttribute('data-here', i === index);
  });
}
function updateGuide() {
  const room = walker.room();
  get('inside').hidden = !room;
  get('guide').hidden = !!room || !walking || talking;
  if (room) {
    showRoom(room);
    return;
  }
  get('enter').querySelector('span')!.textContent = '进诊室';
  const near = walker.near();
  const goal = target();
  const done = step === rounds.length;
  const who = near ?? goal;
  const person = people[who];
  const next = people[goal];
  get('progress').textContent = done ? '交班完成' : '第 ' + (step + 1) + ' / ' + rounds.length + ' 站';
  root.querySelectorAll('.walk-track i').forEach((node, i) => {
    node.classList.toggle('checked', i < replies.length);
    node.classList.toggle('current', i === step);
  });
  get('goal-face').dataset.tile = String(person.tile);
  get('goal-room').textContent = (near ? '已到达 · ' : '目的地 · ') + person.room;
  get('goal-name').textContent = person.name;
  get('goal-text').textContent = done
    ? '你和晓璐完成了今天的见习。可以复习交班单，或自由探访各工位。'
    : near && near !== goal
      ? '可以在这里聊聊、查词条或做实验。当前任务在' + next.room + '，找' + next.name + '继续。'
      : near
        ? (touch.matches ? '点交谈按钮和' : '按 E 和') + person.name + '聊聊，完成「' + rounds[step].title + '」。'
        : (step === 0
            ? '你是今天报到的听力实习生。周叔的一顿早茶，怎么成了全桌的账单？'
            : '下一站 · ' + rounds[step].title + '。') +
          '沿虚线走到' +
          person.name +
          (touch.matches ? '身边，点交谈按钮对话。' : '身边，按 E 对话。');
  const label = near ? '与' + person.name + '交谈' : done ? '查看交班单' : '走到' + next.name + '身边';
  get('interact').querySelector('kbd')!.textContent = talking ? 'Esc' : 'E';
  get('interact').querySelector('span')!.textContent = talking ? '返回行走' : label;
  get('question').querySelector('span')!.textContent = questions[who][0];
  get('go-lab').hidden = !near;
  get('go-lab').textContent = '进入' + rooms[who].title + ' →';
  walker.aim(done ? null : goal);
}
function mapLabels(open: boolean) {
  mapOpen = open;
  get('map-toggle').setAttribute('aria-pressed', String(open));
  get('directory').hidden = !open;
  get('directions').hidden = open;
  get('guide').scrollTop = open ? get('directory').offsetTop - get('guide').offsetTop : 0;
  root.querySelectorAll<HTMLElement>('.walk-label').forEach((el) => (el.hidden = !open));
}
function leaveConversation() {
  walking = true;
  talking = false;
  onRounds = false;
  line = 0;
  mapLabels(false);
  render(false);
}
function travel(who: Person) {
  monitor.dismiss();
  exitRoom();
  walker.go(desks[who]);
}
function review() {
  exitRoom();
  walker.halt();
  onRounds = true;
  talking = true;
  render();
}
function interact() {
  const who = walker.near();
  if (!who) {
    if (step === rounds.length) review();
    else travel(target());
    return;
  }
  walker.halt();
  mapLabels(false);
  visiting = who;
  line = 0;
  talking = true;
  onRounds = who === target();
  render();
}
function toggleMap() {
  walker.halt();
  exitRoom();
  if (talking) leaveConversation();
  mapLabels(!mapOpen);
  walker.focus();
}
function lookup() {
  walker.halt();
  const room = walker.room();
  if (room) {
    book.open(rooms[room].host, rooms[room].devices[Math.max(0, walker.active())].topic);
    return;
  }
  book.open(talking ? speaker() : (walker.near() ?? target()));
}
function tasks() {
  walker.halt();
  book.tasks();
}
function exitDialog() {
  walker.halt();
  exitRoom();
  leaveConversation();
  walker.focus();
}
function exitRoom() {
  if (walker.room()) walker.switchRoom(null);
}
function enterRoom() {
  if (walker.room()) {
    exitRoom();
    return;
  }
  const host = talking ? speaker() : (walker.near() ?? target());
  const enter = () => {
    leaveConversation();
    walker.switchRoom(host);
  };
  if (walker.near() === host) enter();
  else walker.go(desks[host], enter);
}
function useMachine(index: number, auto = true) {
  const room = walker.room();
  if (!room) return;
  const open = () => {
    walker.halt();
    monitor.show(rooms[room].devices[index]);
  };
  if (walker.active() === index) open();
  else
    walker.approach(index, () => {
      if (auto) open();
    });
}
function primary() {
  if (walker.room()) {
    useMachine(Math.max(0, walker.active()), false);
    return;
  }
  if (talking) exitDialog();
  else interact();
}
get('enter').onclick = enterRoom;
get('room-term').onclick = lookup;
get('annex').onclick = () => walker.switchRoom(walker.room() === 'li' ? 'balance' : 'li');
get('door').onclick = exitRoom;
root.querySelectorAll<HTMLButtonElement>('[data-machine],[data-device]').forEach((button) => {
  button.onclick = () => useMachine(Number(button.dataset.machine ?? button.dataset.device));
});
lab.onclick = (e) => {
  if (walking) {
    e.preventDefault();
    enterRoom();
  }
};
get('leave').onclick = exitDialog;
walk.onclick = exitDialog;
get('tasks').onclick = tasks;
get('lookup').onclick = lookup;
get('map-toggle').onclick = toggleMap;
get('interact').onclick = primary;
get('question').onclick = () => {
  walker.halt();
  const who = walker.near() ?? target();
  book.open(who, questions[who][1]);
};
get('go-lab').onclick = enterRoom;
root
  .querySelectorAll<HTMLButtonElement>('[data-route]')
  .forEach((b) => (b.onclick = () => travel(b.dataset.route as Person)));
window.addEventListener('keydown', (e) => {
  if (
    !walking ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.isComposing ||
    book.modal.open ||
    document.querySelector('dialog[open]')
  )
    return;
  const el = e.target as HTMLElement;
  if (el.closest('input,textarea,select,[contenteditable=true]') || (!root.contains(el) && el !== document.body))
    return;
  const code = e.code;
  if (code === 'Tab') {
    if (el === walker.stage && !e.shiftKey) {
      e.preventDefault();
      tasks();
    }
    return;
  }
  if (code === 'Escape') {
    if (walker.room()) exitRoom();
    else if (talking || mapOpen) exitDialog();
    else {
      walker.halt();
      if (document.documentElement.classList.contains('clinic-screen')) exitScreen();
      walker.stage.blur();
      walk.focus({ preventScroll: true });
    }
    return;
  }
  if (directions[code] || code.startsWith('Shift')) {
    if (code.startsWith('Shift')) {
      walker.press(e);
      return;
    }
    if (talking && actions.contains(el) && actions.querySelector('.clinic-choice') && code.startsWith('Arrow')) {
      e.preventDefault();
      const all = Array.from(actions.querySelectorAll('button'));
      all[all.indexOf(el as HTMLButtonElement) === 0 ? 1 : 0].focus();
      return;
    }
    e.preventDefault();
    if (talking) leaveConversation();
    if (document.activeElement !== walker.stage) walker.focus();
    walker.press(e);
    return;
  }
  if (e.repeat) return;
  if (code === 'KeyM') toggleMap();
  else if (code === 'KeyK') lookup();
  else if (code === 'KeyF') enterRoom();
  else if (code === 'KeyL') walker.room() ? primary() : enterRoom();
  else if (code === 'KeyE' && !talking) primary();
  else if (walker.room() && (code === 'Digit1' || code === 'Digit2')) useMachine(code === 'Digit1' ? 0 : 1);
  else if (talking && (code === 'Digit1' || code === 'Digit2')) {
    actions.querySelectorAll<HTMLButtonElement>('.clinic-choice')[code === 'Digit1' ? 0 : 1]?.click();
  } else if (talking && (code === 'KeyE' || (code === 'Space' && !el.closest('button,a')))) {
    (actions.contains(el) ? el : actions.querySelector('button'))?.click();
  } else return;
  e.preventDefault();
});

portraits.forEach((button) => button.addEventListener('click', () => explore(button.dataset.person as Person)));
clues.forEach((button) =>
  button.addEventListener('click', () => {
    line = Number(button.dataset.clue);
    render(false);
  }),
);
window.addEventListener('hashchange', () => {
  const key = roster.find((key) => location.hash === '#' + key);
  if (key) explore(key);
});
visit.addEventListener('click', () => explore(speaker()));
story.addEventListener('click', openStory);
get('start').addEventListener('click', () =>
  walking ? (step === rounds.length ? review() : travel(target())) : openStory(),
);
notes.tabIndex = -1;
render(false);
