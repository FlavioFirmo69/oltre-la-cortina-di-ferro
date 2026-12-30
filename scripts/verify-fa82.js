import pg from 'pg';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {decodeMatches} from '../src/fa-cloud.js';
import {owners,ties,members} from '../src/fa-data.js';
const url=new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db=new pg.Client({connectionString:url.href,ssl:{ca:fs.readFileSync(process.env.DATABASE_CA_FILE)},connectionTimeoutMillis:15000});
try {
 await db.connect();
 const query=(q,p)=>db.query(q,p);
 await query('begin');
 if(process.argv.includes('--preview')) await query(fs.readFileSync('supabase/migrations/20261230000200_fa_cup_1982.sql','utf8'));
 await query('set local role anon');
 const {rows}=await query('select * from public.fa82_matches');
 let {version}=decodeMatches(rows);
 const teams=await query('select t.*, c.name as member from public.fa82_teams t left join public.candidates c on t.owner_id=c.id');
 assert.equal(teams.rowCount,64);
 const kits=new Map(ties.flatMap(([a,b,c,d])=>[[a,b],[c,d]]));
 for(const team of teams.rows){
   assert.equal(team.owner_id,owners[team.name]??null);
   assert.equal(team.member,members[team.owner_id]??null);
   assert.equal(team.kit,kits.get(team.name));
 }
 const rpc='select * from public.save_fa82($1,$2,$3,$4,$5,$6)';
 async function reject(sql,args){
   await query('savepoint before_test');
   await assert.rejects(query(sql,args));
   await query('rollback to before_test');
 }
 await reject('select * from public.fa82_history');
 await reject("update public.fa82_matches set hg=2 where id=1");
 await reject("update public.fa82_teams set owner_id=null");
 await reject(rpc,[1,version-1,2,1,null,null]);
 await reject(rpc,[1,version,0,0,3,3]);
 await reject(rpc,[1,version,0,null,null,null]);
 await reject(rpc,[1,version,1,0,4,3]);
 async function save(id,x,y,h=null,a=null){
   const {rows}=await query(rpc,[id,version,x,y,h,a]);
   const next=decodeMatches(rows);
   version=next.version;
   return next.rounds.flat();
 }
 await save(1,null,null);
 await reject(rpc,[33,version,1,0,null,null]);
 let games;
 for(let id=1;id<=63;id++) games=await save(id,1,1,5,4);
 assert.equal(games[62].winner,'Enfield');
 games=await save(1,2,0);
 assert.equal(games[62].winner,'Enfield');
 games=await save(1,0,1);
 assert.deepEqual(games.filter(g=>!g.score).map(g=>g.id),[33,49,57,61,63]);
 assert.equal(games[32].teams[0],'Crystal Palace');
 await query('reset role');
 assert.ok((await query('select count(*)::int as n from public.fa82_history')).rows[0].n>63);
 console.log('OK: 64 squadre, 13 proprietà, 63 partite, RLS, conflitti, rigori, titolo, correzioni, audit');
} catch(e){console.error(e.code||e.name,e.position||'',e.stack?.split('\n').find(l=>l.includes('verify-fa82')));process.exitCode=1}
finally{await db.query('rollback').catch(()=>{});await db.end()}
