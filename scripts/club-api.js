import {localPool} from './club-pg.js';
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const hash=promisify(scrypt);
const digest=s=>createHash('sha256').update(s).digest('hex');
const random=()=>randomBytes(32).toString('hex');
const derive=(pass,salt)=>hash(pass,salt,64,{N:32768,r:8,p:3,maxmem:67108864});
const reads={
 candidates:'select id,name,ranking,team,status,undecided,version,kit from candidates order by ranking',
 kit_catalog:'select * from kit_catalog order by team_name',
 historical_articles:'select slug,country,season,league,title,summary,paragraphs,comment,rules,standings,sources,published_at from historical_articles order by published_at desc',
 league_matches:"select * from league_matches where season_id='2027' and division=$1 order by round,id",
 league_entries:"select * from league_entries where season_id='2027' and division=$1 order by seed",
 fa82_teams:"select t.*,case when c.name is not null then json_build_object('name',c.name) end as candidates from fa82_teams t left join candidates c on c.id=t.owner_id",
 fa82_matches:'select * from fa82_matches',cup82_matches:'select * from cup82_matches'
};
const cup=['p_id','p_revision','p_hg','p_ag','p_hp','p_ap'];
const writes={save_registration:['candidate_id','expected_version','new_team','new_status','new_kit'],
  save_match_result:['match_id','expected_version','new_home','new_away'],assign_fa82:['p_team','p_previous','p_owner'],save_fa82:cup,save_cup82:cup,publish_historical_article:['article']};
const fail=(msg='Accesso non autorizzato')=>{throw Object.assign(Error(msg),{client:true})};
const attempts=new Map();
export function clubApi(db=localPool()){
 return async function(req,res){
   res.setHeader('Content-Type','application/json; charset=utf-8');
   res.setHeader('Cache-Control','no-store');
   const send=o=>res.end(JSON.stringify(o));
   let c;
   try{
    if(!/^127\.0\.0\.1:\d+$/.test(req.headers.host)||req.headers.origin!=='http://'+req.headers.host||
       req.method!=='POST'||req.headers['content-type']!=='application/json')fail();
    let raw='';
    req.setEncoding('utf8');
    for await(const part of req){raw+=part;if(raw.length>150000)fail();}
    const {action,name,args={},id,code,password,email}=JSON.parse(raw);
    const token=req.headers.cookie?.match(/(?:^|; *)scb_local=([a-f0-9]{64})/)?.[1]||'';
    const cookie=value=>res.setHeader('Set-Cookie','scb_local='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(value?28800:0));
    c=await db.connect();
    const q=(sql,p=[])=>c.query(sql,p);
    await q('begin');
    await q("set local statement_timeout='5s'");
    const me=(await q(`select a.candidate_id id,m.name,a.role,a.user_id from club_private.sessions s
      join club_private.access a using(user_id) join public.candidates m on m.id=a.candidate_id
      where s.digest=$1 and s.expires>now() and a.enabled for share of a`,[digest(token)])).rows[0];
    let data=null;
    if(action==='me') data=me?{id:me.id,role:me.role,name:me.name}:null;
    else if(action==='logout'){
      await q('delete from club_private.sessions where digest=$1',[digest(token)]);cookie('');
    }else if(action==='activate'||action==='login'){
      const address=String(email||'').trim().toLowerCase();
      if(!/^\S+@\S+\.\S+$/.test(address)||address.length>254||typeof password!=='string'||password.length>256)fail('Controlla email e password.');
      const now=Date.now(),recent=(attempts.get(address)||[]).filter(t=>t>now-300000);
      if(recent.length>=6)fail('Troppi tentativi. Riprova tra cinque minuti.');
      attempts.set(address,[...recent,now]);
      let uid;
      if(action==='activate'){
        if(password.length<12)fail('Usa almeno 12 caratteri.');
        const invitation=(await q('delete from club_private.invites where digest=$1 and expires>now() returning candidate_id',[digest(String(code))])).rows[0];
        if(!invitation)fail('Invito scaduto o già utilizzato.');
        const salt=random(), verifier=salt+':'+(await derive(password,salt)).toString('hex');
        uid=(await q('insert into auth.users(email,verifier) values($1,$2) returning id',[address,verifier])).rows[0].id;
        if(!(await q('update club_private.access set user_id=$1 where candidate_id=$2 and enabled and user_id is null',[uid,invitation.candidate_id])).rowCount)fail();
      }else{
        const account=(await q('select u.id,u.verifier from auth.users u join club_private.access a on a.user_id=u.id where email=$1 and enabled',[address])).rows[0];
        const [salt,value]=account?.verifier.split(':')||[random(),''];
        const result=await derive(password,salt);
        if(!account||!timingSafeEqual(result,Buffer.from(value,'hex')))fail('Credenziali non valide o accesso sospeso.');
        uid=account.id;
      }
      attempts.delete(address);
      const secret=random();
      await q('delete from club_private.sessions where expires<=now() or digest=$1',[digest(token)]);
      await q("insert into club_private.sessions values($1,$2,now()+interval '8 hours')",[digest(secret),uid]);
      cookie(secret);
    }else if(action==='read'||action==='write'){
      if(action==='read'){
        if(!Object.hasOwn(reads,name))fail();
        await q('set local role anon');
        data=(await q(reads[name],name.startsWith('league_')?[args.division]:[])).rows;
      }else{
        if(!me||!Object.hasOwn(writes,name))fail();
        if(me.role!=='admin'&&(name==='assign_fa82'||name==='publish_historical_article'||
          (name==='save_registration'&&(args.candidate_id!==me.id||args.new_status!=='confirmed'))||
          (name==='save_match_result'&&args.new_home==null)||(name.startsWith('save_')&&cup===writes[name]&&args.p_hg==null)))fail();
        await q("select set_config('request.jwt.claim.sub',$1,true)",[me.user_id]);
        await q('set local role authenticated');
        const keys=writes[name];
        const {rows}=await q('select * from public.'+name+'('+keys.map((_,i)=>'$'+(i+1)).join(',')+')',keys.map(k=>args[k]));
        data=name==='publish_historical_article'?rows[0][name]:rows;
      }
    }else{
      if(me?.role!=='admin')fail();
      if(action==='members'){
        data=(await q(`select c.id,c.name,a.role,a.enabled,a.user_id is not null as active from candidates c join club_private.access a on c.id=a.candidate_id order by ranking`)).rows;
      }else if(action==='invite'){
        const invite=random();
        const r=await q(`insert into club_private.invites select candidate_id,$1,now()+interval '48 hours'
          from club_private.access where enabled and candidate_id=$2 and user_id is null
          on conflict(candidate_id) do update set digest=excluded.digest,expires=excluded.expires`,[digest(invite),id]);
        if(!r.rowCount)fail();
        data=invite;
      }else if(action==='toggle'){
        if(!(await q("update club_private.access set enabled=not enabled where role='member' and candidate_id=$1",[id])).rowCount)fail();
        await q('delete from club_private.sessions where user_id=(select user_id from club_private.access where candidate_id=$1)',[id]);
        await q('delete from club_private.invites where candidate_id=$1',[id]);
      }else if(action==='audit'){
        data=(await q(`select a.at,c.name,a.entity,a.item, a.previous,a.updated from club_private.audit a join candidates c on c.id=a.actor order by a.id desc limit 100`)).rows;
      }else fail();
    }
    await q('commit');
    send({data});
   }catch(e){
    await c?.query('rollback').catch(()=>{});
    res.statusCode=e.code==='42501'||e.client?403:400;
    send({error:{code:e.code||'LOCAL',message:e.client?e.message:e.code==='42501'?'Operazione riservata. Verifica il tuo accesso.':e.code==='P0001'?e.message:'Operazione locale non riuscita.'}});
   }finally{c?.release();}
 };
}
