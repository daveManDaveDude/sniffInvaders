// Foreground, single-player Gamepad API adapter. Load before the game script.
// Bits 0..15 use standard button positions. Bits 16..23 are the two sticks.
// No controller names, persistent IDs, Bluetooth or network access.
class GamepadInput {
  static CROSS=1; static CIRCLE=2; static SQUARE=4; static TRIANGLE=8;
  static L1=16; static R1=32; static L2=64; static R2=128;
  static CREATE=256; static OPTIONS=512;
  static UP=4096; static DOWN=8192; static LEFT=16384; static RIGHT=32768;
  static DPAD=61440;

  static directions(bits, verticalStick=true) {
    return (bits & this.DPAD) || ((bits>>4) & (verticalStick ? this.DPAD : this.LEFT|this.RIGHT));
  }
  static rightStick(bits) { return (bits>>8)&this.DPAD; }
  static cardinal(directions) {
    const y=directions & (this.UP|this.DOWN);
    if(y===this.UP || y===this.DOWN) return y;
    const x=directions & (this.LEFT|this.RIGHT);
    return x===(this.LEFT|this.RIGHT)?0:x;
  }
  static read(pad, previous) {
    let bits=0;
    for(let i=0;i<16;i++) {
      if(i===10 || i===11) continue;
      const b=pad.buttons[i];
      const threshold=(previous&(1<<i)) ? .32 : .50;
      if(b?.pressed || ((i===6 || i===7) && b?.value>=threshold)) bits|=1<<i;
    }
    for(let i=0;i<4;i++) {
      const value=pad.axes[i];
      const negative=(i%2 ? this.UP : this.LEFT) << (i<2?4:8);
      const bit=value<0 ? negative : negative<<1;
      if(Math.abs(value)>=((previous&bit) ? .32 : .50)) bits|=bit;
    }
    return bits;
  }

  constructor(changed, lost) {
    this.changed=changed;
    this.lost=lost;
    this.pads=new Map();
    this.owner=null;
    this.blocked=false;
    this.blur=()=>this.reset();
    this.visibility=()=>{if(document.hidden) this.reset();};
    this.disconnect=e=>this.remove(e.gamepad.index);
    window.addEventListener('gamepaddisconnected',this.disconnect);
    window.addEventListener('blur',this.blur);
    document.addEventListener('visibilitychange',this.visibility);
  }
  destroy() {
    window.removeEventListener('gamepaddisconnected',this.disconnect);
    window.removeEventListener('blur',this.blur);
    document.removeEventListener('visibilitychange',this.visibility);
    this.reset();
  }
  reset() {
    this.owner=null;
    this.pads.clear();
    this.blocked=true;
  }
  remove(index) {
    this.pads.delete(index);
    if(index===this.owner) {
      this.owner=null;
      this.blocked=true;
      this.lost();
    }
  }
  // Poll once per frame. Sparse lists and a pad in any slot are normal.
  // Opening a background tab or losing a connection cannot start a game.
  poll() {
    if(document.hidden || !document.hasFocus()) {
      this.reset();
      return null;
    }
    let list;
    try { list=navigator.getGamepads?.() || []; }
    catch { list=[]; }
    const valid=p=>p && p.connected!==false && p.mapping==='standard';
    for(const index of this.pads.keys()) if(!valid(list[index])) this.remove(index);
    let owner=this.owner===null?null:list[this.owner];
    const locked=owner && this.pads.get(owner.index)!==0;
    let candidate=null, idle=null, held=0;
    const before=this.pads.get(this.owner)||0;
    for(const p of list) {
      if(!valid(p)) continue;
      if(!idle) idle=p;
      const old=this.pads.get(p.index)||0;
      const next=GamepadInput.read(p,old);
      this.pads.set(p.index,next);
      held|=next;
      if((next&~old) && (!candidate || p===owner)) candidate=p;
    }
    if(this.blocked) {
      if(!held) this.blocked=false;
      return null;
    }
    if(!locked && candidate) {
      owner=candidate;
      this.owner=owner.index;
    }
    if(!owner) return idle;
    const now=this.pads.get(this.owner);
    if(now!==before) this.changed(before,now,owner);
    return owner;
  }
}
