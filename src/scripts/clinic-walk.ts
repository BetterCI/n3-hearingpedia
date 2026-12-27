import { desks, distance, entrance, move, nearby, route, type Point } from '../lib/clinic-floor';
import type { Person } from '../data/hospital';
import { drawIntern } from './clinic-intern';
import { rooms, deviceAt, roomDoor, inRoom, positionOf, type RoomKey } from '../data/clinic-rooms';

export const directions: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createWalker(start: Person | undefined, changed: (key: Person | null) => void, leave: () => void) {
  const stage = document.querySelector<HTMLElement>('#clinic-stage')!;
  const avatar = document.querySelector<HTMLCanvasElement>('#clinic-intern')!;
  const trail = stage.querySelector('polyline')!;
  const ring = stage.querySelector('ellipse')!;
  const pins = stage.querySelectorAll<HTMLButtonElement>('[data-walk]');
  const stick = document.querySelector<HTMLElement>('.walk-stick')!;
  const knob = stick.querySelector('span')!;
  const keys = new Set<string>();
  let pointer: number | null = null;
  let joy = { x: 0, y: 0 };
  let point: Point = start ? desks[start] : entrance;
  let near = nearby(point);
  let hallPoint = point;
  let inside: RoomKey | null = null;
  let active = -1;
  let onArrival: (() => void) | undefined;
  const interior = stage.querySelector<HTMLElement>('#clinic-interior')!;
  const machines = stage.querySelector<HTMLElement>('#clinic-machines')!;
  const background = stage.querySelector<HTMLImageElement>(':scope > img')!;
  const machineButtons = machines.querySelectorAll<HTMLButtonElement>('[data-machine]');
  let path: Point[] = [];
  let goal: Person | null = null;
  let destination: Point | null = null;
  let frame = 0,
    last = 0,
    phase = 0,
    dx = 0,
    dy = 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  function paint(still = false) {
    avatar.style.left = point.x / 10 + '%';
    avatar.style.top = point.y / 6.25 + '%';
    drawIntern(avatar, dx, dy, still || reduce.matches ? 0 : phase);
    const who = inside ? rooms[inside].host : nearby(point);
    const index = inside ? deviceAt(inside, point.x, point.y) : -1;
    if (near !== who || active !== index) {
      active = index;
      near = who;
      changed(who);
    }
  }
  function indicate() {
    for (const pin of pins) {
      pin.toggleAttribute('data-near', near === pin.dataset.walk);
      pin.toggleAttribute('data-goal', goal === pin.dataset.walk);
    }
    const target = destination ?? (!inside && goal && near !== goal ? desks[goal] : null);
    ring.style.display = target ? '' : 'none';
    if (target) {
      ring.setAttribute('cx', String(target.x));
      ring.setAttribute('cy', String(target.y));
    }
    const steps = path.length ? path : target ? route(point, target) : [];
    trail.setAttribute('points', steps.length ? [point, ...steps].map((p) => p.x + ',' + p.y).join(' ') : '');
  }
  function tick(now: number) {
    const dt = Math.min((now - last) / 1000, 0.045);
    last = now;
    const previous = point;
    let x = joy.x,
      y = joy.y;
    for (const code of keys) {
      const d = directions[code];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    const size = Math.hypot(x, y);
    if (size) {
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 345 : 195;
      const sx = (x / size) * speed * dt,
        sy = (y / size) * speed * dt;
      if (inside) {
        const px = Math.max(102, Math.min(898, point.x + sx));
        const py = Math.max(364, Math.min(575, point.y + sy));
        point = { x: px, y: inRoom(px, py) ? py : 546 };
        if (point.y > 562) {
          switchRoom(null);
          return;
        }
      } else point = move(point, sx, sy);
    } else if (path.length) {
      const next = path[0],
        length = distance(point, next);
      const k = Math.min(1, (dt * 265) / (length || 1));
      point = { x: point.x + (next.x - point.x) * k, y: point.y + (next.y - point.y) * k };
      if (k === 1) path.shift();
      if (!path.length) destination = null;
    }
    const travelled = distance(point, previous);
    if (travelled > 0) {
      phase += travelled * 0.105;
      dx = (point.x - previous.x) / travelled;
      dy = (point.y - previous.y) / travelled;
      paint();
      if (path.length) trail.setAttribute('points', [point, ...path].map((p) => p.x + ',' + p.y).join(' '));
      else trail.setAttribute('points', '');
    }
    if ((size && travelled > 0) || path.length) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      paint(true);
      indicate();
      const arrived = onArrival;
      onArrival = undefined;
      arrived?.();
    }
  }
  function run() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function halt() {
    keys.clear();
    joy = { x: 0, y: 0 };
    pointer = null;
    knob.style.transform = '';
    path = [];
    destination = null;
    onArrival = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    paint(true);
    indicate();
  }
  function focus() {
    stage.focus({ preventScroll: true });
    const b = stage.getBoundingClientRect();
    if (!document.documentElement.classList.contains('clinic-screen') &&
        (b.top < 82 || b.bottom > window.innerHeight)) stage.scrollIntoView({ block: 'nearest' });
  }
  function go(target: Point, arrived?: () => void) {
    halt();
    if (!inside) leave();
    focus();
    path = inside ? (inRoom(target.x, target.y) ? [target] : []) : route(point, target);
    if (!path.length) return;
    onArrival = arrived;
    destination = target;
    indicate();
    run();
  }
  function switchRoom(next: RoomKey | null) {
    halt();
    if (!inside && next) hallPoint = point;
    inside = next;
    interior.hidden = machines.hidden = !next;
    background.hidden = !!next;
    pins.forEach((pin) => (pin.hidden = !!next));
    point = next ? roomDoor : hallPoint;
    dx = 0;
    dy = 1;
    if (next) {
      const { tile, devices } = rooms[next];
      interior.querySelectorAll('img').forEach((image, i) => {
        image.hidden = Math.floor(tile / 4) !== i;
        image.style.left = tile % 2 ? '-100%' : '0';
        image.style.top = tile % 4 >= 2 ? '-100%' : '0';
      });
      machineButtons.forEach((b, i) => {
        b.style.left = devices[i].x / 10 + '%';
        b.querySelector('span')!.textContent = devices[i].name;
        b.title = '走到' + devices[i].name + '旁并操作';
      });
    }
    near = next ? rooms[next].host : nearby(point);
    active = -1;
    paint(true);
    indicate();
    changed(near);
    focus();
  }
  stage.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('#clinic-machines')) return;
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-walk]');
    if (button) {
      go(desks[button.dataset.walk as Person]);
      return;
    }
    const b = stage.getBoundingClientRect();
    const x = ((e.clientX - b.left) * 1000) / b.width,
      y = ((e.clientY - b.top) * 625) / b.height;
    if (inside && y < 350) {
      machineButtons[x < 530 ? 0 : 1].click();
      return;
    }
    if (inside && y > 545 && x > 430 && x < 570) {
      go(roomDoor, () => switchRoom(null));
      return;
    }
    go({ x, y });
  });

  function steer(e: PointerEvent) {
    if (e.pointerId !== pointer) return;
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const size = Math.hypot(x, y);
    const scale = Math.min(1, 23 / (size || 1));
    knob.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)';
    joy = size > 5 ? { x: x / size, y: y / size } : { x: 0, y: 0 };
    run();
  }
  stick.addEventListener('pointerdown', (e) => {
    if (pointer !== null) return;
    halt();
    if (!inside) leave();
    focus();
    pointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    steer(e);
  });
  stick.addEventListener('pointermove', steer);
  stick.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === pointer) halt();
  });
  window.addEventListener('blur', halt);
  document.addEventListener('visibilitychange', halt);
  window.addEventListener('keyup', (e) => {
    if (keys.delete(e.code)) run();
  });
  paint(true);
  return {
    stage,
    focus,
    halt,
    go,
    switchRoom,
    room: () => inside,
    active: () => active,
    approach(index: number, callback: () => void) {
      if (!inside) return;
      go(positionOf(rooms[inside].devices[index]), callback);
    },
    near: () => near,
    aim(key: Person | null) {
      goal = key;
      indicate();
    },
    press(e: KeyboardEvent) {
      if (e.shiftKey && !keys.has('ShiftRight') && e.code !== 'ShiftRight') keys.add('ShiftLeft');
      keys.add(e.code);
      if (directions[e.code]) {
        onArrival = undefined;
        path = [];
        destination = null;
        ring.style.display = 'none';
        run();
      }
    },
  };
}
