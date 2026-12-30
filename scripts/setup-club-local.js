import pg from 'pg';
import {home,credentials} from './club-pg.js';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const data=join(home,'pgdata'), password=join(home,'pg-password');
const bin='C:/Program Files/PostgreSQL/17/bin';
function run(name,args,options={}){
  return execFileSync(join(bin,name+'.exe'),args,{windowsHide:true,stdio:['ignore','pipe','pipe'],...options});
}

let cloud;
try{
 mkdirSync(home,{recursive:true});
 if(!existsSync(join(data,'PG_VERSION'))){
   if(!existsSync(password))writeFileSync(password,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});
   run('initdb',['-D',data,'-U','scb_local','--auth=scram-sha-256','--pwfile='+password,'-E','UTF8','--locale=C']);
 }
 let running=true;
 try{run('pg_ctl',['status','-D',data]);}catch{running=false;}
 if(!running) run('pg_ctl',['start','-D',data,'-l',join(home,'postgres.log'),'-o','-h 127.0.0.1 -p 55482','-w'],{stdio:'ignore'});
 const db=new pg.Client(credentials());
 await db.connect();
 try{
 if((await db.query("select to_regclass('public.candidates') t")).rows[0].t){ console.log('Copia locale già presente.'); }
 else{
 const u=new URL(process.env.DATABASE_URL);
 if(![u.hostname,u.username].some(s=>s.includes('oppbprlmfkbqknbarnso')))throw Error('project');
 u.searchParams.delete('sslmode');
 const ca=process.env.DATABASE_CA_FILE;
 cloud=new pg.Client({connectionString:u.href,ssl:{ca:readFileSync(ca)},connectionTimeoutMillis:15000});
 await cloud.connect();
 await cloud.query('begin isolation level repeatable read read only');
 const tables=['candidates','kit_catalog','historical_articles','league_matches','league_entries','cup82_matches','fa82_matches','fa82_teams'];
 const schema=run('pg_dump',['--schema-only','--no-owner','--no-privileges','--no-comments','--schema=public','--no-security-labels'],{
   env:{...process.env,PGHOST:u.hostname,PGPORT:u.port||'5432',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:u.pathname.slice(1)||'postgres',PGSSLMODE:'verify-full',PGSSLROOTCERT:ca,PGCONNECT_TIMEOUT:'15'}
 }).toString().replace(/^\\.*$/gm,'').replace(/^CREATE SCHEMA public;$/gm,'');
 await db.query('begin');
 await db.query(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key default gen_random_uuid(),email text unique);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
 await db.query(schema);
 await db.query('set local search_path=public');
 await db.query('set local session_replication_role=replica');
 for(const name of tables){
   const cols=(await cloud.query("select column_name from information_schema.columns where table_schema='public' and table_name=$1 and is_generated='NEVER' and column_name<>'updated_by' order by ordinal_position",[name])).rows.map(r=>'"'+r.column_name+'"').join(',');
   const {rows}=await cloud.query('select '+cols+' from public.'+name+(name==='historical_articles'?" where status='published'":''));
   await db.query('insert into public.'+name+' ('+cols+') overriding system value select '+cols+' from jsonb_populate_recordset(null::public.'+name+',$1)',[JSON.stringify(rows)]);
   console.log(name,rows.length);
 }
 await db.query('set local session_replication_role=origin');
 await db.query('revoke execute on all functions in schema public from public,anon,authenticated');
 await db.query('grant select on '+tables.join(',')+' to anon,authenticated');
 await db.query('commit');
 }
 }finally{await db.end()}
}catch(e){console.error(e.code,e.position,e.routine,e.stderr?'pg executable: '+e.cmd?.split(' ')[0]:e.message?.split('\n')[0].replace(/postgres(ql)?:\/\/\S+/g,'[omesso]').slice(0,120));process.exitCode=1}
finally{await cloud?.end().catch(()=>{})}
