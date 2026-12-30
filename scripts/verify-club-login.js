import {localPool} from './club-pg.js';
import {clubApi} from './club-api.js';
import {createServer} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const pool=localPool(),c=await pool.connect();
const q=(sql,p)=>c.query(sql,p);
// All HTTP requests use savepoints inside one outer test transaction.
const server=createServer(clubApi({connect:async()=>({
  query:async(sql,p)=>{if(sql==='commit')await q('reset role');return q(({begin:'savepoint request',commit:'release savepoint request',rollback:'rollback to savepoint request'})[sql]||sql,p)},
  release(){}
})}));
try{
 await q('begin');
 await q("update club_private.access set enabled=true,user_id=null where candidate_id in ('p1','p2')");
 const code=randomBytes(32).toString('hex');
 await q("insert into club_private.invites values('p1',$1,now()+interval '1 minute') on conflict(candidate_id) do update set digest=excluded.digest,expires=excluded.expires",[createHash('sha256').update(code).digest('hex')]);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const password=randomBytes(32).toString('hex');
 function client(){
  let cookie='';
  return async(action,params={},expected=200)=>{
    const res=await fetch(origin,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({action,...params})});
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
    const payload=await res.json();
    assert.equal(res.status,expected,action+' '+(payload.error?.message||''));
    return payload.data;
  };
 }
 const admin=client(),member=client();
 const email='admin-test@example.invalid';
 await admin('activate',{email,password,code});
 assert.equal((await admin('me')).role,'admin');
 assert.equal((await admin('members')).length,14);
 await admin('logout');
 assert.equal(await admin('me'),null);
 await admin('login',{email,password});
 const ticket=await admin('invite',{id:'p2'});
 await member('activate',{email:'member-test@example.invalid',password,code:ticket});
 await member('activate',{email:'unused@example.invalid',password,code:ticket},403);
 assert.equal((await member('me')).role,'member');
 await member('members',{},403);
 const game=(await member('read',{name:'league_matches',args:{division:'A'}}))[0];
 const change={name:'save_match_result',args:{match_id:game.id,expected_version:game.version,new_home:3,new_away:2}};
 await member('write',change);
 assert.ok((await admin('audit')).some(r=>r.name==='Rudy'&&r.item===game.id));
 await admin('toggle',{id:'p2'});
 assert.equal(await member('me'),null);
 await member('write',change,403);
 console.log('OK: attivazione, invito monouso, login, logout, sessione, correzione, registro e revoca');
}finally{
 server.close();await q('rollback');c.release();await pool.end();
}
