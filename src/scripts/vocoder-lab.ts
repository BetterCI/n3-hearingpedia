import { bandAt, channelEdges } from '../lib/lab-signals';
import { gold, label, line, mint, plot } from './lab-plot';

const choices = document.querySelectorAll<HTMLButtonElement>('[data-count]');
const reference = document.querySelector<HTMLButtonElement>('#reference')!;
const processed = document.querySelector<HTMLButtonElement>('#processed')!;
const frequency = document.querySelector<HTMLInputElement>('#frequency')!;
const play = document.querySelector<HTMLButtonElement>('.play')!;
const status = document.querySelector<HTMLElement>('.adjust [role=status]')!;
const progress = document.querySelector<HTMLProgressElement>('.adjust progress')!;
const counts = [4,8,16];
let count = 4, isReference = false;
const version = () => isReference ? 0 : count;
const edges = new Map(counts.map(n=>[n,channelEdges(n)]));

const canvas = document.querySelector<HTMLCanvasElement>('.display canvas')!;
const left = 18, right = 16;
const draw = plot(canvas, (ctx,w,h) => {
  const hz = frequency.valueAsNumber;
  const width = w-left-right;
  const x = (freq: number) => left + width*Math.log(freq/200)/Math.log(35);
  const height = (h-28)/3;
  counts.forEach((n,i) => {
    const bounds = edges.get(n)!;
    const current = bandAt(bounds,hz);
    const top = height*i;
    const active = n===count;
    label(ctx,n+' 通道',left,top+11,'left',active ? mint : undefined);
    label(ctx,Math.round(bounds[current])+'–'+Math.round(bounds[current+1])+' Hz',left+width,top+11,'right',active ? mint : undefined);
    for(let j=0;j<n;j++){
      ctx.fillStyle = j===current ? (active ? mint : '#76949d') : (active ? '#776aae' : '#404360');
      ctx.fillRect(x(bounds[j])+1,top+24,width/n-2,height-32);
    }
    line(ctx,x(hz),top+20,x(hz),top+height-4,gold);
  });
  for(const tick of [200,500,1000,2000,4000,7000]) label(ctx,String(tick),x(tick),h-10);
});

function update() {
  reference.setAttribute('aria-pressed',String(isReference));
  processed.setAttribute('aria-pressed',String(!isReference));
  for(const btn of choices) btn.setAttribute('aria-pressed',String(Number(btn.dataset.count)===count));
  const hz = frequency.valueAsNumber;
  const bounds = edges.get(count)!;
  const idx = bandAt(bounds,hz);
  document.getElementById('frequency-val')!.textContent = hz+' Hz';
  document.getElementById('channel')!.textContent = (idx+1)+' / '+count;
  document.getElementById('band')!.textContent = Math.round(bounds[idx])+'–'+Math.round(bounds[idx+1])+' Hz';
  document.getElementById('span')!.textContent = Math.round(bounds[idx+1]-bounds[idx])+' Hz';
  draw();
}

// Start the four aligned excerpts on a common clock. Only the chosen track is audible.
let audio: AudioContext | undefined;
let buffers: { id: number; data: AudioBuffer }[] | undefined;
let playing: ReturnType<typeof start> | undefined;
async function loadTracks(ctx: AudioContext) {
  return Promise.all([0,...counts].map(async id => {
    const file = id===0 ? 'reference.wav' : 'noise-'+id+'.wav';
    const response = await fetch(play.dataset.folder+file);
    if (!response.ok) throw new Error('Missing excerpt: '+file);
    return { id, data: await ctx.decodeAudioData(await response.arrayBuffer()) };
  }));
}

function start(ctx: AudioContext, tracks: NonNullable<typeof buffers>) {
  const sources = tracks.map(({id,data})=>{
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = data;
    level.gain.value = 0;
    source.connect(level).connect(ctx.destination);
    return {id,source,level};
  });
  const t = ctx.currentTime;
  const duration = tracks[0].data.duration;
  progress.max = duration;
  let frame = 0;
  function tick() {
    progress.value = ctx.currentTime - t;
    frame = requestAnimationFrame(tick);
  }
  function select() {
    for (const {id,level} of sources) level.gain.setTargetAtTime(id === version() ? .48 : 0,ctx.currentTime,.008);
    status.textContent = '正在播放 '+(isReference ? 'A · 带限参考' : 'B · '+count+' 通道')+'。可随时切换。';
  }
  function finish() {
    if (playing !== session) return;
    cancelAnimationFrame(frame);
    progress.value = 0;
    playing = undefined;
    play.textContent = '播放语音 · 6 秒';
    status.textContent = '播放已停止。再次播放将从句首开始。';
  }
  const session = { select, stop() {
    for(const {source,level} of sources) {
      level.gain.setTargetAtTime(0,ctx.currentTime,.004);
      source.stop(ctx.currentTime+.025);
    }
    finish();
  }};
  sources[0].source.onended = finish;
  for(const {source} of sources) source.start(t);
  select();
  tick();
  return session;
}

play.onclick = async () => {
  if(playing) return playing.stop();
  play.disabled = true;
  status.textContent = '正在载入四段语音…';
  try {
    audio ??= new AudioContext();
    await audio.resume();
    buffers ??= await loadTracks(audio);
    if(document.hidden) {
      status.textContent = '语音已就绪，请点击播放。';
      return;
    }
    playing = start(audio,buffers);
    play.textContent = '停止播放';
  } catch {
    status.textContent = '语音载入或播放失败，请重试。也可从下方人工耳蜗声音感知词条试听。';
  } finally {
    play.disabled = false;
  }
};
function choose(ref: boolean, n = count) {
  isReference = ref;
  count = n;
  update();
  playing?.select();
}
reference.onclick = () => choose(true);
processed.onclick = () => choose(false);
for(const btn of choices) btn.onclick = () => choose(false,Number(btn.dataset.count));
frequency.oninput = update;
function inspect(event: PointerEvent) {
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX-box.left-left)/(box.width-left-right);
  frequency.valueAsNumber = 200 * Math.pow(35,Math.min(1,Math.max(0,x)));
  update();
}
canvas.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  inspect(event);
};
canvas.onpointermove = event => {
  if (canvas.hasPointerCapture(event.pointerId)) inspect(event);
};
document.querySelector<HTMLButtonElement>('.reset')!.onclick = () => {
  playing?.stop();
  frequency.value = frequency.defaultValue;
  choose(false,4);
};
document.addEventListener('visibilitychange', () => { if(document.hidden) playing?.stop(); });
update();
