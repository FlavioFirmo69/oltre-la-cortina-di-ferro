import {createClient} from '@supabase/supabase-js';
export const local=import.meta.env?.DEV;
export async function call(action,params={}){
  const res=await fetch('/__club',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
  const payload=await res.json();
  if(payload.error) throw Object.assign(Error(payload.error.message),payload.error);
  return payload.data;
}
const updates=local?new BroadcastChannel('scb-local-results'):null;
async function request(action,name,args){
  try{
    const data=await call(action,{name,args});
    if(action==='write') updates.postMessage('refresh');
    return {data,error:null};
  }catch(error){return {error,data:null};}
}
const localClient={
  from(name){
    const params={};
    return {
      select(){return this;},
      eq(k,v){params[k]=v;return this;},
      order(){return this;},
      then(ok,fail){return request('read',name,params).then(ok,fail);}
    };
  },
  rpc:(name,args)=>request('write',name,args),
  channel(){
    return {
      on(type,options,cb){this.cb=cb;return this;},
      subscribe(cb){updates.addEventListener('message',this.cb);cb('LOCAL');return this;}
    };
  },
  removeChannel(ch){updates.removeEventListener('message',ch.cb);}
};
const url=import.meta.env?.VITE_SUPABASE_URL,key=import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;
export const db=local?localClient:url&&key?createClient(url,key):null;
export let user=null,admin=false;
export async function identify(){
  if(local) user=await call('me');
  else if(db&&(await db.auth.getSession()).data.session){
    const {data}=await db.rpc('club_identity');
    user=data?.[0]??null;
  }
  else user=null;
  admin=user?.role==='admin';
}
export const canEdit=id=>admin||user?.id===id;
export const source=local?'Copia locale':'Supabase';
