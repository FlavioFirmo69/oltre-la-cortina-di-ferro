import {db,user,admin,source,local,canEdit} from './club-access.js';
import './fa.css';
import {readTeams,readMatches,saveMatch} from './fa-cloud.js';
import {bracket,change,titles,storageKey} from './fa-bracket.js';
import original from './fa-original.jpeg';

document.title='FA Cup 1982 · Subbuteo Club Brescia';
document.querySelector('meta[name=theme-color]').content='#153e31';
document.querySelector('meta[name=description]').content='FA Cup 1981–82. Tabellone e risultati del Subbuteo Club Brescia.';
const kits=new Map(), owners=new Map();
let version=-1,rounds=bracket(),busy=false,reading=false,live=false;
const destination=new Map(rounds.flat().flatMap(g=>g.sources.map(id=>[id,g.id])));
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const editable=new Map();
let members=[], generation=0;
function chooseOwner(name){
  if(busy) return;
  const dialog=document.createElement('dialog');
  dialog.className='owner-picker';
  dialog.setAttribute('aria-labelledby','owner-title');
  dialog.innerHTML=`<h2 id="owner-title">${escapeText(name)}</h2>
    <p>Scegli un giocatore per tutta la FA Cup</p>
    <div class="owner-list">${members.map(({id,name:label})=>
      `<button data-id="${id}" aria-pressed="${editable.get(name)===id}">${escapeText(label)}</button>`).join('')}</div>
    ${admin&&editable.get(name)?'<button data-id="">Nessun giocatore</button>':''}
    <button class="cancel">Annulla</button>`;
  dialog.querySelectorAll('[data-id]').forEach(button=>button.onclick=()=>{
    dialog.close();
    void assign(name,button.dataset.id||null);
  });
  dialog.querySelector('.cancel').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();void refresh();};
  document.body.append(dialog);
  dialog.showModal();
}
async function assign(name,next){
  const previous=editable.get(name);
  if(busy || previous===next) return;
  busy=true;
  generation++;
  const message=document.querySelector('main > p[role=status]:not(#fa-sync)');
  message.textContent='Salvataggio in corso…';
  document.querySelectorAll('[data-owner],[data-game]').forEach(el=>el.disabled=true);
  try{
    const {error}=await db.rpc('assign_fa82',{p_team:name,p_previous:previous,p_owner:next});
    if(error) throw error;
    editable.set(name,next);
    if(next) owners.set(name,members.find(m=>m.id===next).name);
    else owners.delete(name);
    message.textContent=name+(next?' · '+owners.get(name):' · Nessun giocatore');
  }catch{
    message.textContent='Assegnazione non confermata. Verifica i dati aggiornati e riprova.';
  }finally{
    busy=false;
    render();
    void refresh();
  }
}
function team(game,i){
  const name=game.teams[i];
  if(!name) return `<div class="team waiting">Vincente gara ${game.sources[i]}</div>`;
  const member=owners.get(name);
  const clickable=user && editable.has(name) && (admin || editable.get(name)==null);
  const tag=clickable?'button':'div';
  const attrs=clickable?`data-owner="${name}" aria-haspopup="dialog" title="Scegli giocatore" ${busy?'disabled':''}`:'';
  return `<${tag} ${attrs} class="team ${name===game.winner?'won':''}"><span>${name}${member?`<small>${escapeText(member)}</small>`:''}</span><i class="${kits.get(name)}" aria-hidden="true"></i></${tag}>`;
}
const root=document.querySelector('#app');
root.innerHTML=`
<header><a href="/"><span class="crest"></span>Subbuteo Club Brescia</a><a href="${original}" target="_blank" rel="noopener">Locandina originale ↗</a></header>
<main>
<div class="title"><span>THE FOOTBALL ASSOCIATION CHALLENGE CUP</span>
<h1>The FA Cup <strong>1981–82</strong></h1>
<p id="champion"></p></div>
<nav aria-label="Fase del torneo">${titles.map((title,i)=>`<button data-round="${i}">${title}</button>`).join('')}</nav>
<div class="tools"><label>Cerca <input type="search" placeholder="Squadra o socio"></label><output aria-live="polite"></output></div>
<p class="hint">${user?'Seleziona + o il punteggio per inserire o correggere un risultato.':'Consultazione pubblica.'} I rigori sono tra parentesi.${user?' Tocca una squadra libera per scegliere un giocatore. La scelta è facoltativa e si salva subito.':''}</p>
<p id="fa-sync" role="status">Connessione a Supabase…</p>
<div id="fa-legacy" hidden></div>
<p role="status"></p>
<div class="labels"><span>N°</span><span>Casa</span><span>Trasferta</span></div>
<ol></ol>
<p id="empty" hidden>Nessun incontro trovato.</p>
<footer>64 squadre · 63 incontri <a href="#">Torna in alto ↑</a></footer>
</main>`;
const input=document.querySelector('input');
let stage=0;
function render(){
  const winner=rounds.at(-1)[0].winner;
  document.querySelector('#champion').textContent=winner?'Vincitrice · '+winner:'Third Round Proper · Subbuteo Club Brescia';
  document.querySelectorAll('nav button').forEach((el,i)=>{
    el.setAttribute('aria-pressed',String(i===stage));
    el.onclick=()=>{stage=i;input.value='';render();};
  });
  const q=input.value.trim().toLowerCase();
  const games=rounds[stage].filter(g=>!q || g.teams.some(n=>n&&[n,owners.get(n)].some(v=>v?.toLowerCase().includes(q))));
  document.querySelector('output').textContent=games.length+' / '+rounds[stage].length+' incontri';
  document.querySelector('#empty').hidden=games.length>0;
  document.querySelector('ol').innerHTML=games.map(g=>{
    const ready=g.teams.every(Boolean);
    const result=g.score?g.score.join('–')+(g.pens?'<small>('+g.pens.join('–')+')</small>':''):'+';
    const button=ready&&user?`<button data-game="${g.id}" aria-label="Risultato gara ${g.id}, ${g.teams.join(' contro ')}" ${version>=0&&!busy?'':'disabled'}>${result}</button>` : g.score?`<em>${result}</em>`:'<em>vs</em>';
    return `<li><b>${g.id}</b>${team(g,0)}${button}${team(g,1)}</li>`;
  }).join('');
  document.querySelectorAll('[data-owner]').forEach(el=>el.onclick=()=>chooseOwner(el.dataset.owner));
  document.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>edit(games.find(g=>g.id===Number(b.dataset.game))));
}
function edit(game){
  const dialog=document.createElement('dialog');
  const fields=(values,label)=>game.teams.map((name,i)=>`<label>${name}<input aria-label="${label} ${name}" type="number" min="0" max="99" required inputmode="numeric" value="${values?.[i]??''}"></label>`).join('');
  dialog.innerHTML=`<form><h2>${titles[stage]} · Gara ${game.id}</h2>
  ${fields(game.score,'Gol')}<fieldset hidden disabled><legend>Rigori</legend>${fields(game.pens,'Rigori')}</fieldset>
  <p role="alert"></p><button>Salva risultato</button> <button type="button" class="cancel">Annulla</button>
  ${admin&&game.score?'<button type="button" class="remove">Cancella risultato</button>':''}</form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'), field=form.querySelector('fieldset');
  const inputs=[...form.querySelectorAll('input')];
  const values=()=>inputs.map(i=>i.valueAsNumber);
  function update(){
    const [a,b,x,y]=values();
    field.disabled=field.hidden=a!==b;
    inputs[3].setCustomValidity(!field.disabled&&x===y?'I rigori devono indicare una vincente.':'');
    if(field.disabled) inputs[2].value=inputs[3].value='';
  }
  form.oninput=update;
  update();
  async function save(result){
    if(busy) return;
    const {lost}=change(rounds,game.id,result);
    if(!admin&&lost.length){form.querySelector('[role=alert]').textContent='Questa correzione annullerebbe altre gare. Rivolgiti a Flavio.';return;}
    if((!result||lost.length)&&!confirm((result?'Cambiare la vincente?':'Cancellare il risultato?')+
      (lost.length?' Verranno annullati anche i risultati delle gare '+lost.join(', ')+'.':''))) return;
    busy=true;
    const buttons=[...form.querySelectorAll('button')];
    buttons.forEach(el=>el.disabled=true);
    try {
      const updated=await saveMatch(db,game.id,version,result);
      rounds=updated.rounds;
      version=updated.version;
    } catch(error) {
      form.querySelector('[role=alert]').textContent=error.code==='P0001'
        ? 'Risultato non salvato. Il tabellone è cambiato. Chiudi e riapri la gara.'
        : 'Salvataggio non confermato. Controlla la connessione e ricarica la pagina.';
      return;
    } finally {
      busy=false;
      buttons.forEach(el=>el.disabled=false);
    }
    const winner=rounds.flat().find(g=>g.id===game.id).winner;
    const next=destination.get(game.id);
    document.querySelector('main > p[role=status]:not(#fa-sync)').textContent=winner?(next?winner+' passa alla gara '+next+'.':winner+' vince la FA Cup!'):'Risultato cancellato.';
    dialog.close();
    render();
    document.querySelector('[data-game="'+game.id+'"]')?.focus({preventScroll:true});
  }
  form.onsubmit=e=>{e.preventDefault();save({score:values().slice(0,2),pens:field.disabled?null:values().slice(2)});};
  form.querySelector('.cancel').onclick=()=>dialog.close();
  if(admin&&game.score) form.querySelector('.remove').onclick=()=>save(null);
  dialog.onclose=()=>{dialog.remove();void refresh();};
  dialog.showModal();
}
input.oninput=()=>{if(version>=0)render();};
const sync=document.querySelector('#fa-sync');
function showLegacy(){
  const box=document.querySelector('#fa-legacy');
  try {
    const local=bracket(JSON.parse(localStorage.getItem(storageKey)??'{}')).flat();
    const saved=rounds.flat();
    const different=local.filter(g=>g.score && JSON.stringify(g)!==JSON.stringify(saved[g.id-1]));
    if(!different.length) return;
    box.textContent='Risultati precedenti di questo browser diversi da Supabase, da verificare prima di inserirli: '+
      different.map(g=>g.id+' · '+g.teams.join(' – ')+' '+g.score.join('–')+(g.pens?' ('+g.pens.join('–')+')':'')).join('; ');
  } catch {box.textContent='Impossibile controllare il vecchio archivio del browser.';}
  box.hidden=false;
}
async function refresh(){
  if(!db||busy||reading||document.hidden) return;
  reading=true;
  try {
    const first=version<0;
    const current=generation;
    const [state,teams,list]=await Promise.all([readMatches(db),readTeams(db),
      first&&user?db.from('candidates').select('id,name').order('name'):null]);
    if(list?.error) throw list.error;
    if(list) members=list.data.sort((a,b)=>a.name.localeCompare(b.name,'it'));
    if(current!==generation||busy||state.version<version) return;
    const changed=teams.some(t=>owners.get(t.name)!==t.candidates?.name ||
      (!t.owner_fixed && editable.get(t.name)!==t.owner_id));
    if(state.version>version||changed){
      if(document.querySelector('dialog[open]')){
        sync.textContent='Tabellone aggiornato altrove. Chiudi il modulo per vedere le modifiche.';
        return;
      }
      owners.clear();
      editable.clear();
      for(const t of teams){
        if(!t.owner_fixed) editable.set(t.name,t.owner_id);
        kits.set(t.name,t.kit);
        if(t.owner_id) owners.set(t.name,t.candidates.name);
      }
      rounds=state.rounds;
      version=state.version;
      if(first&&!local) showLegacy();
      else if(!first) document.querySelector('main > p[role=status]:not(#fa-sync)').textContent='Tabellone aggiornato da un altro dispositivo.';
      render();
    }
    sync.textContent=source+(live?' · In diretta':' · Aggiornamento periodico');
  }catch{
    sync.textContent=version<0?'Archivio non raggiungibile. Nuovo tentativo tra 15 secondi.':'Connessione interrotta. Ultimi dati disponibili.';
  }finally{reading=false;}
}
if(db){
  const channel=db.channel('fa82-'+Date.now()).on('postgres_changes',
    {event:'UPDATE',schema:'public',table:'fa82_matches'},()=>void refresh())
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'fa82_teams'},()=>void refresh())
    .subscribe(status=>{live=status==='SUBSCRIBED';void refresh();});
  const timer=setInterval(refresh,15000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    clearInterval(timer);
    document.removeEventListener('visibilitychange',refresh);
    void db.removeChannel(channel);
  });
  void refresh();
}else sync.textContent='Configurazione Supabase mancante.';
