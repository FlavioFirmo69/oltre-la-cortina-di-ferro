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
 const sql='select assign_fa82($1,$2,$3)';
 const {rows:[free]}=await q('select name,owner_id from fa82_teams where not owner_fixed limit 1');
 const {rows:[fixed]}=await q('select name,owner_id from fa82_teams where owner_fixed limit 1');
 await q('set local role anon');
 await denied(sql,[free.name,free.owner_id,'p1']);
 await as('p1');
 if(free.owner_id) await q(sql,[free.name,free.owner_id,null]);
 await as('p2');
 await q(sql,[free.name,null,'p1']);
 await denied(sql,[free.name,'p1','p2']);
 await denied(sql,[free.name,'p1',null]);
 await denied(sql,[fixed.name,fixed.owner_id,'p2']);
 await q('savepoint stale');
 await assert.rejects(q(sql,[free.name,null,'p2']),e=>e.code==='P0001');
 await q('rollback to stale');
 await q('reset role');
 await q("update club_private.access set enabled=false where candidate_id='p2'");
 await as('p2');
 await denied(sql,[free.name,null,'p2']);
 await as('p1');
 for(const args of [[fixed.name,fixed.owner_id,null],[free.name,'missing','p1']]){
   await q('savepoint blocked');
   await assert.rejects(q(sql,args),e=>e.code==='P0001');
   await q('rollback to blocked');
 }
 let previous='p1';
 for(const id of ['p1','p2',null]){
   await q(sql,[free.name,previous,id]);
   assert.equal((await q('select owner_id from fa82_teams where name=$1',[free.name])).rows[0].owner_id,id);
   previous=id;
 }
 console.log('FA Cup: permessi, assegnazioni fisse, conflitto, cambio e rimozione OK');
} finally {await q('rollback');c.release();await pool.end()}
