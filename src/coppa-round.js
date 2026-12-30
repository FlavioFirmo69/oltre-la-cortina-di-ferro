import {standings,compare} from './coppa-table.js';

// Ordine verticale del tabellone del club. Le due metà si incontrano solo in finale.
export const draw = [
  ['O1',1,7], ['O3',2,8], ['O5',3,6], ['O7',5,4],
  ['O2',7,1], ['O4',8,2], ['O6',6,3], ['O8',4,5]
];
export function roundOf16(groups) {
  const slots = groups.map((games,i)=>{
    const rows = standings(games);
    const complete = games.every(([, ,x,y])=>x!=null && y!=null);
    return [0,1].map(rank=>{
      const team = rows[rank];
      const label = (rank===0?'Prima':'Seconda')+' girone '+(i+1);
      const decided = i===5 && ['Genoa','Foggia'].includes(team.name);
      const tied = rows.some(other=>other!==team && compare(team,other)===0);
      // La Salernitana ha già vinto il girone 7 con 8 punti.
      const certain = rank===0 && (rows.slice(1).every(t=>t.pt+2*(4-t.g)<team.pt) ||
        // Il Monza può solo raggiungere il Pisa, che ha vinto lo scontro diretto 3–0.
        (i===7 && team.name==='Pisa'));
      return {label,name: certain || (complete && (!tied || decided)) ? team.name : null};
    });
  });
  return draw.map(([,first,second])=>[slots[first-1][0],slots[second-1][1]]);
}