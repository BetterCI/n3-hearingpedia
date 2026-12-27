export function initClinicScreen() {
  const root = document.documentElement;
  const toggle = document.getElementById('clinic-screen-toggle')!;
  const label = toggle.querySelector('span')!;
  const host = window.frameElement?.parentElement;
  const surface = host?.id === 'clinic-host' ? host : root;
  const owner = surface.ownerDocument;
  if (surface !== root) {
    // Links in the regular page layout should leave the entire game.
    const base = document.createElement('base');
    base.target = '_top';
    document.head.append(base);
  }
  function layout(full: boolean) {
    root.classList.toggle('clinic-screen', full);
    const title = full ? '退出全屏' : '全屏游戏';
    toggle.setAttribute('aria-pressed', String(full));
    toggle.setAttribute('title', title);
    toggle.setAttribute('aria-label', title);
    label.textContent = title;
  }
  function exit() {
    layout(false);
    if (owner.fullscreenElement === surface) void owner.exitFullscreen().catch(() => {});
  }
  toggle.addEventListener('click', () => {
    if (root.classList.contains('clinic-screen')) {
      exit();
      return;
    }
    layout(true);
    if (owner.fullscreenEnabled && !owner.fullscreenElement) {
      // The viewport layout remains playable if native fullscreen is declined.
      surface.requestFullscreen({navigationUI:'hide'}).catch(() => {});
    }
  });
  owner.addEventListener('fullscreenchange', () => {
    if (!owner.fullscreenElement) layout(false);
  });
  layout(true);
  return exit;
}
