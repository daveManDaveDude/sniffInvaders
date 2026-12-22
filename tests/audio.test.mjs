import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ArcadeAudio, CUES} from '../site/dist/client/audio.js';
import {Game} from '../site/dist/client/game.js';

function clip(name,retro) {
  const data=fs.readFileSync('site/dist/client/assets/'+(retro?'retro/':'')+name+'.wav');
  const rate=data.readUInt32LE(24), channels=data.readUInt16LE(22);
  const left=[],right=[];
  for(let i=44;i<data.length;i+=channels*2) {
    left.push(data.readInt16LE(i)/32768);
    if(channels===2)right.push(data.readInt16LE(i+2)/32768);
  }
  return {data,rate,channels,left,right};
}
test('all sound files contain uncompressed, audible PCM with headroom',()=>{
  assert.equal(CUES.length,16);
  for(const retro of [false,true]) for(const name of CUES) {
    const {data,rate,channels,left,right}=clip(name,retro);
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.readUInt32LE(40)+44,data.length);
    assert.equal(data.readUInt16LE(20),1);
    assert.equal(data.readUInt16LE(34),16);
    assert.equal(rate,retro?24000:48000);
    assert.equal(channels,retro?1:2);
    if(!retro) assert.ok(left.some((v,i)=>Math.abs(v-right[i])>.001),name+' has stereo detail');
    assert.ok(data.length<1000000,'SoundPool sample too large');
    for(const samples of retro?[left]:[left,right]) {
      assert.ok(samples.some(v=>Math.abs(v)>.06),name+' is audible');
      assert.ok(samples.every(v=>Math.abs(v)<.94),name+' has headroom');
      assert.equal(samples.at(-1),0);
    }
  }
});
test('four pitched impacts on each bank, one per march step at increasing tempo',()=>{
  for(const retro of [false,true]) {
    let previous=Infinity;
    for(let i=0;i<4;i++) {
      const {left,rate}=clip('step'+i,retro);
      // Estimate the fundamental in the body of the note, after the initial strike.
      let peak=0, frequency=0;
      for(let hz=58;hz<165;hz++) {
        let sine=0,cosine=0;
        for(let s=Math.floor(rate*.021);s<rate*.107;s++) {
          const angle=2*Math.PI*hz*s/rate;
          sine+=Math.sin(angle)*left[s];
          cosine+=Math.cos(angle)*left[s];
        }
        const amplitude=Math.hypot(sine,cosine);
        if(amplitude>peak){peak=amplitude;frequency=hz;}
      }
      assert.ok(frequency>60 && frequency<previous-5);
      previous=frequency;
    }
  }
  const notes=[];
  const g=new Game((name,x)=>{if(name==='step') notes.push([g.frame,x]);});
  g.start();
  while(notes.length<4)g.tick(0,false);
  g.enemy=g.enemy.slice(0,3);
  while(notes.length<8)g.tick(0,false);
  assert.deepEqual(notes.map(n=>n[1]),[0,1,2,3,0,1,2,3]);
  assert.ok(notes[7][0]-notes[6][0]<notes[1][0]-notes[0][0]);
});
test('browser cancels ringing and pending sounds when switching, pausing or muting',async t=>{
  const started=[],stopped=[];
  class Context {
    currentTime=0;
    async decodeAudioData(url) {return url;}
    createBufferSource() {
      return {start(){started.push(this.buffer);},stop(){stopped.push(this.buffer);},connect(){}};
    }
    createGain() {
      return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){}};
    }
  }
  globalThis.window=globalThis;
  globalThis.AudioContext=Context;
  t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:async()=>url}));
  t.after(()=>{delete globalThis.window;delete globalThis.AudioContext;});
  const audio=new ArcadeAudio(false,true);
  audio.unlock();
  await audio.play('start');
  const stale=audio.play('step1');
  audio.setMode(true);
  await stale;
  await audio.play('step2');
  audio.setEnabled(false);
  await audio.play('fire');
  audio.setEnabled(true);
  await audio.play('fire');
  audio.stop();
  assert.deepEqual(started,['assets/start.wav','assets/retro/step2.wav','assets/retro/fire.wav']);
  assert.deepEqual(stopped,started);
});
