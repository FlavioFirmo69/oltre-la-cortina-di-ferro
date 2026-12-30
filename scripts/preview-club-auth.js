import pg from 'pg';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import original from '../src/coppa.json' with {type:'json'};
const url=new URL(process.env.DATABASE_URL);
url.searchParams.delete('sslmode');
const db=new pg.Client({connectionString:url.href,ssl:{ca:fs.readFileSync(process.env.DATABASE_CA_FILE)},connectionTimeoutMillis:15000});
try {
 await db.connect();
 const query=(q,p)=>db.query(q,p);
 await query('begin');
 if(process.argv.includes('--preview'))await query(fs.readFileSync('supabase/migrations/20261230000300_club_access.sql','utf8'));
 await query("set local role anon");
 async function denied(sql){
   await query('savepoint check_deny');
   await assert.rejects(query(sql),e=>e.code==='42501');
   await query('rollback to check_deny');
 }
 await denied("select public.club_admin('members')");
 await denied("select public.save_fa82(1,0,1,1,0,1)");
 await query("reset role");
 const users=[];
 for(const id of ['p1','p2']){
  const email=crypto.randomUUID()+'@example.invalid',token=crypto.randomUUID();
  await query("insert into club_private.invites values($1,$2,encode(sha256(convert_to($3,'UTF8')),'hex'),now()+interval '1 minute') on conflict(candidate_id) do update set digest=excluded.digest,email=excluded.email,expires=excluded.expires",[id,email,token]);
  const uid=crypto.randomUUID();
  await query("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[uid,email,{club_invite:token}]);
  users.push(uid);
 }
 async function as(id){
  await query("reset role");await query("select set_config('request.jwt.claim.sub',$1,true)",[id]);await query('set local role authenticated');
 }
 await as(users[0]);
 assert.equal((await query("select public.club_admin('members') list")).rows[0].list.length,14);
 await query("select public.club_admin('invite','p3','test@example.invalid')");
 await as(users[1]);
 await denied("select public.club_admin('members')");
 await query("select public.save_fa82(1,(select max(revision) from public.fa82_matches),1,0,null,null)");
 await denied("select public.save_fa82(1,(select max(revision) from public.fa82_matches),null,null,null,null)");
 await as(users[0]);
 await query("select public.save_fa82(1,(select max(revision) from public.fa82_matches),null,null,null,null)");
 await query("select public.club_admin('toggle','p2')");
 await as(users[1]);
 await denied("select public.save_fa82(1,(select max(revision) from public.fa82_matches),1,0,null,null)");
 console.log('OK: deploy preview, roles, audit, invitations, revocation');
} catch(e){console.error(e.code,e.message?.slice(0,120),e.position);process.exitCode=1}
finally{await db.query('rollback').catch(()=>{});await db.end()}
