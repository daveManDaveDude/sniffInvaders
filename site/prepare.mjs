// The Worker package keeps the same public asset paths as the static release.
import {copyFileSync, mkdirSync, readdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const manifest=JSON.parse(readFileSync('.openai/hosting.json','utf8'));
if(!manifest.project_id || manifest.d1!=='DB' || manifest.static) throw Error('Expected the scores Worker and DB binding');
mkdirSync('dist/.openai/drizzle',{recursive:true});
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
for (const name of readdirSync('drizzle')) {
  if (!/^\d{4}_\w+\.sql$/.test(name)) throw Error('Unrecognised migration '+name);
  copyFileSync('drizzle/'+name,'dist/.openai/drizzle/'+name);
}
if (!readFileSync('dist/client/index.html','utf8').includes('sniffInvaders')) throw Error('Missing client');
