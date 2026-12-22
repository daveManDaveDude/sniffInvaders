import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
// Local, disposable D1 subset. Exercise the deployed SQL and transaction boundaries.
export function memoryScores() {
  const db=new DatabaseSync(':memory:');
  const dir=new URL('../site/drizzle/', import.meta.url);
  for(const file of fs.readdirSync(dir).sort()) db.exec(fs.readFileSync(new URL(file,dir),'utf8'));
  return {
    prepare(sql) {
      const statement=db.prepare(sql);
      let args=[];
      return {
        bind(...values) { args=values; return this; },
        all() {return {results:statement.all(...args)};}
      };
    },
    batch(queries) {
      db.exec('BEGIN');
      try {
        const result=queries.map(q=>q.all());
        db.exec('COMMIT');
        return result;
      } catch(e) {db.exec('ROLLBACK'); throw e;}
    }
  };
}
