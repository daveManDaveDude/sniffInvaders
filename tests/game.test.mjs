import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {Game, Wall, WALL_Y} from '../site/dist/client/game.js';

test('idle display, bounds and one player bolt at a time',()=>{
  const game=new Game();
  game.tick(1,true);
  assert.equal(game.player,640);
  assert.equal(game.enemy.length,36);
  assert.equal(game.shot,null);
  game.start();
  game.tick(0,true);
  const bolt=game.shot;
  for(let i=0;i<14;i++)game.tick(1,true);
  assert.equal(game.shot,bolt);
  assert.equal(game.shot.x,640);
  for(let i=0;i<11;i++)game.tick(1,false);
  assert.equal(game.score,10);
  assert.equal(game.enemy.length,35);
  for(let i=0;i<260;i++)game.tick(-1,false);
  assert.equal(game.player,52);
});
test('both sides damage cover and a courier repairs the worst wall',()=>{
  const g=new Game();
  g.start();
  const wall=g.walls[0], count=()=>wall.cells.reduce((a,b)=>a+b,0);
  const full=count();
  assert.equal(g.advance({x:235,y:WALL_Y-3},6),true);
  assert.ok(count()<full);
  const dent=count();
  assert.equal(g.advance({x:259,y:WALL_Y+53},-14),true);
  assert.ok(count()<dent);
  assert.equal(g.advance({x:234,y:WALL_Y-3},4),false);
  g.courier={x:400,y:36};
  assert.equal(g.advance({x:400,y:48},-14),true);
  assert.equal(count(),full);
  assert.equal(g.score,150);
  assert.equal(g.courier,null);
  const another=new Wall(235);
  another.crush(235,WALL_Y);
  assert.ok(another.cells.reduce((a,b)=>a+b,0)<full);
});
test('edge descent, acceleration and breach end the game',()=>{
  const g=new Game();
  g.start();
  g.enemy=[{x:1208,y:212,row:2,col:8}];
  g.march();
  assert.equal(g.direction,-1);
  assert.equal(g.enemy[0].y,236);
  assert.equal(g.untilMarch,3);
  g.enemy[0].y=606;g.enemy[0].x=72;
  g.march();
  assert.equal(g.lives,0);
  for(let t=0;t<65;t++)g.tick(0,false);
  assert.equal(g.state,'over');
  g.start();
  assert.equal(g.lives,3);
  assert.equal(g.state,'playing');
});
test('respawn grace, extra life cap, and next wave formation',()=>{
  const g=new Game();
  g.start();
  g.bombs.push({x:g.player,y:646,v:4});
  g.tick(0,false);
  assert.equal(g.lives,2);
  for(let t=0;t<65;t++)g.tick(0,false);
  assert.equal(g.state,'playing');
  g.bombs.push({x:g.player,y:646,v:4});
  g.tick(0,false);
  assert.equal(g.lives,2);
  g.score=1990;
  g.enemy=[{x:640,y:300,row:3,col:4}];
  g.shot={x:640,y:323};
  g.tick(0,false);
  assert.equal(g.state,'clear');
  assert.equal(g.lives,3);
  for(let t=0;t<102;t++)g.tick(0,false);
  assert.equal(g.wave,2);
  assert.equal(g.score,2000);
  assert.equal(g.enemy.length,30);
  assert.equal(g.state,'playing');
  g.score=3990;g.lives=5;
  g.award(g.enemy[0],0);
  assert.equal(g.lives,5);
});
test('sprite, font and background files are intact',()=>{
  const dir='site/dist/client/assets/';
  for(const file of ['logo.png','barrier.png','blocks.png','ships.png','pixels.png','icon.png','space.webp','Oxanium.ttf','OFL.txt']) {
    assert.ok(fs.statSync(dir+file).size>1000);
  }
});
function compile(name) {
  const base=path.join(process.env.USERPROFILE??'','AppData/Local/beSinffaJewled/toolchain');
  let home=process.env.JAVA_HOME;
  if(!home && process.platform==='win32' && fs.existsSync(base)) {
    const jdk=fs.readdirSync(base).find(x=>x.startsWith('jdk-17'));
    if(jdk) home=path.join(base,jdk);
  }
  const run=(tool,args)=>execFileSync(home?path.join(home,'bin',tool):tool,args,{encoding:'utf8',windowsHide:true});
  fs.mkdirSync('build/replay',{recursive:true});
  run('javac',['--release','8','-encoding','UTF-8','-d','build/replay','android/src/Game.java','tests/'+name+'.java']);
  return run('java',['-cp','build/replay','uk.co.davemandave.sniffinvaders.tv.'+name]).trim();
}
test('TV manual shots, safe automatic shots and moving through cover',()=>{
  assert.match(compile('Firing'),/480 covered positions/);
});
test('identical browser and TV replays through 5 games including wave 2',()=>{
  const tv=compile('Replay').split(/\r?\n/);
  const g=new Game();
  let samples=0,furthest=0;
  for(const period of [0,65,140,183,240]){
    g.start();
    for(let t=0;t<9000;t++){
      const dir=period===0 ? 0 : Math.floor((t+Math.floor(period/2))/period)%2===0 ? 1 : -1;
      g.tick(dir,period!==183 || t%41===0);
      furthest=Math.max(furthest,g.wave);
      if(t%17===0 || g.state==='over'){
        let hash=0;
        for(const e of [...g.enemy,...g.bombs])hash=hash*31+e.x*1000+e.y|0;
        for(const w of g.walls)for(const bit of w.cells)hash=hash*31+bit|0;
        const line=[period,t,g.score,g.wave,g.lives,g.player,g.state,g.shot?.y??0,g.courier?.x??0,hash].join(' ');
        assert.equal(tv[samples++],line);
      }
      if(g.state==='over')break;
    }
  }
  assert.ok(furthest>=2);
  assert.equal(tv.length,samples);
});
