import {createClient} from '@supabase/supabase-js';
import {readMatches,readTeams,saveMatch} from '../src/fa-cloud.js';
import assert from 'node:assert/strict';
const client=()=>createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
const a=client(),b=client();
try {
 const [x,y]=await Promise.all([readMatches(a),readMatches(b)]);
 assert.deepEqual(x,y);
 const teams=await readTeams(a);
 console.log('clients',x.version,teams.length,teams.filter(t=>t.owner_id).length,x.rounds.flat().filter(m=>m.score).length);
 await assert.rejects(saveMatch(a,1,-1,null),err=>err.code==='42501');
 await Promise.all([a,b].map((c,i)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('timeout')),13000);
    c.channel('check-fa82-'+i).on('postgres_changes',{event:'UPDATE',schema:'public',table:'fa82_matches'},()=>{}).subscribe(status=>{
      if(status==='SUBSCRIBED'){clearTimeout(timer);console.log(i,status);resolve()}
    });
 })));
} catch(e){console.error(e.code||e.name);process.exitCode=1}
finally{await Promise.all([a.removeAllChannels(),b.removeAllChannels()]);}
