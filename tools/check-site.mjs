// A clone can run the entire game and test suite without a hosted Site identity.
import {execFileSync} from 'node:child_process';
import {existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

for(const directory of ['site/dist/client','site/dist/server']) {
  for(const file of readdirSync(directory).filter(name=>name.endsWith('.js'))) {
    execFileSync(process.execPath,['--check',join(directory,file)],{stdio:'inherit',windowsHide:true});
  }
}
if(existsSync('site/.openai/hosting.json')) await import('../site/prepare.mjs');
