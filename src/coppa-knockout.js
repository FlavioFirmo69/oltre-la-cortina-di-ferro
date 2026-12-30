import {draw,roundOf16} from './coppa-round.js';

export function knockout(groups,results={}) {
  const opening=roundOf16(groups);
  const rounds=[];
  for(const ids of [draw.map(d=>d[0]),['Q1','Q2','Q3','Q4'],['SF1','SF2'],['FIN']]){
    const prev=rounds.at(-1);
    rounds.push(ids.map((id,i)=>{
      const sides=prev ? prev.slice(2*i,2*i+2).map(m=>({name:m.winner,label:'Vincente '+m.id})) : opening[i];
      const teams=sides.map(s=>s.name);
      const entry=results[id];
      const ready=teams.every(Boolean);
      let scores=null,winner=null,penalties=null;
      if(ready && teams.every((name,j)=>entry?.teams?.[j]===name)){
        const pair=entry.scores;
        if(!Array.isArray(pair)||pair.length!==2||!pair.every(n=>Number.isInteger(n)&&n>=0&&n<=99))
          throw Error('Punteggio non valido');
        const [a,b]=pair;
        if(a===b){
          penalties=entry.penalties;
          if(!Array.isArray(penalties)||penalties.length!==2||penalties[0]===penalties[1]||
             !penalties.every(n=>Number.isInteger(n)&&n>=0&&n<=99)) throw Error('Rigori non validi');
        }
        const [x,y]=penalties??pair;
        winner=teams[x>y?0:1];
        scores=pair;
      }
      return {id,sides,teams,ready,scores,winner,penalties};
    }));
  }
  return rounds;
}

export function records(rounds){
  return Object.fromEntries(rounds.flat().filter(m=>m.scores).map(({id,teams,scores,penalties})=>
    [id,{teams,scores,penalties}]));
}
