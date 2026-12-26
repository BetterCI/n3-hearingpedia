import { amplitude, rmsScale } from '../lib/lab-signals';
import { curve, gold, label, line, lilac, mint, plot } from './lab-plot';

const depth = document.querySelector<HTMLInputElement>('#depth')!;
const rate = document.querySelector<HTMLInputElement>('#rate')!;
const carrier = document.querySelector<HTMLInputElement>('#carrier')!;
const play = document.querySelector<HTMLButtonElement>('.play')!;
const status = document.querySelector<HTMLElement>('.adjust [role=status]')!;
const presets = document.querySelectorAll<HTMLButtonElement>('[data-rate]');

const draw = plot(document.querySelector('.display canvas')!, (ctx,w,h) => {
  const m = depth.valueAsNumber/100, fm = rate.valueAsNumber, fc = carrier.valueAsNumber;
  const left = 26, width = w-left-16, height = (h-84)/2;
  const env = (seconds: number) => amplitude(seconds,fm,m);
  function axes(top: number, ms: number, title: string, ticks: number[]) {
    label(ctx,title,0,top-12,'left',ms===400 ? mint : lilac);
    for(let i=0; i<=4; i++){
      const x = left + i*width/4;
      line(ctx,x,top,x,top+height);
      label(ctx,String(ms*i/4),x,top+height+13);
    }
    ticks.forEach((tick,i) => {
      const y = top + i*height/2;
      line(ctx,left,y,left+width,y);
      label(ctx,String(tick),left-8,y,'right');
    });
  }
  axes(20,400,'包络 · 400 ms',[2,1,0]);
  const y = (t: number) => 20+height*(1-env(.4*t)/2);
  curve(ctx,left,width,y,mint+'24',20+height);
  curve(ctx,left,width,y,mint);
  const top = height+64, mid = top+height/2;
  axes(top,8,'波形 · 前 8 ms',[2,0,-2]);
  const half = (t: number) => env(.008*t)*height/4;
  curve(ctx,left,width,t=>mid-half(t)*Math.cos(2*Math.PI*fc*.008*t),lilac);
  for(const sign of [-1,1]) curve(ctx,left,width,t=>mid+sign*half(t),gold);
});

// The modulation oscillator adds m cos(2πfmt) to the carrier's unit gain.
let audio: AudioContext | undefined;
function start(ctx: AudioContext) {
  const tone = ctx.createOscillator(), mod = ctx.createOscillator();
  const cosine = ctx.createPeriodicWave([0,1],[0,0]);
  tone.setPeriodicWave(cosine);
  mod.setPeriodicWave(cosine);
  const amount = ctx.createGain(), am = ctx.createGain();
  const level = ctx.createGain(), fade = ctx.createGain();
  mod.connect(amount).connect(am.gain);
  tone.connect(am).connect(level).connect(fade).connect(ctx.destination);
  function tune(initial = false) {
    const m = depth.valueAsNumber/100;
    const set = (param: AudioParam, value: number) => {
      if (initial) param.value = value;
      else param.setTargetAtTime(value,ctx.currentTime,.01);
    };
    set(tone.frequency,carrier.valueAsNumber);
    set(mod.frequency,rate.valueAsNumber);
    set(amount.gain,m);
    set(level.gain,.075*rmsScale(m));
  }
  tune(true);
  const t = ctx.currentTime;
  fade.gain.setValueAtTime(0,t).linearRampToValueAtTime(1,t+.02)
    .setValueAtTime(1,t+3.98).linearRampToValueAtTime(0,t+4);
  for (const oscillator of [tone,mod]) {
    oscillator.start(t);
    oscillator.stop(t+4);
  }
  const session = { tune, stop() {
    const now = ctx.currentTime;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setTargetAtTime(0,now,.004);
    tone.stop(now+.025);
    mod.stop(now+.025);
    finish();
  }};
  function finish() {
    if (playing !== session) return;
    playing = undefined;
    play.textContent = '试听 4 秒';
    status.textContent = '试听已停止。可改变一个参数再听。';
  }
  tone.onended = finish;
  return session;
}
let playing: ReturnType<typeof start> | undefined;
play.onclick = async () => {
  if(playing) return playing.stop();
  play.disabled = true;
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if(document.hidden) return;
    playing = start(audio);
    play.textContent = '停止试听';
    status.textContent = '正在播放，参数随滑块改变。';
  } catch {
    status.textContent = '无法播放，请检查浏览器音频权限。仍可用图形比较。';
  } finally {
    play.disabled = false;
  }
};
document.addEventListener('visibilitychange', () => { if(document.hidden) playing?.stop(); });

function update() {
  const m = depth.valueAsNumber/100;
  for(const input of [depth,rate,carrier]){
    document.getElementById(input.id+'-val')!.textContent = input.value + (input===depth?'%':' Hz');
  }
  document.getElementById('peak')!.textContent = (1+m).toFixed(2);
  document.getElementById('valley')!.textContent = (1-m).toFixed(2);
  document.getElementById('period')!.textContent = m ? Number((1000/rate.valueAsNumber).toFixed(1))+' ms' : '无起伏';
  for(const btn of presets) btn.setAttribute('aria-pressed',String(btn.dataset.rate===rate.value));
  draw();
  playing?.tune();
}
for(const btn of presets) btn.onclick = () => { rate.value = btn.dataset.rate!; update(); };
document.querySelector<HTMLButtonElement>('.reset')!.onclick = () => {
  playing?.stop();
  for(const input of [depth,rate,carrier]) input.value = input.defaultValue;
  update();
};
depth.oninput = rate.oninput = carrier.oninput = update;
update();
