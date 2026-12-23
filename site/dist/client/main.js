import { Game, points } from './game.js';
import { Renderer, ready, portrait } from './renderer.js';
import { ArcadeAudio } from './audio.js';
import { Scores } from './scores.js';

const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('sniffInvaders.' + key)) ?? fallback; }
  catch { return fallback; }
};
const save = (key,value) => {
  try { localStorage.setItem('sniffInvaders.' + key, JSON.stringify(value)); } catch {}
};
let best = Number(read('best',0)) || 0;
let pixel = !!read('pixel',false);
let sound = !!read('sound',true);
const audio = new ArcadeAudio(pixel,sound);
const unlock = () => audio.unlock();
function effect(name,x,y,type,value) {
  if (name === 'step') audio.play('step'+x);
  else audio.play(name,x);
  renderer.fx(name,x,y,type,value);
}
const game = new Game(effect);
const renderer = new Renderer(canvas,game);
let record = best, modal = null, movingTo = null, tap = false, padFire = false, padDir = 0;
let nudge = 0, nudgeFrames = 0;
let lastLives = -1, lastScore = -1, lastState = '';
const held = new Set();
const pointers = new Map();
const format = (n, digits=6) => String(n).padStart(digits,'0');
const board = new Scores(read,save,()=>best,()=>audio.play('bonus'));
function openScores() {
  if (!modal && game.state!=='ready') show('paused');
  board.show();
}

function ui() {
  if (game.score !== lastScore) {
    lastScore = game.score;
    if (game.score > best) {
      best = game.score;
      save('best', best);
    }
    $('score').textContent = format(game.score);
    board.header();
  }
  const wave = format(game.wave,2);
  if ($('wave').textContent !== wave) $('wave').textContent=wave;
  if (lastLives !== game.lives) {
    lastLives = game.lives;
    const small = portrait(4,pixel,112).toDataURL();
    $('lives').replaceChildren(...Array.from({length:game.lives},()=>{
      const ship=document.createElement('i');
      ship.style.backgroundImage='url('+small+')';
      return ship;
    }));
    $('lives').setAttribute('aria-label',game.lives+' lives');
  }
  if (lastState !== game.state) {
    lastState=game.state;
    $('launch').hidden = game.state !== 'ready';
    $('pause').hidden = game.state === 'ready' || game.state === 'over';
    $('message').hidden = game.state !== 'clear';
    if (!$('message').hidden) $('message').textContent = 'Wave '+wave+' cleared';
    if (game.state === 'over') {
      show('over');
      board.finish(game.score);
    }
  }
}
function graphics(enable) {
  pixel=enable;
  audio.setMode(pixel);
  document.body.classList.toggle('pixel', pixel);
  $('modern').setAttribute('aria-pressed', !pixel);
  $('retro').setAttribute('aria-pressed', pixel);
  lastLives = -1;
  $('roster').replaceChildren(...[0,1,2,3,5].map(i=>{
    const item=document.createElement('div');
    item.append(portrait(i,pixel), document.createTextNode(points[i]));
    return item;
  }));
  save('pixel', pixel);
  ui();
}
function toggleSound(change = true) {
  if(change) sound=!sound;
  $('sound').classList.toggle('active', !sound);
  const label=sound?'Mute sound':'Enable sound';
  $('sound').setAttribute('aria-label',label);
  $('sound').title=label+' (M)';
  save('sound',sound);
  if(change) {
    audio.setEnabled(sound);
    if(sound) audio.play('switch');
  }
}
function clearInput() {
  held.clear();pointers.clear();movingTo=null;padDir=nudgeFrames=0;tap=padFire=false;
}
function hide() {
  clearInput();
  $('shade').hidden=true;
  for (const el of document.querySelectorAll('header,footer,#pause,#launch')) el.inert=false;
  modal=null;
  document.activeElement?.blur();
}
function show(kind) {
  if(kind!=='over') audio.stop();
  clearInput();
  modal=kind;
  $('heading').textContent=({guide:'How to play',paused:'Paused',over:'Game over'})[kind];
  $('guide').hidden=kind!=='guide';
  $('again').hidden=kind!=='paused';
  $('showScores').hidden=kind==='guide';
  $('home').hidden=kind==='guide';
  $('results').hidden=kind!=='over';
  $('results').textContent=(game.score>record?'New personal best!\n':'')+format(game.score)+'  ·  Wave '+format(game.wave,2);
  $('confirm').textContent=({guide:'Got it',paused:'Resume',over:'Play again'})[kind];
  $('shade').hidden=false;
  for (const el of document.querySelectorAll('header,footer,#pause,#launch')) el.inert=true;
  $('confirm').focus({preventScroll:true});
}
function start() {
  audio.stop();
  hide();
  record = best;
  renderer.flush();
  game.start();
  ui();
}
function home() { audio.stop();hide();renderer.flush();game.reset();ui(); }
function pause() {
  if (modal === 'paused' || modal === 'guide') hide();
  else if (modal === 'over') home();
  else if (game.state!=='ready') show('paused');
}
function fullscreen() {
  if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
if (!document.fullscreenEnabled) $('full').hidden = true;
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement;
  $('full').classList.toggle('active',full);
  const label=full?'Exit full screen':'Full screen';
  $('full').setAttribute('aria-label',label);
  $('full').title=label+' (F)';
});

await ready;
graphics(pixel);
toggleSound(false);
document.addEventListener('pointerdown',unlock,{capture:true});
document.addEventListener('keydown',unlock,{capture:true});
for (const [id,action] of Object.entries({
  modern:()=>graphics(false),retro:()=>graphics(true),start,again:start,home,
  confirm:()=>modal==='over'?start():hide(),sound:()=>toggleSound(),full:fullscreen,pause,
  help:()=>show('guide'),hall:openScores,showScores:openScores
})) {
  $(id).addEventListener('click',e=>{
    e.currentTarget.blur();
    action();
    if(!['start','again','sound','confirm'].includes(id)) audio.play('switch');
  });
}
window.addEventListener('keydown',e=>{
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k=e.code;
  if (board.open) return;
  if (k==='KeyS' && !e.repeat && modal!=='guide') { e.preventDefault(); openScores(); return; }
  if (k==='Escape' || k==='KeyP') {
    if (!e.repeat) pause();
    e.preventDefault();
    return;
  }
  if (modal) {
    if (k==='Tab') {
      const buttons=[...$('dialog').querySelectorAll('button:not([hidden])')];
      buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
      e.preventDefault();
    }
    return;
  }
  if (e.target.tagName==='BUTTON' && (k==='Space'||k==='Enter')) return;
  if (!['KeyG','KeyM','KeyH','KeyF','ArrowLeft','ArrowRight','KeyA','KeyD','Space','Enter'].includes(k)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (k==='KeyG') {graphics(!pixel);audio.play('switch');}
  if (k==='KeyM') toggleSound();
  if (k==='KeyF') fullscreen();
  if (k==='KeyH') show('guide');
  if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)) {
    nudge = (k==='ArrowLeft' || k==='KeyA') ? -1 : 1;
    nudgeFrames = 2;
  }
  if (k==='Space'||k==='Enter') {
    if(game.state==='ready') start();
    else tap=true;
  }
  held.add(k);
});
window.addEventListener('keyup',e=>held.delete(e.code));
function blur() {
  audio.stop();
  clearInput();
  if (!modal && game.state!=='ready' && game.state!=='over') show('paused');
}
window.addEventListener('blur',blur);
document.addEventListener('visibilitychange',()=>{if(document.hidden) blur();});

function aim(e) {
  const rect=canvas.getBoundingClientRect();
  movingTo=((e.clientX-rect.left)*canvas.width/rect.width-renderer.left)/renderer.sx;
}
for(const [el,action] of [[canvas,'aim'],[$('left'),'left'],[$('right'),'right'],[$('fire'),'fire']]) {
  el.addEventListener('pointerdown',e=>{
    if (modal || e.button!==0) return;
    e.preventDefault();
    if (game.state==='ready') {
      if(action==='aim') return;
      start();
    }
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,action);
    if(action==='left'||action==='right') {
      nudge=action==='left'?-1:1;
      nudgeFrames=4;
    }
    if(action==='aim') aim(e);
    if(action==='aim'||action==='fire') tap=true;
  });
  el.addEventListener('lostpointercapture',e=>{
    if (pointers.get(e.pointerId)==='aim') movingTo=null;
    pointers.delete(e.pointerId);
  });
  el.addEventListener('contextmenu',e=>e.preventDefault());
}
canvas.addEventListener('pointermove',e=>{if(pointers.get(e.pointerId)==='aim')aim(e);});
const P=GamepadInput;
const controller=new P((before,now)=>{
  const pressed=now&~before;
  if(pressed) unlock();
  const direction=P.cardinal(P.directions(now));
  const step=direction===P.cardinal(P.directions(before))?0:direction;
  const delta=step&(P.LEFT|P.UP)?-1:step?1:0;
  const ok=pressed&P.CROSS, close=pressed&(P.CIRCLE|P.OPTIONS);
  padDir=0;
  padFire=false;
  if(board.open) {
    if(close) board.close();
    else if(ok) document.activeElement?.click();
    else if(delta) board.move(delta);
    return;
  }
  if(close) {
    if(modal==='paused' && (pressed&P.CIRCLE)) home();
    else pause();
    return;
  }
  if(pressed&P.L1 && modal!=='guide') {openScores();return;}
  if(modal) {
    if(ok) document.activeElement?.click();
    else if(delta) {
      const opts=[...$('dialog').querySelectorAll('button:not([hidden])')];
      opts[(opts.indexOf(document.activeElement)+delta+opts.length)%opts.length].focus();
    }
    return;
  }
  if(pressed&P.SQUARE) {graphics(!pixel);audio.play('switch');}
  if(pressed&P.TRIANGLE) toggleSound();
  if(pressed&P.CREATE) {show('guide');return;}
  const fire=P.CROSS|P.R1|P.R2;
  if(game.state==='ready') {
    if(pressed&fire) start();
    else if(step&(P.LEFT|P.RIGHT)) {openScores();return;}
  }
  const run=P.directions(now,false);
  padDir=run&P.LEFT?-1:run&P.RIGHT?1:0;
  padFire=!!(now&fire);
  if(pressed&fire) tap=true;
},blur);
function tick(){
  const actions=Array.from(pointers.values());
  const left=held.has('ArrowLeft')||held.has('KeyA')||actions.includes('left');
  const right=held.has('ArrowRight')||held.has('KeyD')||actions.includes('right');
  let dir=padDir || Number(right)-Number(left);
  if(nudgeFrames) { dir ||= nudge; nudgeFrames--; }
  if(movingTo!==null && Math.abs(movingTo-game.player)>3.5) dir=Math.sign(movingTo-game.player);
  game.tick(dir, tap || padFire || held.has('Space') || held.has('Enter') || actions.includes('fire') || movingTo!==null);
  tap=false;
}
let before=performance.now(), carry=0;
function loop(now) {
  const dt=Math.max(0,Math.min(6,(now-before)*.06));
  before=now;
  controller.poll();
  if (!modal && !board.open) {
    carry+=dt;
    while(carry>=1) {tick();carry--;}
    ui();
  }
  renderer.draw(modal?0:dt,pixel);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
