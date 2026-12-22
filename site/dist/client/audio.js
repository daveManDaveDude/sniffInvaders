// The display switch also switches instruments. Each bank has the same cue names.
export const CUES = 'start clear bonus over life switch fire chip hit drop death fly step0 step1 step2 step3'.split(' ');
const file = (name, pixel) => 'assets/' + (pixel ? 'retro/' : '') + name + '.wav';

export class ArcadeAudio {
  constructor(pixel, enabled) {
    this.pixel = pixel;
    this.enabled = enabled;
    this.voices = new Set();
    this.clips = new Map();
    this.revision = 0;
    // Fetch before the first gesture. Decode only when the browser permits audio.
    this.files = [pixel,!pixel].flatMap(mode=>CUES.map(name=>{
      const url = file(name,mode);
      const data = fetch(url).then(r=>r.ok ? r.arrayBuffer() : null).catch(()=>null);
      return {url,data};
    }));
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext({latencyHint:'interactive'});
      for (const {url,data} of this.files) {
        this.clips.set(url,data.then(bytes=>bytes && ctx.decodeAudioData(bytes)).catch(()=>null));
      }
      this.files = [];
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(()=>{});
  }
  stop() {
    this.revision++;
    for(const {source,gain} of this.voices) {
      const end = this.ctx.currentTime + .008;
      gain.gain.setValueAtTime(gain.gain.value,this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0,end);
      source.stop(end);
    }
    this.voices.clear();
  }
  setMode(pixel) {
    if (this.pixel === pixel) return;
    this.stop();
    this.pixel = pixel;
  }
  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.stop();
    else this.unlock();
  }
  async play(name, x=640) {
    const {ctx,enabled,revision,pixel} = this;
    if (!ctx || !enabled) return;
    const now = performance.now();
    const clip = await this.clips.get(file(name,pixel));
    // Don't replay old notes when a slow download finishes or the player has paused.
    if (!clip || this.revision!==revision || performance.now()-now > (name==='start'?400:120)) return;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    const gain = ctx.createGain();
    gain.gain.value = .76;
    if (!pixel && x!==640 && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner();
      position.pan.value = .43*(x-640)/640;
      source.connect(position).connect(gain);
    } else source.connect(gain);
    gain.connect(ctx.destination);
    const voice = {source,gain};
    this.voices.add(voice);
    source.onended = ()=>this.voices.delete(voice);
    source.start();
  }
}
