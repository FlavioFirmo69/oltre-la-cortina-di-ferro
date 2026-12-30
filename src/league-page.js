import {db,user,admin,source,local,canEdit} from './club-access.js';
import {standings,validScore} from './league.js';
import {kitFigure} from './kits.js';
const season='2027';
export function scored(match){return validScore(match.home_score)&&validScore(match.away_score);}
export function tablePositions(rows){
  return rows.map((r,i)=>({...r,position:i&&r.points===rows[i-1].points&&r.gd===rows[i-1].gd&&r.gf===rows[i-1].gf?null:i+1})).map((r,i,a)=>({...r,position:r.position??a.slice(0,i).reverse().find(x=>x.position!==null)?.position??1}));
}
export async function renderLeague({db,shell,esc,division}){
  let players=[],matches=[],half='all',loading=false,pending=false,disposed=false,lastData='',sync='Connessione in corso',message='';
  const head=()=>`<section class="league-hero league-${division.toLowerCase()}"><p class="eyebrow">OLTRE LA CORTINA DI FERRO · STAGIONE 2027</p><h1>SERIE <em>${division}</em><span class="title-dot">.</span></h1><p>11 gennaio — 19 aprile 2027 · Lunedì, pausa il 29 marzo · Andata e ritorno</p><nav class="league-tabs" aria-label="Serie"><a href="/serie-a" ${division==='A'?'aria-current="page"':''}>Serie A</a><a href="/serie-b" ${division==='B'?'aria-current="page"':''}>Serie B</a></nav></section>`;
  if(!db){shell(`${head()}<p>Calendario e risultati sono disponibili sul sito del club.</p>`);return;}
  let figureIndex=0;
  const identity=p=>`<span class="match-identity">${p.kit?kitFigure(p.kit,`league-${p.candidate_id}-${figureIndex++}`):''}<span><strong>${esc(p.team)}</strong><small>${esc(p.name)}</small></span></span>`;
  const dateLabel=date=>new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Rome'});
  function status(){const el=document.querySelector('#league-sync');if(el)el.textContent=sync;}
  function draw(){
    const rows=tablePositions(standings(players.map(p=>({...p,id:p.candidate_id})),matches)),done=matches.filter(scored).length;
    const find=id=>players.find(p=>p.candidate_id===id);
    const same=(a,b)=>a.points===b.points&&a.gd===b.gd&&a.gf===b.gf;
    const table=`<section class="board standings-board" aria-labelledby="standings-title"><div class="league-board-head"><div><p class="eyebrow">IL CAMPIONATO IN NUMERI</p><h2 id="standings-title">Classifica Serie ${division}</h2></div><span>${done} / ${matches.length} giocate</span></div><div class="table-scroll"><table class="live-standings"><thead><tr><th>#</th><th>Squadra</th><th>Pt</th><th>G</th><th>V</th><th>N</th><th>P</th><th>GF</th><th>GS</th><th>DR</th></tr></thead><tbody>${rows.map((r,i)=>{
      const last=rows.findLastIndex(x=>same(x,r)),first=rows.findIndex(x=>same(x,r));
      const zone=done&&(division==='B'?last<2:first>=rows.length-2)?(division==='B'?'promotion':'relegation'):'';
      return `<tr class="${zone}"><td>${r.position}</td><th scope="row">${identity(r)}</th><td class="points">${r.points}</td><td>${r.played}</td><td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gd>0?'+':''}${r.gd}</td></tr>`;
    }).join('')}</tbody></table></div><p class="league-table-note">Vittoria <b>3</b> · Pareggio <b>1</b> · Sconfitta <b>0</b>. ${division==='A'?'Ultime 2 in Serie B.':'Prime 2 in Serie A.'}<br>Ordine provvisorio a pari punti: differenza reti, poi gol fatti. Parità completa indicata a pari merito; criteri definitivi da concordare. Le zone colorate sono indicative.</p></section>`;
    const schedule=`<section class="league-schedule" aria-labelledby="schedule-title"><div class="league-board-head"><div><p class="eyebrow">QUATTORDICI LUNEDÌ, UN CAMPIONATO</p><h2 id="schedule-title">Calendario Serie ${division}</h2></div><button class="quiet" id="league-refresh">↻ Aggiorna</button></div><nav class="calendar-filters" aria-label="Filtra calendario">${[['all','Tutte le giornate'],['first','Andata'],['return','Ritorno']].map(([v,l])=>`<button data-half="${v}" class="${half===v?'selected':''}" aria-pressed="${half===v}">${l}</button>`).join('')}</nav><div class="round-grid">${Array.from({length:14},(_,i)=>i+1).filter(n=>half==='all'||(half==='first'?n<=7:n>7)).map(n=>{
      const games=matches.filter(m=>m.round===n);
      const rest=players.find(p=>games.every(g=>g.home_id!==p.candidate_id&&g.away_id!==p.candidate_id));
      return `<section class="round-card board"><div class="round-heading"><span class="round-number">${String(n).padStart(2,'0')}</span><div><h3>${dateLabel(games[0].match_date)}</h3><p>${n<=7?'Andata':'Ritorno'} · Giornata ${n}</p></div><span class="round-progress">${games.filter(scored).length}/3</span></div>${games.map(m=>`<div class="fixture"><div class="fixture-pair"><div class="fixture-side">${identity(find(m.home_id))}<span class="fixture-score">${m.home_score??'—'}</span></div><div class="fixture-side">${identity(find(m.away_id))}<span class="fixture-score">${m.away_score??'—'}</span></div></div>${user?`<button class="quiet result-button" data-match="${esc(m.id)}" aria-label="${scored(m)?'Modifica':'Inserisci'} risultato ${esc(find(m.home_id).team)} contro ${esc(find(m.away_id).team)}">${scored(m)?'Modifica risultato':'Inserisci risultato'} ↗</button>`:''}</div>`).join('')}<div class="fixture"><strong>Riposa</strong>${identity(rest)}</div></section>`;
    }).join('')}</div></section>`;
    shell(`${head()}<div class="league-livebar"><span id="league-sync" role="status">${esc(sync)}</span><span>Risultati condivisi · Accesso senza login</span></div><p id="league-message" class="notice" role="status" ${message?'':'hidden'}>${esc(message)}</p>${table}${schedule}`);
    document.querySelectorAll('[data-half]').forEach(b=>b.onclick=()=>{half=b.dataset.half;draw();});
    document.querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>edit(matches.find(m=>m.id===b.dataset.match)));
    document.querySelector('#league-refresh').onclick=()=>refresh(true);
  }
  async function refresh(force=false){
    if(disposed)return;if(loading){pending=true;return;}loading=true;
    try{
      const [p,m]=await Promise.all([db.from('league_entries').select('*').eq('season_id',season).eq('division',division).order('seed'),db.from('league_matches').select('*').eq('season_id',season).eq('division',division).order('round').order('id')]);
      if(p.error)throw p.error;if(m.error)throw m.error;
      if(p.data.length!==7||m.data.length!==42)throw new Error('Calendario incompleto. Contatta l’organizzatore.');
      const signature=JSON.stringify([p.data,m.data]);players=p.data;matches=m.data;
      if(signature!==lastData||force){lastData=signature;draw();}
    }catch(e){if(!lastData){shell(`${head()}<p role="alert">${esc(e.message)}</p><button id="league-retry" class="primary">Riprova</button>`);document.querySelector('#league-retry').onclick=()=>refresh(true);}else{sync='Aggiornamento non riuscito · Riprova con Aggiorna';status();}}
    finally{loading=false;if(pending){pending=false;void refresh();}}
  }
  function edit(match){
    const h=players.find(p=>p.candidate_id===match.home_id),a=players.find(p=>p.candidate_id===match.away_id),dialog=document.createElement('dialog');let saving=false;
    dialog.className='result-dialog';dialog.innerHTML=`<form><p class="eyebrow">SERIE ${division} · GIORNATA ${match.round} · ${dateLabel(match.match_date)}</p><h2>${scored(match)?'Correggi il risultato':'Registra il risultato'}</h2><p class="muted">Inserisci il punteggio finale. La classifica si aggiorna al salvataggio.</p><div class="score-entry"><label>${identity(h)}<input name="home" type="number" min="0" max="99" step="1" required inputmode="numeric" aria-label="Gol ${esc(h.team)}" value="${match.home_score??''}"></label><span aria-hidden="true">—</span><label>${identity(a)}<input name="away" type="number" min="0" max="99" step="1" required inputmode="numeric" aria-label="Gol ${esc(a.team)}" value="${match.away_score??''}"></label></div><p class="result-error" role="alert"></p><div class="dialog-actions"><button type="button" class="quiet" id="result-cancel">Annulla</button><button type="submit" class="primary">Salva risultato →</button></div>${admin&&scored(match)?'<button type="button" class="text-button danger" id="result-clear">Cancella risultato e riporta da giocare</button>':''}</form>`;
    document.body.append(dialog);dialog.showModal();dialog.onclose=()=>dialog.remove();dialog.oncancel=e=>{if(saving)e.preventDefault();};dialog.querySelector('#result-cancel').onclick=()=>dialog.close();
    async function save(home,away){
      if(saving)return;saving=true;dialog.querySelectorAll('button,input').forEach(e=>e.disabled=true);
      try{const {error}=await db.rpc('save_match_result',{match_id:match.id,expected_version:match.version,new_home:home,new_away:away});if(error)throw error;message=home===null?'Risultato cancellato. Partita da giocare.':'Risultato salvato. Classifica aggiornata.';dialog.close();await refresh(true);}
      catch(e){dialog.querySelector('.result-error').textContent=e.message;dialog.querySelectorAll('button,input').forEach(el=>el.disabled=false);if(e.code==='P0001')await refresh();}
      finally{saving=false;}
    }
    dialog.querySelector('form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target),home=String(data.get('home')).trim(),away=String(data.get('away')).trim();if(!home||!away||!validScore(Number(home))||!validScore(Number(away))){dialog.querySelector('.result-error').textContent='Inserisci entrambi i punteggi, da 0 a 99.';return;}void save(Number(home),Number(away));};
    dialog.querySelector('#result-clear')?.addEventListener('click',()=>{if(confirm('Cancellare il risultato? I punti di questa partita verranno rimossi dalla classifica.'))void save(null,null);});
  }
  shell(`${head()}<p role="status">Caricamento calendario…</p>`);await refresh();
  const channel=db.channel(`league-${division}-${Date.now()}`,{config:{postgres_changes_options:{wait:true}}}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'league_matches',filter:`division=eq.${division}`},()=>void refresh()).subscribe(state=>{sync=state==='SUBSCRIBED'?'● In diretta · Aggiornamenti automatici':'Sincronizzazione periodica · Ogni 15 secondi';status();if(state==='SUBSCRIBED')void refresh();});
  const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},15000);
  const focus=()=>{if(document.visibilityState==='visible')void refresh();};document.addEventListener('visibilitychange',focus);
  window.addEventListener('pagehide',()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',focus);void db.removeChannel(channel);},{once:true});
}
