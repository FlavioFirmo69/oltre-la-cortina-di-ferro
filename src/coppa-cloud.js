import {knockout} from './coppa-knockout.js';
import {fixtures} from './coppa-local.js';

export function fromCloud(rows){
  if(rows?.length!==95) throw Error('Archivio incompleto');
  const groups=Array.from({length:8},()=>[]);
  const results={}, byId=new Map();
  for(const row of rows){
    const {id,pool,seq,home,away,hg,ag,hp,ap}=row;
    byId.set(id,row);
    if(pool) groups[pool-1][seq-1]=[home,away,hg,ag];
    else if(hg!==null) results[id]={teams:[home,away],scores:[hg,ag],penalties:hp===null?null:[hp,ap]};
  }
  const games=fixtures.map(([pool,a,b])=>groups[pool-1].find(g=>g[0]===a&&g[1]===b));
  const rounds=knockout(groups,results);
  for(const match of rounds.flat()){
    const db=byId.get(match.id);
    if(!db || match.teams[0]!==db.home || match.teams[1]!==db.away || match.winner!==db.winner)
      throw Error('Tabellone non allineato');
  }
  return {groups,games,rounds,version:Math.max(...rows.map(r=>r.revision))};
}

export async function readCup(db){
  const {data,error}=await db.from('cup82_matches').select('*');
  if(error) throw error;
  return fromCloud(data);
}

export async function writeCup(db,version,id,scores,penalties){
  const {data,error}=await db.rpc('save_cup82',{
    p_id:id,p_revision:version,p_hg:scores?.[0]??null,p_ag:scores?.[1]??null,
    p_hp:penalties?.[0]??null,p_ap:penalties?.[1]??null
  });
  if(error) throw error;
  return fromCloud(data);
}
