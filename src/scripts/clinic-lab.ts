import type { Instrument } from '../data/clinic-rooms';
import { url } from '../lib/paths';

type OfflineArchive = {
  labs: Record<string, { styles: string[]; html: string; js: string }>;
  samples: Record<string, string>;
  styleFiles: Record<string, string>;
};

let archive: OfflineArchive | undefined;
// A file-opened page and its blob frame can have distinct opaque origins.
// The local frame sends two fixed notifications, never the learner's input.
const localControls = `
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      parent.postMessage('clinic:close','*');
    }
  });
  for (const name of ['click','input','change']) {
    document.addEventListener(name, event => {
      if(event.target.closest('main button,main input,main select,main canvas,main [role="slider"]')){
        parent.postMessage('clinic:used','*');
      }
    }, true);
  }
`;
function localDocument(lab: string) {
  archive ??= JSON.parse(document.getElementById('clinic-archive')!.textContent!) as OfflineArchive;
  const item = archive.labs[lab];
  const css = item.styles.map((k) => archive!.styleFiles[k]).join('\n');
  const html = item.html.replace(/@@speech:([^@]+)@@/g, (_, src) => archive!.samples[src]);
  const doc =
    '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    css +
    '[hidden]{display:none!important}html{scroll-padding-top:10px}</style></head><body>' +
    html +
    '<script>' +
    localControls +
    '</script>' +
    '<script type="module">' +
    item.js +
    '</script></body></html>';
  return URL.createObjectURL(new Blob([doc], { type: 'text/html;charset=utf-8' }));
}

export function instrumentView(
  onUse: (device: Instrument) => void,
  onReturn: () => void,
  topic: (slug: string) => void,
) {
  const modal = document.querySelector<HTMLDialogElement>('#clinic-lab-view')!;
  const mount = document.getElementById('clinic-monitor')!;
  const close = document.getElementById('clinic-lab-close')!;
  const offline = location.protocol === 'file:';
  let blob: string | undefined;
  let relay: AbortController | undefined;
  function dismiss() {
    if (!modal.open) return;
    relay?.abort();
    // Destroy the browsing context so playback and lab workers stop on exit.
    mount.replaceChildren();
    if (blob) URL.revokeObjectURL(blob);
    blob = undefined;
    modal.close();
    onReturn();
  }
  close.onclick = dismiss;
  modal.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  function show(device: Instrument) {
    if (modal.open) return;
    document.getElementById('clinic-device-title')!.textContent = device.name;
    document.getElementById('clinic-device-task')!.textContent = device.task;
    document.getElementById('clinic-device-topic')!.onclick = () => topic(device.topic);
    modal.showModal();
    const frame = document.createElement('iframe');
    const loading = document.createElement('div');
    loading.className = 'clinic-loading';
    loading.setAttribute('role', 'status');
    loading.textContent = '正在启动' + device.name + '…';
    frame.style.visibility = 'hidden';
    frame.name = 'clinic-instrument';
    frame.title = device.name + ' · 虚拟实验室';
    const base = offline ? (blob = localDocument(device.lab)) : url('lab/' + device.lab);
    frame.src = base + (device.anchor ? '#' + device.anchor : '');
    if (offline) {
      relay = new AbortController();
      window.addEventListener(
        'message',
        (event) => {
          if (!frame.contentWindow || event.source !== frame.contentWindow) return;
          if (event.data === 'clinic:used') onUse(device);
          if (event.data === 'clinic:close') dismiss();
        },
        { signal: relay.signal },
      );
    }
    frame.addEventListener('load', () => {
      loading.remove();
      frame.style.visibility = 'visible';
      frame.focus({ preventScroll: true });
      if (offline) return;
      const doc = frame.contentDocument;
      if (!doc) return;
      const style = doc.createElement('style');
      style.textContent =
        '.site-header,.site-footer,.skip-link,main a[href^="/"][href*="/lab/#platforms"]{display:none!important}html{scroll-padding-top:10px}main>.container{padding-top:16px} [hidden]{display:none!important}';
      doc.head.append(style);
      doc.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !doc.querySelector('dialog[open]') && !e.defaultPrevented) {
          e.preventDefault();
          dismiss();
        }
      });
      // Links to the reference library or a different lab leave the instrument intact.
      for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) {
        if (offline) a.hidden = true;
        else {
          a.target = '_blank';
          a.rel = 'noopener';
        }
      }
      const used = (event: Event) => {
        const source = event.target as HTMLElement;
        if (source.closest('main button,main input,main select,main canvas,main [role="slider"]')) onUse(device);
      };
      for (const name of ['click', 'input', 'change']) doc.addEventListener(name, used, true);
    });
    mount.replaceChildren(loading, frame);
  }
  return { show, dismiss };
}
