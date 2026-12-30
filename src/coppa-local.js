import {knockout,records} from './coppa-knockout.js';
const archiveKey='scb:coppa1982:archive-v2';
import original from './coppa.json' with {type:'json'};

export const fixtures = [
  [7,'Cagliari','Ascoli'], [8,'Monza','Roma'], [8,'Pisa','Atalanta']
];
const key = i => 'scb:coppa1982:' + fixtures[i].join(':');
const valid = scores => Array.isArray(scores) && scores.length===2 &&
  scores.every(n=>Number.isInteger(n) && n>=0 && n<=99);

export function snapshot(storage) {
  const version=storage.getItem(archiveKey)??null;
  const archive=JSON.parse(version);
  const groups = structuredClone(original);
  const games = fixtures.map(([group,a,b],i)=>{
    const game = groups[group-1].find(g=>g[0]===a && g[1]===b);
    const scores = archive ? archive.groupScores[i] : JSON.parse(storage.getItem(key(i)) ?? 'null');
    if (valid(scores) && game[2]===null && game[3]===null) game.splice(2,2,...scores);
    return game;
  });
  return {groups,games,version,rounds:knockout(groups,archive?.results)};
}

export function save(storage,i,scores) {
  if (!Number.isInteger(i) || !fixtures[i] || !valid(scores)) throw Error('Risultato non valido');
  const state=snapshot(storage);
  state.games[i].splice(2,2,...scores);
  persist(storage,state.version,state.games,knockout(state.groups,records(state.rounds)));
}

export function persist(storage,version,games,rounds){
  if((storage.getItem(archiveKey)??null)!==version) throw Error('Archivio aggiornato in un’altra scheda');
  storage.setItem(archiveKey,JSON.stringify({groupScores:games.map(g=>g.slice(2)),results:records(rounds)}));
}