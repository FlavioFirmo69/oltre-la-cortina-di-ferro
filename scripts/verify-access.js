import {localPool} from './club-pg.js';
import assert from 'node:assert/strict';
const pool=localPool();
const c=await pool.connect();
const q=(sql,p=[])=>c.query(sql,p);
async function denied(sql,p=[]){
 await q('savepoint test');
 await assert.rejects(q(sql,p),e=>e.code==='42501');
 await q('rollback to test');
}
async function as(id){
 await q('reset role');
 await q("select set_config('request.jwt.claim.sub',(select user_id::text from club_private.access where candidate_id=$1),true)",[id]);
 await q('set local role authenticated');
}
try{
 await q('begin');
 await q("select pg_advisory_xact_lock(1982,84)");
 for (const id of ['p1','p2']){
  const {rows}=await q("insert into auth.users(email,verifier) values(gen_random_uuid()::text,'test') returning id");
  await q('update club_private.access set enabled=true,user_id=$1 where candidate_id=$2',[rows[0].id,id]);
 }
 const {rows:[match]}=await q("select * from league_matches where season_id='2027' order by id limit 1");
 const league='select * from save_match_result($1,$2,$3,$4)';
 const fa="select * from save_fa82($1,(select max(revision) from fa82_matches),$2,$3,null,null)";
 const cup="select * from save_cup82('O5',(select max(revision) from cup82_matches),$1,$2,null,null)";
 const reg="select save_registration(id,version,team,'confirmed',kit) from candidates where id=$1";
 await q('set local role anon');
 for(const [sql,params] of [[league,[match.id,match.version,2,1]],[fa,[1,1,0]],[cup,[1,0]],[reg,['p1']],["select publish_historical_article('{}')",[]]])await denied(sql,params);
 console.log('Visitatore: 5 scritture rifiutate');
 await as('p2');
 await denied('select * from club_private.audit');
 await denied("update fa82_matches set hg=2 where id=1");
 await q(league,[match.id,match.version,2,1]);
 await q(league,[match.id,match.version+1,2,2]);
 await denied(league,[match.id,match.version+2,null,null]);
 await q(cup,[2,1]);await q(cup,[1,2]);await denied(cup,[null,null]);
 await q(fa,[1,2,0]);await q(fa,[3,1,0]);await q(fa,[33,2,1]);
 await denied(fa,[1,0,1]);
 await denied(fa,[33,null,null]);
 await q(reg,['p2']);await denied(reg,['p1']);
 const article={title:'Articolo di esempio',country:'Italia',season:'1982',summary:'Testo per prova titolo',paragraphs:['Testo per prova titolo'],standings:[],sources:[]};
 await denied('select publish_historical_article($1)',[article]);
 console.log('Socio: inserimento, correzione, squadra personale e blocco cancellazioni anche indirette');
 await as('p1');
 await q('select publish_historical_article($1)',[article]);
 await q(league,[match.id,match.version+2,null,null]);
 await q(cup,[null,null]);
 await q(fa,[1,0,1]);await q(reg,['p2']);
 await q('reset role');
 const log=(await q("select distinct actor from club_private.audit where actor in ('p1','p2')")).rows;
 assert.equal(log.length,2);
 console.log('Amministratore: cancellazione, gestione squadre e storico con autore');
} catch(e){console.error(e.code,e.message?.slice(0,170),e.stack?.split('\n').filter(l=>l.includes('verify-access')));process.exitCode=1}
finally{await q('rollback');c.release();await pool.end()}
