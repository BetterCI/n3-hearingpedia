// Silent, illustrative preview. The full analyser only loads after following the link.
export function initSoundGramPreview(card: HTMLElement) {
  const canvas = card.querySelector('canvas')!;
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  const glow = document.createElement('canvas').getContext('2d');
  const link = card.querySelector('a')!;
  const title = card.querySelector('h2')!;
  const toggle = card.querySelector('button')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 580px)');
  const { exp, sin, cos, PI } = Math;
  const bell = (x: number) => exp(-x*x);
  function smooth(x: number) {
    const t = Math.max(0, Math.min(1, x));
    return t*t*(3-2*t);
  }
  let width = 0, height = 0, gradient: CanvasGradient;
  let titleEnd = 0, titleFloor = 0;
  let frame = 0, last = 0, time = 0;
  let visible = false, paused = reduced.matches;
  let pointer = 0.6, lift = 0, target = 0;
  // Fixed seeds keep the stars still when resizing or pausing the animation.
  const dust = Array.from({ length: 190 }, (_,i) => ({
    x: (i*.618034)%1, y: (i*i*.41729)%1, size: .6 + (i*.057)%1.4
  }));

  function render() {
    const phone = compact.matches;
    const depth = phone ? 31 : 46;
    const columns = Math.round(width / (phone ? 2.1 : 3));
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = ctx.strokeStyle = gradient;
    ctx.globalCompositeOperation = 'lighter';

    for (const {x,y,size} of dust) {
      ctx.globalAlpha = .13 + .24 * (.5 + .5 * sin(x*89 + time*1.8));
      ctx.fillRect(x*width, y*height, size, size);
    }

    // Layer successive contours from back to front. The peaks travel at different
    // rates, so the folds of the surface open up and cross as it turns.
    for (let row = 0; row <= depth; row++) {
      const z = row / depth;
      const p = time*1.2 - 4.3*z;
      const bass = .29 + .07*sin(p*.82);
      const mid = .54 + .097*sin(p*.73 + 1.4);
      const high = .805 + .061*sin(p*1.15 + 3.8);
      const a = .34 + .08*sin(p*1.54);
      const b = .46 + .07*cos(p*1.05);
      const c = (phone ? .46 : .35) + .075*sin(p*1.38 + .6);
      const emphasis = row%9===0;
      const spark = (time*.17 + row*.321)%1;
      ctx.beginPath();
      for (let i = 0; i <= columns; i++) {
        const u = i/columns;
        const x = u*width;
        const peaks = a*bell((u-bass)*13) + b*bell((u-mid)*11) + c*bell((u-high)*13);
        const wave = .065*sin(18*u + 4*z - time) + .032*cos(32*u - 6*z + time*1.3);
        const touch = lift*bell((u-pointer)*9);
        // Gently compress very tall peaks. On phones, open up the full
        // height only once the contours have passed the end of the title.
        const raw = .6 + .274*z + wave - peaks*.86 - touch;
        const level = raw < .29 ? .15 + .14*exp((raw-.29)/.14) : raw;
        const inset = phone ? titleFloor*smooth((titleEnd+.18-u)/.21) : 0;
        const y = height*(level + inset*(.94-level));
        ctx.lineTo(x,y);
        if (emphasis && i%4 === 0) {
          ctx.globalAlpha = .8;
          ctx.fillRect(x-.9,y-.9,1.8,1.8);
        }
        if (emphasis && i === Math.round(spark*columns)) {
          ctx.globalAlpha = .13;
          ctx.fillRect(x-7,y-.5,14,1);
          ctx.fillRect(x-.5,y-6,1,12);
          ctx.globalAlpha = .9;
          ctx.fillRect(x-1.5,y-1.5,3,3);
        }
        if (row === 0) {
          // A fine band of oscillating spectral bins rises behind the surface.
          const amp = .5 + .3*cos(u*91 + time*3.4) + .2*sin(u*313 - time*2);
          const bar = Math.min(11 + height*.3*peaks, (y-inset*height)*.74)*amp;
          ctx.globalAlpha = .24;
          ctx.fillRect(x, y-bar, 1, bar + 18);
          ctx.globalAlpha = .8;
          ctx.fillRect(x, y-bar, 1, 1.6);
        }
      }
      if (emphasis) {
        ctx.globalAlpha = .045;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      ctx.lineWidth = emphasis ? 1.2 : .78;
      ctx.globalAlpha = emphasis ? .78 : .25 + .23*sin(z*PI);
      ctx.stroke();
    }
    // Blend a low-resolution copy back over the crests for a soft halo.
    if (glow) {
      glow.clearRect(0,0,glow.canvas.width,glow.canvas.height);
      glow.drawImage(canvas,0,0,glow.canvas.width,glow.canvas.height);
      ctx.globalAlpha = .68;
      ctx.drawImage(glow.canvas,0,0,width,height);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    titleEnd = (title.offsetLeft + title.offsetWidth) / width;
    titleFloor = (title.offsetTop + title.offsetHeight + 3) / height;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    if (glow) {
      glow.canvas.width = Math.ceil(width/9);
      glow.canvas.height = Math.ceil(height/9);
      glow.imageSmoothingQuality = 'medium';
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    gradient = ctx.createLinearGradient(0,0,width,0);
    ['#177dff','#19dbff','#39ffdb','#438aff','#9364ff','#ff4dcc','#ff8850','#ffe499']
      .forEach((color,i) => gradient.addColorStop(i/7,color));
    render();
    canvas.parentElement!.classList.add('ready');
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const elapsed = now-last;
    if (elapsed < 1000/30 - 1 || !width || !height) return;
    last = now;
    time += Math.min(elapsed,65)/1000;
    lift += (target-lift)*.17;
    render();
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    const action = (paused ? '播放' : '暂停') + '声谱图动画';
    toggle.setAttribute('aria-label', action);
    toggle.title = action;
    toggle.toggleAttribute('data-paused', paused);
    if (!paused && visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function point(event: PointerEvent) {
    if (paused) return;
    const rect = canvas.getBoundingClientRect();
    pointer = (event.clientX-rect.left)/rect.width;
    target = .14;
  }
  link.addEventListener('pointermove', point);
  link.addEventListener('pointerdown', point);
  link.addEventListener('pointerleave', () => { target = 0; });
  link.addEventListener('pointercancel', () => { target = 0; });
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(card);
  new ResizeObserver(resize).observe(canvas);
  sync();
  toggle.hidden = false;
}
