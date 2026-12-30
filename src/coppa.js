import {db,user,admin,source,local,canEdit} from './club-access.js';
import {knockout,records} from './coppa-knockout.js';
import './coppa.css';
import {fixtures,snapshot} from './coppa-local.js';
import {readCup,writeCup} from './coppa-cloud.js';
let current, busy=false, loading=false, live=false, legacyWarning='';
const groupIds=['G7-10','G8-9','G8-10'];
const failure=e=>e?.code==='P0001'?'Un altro dispositivo ha aggiornato la Coppa. Ricarica prima di riprovare.':'Salvataggio non confermato. Controlla la rete e ricarica prima di riprovare.';
import {standings,compare} from './coppa-table.js';
import poster from './coppa.svg';

document.title = 'Coppa Italia 1982 · Subbuteo Club Brescia';
document.querySelector('meta[name=theme-color]').content='#142e49';
document.querySelector('meta[name=description]').content='Coppa Italia 1982 del Subbuteo Club Brescia. Gironi, classifiche e risultati.';
const played = game => game[2] !== null && game[3] !== null;
const columns = ['pt','g','v','n','p','gf','gs','dr'];

function bracket(rounds) {
  return ['Ottavi di finale','Quarti','Semifinali','Finale'].map((title,r)=>{
    const games=rounds[r].map(({id,sides,ready,scores,winner,penalties})=>{
      const action=scores?'Modifica':'Inserisci';
      const head=user&&ready ? `<button type="button" data-cup="${id}" aria-label="${action} risultato ${id}">${id} · ${action} ✎</button>` : `<b>${id}</b>`;
      const lines=sides.map(({name,label},i)=>`<div class="${winner && name===winner?'won':''}">${scores?`<strong class="goals">${scores[i]}${penalties?' ('+penalties[i]+')':''}</strong>`:''}${name?`<strong>${name}</strong> ${r?'':`<span>${label}</span>`}`:`<em>${label}</em>`}</div>`);
      return `<div class="tie-card">${head}${lines.join('')}</div>`;
    });
    return `<div class="stage"><h3>${title}</h3><div>${games.join('')}</div></div>`;
  }).join('');
}

function editMatch(match,commit){
  const {id,teams,scores,penalties}=match;
  const dialog=document.createElement('dialog');
  dialog.className='cup-editor';
  dialog.setAttribute('aria-labelledby','cup-title');
  dialog.innerHTML=`<form>
    <h2 id="cup-title">${id==='FIN'?'Finale':id} · Risultato</h2>
    ${teams.map((name,i)=>`<label>${name}<input required type="number" min="0" max="99" inputmode="numeric" value="${scores?.[i]??''}"></label>`).join('')}
    <fieldset hidden><legend>Rigori</legend>
    ${teams.map((team,i)=>`<label>${team}<input type="number" min="0" max="99" inputmode="numeric" value="${penalties?.[i]??''}"></label>`).join('')}
    </fieldset>
    <p role="alert"></p>
    <button>Salva</button> <button type="button" class="cancel">Annulla</button>
    ${admin&&scores?'<button type="button" class="remove">Cancella risultato</button>':''}
  </form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'), field=form.querySelector('fieldset');
  const inputs=[...form.querySelectorAll('input')];
  const values=()=>inputs.map(el=>el.valueAsNumber);
  function update(){
    const [a,b,x,y]=values();
    field.hidden=field.disabled=a!==b;
    inputs[2].required=inputs[3].required=!field.hidden;
    inputs[3].setCustomValidity(!field.hidden && x===y?'I rigori devono indicare una vincente.':'');
    if(field.hidden) inputs[2].value=inputs[3].value='';
  }
  form.oninput=update;
  update();
  dialog.onclose=()=>dialog.remove();
  form.querySelector('.cancel').onclick=()=>dialog.close();
  async function apply(entry){
    try {
      if(await commit(id,entry)) dialog.close();
    } catch(e) { form.querySelector('[role=alert]').textContent=failure(e); }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    apply({teams,scores:values().slice(0,2),penalties:field.hidden?null:values().slice(2)});
  };
  if(admin&&scores) form.querySelector('.remove').onclick=()=>apply(null);
  dialog.showModal();
}

function group(games,i) {
  const rows = standings(games);
  const done = games.filter(played).length;
  const complete = done === games.length;
  const cutoff = rows[1];
  const contested = compare(rows[2],cutoff) === 0;
  const tied = compare(rows[0],cutoff) === 0;
  const note = !complete ? 'Classifica provvisoria' :
    contested ? rows.filter(t=>compare(t,cutoff)===0).map(t=>t.name).join(' e ')+' a pari punti per il secondo posto.' :
    tied && i===5 ? 'Genoa primo e Foggia secondo per decisione del club.' :
    tied ? 'Entrambe qualificate. Primo posto da definire.' :
    i===1 ? 'Palermo secondo per gol fatti (7 contro 5) dopo il 2–2 e la stessa differenza reti (+2).' :
    i===3 ? 'Sambenedettese seconda per lo scontro diretto vinto 1–0 sul Brescia.' :
    i===4 ? 'Punti negli scontri reciproci tra le tre squadre a quota 3 — Napoli 3, Bari 2, Lazio 1.' : 'Prime due qualificate';
  return `<section id="girone-${i+1}">
    <h2>Girone ${i+1} <small>${done} / 10 giocate</small></h2>
    <table aria-label="Classifica girone ${i+1}"><thead><tr><th>Squadra</th>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((t,j)=>{
      const state = !complete ? '' : compare(t,cutoff)<0 || (!contested && j<2) ? 'qualified' : compare(t,cutoff)===0 ? 'tie' : '';
      return `<tr class="${state}"><th scope="row">${t.name}</th>${columns.map(c=>`<td>${t[c]}</td>`).join('')}</tr>`;
    }).join('')}</tbody></table>
    <p>${note}</p>
    <details open><summary>Partite e risultati</summary>${games.map(g=>`<div class="game"><span>${g[0]}</span><b>${played(g)?g[2]+' – '+g[3]:'Da giocare'}</b><span>${g[1]}</span></div>`).join('')}</details>
  </section>`;
}
function render(message='') {
  const state=current,available=!!db;
  const {groups,games,rounds}=state;
  const champion=rounds[3][0].winner;
  const count=groups.flat().filter(played).length;
  const forms=games.map(([a,b,x,y],i)=>!user?`<a href="#girone-${fixtures[i][0]}">${a} – ${b} · ${x===null?'Da giocare':x+'–'+y}</a>`:`
    <form data-match="${i}">
      <a href="#girone-${fixtures[i][0]}">Girone ${fixtures[i][0]} ↓</a>
      ${[[a,x],[b,y]].map(([team,score])=>`<label>${team}<input type="number" min="0" max="99" required inputmode="numeric" value="${score??''}"></label>`).join('')}
      <button ${available?'':'disabled'}>${x===null?'Salva risultato':'Aggiorna risultato'}</button>
    </form>`).join('');
document.querySelector('#app').innerHTML = `
<header><a href="/"><span class="crest"></span>Subbuteo Club Brescia</a><small>Partite libere</small></header>
<main>
<div class="hero"><img src="${poster}" alt=""><div><small>Fase a gironi · ${count} di 80 partite</small>
<h1>Coppa Italia 1982</h1>
<p>40 squadre in 8 gironi di sola andata. Ogni incontro è libero, senza assegnazioni fisse ai soci.</p>
<p><strong>Ottavi di finale</strong> · Passano le prime due di ogni girone. Ogni prima affronterà una seconda. <a href="#ottavi">Vedi gli incroci ↓</a></p></div></div>
<h2>Ultime tre partite</h2>
<p><span id="sync">${source} · ${live?'In diretta':'Aggiornamento periodico'}</span>. I 77 risultati del foglio Excel sono bloccati.</p>
<div class="pending">${forms}</div>
<p role="status">${message}</p>
<button id="backup" ${available?'':'disabled'}>Esporta archivio JSON</button>
<h2 id="ottavi">Tabellone fase finale</h2>
<p>${user?'Seleziona Inserisci quando entrambe le squadre sono note. ':''}I rigori sono indicati tra parentesi.</p>
<p id="progress" role="status">${champion?'🏆 Vincitrice della Coppa Italia 1982 · '+champion:message}</p>
<div class="bracket">
${bracket(rounds)}
</div>
<p class="key">Il Pisa è primo grazie al 3–0 sul Monza. I posti in corsivo si aggiornano con i risultati dei gironi.</p>
<h2>Gironi e classifiche</h2>
<nav aria-label="Vai al girone">${groups.map((_,i)=>`<a href="#girone-${i+1}" aria-label="Girone ${i+1}">${i+1}</a>`).join('')}</nav>
<p>Vittoria 2 punti · Pareggio 1 · Sconfitta 0. A pari punti contano, in ordine, scontro diretto, differenza reti e gol fatti nel girone. Fra tre o più squadre si considerano i punti negli scontri reciproci.</p>
<p class="key"><strong>Verde</strong> · Qualificata a girone concluso</p>
<div class="grid">${groups.map(group).join('')}</div>
<footer>Risultati dal foglio Excel del club · ${source} <a href="#">Torna in alto ↑</a></footer>
</main>`;
  async function commit(id,entry,index=null){
    if(busy) return false;
    const changed=structuredClone(state);
    const results=records(rounds);
    if(index!==null) changed.games[index].splice(2,2,...entry);
    else if(entry) results[id]=entry;
    else delete results[id];
    const next=knockout(changed.groups,results);
    const kept=records(next);
    const lost=Object.keys(results).filter(code=>!kept[code]);
    if(!admin&&lost.length){alert('Questa correzione annullerebbe altre gare. Rivolgiti a Flavio.');return false;}
    const warning=lost.length?' Verranno cancellati anche i risultati di '+lost.join(', ')+' perché cambiano le squadre.':'';
    if((warning || !entry || (index!==null && played(games[index]))) &&
       !confirm((entry?'Confermi la modifica?':'Cancellare il risultato di '+id+'?')+warning)) return false;
    const drafts=Array.from(document.querySelectorAll('form[data-match] input'),el=>el.value);
    busy=true;
    const controls=[...document.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')];
    controls.forEach(el=>el.disabled=true);
    try {
      current=await writeCup(db,state.version,id??groupIds[index],index===null?entry?.scores:entry,entry?.penalties);
    } finally { busy=false; controls.forEach(el=>el.disabled=false); }
    const updated=next.flat().find(m=>m.id===id);
    render(index!==null?'Risultato salvato. Classifica e tabellone aggiornati.':
      updated.winner?id+' · Vince '+updated.winner+'. Tabellone aggiornato.':'Risultato cancellato.');
    document.querySelectorAll('form[data-match] input').forEach((el,j)=>{
      if(Math.floor(j/2)!==index) el.value=drafts[j];
    });
    if(id) document.querySelector('[data-cup="'+id+'"]')?.focus({preventScroll:true});
    return true;
  }
  document.querySelectorAll('[data-cup]').forEach(button=>{
    button.disabled=!available;
    button.onclick=()=>editMatch(rounds.flat().find(m=>m.id===button.dataset.cup),commit);
  });
  document.querySelectorAll('form[data-match]').forEach(form=>{
    form.onsubmit=async e=>{
      e.preventDefault();
      const i=Number(form.dataset.match);
      const scores=[...form.querySelectorAll('input')].map(el=>el.valueAsNumber);
      try { await commit(null,scores,i); }
      catch(error) { document.querySelector('[role=status]').textContent=failure(error); }
    };
  });
  document.querySelector('#backup').onclick=()=>{
    const archive={tournament:'Coppa Italia 1982',exportedAt:new Date().toISOString(),
      groups:groups.map((games,i)=>({group:i+1,matches:games.map(([home,away,homeGoals,awayGoals])=>({home,away,homeGoals,awayGoals})),table:standings(games)})),
      knockout:rounds.flat(),champion,decisions:[{group:6,first:'Genoa',second:'Foggia'}]};
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(archive,null,2)],{type:'application/json'}));
    link.download='coppa-italia-1982.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
}
function syncText(message){
  const el=document.querySelector('#sync');
  if(el) el.textContent=[message,legacyWarning].filter(Boolean).join(' · ');
}
function hasDraft(){
  return document.querySelector('dialog[open]') ||
    [...document.querySelectorAll('form[data-match] input')].some(el=>el.value!==el.defaultValue);
}
async function refresh(){
  if(loading || busy || document.hidden) return;
  loading=true;
  try {
    const next=await readCup(db);
    if(busy || (current && next.version<current.version)) return;
    if(!current || next.version>current.version){
      if(current && hasDraft()){
        syncText('Nuovi risultati disponibili. Ricarica per vederli prima di salvare');
        return;
      }
      const initial=!current;
      current=next;
      render();
      if(initial){
        if(/^#(ottavi|girone-[1-8])$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
        try {
          const old=local?current:snapshot(localStorage);
          if(old.games.some((g,i)=>played(g)&&String(g)!==String(current.games[i])) ||
            Object.entries(records(old.rounds)).some(([id,m])=>JSON.stringify(m)!==JSON.stringify(records(current.rounds)[id])))
            legacyWarning='Questo browser contiene anche risultati locali diversi. Controllali prima di modificare i dati condivisi.';
        } catch {legacyWarning='Archivio locale non leggibile. Dati Supabase caricati.';}
      }
    }
    syncText(source+(live?' · In diretta':' · Aggiornamento periodico'));
  } catch {
    if(!current) document.querySelector('#app').innerHTML='<main><h1>Coppa Italia 1982</h1><p role="alert">Archivio Supabase non raggiungibile. Nuovo tentativo automatico tra 15 secondi.</p><a href="/coppa-italia-1982">Riprova</a></main>';
    else syncText('Connessione interrotta. Ultimi dati disponibili');
  } finally {loading=false;}
}
const app=document.querySelector('#app');
if(db){
  app.textContent='Caricamento Coppa Italia 1982…';
  const channel=db.channel('cup82-'+Date.now()).on('postgres_changes',
    {event:'UPDATE',schema:'public',table:'cup82_matches'},()=>void refresh())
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
}else app.textContent='Per consultare la Coppa Italia serve la configurazione Supabase.';
