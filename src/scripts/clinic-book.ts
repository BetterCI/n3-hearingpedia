import { people, rounds, type Person } from '../data/hospital';
import type { clinicLinks } from '../data/clinic-links';
import type { knowledgeRelations, relationTypes } from '../data/relations';
import { url } from '../lib/paths';

type Entry = {
  slug: string;
  title: string;
  english: string;
  summary: string;
  aliases: string[];
  reviewed: boolean;
  references: number;
};
type Catalog = {
  articles: Entry[];
  relations: typeof knowledgeRelations;
  types: typeof relationTypes;
  paths: { id: string; title: string; slugs: string[] }[];
  clinicLinks: typeof clinicLinks;
};

export function fieldBook(progress: () => { step: number; replies: number[] }, travel: (who: Person) => void) {
  const get = (id: string) => document.querySelector<HTMLElement>('#clinic-' + id)!;
  const data: Catalog = JSON.parse(get('catalog').textContent!);
  const entries = new Map(data.articles.map((a) => [a.slug, a]));
  const modal = get('book') as HTMLDialogElement;
  const search = get('search') as HTMLInputElement;
  const results = get('results'),
    entry = get('entry'),
    journal = get('journal');
  const tabs = modal.querySelectorAll<HTMLButtonElement>('[data-book-tab]');
  const history: string[] = [];
  const saved = new Set<string>();
  const storageKey = 'n3.hospital.notebook.v1';
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(ids)) for (const id of ids) if (entries.has(id)) saved.add(id);
  } catch {
    /* A private file viewer can decline storage. */
  }
  let current: Person = 'xiaolu';
  let selected = '';
  const stations = (slug: string) => data.clinicLinks.filter((s) => s.topics.some((t) => t.slug === slug));
  function add(parent: HTMLElement, tag: string, text: string) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function button(parent: HTMLElement, label: string, fn: () => void, style = '') {
    const el = add(parent, 'button', label);
    el.className = style;
    el.addEventListener('click', fn);
    return el;
  }
  function link(parent: HTMLElement, label: string, href: string) {
    if (location.protocol === 'file:') return;
    const el = add(parent, 'a', label + ' ↗') as HTMLAnchorElement;
    el.href = href;
    el.target = '_blank';
    el.rel = 'noopener';
  }
  function tab(name: string) {
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.bookTab === name)));
    get('knowledge').hidden = name !== 'knowledge';
    journal.hidden = name !== 'tasks';
    get('book-body').scrollTop = 0;
    if (!modal.open) modal.showModal();
  }
  function show(slug: string, remember = true) {
    const item = entries.get(slug);
    if (!item) return;
    if (remember && selected && selected !== slug) history.push(selected);
    selected = slug;
    tab('knowledge');
    search.value = '';
    results.replaceChildren();
    entry.replaceChildren();
    entry.hidden = false;
    if (history.length)
      button(entry, '← ' + entries.get(history.at(-1)!)!.title, () => show(history.pop()!, false), 'book-back');
    add(entry, 'h2', item.title);
    add(entry, 'small', item.english + ' · ' + (item.reviewed ? '已审阅' : '待审阅'));
    add(entry, 'p', item.summary);
    const links = add(entry, 'div', '');
    links.className = 'book-row';
    const save = button(links, '', () => {
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...saved]));
      } catch {
        /* Keep the current session. */
      }
      save.textContent = saved.has(slug) ? '✓ 已摘入笔记' : '+ 摘入笔记';
    });
    save.textContent = saved.has(slug) ? '✓ 已摘入笔记' : '+ 摘入笔记';
    const article = url('concepts/' + slug);
    link(links, '阅读全文', article);
    link(links, item.references + ' 条文献', article + '#references');
    link(links, '知识地图', url('map') + '?concept=' + slug);
    const places = stations(slug);
    if (places.length) {
      add(entry, 'h3', '把这个概念带回中心');
      for (const station of places) {
        const who = station.key,
          p = people[who];
        const row = add(entry, 'div', '');
        row.className = 'book-row';
        button(row, p.room + ' · ' + p.name + ' →', () => {
          modal.close();
          travel(who);
        });
        const anchor = station.topics.find((t) => t.slug === slug)!.anchor;
        link(row, p.exercise, url('lab/' + p.lab) + anchor);
      }
    }
    const paths = data.paths.filter((p) => p.slugs.includes(slug));
    if (paths.length && location.protocol !== 'file:') {
      add(entry, 'h3', '相关学习路径');
      const area = add(entry, 'div', '');
      area.className = 'book-row';
      for (const p of paths) link(area, p.title, url('learn') + '#' + p.id);
    }
    const related = data.relations
      .filter((r) => r.source === slug || r.target === slug)
      .sort((a, b) => b.strength - a.strength);
    add(entry, 'h3', '继续追问 · ' + related.length + ' 条关联');
    for (const r of related) {
      const from = r.source === slug,
        other = from ? r.target : r.source;
      const label = data.types[r.type][from ? 'outgoing' : 'incoming'];
      const el = button(entry, label + ' · ' + entries.get(other)!.title, () => show(other), 'book-edge');
      add(el, 'small', r.note);
    }
  }

  function tasks() {
    const { step, replies } = progress();
    tab('tasks');
    journal.replaceChildren();
    add(journal, 'h2', '谁来买单？');
    add(journal, 'p', '已记录 ' + replies.length + ' / ' + rounds.length + ' 站 · 点工位可以自动走过去。');
    rounds.forEach((stop, i) => {
      const answered = i < replies.length;
      const mark = answered
        ? replies[i] === stop.answer
          ? '✓'
          : '已纠正'
        : i === step
          ? '当前'
          : '第 ' + (i + 1) + ' 站';
      const row = button(
        journal,
        mark + '  ·  ' + people[stop.who].name + '  /  ' + stop.title,
        () => {
          modal.close();
          travel(stop.who);
        },
        'book-edge',
      );
      if (answered) {
        add(row, 'small', stop.note);
        const topic = context(stop.who)[0].slug;
        button(journal, '复习 · ' + entries.get(topic)!.title, () => show(topic), 'book-back');
      }
    });
    add(journal, 'h3', '我的词条笔记 · ' + saved.size);
    if (!saved.size) add(journal, 'p', '打开词条，点「摘入笔记」就能在这里复习。');
    for (const slug of saved) {
      const item = entries.get(slug)!;
      const btn = button(journal, item.title, () => show(slug), 'book-edge');
      add(btn, 'small', item.summary);
    }
  }
  function context(who: Person) {
    return data.clinicLinks.find((s) => s.key === who)!.topics;
  }
  function open(who: Person, slug?: string) {
    current = who;
    history.length = 0;
    selected = '';
    show(slug && entries.has(slug) ? slug : context(who)[0].slug);
  }
  const terms: Record<string, string> = {
    真耳曲线: 'real-ear-measurement',
    真耳验证: 'real-ear-measurement',
    助听器: 'hearing-aid',
    耳蜗程序: 'cochlear-implant-coding-strategies',
    人工耳蜗: 'cochlear-implant',
    左耳输出: 'real-ear-measurement',
    座位图: 'spatial-hearing',
    背景声: 'masking',
    儿童听力室: 'audiology',
    听辨表现: 'speech-audiometry',
  };
  // Annotate only reviewed phrase-to-article matches in the authored dialogue.
  const termMatch = new RegExp('(' + Object.keys(terms).join('|') + ')', 'g');
  function annotate(who: Person) {
    for (const region of [get('line'), get('feedback')]) {
      const parts = region.textContent!.split(termMatch);
      region.replaceChildren();
      for (const part of parts) {
        if (!terms[part] || !entries.has(terms[part])) {
          region.append(part);
          continue;
        }
        const el = button(region, part, () => open(who, terms[part]), 'spoken-term');
        el.title = '查阅「' + entries.get(terms[part])!.title + '」';
      }
    }
  }
  function topics(who: Person, override?: string) {
    const box = get('topics');
    box.replaceChildren();
    const ids = context(who).map((t) => t.slug);
    if (override && ids.includes(override)) ids.unshift(override);
    const chips = [...new Set(ids)];
    add(box, 'b', '查词条');
    for (const id of chips.slice(0, 3)) button(box, entries.get(id)!.title, () => open(who, id));
    if (chips.length > 3)
      button(box, '+' + (chips.length - 3), () => {
        box.lastElementChild?.remove();
        for (const id of chips.slice(3)) button(box, entries.get(id)!.title, () => open(who, id));
      });
  }

  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    results.replaceChildren();
    entry.hidden = !!q;
    if (!q) return;
    const found = data.articles.filter((a) =>
      [a.title, a.english, a.slug, ...a.aliases].some((s) => s.toLowerCase().includes(q)),
    );
    if (!found.length) add(results, 'p', '没有匹配的词条，试试中文名、英文名或缩写。');
    for (const a of found) button(results, a.title + ' · ' + a.english, () => show(a.slug), 'book-edge');
  });
  tabs.forEach((t) =>
    t.addEventListener('click', () =>
      t.dataset.bookTab === 'tasks' ? tasks() : show(selected || context(current)[0].slug, false),
    ),
  );
  get('close').addEventListener('click', () => modal.close());
  return { modal, topics, open, tasks, annotate };
}
