import {localPool,home} from './club-pg.js';
import {writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
const db=localPool(),c=await db.connect();
try{
 await c.query('begin');
 if(!(await c.query("select to_regclass('club_private.access') t")).rows[0].t){
   for(const name of ['roles','local'])await c.query(readFileSync(new URL('../supabase/staged/'+name+'.sql',import.meta.url),'utf8'));
 }
 if(!(await c.query("select to_regprocedure('public.assign_fa82(text,text,text)') f")).rows[0].f)
   await c.query(readFileSync(new URL('../supabase/migrations/20261230000400_fa82_owners.sql',import.meta.url),'utf8'));
 await c.query(readFileSync(new URL('../supabase/migrations/20261230000500_fa82_members.sql',import.meta.url),'utf8'));
 const {rows}=await c.query("select role,count(*) from club_private.access group by role");
 console.log(rows);
 if((await c.query("select 1 from club_private.access where candidate_id='p1' and role='admin' and user_id is null")).rowCount){
   const code=randomBytes(32).toString('hex');
   await c.query("insert into club_private.invites values('p1',$1,now()+interval '48 hours') on conflict(candidate_id) do update set digest=excluded.digest,expires=excluded.expires",[createHash('sha256').update(code).digest('hex')]);
   writeFileSync(join(home,'attiva-flavio.html'),`<!doctype html><meta charset="utf-8"><title>Subbuteo Club Brescia</title><p>Attivazione locale riservata a Flavio. Non condividere questo file.</p><a href="http://127.0.0.1:5182/#invito=${code}" rel="noreferrer">Scegli email e password di prova</a>`,{mode:0o600});
 }
 await c.query('commit');
} catch(e){await c.query('rollback');console.error(e.code,e.message);process.exitCode=1}
finally{c.release();await db.end()}
