import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {memoryScores} from './test-db.mjs';
import worker from '../site/dist/server/index.js';

const root=new URL('../site/dist/client/',import.meta.url);
const types={'.webp':'image/webp','.png':'image/png','.wav':'audio/wav','.ttf':'font/ttf','.css':'text/css','.html':'text/html','.js':'text/javascript','.txt':'text/plain'};
const env={DB:memoryScores(),ASSETS:{async fetch(request) {
  const path=new URL(request.url).pathname;
  if(!/^\/[a-zA-Z0-9_./-]*$/.test(path)||path.includes('..')||path.includes('//')) return new Response(null,{status:404});
  const file=path==='/'?'index.html':path.slice(1);
  try {
    const bytes=await readFile(new URL(file,root));
    return new Response(bytes,{headers:{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store'}});
  } catch {return new Response(null,{status:404});}
}}};
const port=Number(process.argv[2])||4763;
createServer(async (req,res)=>{
  try {
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) {res.writeHead(403); res.end(); return;}
    const options={method:req.method,headers:req.headers};
    if(req.method==='POST') {options.body=req; options.duplex='half';}
    const request=new Request('http://'+req.headers.host+req.url,options);
    const response=await worker.fetch(request,env);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {res.writeHead(500); res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Local game with temporary scores at http://127.0.0.1:'+port+'/'));
