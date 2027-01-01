/* Local PCM playback, test signals and microphone capture. */
'use strict';
const AudioEngine = (() => {
  const rate = 48000;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  async function decode(bytes, name, kind) {
    const buffer = await new Offline(2, 1, rate).decodeAudioData(bytes);
    if (!buffer.length) throw new Error('音频为空');
    const l = buffer.getChannelData(0), r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l;
    return { name, kind, l, r, rate: buffer.sampleRate, buffer, duration: buffer.duration };
  }

  function testClip(kind) {
    const names = { sweep:'对数扫频', sine:'1 kHz 纯音', noise:'粉红噪声', harmonics:'谐波滑音', duffing:'杜芬振子' };
    const duration = kind === 'sweep' ? 12 : 8;
    if(kind==='harmonics'||kind==='duffing'){
      const l=LabDSP.experiment(kind,rate);
      return {name:names[kind],kind,l,r:l,rate,duration};
    }
    const l = new Float32Array(duration * rate);
    const r = kind === 'noise' ? new Float32Array(l.length) : l;
    let seed = 210;
    function pink() {
      let a = 0, b = 0, c = 0;
      return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const x = seed / 2147483648 - 1;
        a = 0.99765 * a + x * 0.099046;
        b = 0.963 * b + x * 0.2965164;
        c = 0.57 * c + x * 1.0526913;
        return 0.053 * (a + b + c + 0.1848 * x);
      };
    }
    const noiseL = pink(), noiseR = pink(), k = Math.log(16000 / 40) / duration;
    for (let i = 0; i < l.length; i++) {
      const t = i / rate, ramp = Math.min(1, t * 100, (duration - t) * 100);
      if (kind === 'noise') {
        l[i] = ramp * noiseL();
        r[i] = ramp * noiseR();
      } else {
        const cycles = kind === 'sweep' ? 40 * Math.expm1(k * t) / k : 1000 * t;
        l[i] = Math.sin(2 * Math.PI * cycles) * 0.2 * ramp;
      }
    }
    return { name: names[kind], kind, l, r, duration, rate };
  }

  const worklet = `
  class Capture extends AudioWorkletProcessor {
    constructor() { super(); this.buf = new Float32Array(1024); this.offset = 0; }
    process(inputs) {
      const mono = inputs[0][0];
      if (mono) {
        for(let i=0; i<mono.length; i++) {
          this.buf[this.offset++] = mono[i];
          if (this.offset === this.buf.length) {
            this.port.postMessage(this.buf, [this.buf.buffer]);
            this.buf = new Float32Array(1024);
            this.offset = 0;
          }
        }
      }
      return true;
    }
  }
  registerProcessor('sg-capture', Capture);`;

  class Engine {
    constructor() {
      this.volume = 0.45;
      this.muted = true;
      this.playing = false;
      this.loop = true;
      this.offset = 0;
      this.request = 0;
      this.clips = new Map();
    }
    async init(initialClip) {
      const bytes = window.auroraMp3 ?
        Uint8Array.from(atob(window.auroraMp3), c => c.charCodeAt(0)) :
        new Uint8Array(await (await fetch('./assets/aurora.mp3')).arrayBuffer());
      window.auroraMp3 = null;
      const clip = await decode(bytes.buffer, 'Aurora Drift', 'demo');
      this.clips.set('demo', clip);
      if (!this.src && !this.request) {
        if(initialClip)this.demo(initialClip,5.7);
        else this.select(clip, 9);
      }
    }
    async importFile(file) {
      const ticket = ++this.request;
      const clip = await decode(await file.arrayBuffer(), file.name, 'file');
      if (ticket !== this.request) return;
      this.clips.set('file', clip);
      this.select(clip);
    }
    demo(kind,start=0) {
      if (!this.clips.has(kind)) {
        if (kind === 'demo' || kind === 'file') return;
        this.clips.set(kind, testClip(kind));
      }
      this.select(this.clips.get(kind),start);
    }
    clock() {
      // The silent preview works without autoplay permission.
      return this.node ? this.ctx.currentTime : performance.now() / 1000;
    }
    time() {
      if (!this.src) return 0;
      if (this.src.live) return this.src.end / this.src.rate;
      const t = this.offset + (this.playing ? this.clock() - this.started : 0);
      if (this.playing && !this.loop && t >= this.src.duration) {
        this.offset = this.src.duration;
        this.playing = false;
        this.disconnect();
        this.onstate?.();
        return this.offset;
      }
      return Math.max(0, t);
    }
    position() {
      const t = this.time();
      if (!this.playing && t === this.src?.duration) return t;
      return this.src && !this.src.live && this.loop ? t % this.src.duration : t;
    }
    context() {
      if (!this.ctx) {
        try { this.ctx = new Ctx({ sampleRate: rate }); }
        catch { this.ctx = new Ctx(); }
        this.gain = this.ctx.createGain();
        this.gain.gain.value = this.muted ? 0 : this.volume;
        this.gain.connect(this.ctx.destination);
      }
      return this.ctx;
    }
    async unlock() {
      const context = this.context();
      if (context.state !== 'running') await context.resume();
    }
    disconnect() {
      if (this.node) {
        this.node.stop();
        this.node.disconnect();
        this.node = null;
      }
    }
    listen() {
      if (!this.playing || this.src.live || this.node || this.ctx?.state !== 'running') return;
      const t = this.time(), clip = this.src;
      if (!this.playing) return;
      if (!clip.buffer) {
        clip.buffer = this.ctx.createBuffer(clip.l === clip.r ? 1 : 2, clip.l.length, clip.rate);
        clip.buffer.copyToChannel(clip.l, 0);
        if (clip.l !== clip.r) clip.buffer.copyToChannel(clip.r, 1);
      }
      this.node = this.ctx.createBufferSource();
      this.node.buffer = clip.buffer;
      this.node.loop = this.loop;
      this.node.connect(this.gain);
      this.offset = t;
      this.started = this.ctx.currentTime;
      this.node.start(this.started, t % clip.duration);
    }
    async setVolume(v) {
      this.muted = !v;
      if (v > 0) this.volume = v;
      this.onstate?.();
      await this.unlock();
      this.gain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.012);
      this.listen();
    }
    select(clip, start = 0) {
      this.request++;
      this.beforeSource?.();
      this.stopInput();
      this.disconnect();
      this.src = clip;
      clip.wrap = this.loop;
      this.offset = Math.min(start, clip.duration * 0.8);
      this.started = this.clock();
      this.playing = true;
      if (!this.muted) this.listen();
      this.onsource?.();
      this.onstate?.();
    }
    seek(t) {
      if (!this.src || this.src.live) return;
      this.disconnect();
      this.offset = DSP.clamp(t, 0, this.src.duration);
      this.started = this.clock();
      if (this.offset === this.src.duration) this.playing = false;
      if (!this.muted) this.listen();
      this.onstate?.();
    }
    toggleLoop() {
      const t = this.position();
      this.loop = this.src.wrap = !this.loop;
      this.seek(t);
      this.onloop?.();
    }
    async toggle() {
      if (!this.src) return;
      if (this.playing) {
        this.offset = this.time();
        this.playing = false;
        this.disconnect();
        this.stopInput();
      } else if (this.src.live) {
        return this.microphone();
      } else {
        // Looping keeps a continuous sample clock for the displayed history.
        if (!this.loop && this.offset >= this.src.duration) this.offset = 0;
        this.started = this.clock();
        this.playing = true;
        if (!this.muted) { await this.unlock(); this.listen(); }
      }
      this.onstate?.();
    }
    stopInput() {
      if (!this.input) return;
      this.input.source.disconnect();
      this.input.tap.disconnect();
      this.input.quiet.disconnect();
      if (this.input.tap.port) this.input.tap.port.close();
      else this.input.tap.onaudioprocess = null;
      this.input.stream.getTracks().forEach(track => track.stop());
      this.input = null;
    }
    async microphone() {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('请在 localhost 或 HTTPS 下打开并允许麦克风访问');
      const request = ++this.request;
      const ctx = this.context();
      await this.unlock();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:1 }
      });
      if (request !== this.request) { stream.getTracks().forEach(t => t.stop()); return; }
      try {
        const src = ctx.createMediaStreamSource(stream);
        const l = new Float32Array(ctx.sampleRate * 16);
        const capture = { l, r:l, rate:ctx.sampleRate, live:true, end:0, name:'麦克风', kind:'mic' };
        const receive = samples => {
          if (this.src !== capture) return;
          const start = capture.end % l.length;
          const n = Math.min(samples.length, l.length - start);
          l.set(samples.subarray(0, n), start);
          if (n < samples.length) l.set(samples.subarray(n));
          capture.end += samples.length;
        };
        let tap;
        if (ctx.audioWorklet) {
          const url = URL.createObjectURL(new Blob([worklet], {type:'application/javascript'}));
          try {
            if (!this.registered) {
              await ctx.audioWorklet.addModule(url);
              this.registered = true;
            }
            tap = new AudioWorkletNode(ctx, 'sg-capture', {channelCount:1, channelCountMode:'explicit'});
            tap.port.onmessage = event => receive(event.data);
          } catch { /* Older engines or local file policies can restrict worklet loading. */ }
          finally { URL.revokeObjectURL(url); }
        }
        if (request !== this.request) { stream.getTracks().forEach(t => t.stop()); return; }
        if (!tap) {
          tap = ctx.createScriptProcessor(1024, 1, 1);
          tap.onaudioprocess = event => receive(event.inputBuffer.getChannelData(0));
        }
        const quiet = ctx.createGain();
        quiet.gain.value = 0;
        this.stopInput();
        this.disconnect();
        this.src = capture;
        this.input = { stream, source:src, tap, quiet };
        src.connect(tap).connect(quiet).connect(ctx.destination);
        stream.getAudioTracks()[0].onended = () => {
          if (this.src === capture && this.playing) this.toggle();
        };
        this.playing = true;
        this.onsource?.();
        this.onstate?.();
      } catch (error) {
        stream.getTracks().forEach(t => t.stop());
        throw error;
      }
    }
  }
  return Engine;
})();
