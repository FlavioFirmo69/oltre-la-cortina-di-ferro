import {bracket} from './fa-bracket.js';

export function decodeMatches(rows){
  if(rows?.length!==63) throw Error('Tabellone incompleto');
  const results={}, byId=new Map();
  for(const row of rows){
    byId.set(row.id,row);
    if(row.hg!==null) results[row.id]={teams:[row.home,row.away],score:[row.hg,row.ag],pens:row.hp===null?null:[row.hp,row.ap]};
  }
  const rounds=bracket(results);
  rounds.forEach((stage,i)=>stage.forEach(game=>{
    const row=byId.get(game.id);
    if(!row || row.stage!==i+1 || row.home!==game.teams[0] || row.away!==game.teams[1] ||
       row.prev_home!==(game.sources[0]??null) || row.prev_away!==(game.sources[1]??null) ||
       row.winner!==game.winner) throw Error('Tabellone non allineato');
  }));
  return {rounds,version:Math.max(...rows.map(r=>r.revision))};
}
export async function readMatches(db){
  const {data,error}=await db.from('fa82_matches').select('*');
  if(error) throw error;
  return decodeMatches(data);
}
export async function readTeams(db){
  const {data,error}=await db.from('fa82_teams').select('name,kit,owner_id,owner_fixed,candidates(name)');
  if(error) throw error;
  if(data.length!==64 || data.some(t=>t.owner_id&&!t.candidates?.name)) throw Error('Proprietà incomplete');
  return data;
}
export async function saveMatch(db,id,version,result){
  const {data,error}=await db.rpc('save_fa82',{p_id:id,p_revision:version,
    p_hg:result?.score[0]??null,p_ag:result?.score[1]??null,
    p_hp:result?.pens?.[0]??null,p_ap:result?.pens?.[1]??null});
  if(error) throw error;
  return decodeMatches(data);
}
