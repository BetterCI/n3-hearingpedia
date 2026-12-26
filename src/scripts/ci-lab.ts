import { ciChannels, ciRate, ciRound, ciWindow } from '../lib/device-labs';
import { gold, label, lilac, line, mint, plot } from './lab-plot';

const canvas = document.querySelector<HTMLCanvasElement>('.display canvas')!;
const audio = document.querySelector<HTMLAudioElement>('.adjust audio')!;
const input = document.querySelector<HTMLSelectElement>('#input')!;
const n = document.querySelector<HTMLInputElement>('#maxima')!;
const frame = document.querySelector<HTMLInputElement>('#frame')!;
const status = document.getElementById('ci-status')!;
const sequence = document.getElementById('sequence')!;
const table = document.querySelector<HTMLDetailsElement>('#envelopes')!;
const rows = table.querySelectorAll<HTMLTableRowElement>('tbody tr');
const previous = document.querySelector<HTMLButtonElement>('#prev-round')!;
const next = document.querySelector<HTMLButtonElement>('#next-round')!;
const speech = () => input.value==='speech';
let data: Float32Array;
let start = 0;
let cis: ReturnType<typeof ciRound>[] = [], ace: typeof cis = [];
let cached = '';
let animation = 0;
const left = 28, right = 6;

const draw = plot(canvas,(ctx,w,h)=>{
  if (!cis.length) return;
  const dx = (w-left-right)/ciWindow, dy = (h-90)/16;
  for (const [index,rounds] of [cis,ace].entries()) {
    const top = index*(8*dy+44);
    const color = index===0 ? lilac : mint;
    label(ctx,index===0 ? 'CIS · 8 / 8' : 'ACE · '+n.value+' / 8',left,top+8,'left',color);
    label(ctx,(start/ciRate*1000).toFixed(0)+'–'+((start+ciWindow)/ciRate*1000).toFixed(0)+' ms',w-right,top+8,'right');
    for(let ch=0; ch<8; ch++){
      const y = top+20+(7-ch)*dy;
      label(ctx,'E'+(ch+1),0,y+dy/2,'left');
      ctx.fillStyle='#ffffff0b';
      ctx.fillRect(left,y,w-left-right,dy-1);
    }
    rounds.forEach(({events},i)=>{
      for(const event of events) {
        const x = left+dx*i, y = top+20+(7-event.ch)*dy;
        ctx.fillStyle = color;
        if (!event.amplitude) {
          ctx.fillRect(x+dx*.35,y+dy*.5,Math.max(1,dx*.3),1);
        } else {
          ctx.globalAlpha = .12+.88*event.amplitude;
          ctx.fillRect(x,y,dx*.85,dy-1);
          ctx.globalAlpha = 1;
        }
      }
    });
    const cursor = left + (frame.valueAsNumber-start-.5)*dx;
    line(ctx,cursor,top+16,cursor,top+8*dy+24,gold);
    ctx.fillStyle=gold;
    ctx.fillRect(cursor-2,top+16,4,3);
  }
});

function update() {
  if (!data) return;
  const i = frame.valueAsNumber-1;
  start = Math.floor(i/ciWindow)*ciWindow;
  const offset = start + (speech() ? ciWindow : 0);
  const key = offset+'/'+n.value;
  if (key!==cached){
    const window = Array.from({length:ciWindow},(_,j) =>
      data.subarray((offset+j)*ciChannels,(offset+j+1)*ciChannels));
    cis = window.map(v=>ciRound(v,8));
    ace = window.map(v=>ciRound(v,n.valueAsNumber));
    cached = key;
  }
  document.getElementById('event-count')!.textContent = String(n.valueAsNumber*ciWindow);
  document.getElementById('n-val')!.textContent = n.value+' / 8';
  document.getElementById('frame-val')!.textContent = frame.value+' / '+frame.max;
  previous.disabled = i===0;
  next.disabled = frame.value===frame.max;
  const selected = ace[i-start];
  document.getElementById('ranked')!.textContent = selected.selected.map(ch=>'E'+(ch+1)).join('、');
  if(table.open){
    const index = (offset+i-start)*ciChannels;
    const full = cis[i-start];
    rows.forEach((row,ch)=>{
      const order=selected.events.findIndex(event=>event.ch===ch);
      row.classList.toggle('active',order>=0);
      row.cells[1].textContent=data[index+ch].toPrecision(4);
      row.cells[2].textContent=String(full.selected.indexOf(ch)+1);
      row.cells[3].textContent=full.events[ch].amplitude.toFixed(4);
      row.cells[4].textContent=order<0?'—':String(order+1);
    });
  }
  sequence.replaceChildren();
  for(const round of [cis[i-start],selected]){
    const name = document.createElement('b');
    name.textContent = round===selected ? 'ACE' : 'CIS';
    sequence.append(name);
    for(const {ch,startUs,amplitude} of round.events) {
      const cell = document.createElement('span');
      if (round===selected) cell.className = 'chosen';
      cell.textContent = 'E'+(ch+1)+(amplitude ? '' : '·');
      const time = document.createElement('small');
      time.textContent=String(startUs);
      cell.append(time);
      cell.title='相对幅度 '+amplitude.toFixed(3);
      sequence.append(cell);
    }
  }
  draw();
}

function seek(round: number) {
  audio.pause();
  frame.valueAsNumber = round;
  if (speech()) audio.currentTime=(frame.valueAsNumber-1)/ciRate;
  update();
}
function changeInput(){
  audio.hidden = !speech();
  document.getElementById('source-note')!.textContent = speech()
    ? '请先调低音量。播放的是输入语音，暂停后可以逐轮查看。'
    : '330、1,100、2,800 Hz 三个分量共同调幅。与词条代码使用相同的 96 轮数据。';
  frame.max=speech() ? '4800' : '96';
  seek(speech() ? 801 : 48);
}
function sync(){
  if(!speech()) return;
  // Keep an exact single-round seek from rounding down due to floating point error.
  const round = Math.min(4800,1+Math.floor(audio.currentTime*ciRate+1e-6));
  if(frame.valueAsNumber!==round) {
    frame.valueAsNumber=round;
    update();
  }
}
function follow(){
  sync();
  if(!audio.paused) animation=requestAnimationFrame(follow);
}
audio.onplay = () => { cancelAnimationFrame(animation); follow(); };
audio.onpause = () => { cancelAnimationFrame(animation); sync(); };
audio.onseeked = () => { if(audio.seekable.length && audio.seekable.end(0)>0) sync(); };
audio.onended = sync;
table.ontoggle = () => { if(table.open){ audio.pause(); update(); } };
document.addEventListener('visibilitychange',()=>{if(document.hidden) audio.pause();});
n.oninput=update;
frame.oninput=()=>seek(frame.valueAsNumber);
previous.onclick=()=>seek(frame.valueAsNumber-1);
next.onclick=()=>seek(frame.valueAsNumber+1);
input.onchange=changeInput;
document.querySelector<HTMLButtonElement>('.reset')!.onclick=()=>{
  input.value='speech';
  n.value=n.defaultValue;
  changeInput();
};
canvas.onclick=event=>{
  const x = (event.offsetX-left)/(canvas.clientWidth-left-right);
  seek(start+1+Math.min(ciWindow-1,Math.max(0,Math.floor(x*ciWindow))));
};

async function load() {
  try {
    const res=await fetch(canvas.dataset.source!);
    if(!res.ok) throw new Error('No data');
    const values = new Float32Array(await res.arrayBuffer());
    if(values.length!==(4800+ciWindow)*ciChannels) throw new Error('Incomplete data');
    data = values;
    status.textContent='点击图中任意一列，可查看该轮的发放顺序。';
    changeInput();
  } catch {
    status.textContent='未能读取教学包络，请刷新页面重试，或阅读下方词条中的电极刺激图。';
  }
}
void load();
