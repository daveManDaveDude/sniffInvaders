import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../site/dist/server/index.js';
import {qualifies, Scores} from '../site/dist/client/scores.js';
import {memoryScores} from '../tools/test-db.mjs';
const key=i=>i.toString(16).padStart(32,'0');
const run=(i,score=i*10,name='Guest '+i)=>({key:key(i),score,name});
function service() {
  const env={DB:memoryScores()};
  return async (body,expected=200,options={})=>{
    const request=new Request('https://local.test/api/scores',body?{
      method:'POST',headers:{'content-type':'application/json',...options},body:JSON.stringify(body)
    }:{});
    const response=await worker.fetch(request,env);
    const data=await response.json();
    assert.equal(response.status,expected,JSON.stringify(data));
    assert.equal(response.headers.get('cache-control'),'no-store');
    return data;
  };
}
test('empty, public top ten, ties, qualification and eviction',async()=>{
  const send=service();
  assert.deepEqual((await send()).scores,[]);
  for(let i=1;i<=10;i++) assert.equal((await send(run(i))).rank,1);
  const tie=await send(run(11,10));
  assert.equal(tie.rank,0);
  assert.equal(tie.scores[9].name,'Guest 1');
  const last=await send(run(12,100,'  Moon   Pilot  '));
  assert.equal(last.rank,2);
  assert.equal(last.scores.length,10);
  assert.equal(last.scores[0].name,'Guest 10');
  assert.equal(last.scores[1].name,'Moon Pilot');
  assert.match(last.scores[1].date,/^\d{4}-\d\d-\d\dT.*Z$/);
  assert.deepEqual(Object.keys(last.scores[1]).sort(),['date','id','name','score']);
  assert.deepEqual((await send()).scores,last.scores);
});
test('retry and withdrawal only affect the game holding the private receipt',async()=>{
  const send=service(), body=run(1,150,'Zoë');
  const first=await send(body);
  assert.deepEqual(await send(body),first);
  assert.deepEqual(await send(run(1,9990,'Other')),first);
  assert.equal((await send({key:key(2),remove:true})).scores.length,1);
  assert.equal((await send({key:key(1),remove:true})).scores.length,0);
});
test('bad names, cross-site writes, malformed keys and implausible inputs rejected',async()=>{
  const send=service();
  for(const score of [-10,0,1,15,12.5,'100',9999999990]) await send(run(1,score),400);
  for(const name of [' ','a'.repeat(17),'<svg>','a\nb','a'.repeat(512)]) await send(run(1,10,name),400);
  await send({...run(1),key:'bad'},400);
  await send(run(2),403,{origin:'https://elsewhere.test'});
  assert.deepEqual((await send()).scores,[]);
});
test('simultaneous finishes retain only the ten best and honour ties',async()=>{
  const send=service();
  await Promise.all(Array.from({length:35},(_,i)=>send(run(i+1))));
  assert.deepEqual((await send()).scores.map(x=>x.score),[350,340,330,320,310,300,290,280,270,260]);
});
test('the game prompts for each positive top-ten finish and respects the tie cutoff',async()=>{
  const send=service();
  assert.equal(qualifies(0,[]),false);
  assert.equal(qualifies(10,[]),true);
  for(let i=2;i<=11;i++) await send(run(i));
  const {scores}=await send();
  for(const score of [0,10,20,30,100,110,120]) {
    assert.equal(qualifies(score,scores),score>20);
  }
});
test('the banner follows the leading player, including equal scores and a return to local best',async t=>{
  const send=service(), flags=new Set();
  const elements={leaderName:{},best:{},hall:{classList:{toggle(key,on){if(on) flags.add(key); else flags.delete(key);}}}};
  const before=globalThis.document;
  t.after(()=>{if(before===undefined) delete globalThis.document; else globalThis.document=before;});
  globalThis.document={getElementById:id=>elements[id]};
  const view=Object.create(Scores.prototype);
  view.best=()=>1230;
  function check(data,name,points) {
    view.list=data.scores;
    view.header();
    assert.equal(elements.leaderName.textContent,name);
    assert.equal(elements.best.textContent,points);
    assert.equal(flags.has('named'),!!name);
    if(name) assert.ok(elements.hall.title.includes(name));
  }
  check(await send(),'','001230');
  check(await send(run(1,80,'Nova Pilot')),'Nova Pilot','000080');
  check(await send(run(2,80,'Jo')),'Nova Pilot','000080');
  check(await send({key:key(1),remove:true}),'Jo','000080');
  check(await send(run(3,999999990,'WWWWWWWWWWWWWWWW')),'WWWWWWWWWWWWWWWW','999999990');
  assert.ok(flags.has('long'));
  check(await send({key:key(3),remove:true}),'Jo','000080');
  assert.ok(!flags.has('long'));
  check(await send({key:key(2),remove:true}),'','001230');
});
