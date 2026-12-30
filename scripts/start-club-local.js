import {execFileSync,spawn} from 'node:child_process';
import {localPool,home} from './club-pg.js';
import {join} from 'node:path';
import {existsSync,openSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
const url='http://127.0.0.1:5182';
if(!existsSync(join(home,'pgdata','PG_VERSION')))throw Error('Copia PostgreSQL locale non trovata.');
execFileSync(process.execPath,['scripts/setup-club-local.js'],{windowsHide:true,stdio:'inherit'});
const db=localPool();
const {rows:[account]}=await db.query("select user_id is not null as active from club_private.access where candidate_id='p1' and role='admin'");
await db.end();
async function ready(){
 try{
  const res=await fetch(url+'/__club',{method:'POST',headers:{origin:url,'Content-Type':'application/json'},body:'{"action":"me"}',signal:AbortSignal.timeout(1500)});
  return res.ok && (await res.json()).data===null;
 }catch{return false;}
}
if(!await ready()){
 const log=openSync(join(home,'avvio.log'),'a');
 const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--configLoader','runner','--host','127.0.0.1','--port','5182','--strictPort'],{detached:true,windowsHide:true,stdio:['ignore',log,log]});
 server.unref();
 for(let i=0;i<20&&!await ready();i++)await delay(500);
 if(!await ready())throw Error('Avvio non riuscito. Controlla la porta 5182.');
}
if(!account.active)execFileSync(process.execPath,['scripts/init-club-access.js'],{windowsHide:true});
const target=account.active?url:join(home,'attiva-flavio.html');
execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Start-Process -FilePath $env:SCB_OPEN'],{windowsHide:true,env:{...process.env,SCB_OPEN:target}});
