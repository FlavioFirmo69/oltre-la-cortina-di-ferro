import pg from 'pg';import {readFile} from 'node:fs/promises';import assert from 'node:assert/strict';import {standings} from '../src/league.js';
pg.types.setTypeParser(1082,value=>value);
const uri=new URL(process.env.DATABASE_URL);uri.searchParams.delete('sslmode');
const db=new pg.Client({connectionString:uri.toString(),ssl:{rejectUnauthorized:true,ca:await readFile(process.env.DATABASE_CA_FILE||new URL('../supabase/ca.crt',import.meta.url),'utf8')}});
try{await db.connect();await db.query('begin');await db.query('set local role anon');
 const entries=(await db.query("select * from public.league_entries where season_id='2027' order by seed")).rows;
 const games=(await db.query("select * from public.league_matches where season_id='2027' order by division,round,id")).rows;
 assert.equal(entries.length,12);assert.equal(games.length,60);
 for(const d of ['A','B']){
  const p=entries.filter(x=>x.division===d),ms=games.filter(x=>x.division===d);assert.equal(p.length,6);assert.equal(ms.length,30);
  for(let r=1;r<=10;r++){const round=ms.filter(m=>m.round===r);assert.equal(round.length,3);assert.equal(new Set(round.flatMap(m=>[m.home_id,m.away_id])).size,6);assert.equal(new Date(round[0].match_date+'T12:00:00Z').getUTCDay(),1);}
  assert.equal(ms[0].match_date,'2027-01-11');assert.equal(ms.at(-1).match_date,'2027-03-15');
  for(const a of p)for(const b of p.filter(b=>b.candidate_id!==a.candidate_id))assert.equal(ms.filter(m=>m.home_id===a.candidate_id&&m.away_id===b.candidate_id).length,1);
 }
 for(const sql of ["update public.league_matches set home_score=1",'delete from public.league_entries','select * from public.match_result_events']){await db.query('savepoint denied');await assert.rejects(db.query(sql));await db.query('rollback to savepoint denied');}
 const first=games[0],save=async(h,a,v)=>(await db.query('select * from public.save_match_result($1,$2,$3,$4)',[first.id,v,h,a])).rows[0];
 // A savepoint isolates all score tests and their audit events from existing data.
 await db.query('savepoint scores');const win=await save(2,0,first.version);assert.equal(win.version,first.version+1);
 let computed=standings(entries.map(p=>({...p,id:p.candidate_id})),[win]);assert.equal(computed.find(p=>p.id===first.home_id).points,3);assert.equal(computed.find(p=>p.id===first.away_id).points,0);
 await db.query('savepoint stale');await assert.rejects(save(4,0,first.version),/altro dispositivo/);await db.query('rollback to savepoint stale');
 const draw=await save(0,0,win.version);computed=standings(entries.map(p=>({...p,id:p.candidate_id})),[draw]);assert.equal(computed.filter(p=>p.points===1).length,2);
 const cleared=await save(null,null,draw.version);assert.equal(cleared.home_score,null);
 for(const [h,a] of [[-1,0],[0,100],[null,0]]){await db.query('savepoint invalid');await assert.rejects(save(h,a,cleared.version));await db.query('rollback to savepoint invalid');}
 await db.query('rollback to savepoint scores');await db.query('reset role');
 assert.equal((await db.query("select count(*)::int n from pg_publication_tables where pubname='supabase_realtime' and tablename='league_matches'")).rows[0].n,1);
 await db.query('rollback');console.log(JSON.stringify({entries:12,matches:60,dates:'2027-01-11 / 2027-03-15',doubleRoundRobin:true,scoring:'3/1/0',correctionAndClear:true,staleWritesDenied:true,invalidScoresDenied:true,directWritesDenied:true,realtimeEnabled:true,testsRolledBack:true}));
}finally{await db.end();}
