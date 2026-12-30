import pg from 'pg';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fromCloud} from '../src/coppa-cloud.js';
import original from '../src/coppa.json' with {type:'json'};
const url=new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db=new pg.Client({connectionString:url.href,ssl:{ca:fs.readFileSync(process.env.DATABASE_CA_FILE)},connectionTimeoutMillis:15000});
try {
 await db.connect();
 const query=(q,p)=>db.query(q,p);
 await query('begin');
 if(process.argv.includes('--preview')) await query(fs.readFileSync('supabase/migrations/20261230000100_coppa_1982.sql','utf8'));
 await query('set local role anon');
 const {rows}=await query('select * from public.cup82_matches');
 assert.equal(rows.length,95);
 for(const r of rows.filter(r=>r.pool)){
   const [a,b,x,y]=original[r.pool-1][r.seq-1];
   assert.deepEqual([r.home,r.away,r.locked],[a,b,x!==null]);
   if(r.locked)assert.deepEqual([r.hg,r.ag],[x,y]);
 }
 assert.equal(rows.filter(r=>r.locked).length,77);
 const rpc='select * from public.save_cup82($1,$2,$3,$4,$5,$6)';
 let v=Math.max(...rows.map(r=>r.revision));
 async function reject(sql,args){
   await query('savepoint before_test');
   await assert.rejects(query(sql,args));
   await query('rollback to before_test');
 }
 await reject('select * from public.cup82_history');
 await reject("update public.cup82_matches set hg=2 where id='O5'");
 await reject(rpc,['G1-1',v,2,1,null,null]);
 await reject(rpc,['O5',v-1,2,1,null,null]);
 await reject(rpc,['O5',v,0,0,3,3]);
 await reject(rpc,['O5',v,0,null,null,null]);
 async function save(id,x,y,h=null,a=null){
   const {rows}=await query(rpc,[id,v,x,y,h,a]);
   v=fromCloud(rows).version;
   return Object.fromEntries(rows.map(r=>[r.id,r]));
 }
 for(const id of ['G7-10','G8-9','G8-10'])await save(id,1,0);
 for(const r of rows.filter(r=>!r.pool).sort((a,b)=>a.seq-b.seq))await save(r.id,1,1,3,4);
 let matches=await save('FIN',1,1,3,4);
 assert.equal(matches.FIN.winner,'Bologna');
 matches=await save('O8',2,1);
 for(const id of ['Q4','SF2','FIN'])assert.equal(matches[id].hg,null);
 assert.equal(matches.SF1.hg,1);
 await query('reset role');
 assert.ok((await query('select count(*)::int as n from public.cup82_history')).rows[0].n>95);
 console.log('OK: 95 gare, 77 bloccate, permessi, conflitti, rigori, finale, correzioni, audit');
} catch(e){console.error(e.code,e.message?.slice(0,120),e.position);process.exitCode=1}
finally{await db.query('rollback').catch(()=>{});await db.end()}
