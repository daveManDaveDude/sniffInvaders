// A submission represents a finished game. A private, random receipt permits
// retries and withdrawal. Only its digest is stored, never returned to players.
const top='SELECT id, name, score, posted AS date FROM high_scores ORDER BY score DESC, id LIMIT 10';
const insert=`INSERT INTO high_scores(receipt,name,score)
  SELECT ?,?,? WHERE (SELECT count(*) FROM high_scores WHERE score>=?)<10
  ON CONFLICT(receipt) DO NOTHING`;
const trim='DELETE FROM high_scores WHERE id NOT IN (SELECT id FROM high_scores ORDER BY score DESC,id LIMIT 10)';
const nickname=/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’_-]{0,15}$/u;

async function readInput(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||'') ||
      Number(request.headers.get('content-length'))>512 || !request.body) return;
  const reader=request.body.getReader(), data=new Uint8Array(512);
  let offset=0;
  for(;;) {
    const {done,value}=await reader.read();
    if(done) break;
    if(offset+value.length>data.length) {await reader.cancel(); return;}
    data.set(value,offset);
    offset+=value.length;
  }
  try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,offset)));}
  catch {return;}
}

async function scores(request,db) {
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{headers,status});
  const origin=request.headers.get('origin');
  if(origin && origin!==new URL(request.url).origin) return reply({error:'Open the game to see high scores.'},403);
  try {
    if(request.method==='GET') return reply({scores:(await db.prepare(top).all()).results});
    if(request.method!=='POST') return reply({error:'Unsupported request.'},405);
    const body=await readInput(request);
    if(typeof body?.key!=='string'||!/^[a-f0-9]{32}$/.test(body.key)) return reply({error:'Invalid game receipt.'},400);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.key));
    const receipt=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    if(body.remove===true) {
      const [,list]=await db.batch([db.prepare('DELETE FROM high_scores WHERE receipt=?').bind(receipt),db.prepare(top)]);
      return reply({scores:list.results,removed:true});
    }
    const name=typeof body.name==='string'?body.name.normalize('NFC').trim().replace(/ +/g,' '):'';
    if(!nickname.test(name)) return reply({error:'Use 1–16 characters, starting with a letter or number.'},400);
    const score=body.score;
    if(!Number.isSafeInteger(score)||score<10||score>999999990||score%10!==0) return reply({error:'Invalid score.'},400);
    // One D1 transaction resolves simultaneous finishes and leaves exactly
    // the highest ten entries. The earlier entry wins a tie, even in the same second.
    const [,,own,list]=await db.batch([
      db.prepare(insert).bind(receipt,name,score,score),db.prepare(trim),
      db.prepare('SELECT id FROM high_scores WHERE receipt=?').bind(receipt),db.prepare(top)
    ]);
    const rank=list.results.findIndex(row=>row.id===own.results[0]?.id)+1;
    return reply({scores:list.results,rank});
  } catch {
    return reply({error:'Scores are unavailable. Try again shortly.'},503);
  }
}
export default {
  fetch(request,env) {
    if(new URL(request.url).pathname==='/api/scores') return scores(request,env.DB);
    return env.ASSETS?env.ASSETS.fetch(request):new Response('Not found',{status:404});
  }
};
