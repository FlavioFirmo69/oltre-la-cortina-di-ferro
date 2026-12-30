import {createClient} from '@supabase/supabase-js';
import {readCup,writeCup} from '../src/coppa-cloud.js';
import assert from 'node:assert/strict';
const client=()=>createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false}});
const a=client(),b=client();
try {
 const [x,y]=await Promise.all([readCup(a),readCup(b)]);
 assert.deepEqual(x,y);
 console.log('clients',x.version,x.groups.flat().filter(g=>g[2]!==null).length,x.rounds.flat().filter(m=>m.scores).length);
 await assert.rejects(writeCup(a,-1,'O5',null,null),err=>err.code==='42501');
 await Promise.all([a,b].map((c,i)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('timeout')),13000);
    c.channel('check-cup82-'+i).on('postgres_changes',{event:'UPDATE',schema:'public',table:'cup82_matches'},()=>{}).subscribe(status=>{
      if(status==='SUBSCRIBED'){clearTimeout(timer);console.log(i,status);resolve()}
    });
 })));
} catch(e){console.error(e.code||e.name);process.exitCode=1}
finally{await Promise.all([a.removeAllChannels(),b.removeAllChannels()]);}
