// Uses a separate temporary season, never changes a 2027 tournament result.
import pg from 'pg';import {readFile} from 'node:fs/promises';import {randomUUID} from 'node:crypto';import assert from 'node:assert/strict';import {createClient} from '@supabase/supabase-js';
const uri=new URL(process.env.DATABASE_URL);uri.searchParams.delete('sslmode');
const sql=new pg.Client({connectionString:uri.toString(),ssl:{rejectUnauthorized:true,ca:await readFile(process.env.DATABASE_CA_FILE||new URL('../supabase/ca.crt',import.meta.url),'utf8')}});
const options={auth:{persistSession:false,autoRefreshToken:false}},writer=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,options),reader=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,options);
const marker=`verification-${randomUUID()}`,id=`${marker}-match`;let channel;
const withTimeout=(promise)=>Promise.race([promise,new Promise((_,reject)=>{const t=setTimeout(()=>reject(new Error('Realtime timeout')),20000);t.unref();})]);
try{
 await sql.connect();
 await sql.query("insert into public.league_entries(season_id,candidate_id,division,seed,name,team) select $1,candidate_id,'A',seed,name,team from public.league_entries where season_id='2027' and seed in (1,2)",[marker]);
 await sql.query("insert into public.league_matches(id,season_id,division,round,match_date,home_id,away_id) select $1,$2,'A',1,'2027-01-11',h.candidate_id,a.candidate_id from public.league_entries h,public.league_entries a where h.season_id=$2 and a.season_id=$2 and h.seed=1 and a.seed=2",[id,marker]);
 let eventResolve;const events=[];
 await withTimeout(new Promise((resolve,reject)=>{channel=reader.channel(marker,{config:{postgres_changes_options:{wait:true}}}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'league_matches',filter:`id=eq.${id}`},event=>{events.push(event.new);eventResolve?.(event.new);}).subscribe((state,error)=>{console.log(JSON.stringify({subscription:state,error:error?.message}));if(state==='SUBSCRIBED')resolve();if(state==='CHANNEL_ERROR')reject(new Error('Realtime subscription rejected'));});}));
 for(const [version,home,away] of [[0,2,0],[1,0,0],[2,null,null]]){
  const observed=new Promise(resolve=>eventResolve=resolve);
  const {error}=await writer.rpc('save_match_result',{match_id:id,expected_version:version,new_home:home,new_away:away});if(error)throw new Error(error.message);
  const event=await withTimeout(observed);assert.equal(event.home_score,home);assert.equal(event.away_score,away);assert.equal(event.version,version+1);
 }
 console.log(JSON.stringify({separateClients:true,realtimeEvents:events.length,winDrawAndClearSynced:true,productionResultsUntouched:true}));
}finally{
 if(channel)await reader.removeChannel(channel);await writer.removeAllChannels();
 try{await sql.query('begin');await sql.query('delete from public.match_result_events where match_id=$1',[id]);await sql.query('delete from public.league_matches where id=$1 and season_id=$2',[id,marker]);await sql.query('delete from public.league_entries where season_id=$1',[marker]);await sql.query('commit');}finally{await sql.end();}
}
