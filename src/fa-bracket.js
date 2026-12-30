import {ties} from './fa-data.js';

// Numeri della locandina. Ogni blocco di quattro accoppiamenti alimenta un quarto.
export const pairings = [
  [1,3],[9,10],[4,2],[5,6],
  [7,8],[13,14],[17,18],[11,12],
  [21,19],[15,16],[20,22],[23,24],
  [27,28],[29,30],[31,32],[25,26]
];
export const titles=['Terzo turno','Quarto turno','Ottavi','Quarti','Semifinali','Finale'];
export const storageKey='scb:fa-cup-1982:v1';

function check(pair){
  return Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isInteger(n)&&n>=0&&n<=99);
}
function match(id,teams,sources,results){
  const entry=results[id];
  const game={id,teams,sources,winner:null,score:null,pens:null};
  if(!teams.every(Boolean)||!teams.every((name,i)=>name===entry?.teams?.[i])) return game;
  if(!check(entry.score)) throw Error('Punteggio non valido');
  game.score=entry.score;
  if(entry.score[0]===entry.score[1]){
    if(!check(entry.pens)||entry.pens[0]===entry.pens[1]) throw Error('Indica una vincente ai rigori');
    game.pens=entry.pens;
  }
  const [a,b]=game.pens??game.score;
  game.winner=teams[a>b?0:1];
  return game;
}
export function bracket(results={}){
  const rounds=[ties.map(([a,,b],i)=>match(i+1,[a,b],[],results))];
  let next=33;
  while(rounds.at(-1).length>1){
    const prev=rounds.at(-1);
    const pairs=next===33?pairings:Array.from({length:prev.length/2},(_,i)=>[prev[2*i].id,prev[2*i+1].id]);
    rounds.push(pairs.map(ids=>match(next++,ids.map(id=>prev[id-prev[0].id].winner),ids,results)));
  }
  return rounds;
}
export function change(rounds,id,result){
  const game=rounds.flat().find(g=>g.id===id);
  if(!game?.teams.every(Boolean)) throw Error('Squadre non definite');
  const results=Object.fromEntries(rounds.flat().filter(g=>g.score).map(({id,teams,score,pens})=>[id,{teams,score,pens}]));
  if(result) results[id]={...result,teams:game.teams};
  else delete results[id];
  const updated=bracket(results);
  const lost=updated.flat().filter(g=>results[g.id]&&!g.score).map(g=>g.id);
  for(const key of lost) delete results[key];
  return {updated,results,lost};
}
