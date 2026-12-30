import {user,admin,identify,call,local,db} from './club-access.js';
async function manage(action,{id=null,email=null}={}){
  if(local)return call(action,{id});
  const {data,error}=await db.rpc('club_admin',{action,member_id:id,address:email});
  if(error)throw Error('Operazione non riuscita. Verifica il profilo e l’indirizzo email.');
  return data;
}
const host=document.createElement('div');
const bar=host.attachShadow({mode:'open'});
const text=(tag,content)=>{const el=document.createElement(tag);el.textContent=content;return el;};
const button=(caption,run)=>{
  const el=text('button',caption);
  el.type='button';
  el.onclick=async()=>{el.disabled=true;try{await run();}catch(e){error.textContent=e.message;}finally{el.disabled=false;}};
  return el;
};
const error=text('p','');
error.setAttribute('role','alert');
function popup(title){
  const dialog=document.createElement('dialog');
  const close=button('Chiudi',()=>dialog.close());
  close.className='close';
  dialog.append(close,text('h2',title),error);
  error.textContent='';
  dialog.onclose=()=>dialog.remove();
  bar.append(dialog);
  dialog.showModal();
  return dialog;
}
function login(code){
  const dialog=popup(code?'Attiva il tuo profilo':'Accesso soci');
  const form=document.createElement('form');
  form.innerHTML=`<label>Email<input type="email" autocomplete="username" required></label>
    <label>Password<input type="password" autocomplete="${code?'new':'current'}-password" required minlength="${code?12:1}" maxlength="256"></label>
    <button>${code?'Attiva profilo':'Accedi'}</button>`;
  dialog.append(text('p',local?'Solo su questo PC. Usa una password di prova di almeno 12 caratteri, diversa da quella reale.':code?'Inserisci l’email associata all’invito e una password di almeno 12 caratteri.':'Accesso riservato ai soci invitati.'),form);
  const [email,password,submit]=form.elements;
  email.focus();
  form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;
    try{
      if(local)await call(code?'activate':'login',{email:email.value,password:password.value,code});
      else if(code){
        const {data,error:failure}=await db.auth.signUp({email:email.value.trim(),password:password.value,
          options:{data:{club_invite:code},emailRedirectTo:location.origin+'/'}});
        if(failure) throw Error('Attivazione non riuscita. Controlla email, invito e disponibilità del servizio email.');
        if(!data.session){
          form.replaceWith(text('p','Apri il messaggio di conferma ricevuto via email, poi torna qui e scegli Accedi.'));
          return;
        }
      }else {
        const {error:failure}=await db.auth.signInWithPassword({email:email.value,password:password.value});
        if(failure) throw Error('Credenziali non valide.');
        await identify();
        if(!user){await db.auth.signOut();throw Error('Profilo non abilitato.');}
      }
      location.reload();
    }catch(e){error.textContent=e.message;submit.disabled=false;}
  };
}
async function management(){
  const dialog=popup('Soci del club');
  const notice=text('div','');
  dialog.append(text('p','Gli inviti sono monouso e validi per 48 ore. Nessuna email viene inviata.'),notice);
  for(const person of await manage('members')){
    const row=text('div','');
    row.className='row';
    row.append(text('strong',person.name),text('span',person.role==='admin'?'Amministratore':!person.enabled?'Sospeso':person.active?'Attivo':'Da attivare'));
    if(!person.active&&person.enabled) row.append(button('Crea invito',async()=>{
      const email=local?null:prompt('Email personale di '+person.name+' per il collegamento riservato');
      if(!local&&!email)return;
      const code=await manage('invite',{id:person.id,email});
      const link=text('a','Attiva profilo di '+person.name);
      link.href=location.origin+'/#invito='+code;
      notice.replaceChildren(link,text('p','Copia il collegamento per il socio. Un nuovo invito annulla il precedente.'));
      dialog.scrollTop=0;
    }));
    if(person.role!=='admin') row.append(button(person.enabled?'Sospendi':'Riattiva',async()=>{
      if(!confirm((person.enabled?'Sospendere':'Riattivare')+' il profilo di '+person.name+'?'))return;
      await manage('toggle',{id:person.id});dialog.close();await management();
    }));
    dialog.append(row);
  }
}
function score(row){
  if(!row)return '—';
  if(row.title)return row.title;
  if(row.team||row.status)return row.team||row.status;
  const x=row.hg??row.home_score,y=row.ag??row.away_score;
  return x==null?'Da giocare':x+'–'+y+(row.hp!=null?' ('+row.hp+'–'+row.ap+')':'');
}
async function audit(){
  const dialog=popup('Ultime modifiche');
  const items=await manage('audit');
  const labels={candidates:'Iscrizioni',historical_articles:'Articoli',league_matches:'Campionato',cup82_matches:'Coppa Italia',fa82_matches:'FA Cup'};
  if(!items.length)dialog.append(text('p','Nessuna modifica registrata nel registro.'));
  for(const i of items){
    const row=text('div','');row.className='row';
    row.append(text('strong',i.name+' · '+new Date(i.at).toLocaleString('it-IT')),text('span',labels[i.entity]+' · '+i.item),text('span',score(i.previous)+' → '+score(i.updated)));
    dialog.append(row);
  }
}
export async function startAccess(){
  document.body.prepend(host);
  bar.innerHTML=`<style>
  :host{display:block;font:14px/1.35 "Segoe UI",sans-serif;color:white}
  .bar{background:#123866;display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:6px 4%}
  .bar span:first-child{margin-right:auto;font-size:12px}
  button{font:inherit;font-weight:600;cursor:pointer;background:#135a9d;color:white;border:0;border-radius:4px;padding:7px 12px}
  .bar button{background:#fff;color:#123866}
  button:disabled{opacity:.55}
  dialog{width:min(570px,86vw);max-height:80vh;padding:20px;border:0;border-radius:10px;color:#143656}
  dialog::backdrop{background:#071d38b0}
  h2{margin:0 0 15px}
  .close{float:right}
  label,input{display:block;margin:6px 0 14px}
  input{box-sizing:border-box;width:100%;font-size:16px;padding:10px;border:1px solid #90abbe;border-radius:4px}
  .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid #dae4ed;padding:9px 0}
  .row strong{margin-right:auto}
  [role=alert]{color:#a31e25}
  </style><div class="bar"></div>`;
  const line=bar.querySelector('.bar');
  let failed=false;
  try{await identify();}catch{failed=true;}
  line.append(text('span',failed?'Accesso non disponibile':local?'Ambiente locale · Dati di prova':'Subbuteo Club Brescia'));
  if(user){
    line.append(text('strong',user.name+(admin?' · Amministratore':' · Socio')));
    if(admin)line.append(button('Soci',management),button('Registro',audit));
    line.append(button('Esci',async()=>{if(local)await call('logout');else await db.auth.signOut();location.reload();}));
  }else if(!failed){
    line.append(button('Accedi',()=>login()));
    if(/^#invito=[a-f0-9]{64}$/.test(location.hash)){
      const code=location.hash.slice(8);
      history.replaceState(null,'',location.pathname);
      login(code);
    }
  }
  if(!local&&db){
    const original=user?.id;
    const check=async()=>{
      if(document.hidden)return;
      try{await identify();if(user?.id!==original)location.reload();}catch{}
    };
    document.addEventListener('visibilitychange',check);
    setInterval(check,60000);
  }
  if(local){
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    document.addEventListener('visibilitychange',async()=>{
      if(!document.hidden){try{if((await call('me'))?.id!==user?.id)location.reload();}catch{}}
    });
  }
}
