// Original, deterministic synthesis. No sound recordings or samples are used as input.
const fs = require('node:fs');
const path = require('node:path');
const assets = path.resolve(__dirname, '../site/dist/client/assets');
const tau = Math.PI * 2;
const {sin, exp, tanh, min, max, abs, floor} = Math;

function wav(samples, rate, channels) {
  const file = Buffer.alloc(44 + samples.length * 2);
  file.write('RIFF', 0);
  file.writeUInt32LE(file.length - 8, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(channels, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * channels * 2, 28);
  file.writeUInt16LE(channels * 2, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s,i) => file.writeInt16LE(Math.round(max(-1,min(1,s))*32767),44+i*2));
  return file;
}

// A band of stepped noise for vintage bursts, full-rate noise for air and debris.
function noiseSource(rate, clock, cutoff) {
  let seed=2039, x=0, y=0, phase=1;
  const alpha = 1-exp(-tau*cutoff/rate);
  return () => {
    if(phase>=1) {
      phase--;
      seed=seed*16807%2147483647;
      x=seed/1073741824-1;
    }
    phase+=clock/rate;
    y+=alpha*(x-y);
    return y;
  };
}

function synth(retro) {
  const channels=retro?1:2, rate=retro?24000:48000;
  const dir=retro?path.join(assets,'retro'):assets;
  fs.mkdirSync(dir,{recursive:true});
  const bank = new Map();
  function render(name,duration,voice,space=.16) {
    const samples = new Float32Array(Math.round(rate*duration)*channels);
    const count=samples.length/channels;
    const fizz=noiseSource(rate,retro?7600:rate,retro?4100:9000);
    const grit=noiseSource(rate,retro?1730:rate,retro?1050:690);
    // Short asymmetrical reflections leave the fundamental in the middle.
    const taps = [[.017,1,.27],[.024,0,.35],[.043,1,.32],[.071,0,.21],[.099,1,.19],[.132,0,.11]]
      .map(([time,ch,level])=>[Math.round(time*rate)*2,ch,level*space]);
    let previous=0, filtered=0;
    for(let i=0;i<count;i++) {
      const t=i/rate;
      const value=voice(t,fizz(),grit());
      const dry=tanh(value) * min(1,t/.0012,(count-1-i)/(.012*rate));
      if(retro) {
        // Round the pulse edges like the limited bandwidth of a small cabinet speaker.
        filtered+=.54*(dry-filtered);
        samples[i]=.69*filtered+.07*previous;
        previous=filtered;
      } else {
        const j=i*2;
        samples[j]=samples[j+1]=dry*.73;
        for(const [delay,ch,gain] of taps) {
          if (j>=delay) samples[j+ch]+=samples[j-delay+1-ch]*gain;
        }
      }
    }
    for(let i=0;i<count;i++) {
      const tail=min(1,(count-1-i)/(.009*rate));
      for(let ch=0;ch<channels;ch++) samples[i*channels+ch]*=tail;
    }
    bank.set(name,samples);
    fs.writeFileSync(path.join(dir,name+'.wav'),wav(samples,rate,channels));
  }
  const pulse = phase => tanh(4.8*sin(phase));
  const triangle = phase => Math.asin(sin(phase))*2/Math.PI;
  // One distinct pitched impact per fleet step. The simulation sets the tempo.
  [142,126,111,96].forEach((note,i)=>{
    render('step'+i,retro?.134:.235,(t,air,grit)=>{
      if(retro) {
        const phase=tau*(note*t+.265*(1-exp(-t*110)));
        const tone=.52*pulse(phase)+.30*sin(phase)+.24*sin(phase*2-.35);
        const gate=(1-exp(-t*840))*exp(-t*10)*min(1,max(0,(.119-t)/.031));
        return .88*tone*gate+.22*grit*exp(-t*145);
      }
      const p=tau*(note*.76*t+.84*(1-exp(-t*112)));
      const body=(.72*sin(p)+.44*sin(2*p+.16)+.21*sin(3.01*p))*exp(-t*21);
      const bass=.41*sin(p*.51)*exp(-t*19);
      const strike=(.27*grit+.14*air+.22*sin(4.17*p))*exp(-t*110);
      return body+bass+strike;
    },.13);
  });

  // Integral of an exponential pitch sweep in radians.
  const sweep=(t,f0,f1,dur)=>{
    const k=Math.log(f1/f0)/dur;
    return tau*f0*Math.expm1(k*t)/k;
  };
  render('fire',retro?.24:.34,(t,air)=>{
    const whistle=sweep(t,retro?1610:2060,170,.19);
    if(retro) return (.23*pulse(whistle+.9*sin(t*188))+.13*triangle(whistle*.51)+.12*air)*exp(-t*11);
    return (.39*sin(whistle+1.15*sin(whistle*2.03))+.18*sin(whistle*.51))*exp(-t*15)
      +.46*sin(sweep(t,386,75,.071))*exp(-t*42)+.26*air*exp(-t*99);
  },.31);
  render('hit',retro?.215:.38,(t,air,grit)=>{
    const p=sweep(t,320,62,.125);
    if(retro) return (.73*grit+.46*air+.19*pulse(p))*exp(-t*16);
    return (.58*air+.44*grit)*exp(-t*27)+.65*sin(p)*exp(-t*18)
      +.19*sin(p*3.15+3*grit)*exp(-t*14);
  },.30);
  render('chip',retro?.115:.21,(t,air,grit)=>{
    const p=sweep(t,1190,410,.083);
    return retro ? (.37*air+.32*grit+.13*triangle(p))*exp(-t*30) :
      (.36*air+.21*sin(p)) * exp(-t*44) + .12*sin(p*1.54)*exp(-t*21);
  },.26);
  render('drop',retro?.16:.22,t=>{
    const p=sweep(t,535,135,.155);
    return retro ? .15*triangle(p)*exp(-t*14) : .18*sin(p+sin(p*1.53))*exp(-t*15);
  });
  render('death',retro?.91:1.26,(t,air,grit)=>{
    const p=sweep(t,149,37,.56);
    if(retro) return (.83*grit+.6*air+.18*pulse(p))*(.76+.22*sin(103*t))*exp(-t*4);
    const crackle=(.55+.45*sin(34*t)**2)*(.65*grit+.55*air);
    return (.74*sin(p+.57*grit)+.29*sin(p*1.96))*exp(-t*5.5) +
      crackle*exp(-t*4.2) + .28*air*exp(-abs(t-.122)*46);
  },.42);
  render('fly',retro?1.22:1.46,t=>{
    const p=tau*462*t+18*sin(t*tau*7.6);
    const env=min(1,t/.053)*exp(-t*1.45);
    return (retro?.185*pulse(p):.26*sin(p+.87*sin(p*2))+.08*sin(.5*p))*env;
  },.38);
  function chime(name,notes,step) {
    render(name,(notes.length-1)*step+(retro?step+.036:.39),t=>{
      let v=0;
      for(let i=0;i<notes.length;i++) {
        const u=t-i*step;
        if(u<0) break;
        const p=tau*notes[i]*u;
        if(retro) {
          if(u>=step) continue;
          v+=(.18*pulse(p)+.10*triangle(.5*p))*min(1,u/.002,(step-u)/.009)*exp(-u*7);
        } else {
          v+=(.29*sin(p+.67*exp(-u*19)*sin(p*2.03))+.13*sin(.5*p)+.06*sin(3.01*p))
            *min(1,u/.004)*exp(-u*13);
        }
      }
      return v;
    },.36);
  }
  chime('start',[330,495,660,990],.066);
  chime('clear',[392,523,659,784,1046],.11);
  chime('bonus',[880,1174,1760,1174,1760],.055);
  chime('over',[247,220,196,165,123],.17);
  chime('life',[660,988,1320],.086);
  chime('switch',[740,990],.046);

  // A short listening check using the actual PCM that both players receive.
  if(process.argv.includes('--preview')) {
    const mix=new Float32Array(rate*channels*7);
    function add(name,t) {
      const at=Math.round(t*rate)*channels;
      bank.get(name).forEach((s,i)=>{ if(i+at<mix.length) mix[i+at]+=s*.85; });
    }
    let t=.14;
    for(const interval of [.45,.35,.23,.14,.09]) {
      for(let i=0;i<4;i++) { add('step'+i,t); t+=interval; }
    }
    add('fire',1.97); add('hit',2.31); add('fire',2.84); add('chip',2.94);
    add('drop',3.53); add('fire',3.84); add('hit',4.1); add('death',5.36);
    const folder=path.resolve(__dirname,'../previews');
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,retro?'Retro.wav':'Modern.wav'),wav(mix,rate,channels));
  }
}
synth(false);
synth(true);
