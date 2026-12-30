import test from 'node:test';
import assert from 'node:assert/strict';
import groups from './coppa.json' with {type:'json'};
import {standings} from './coppa-table.js';

test('Coppa 1982: otto gironi completi di calendario, 77 risultati',()=>{
  assert.equal(groups.length,8);
  const names = new Set();
  for (const games of groups) {
    assert.equal(games.length,10);
    assert.equal(new Set(games.map(([a,b])=>[a,b].sort().join('/'))).size,10);
    const rows = standings(games);
    assert.equal(rows.length,5);
    rows.forEach(t=>names.add(t.name));
  }
  assert.equal(names.size,40);
  assert.deepEqual(groups.flat().filter(g=>g[2]===null || g[3]===null),[
    ['Cagliari','Ascoli',null,null],['Monza','Roma',null,null],['Pisa','Atalanta',null,null]
  ]);
});
test('Coppa: due punti per vittoria, zero a zero valido e parità nel girone 6',()=>{
  assert.deepEqual(standings(groups[5]).slice(0,2).map(t=>[t.name,t.pt,t.dr,t.gf]),[['Genoa',7,5,7],['Foggia',7,5,7]]);
  assert.equal(standings(groups[5]).find(t=>t.name==='Fiorentina').n,1);
  assert.equal(standings(groups[6]).find(t=>t.name==='Ascoli').g,3);
});

test('Coppa: scontri diretti prima di differenza reti e gol fatti',()=>{
  const names = i => standings(groups[i]).map(t=>t.name);
  assert.equal(names(1)[1],'Palermo');
  assert.equal(names(3)[1],'Sambenedettese');
  assert.deepEqual(names(4).slice(2),['Napoli','Bari','Lazio']);
  const rows = standings([['A','B',1,0],['B','C',7,0],['A','D',0,1],['D','C',1,0]]);
  assert.equal(rows[1].name,'A');
});

import {snapshot,save} from './coppa-local.js';
test('Solo le tre gare libere possono cambiare, anche con uno 0–0',()=>{
  const data = new Map();
  const storage = {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  assert.deepEqual(snapshot(storage).groups,groups);
  for(const scores of [[null,1],[-1,0],[1.2,0],[0,100],[1]]) assert.throws(()=>save(storage,0,scores));
  assert.throws(()=>save(storage,3,[1,0]));
  save(storage,0,[0,0]);
  save(storage,1,[1,0]);
  save(storage,2,[0,2]);
  const result=snapshot(storage);
  assert.equal(result.groups.flat().filter(g=>g[2]!==null).length,80);
  assert.deepEqual(result.groups.flat().filter(g=>!result.games.includes(g)),groups.flat().filter(g=>g[2]!==null));
  assert.equal(standings(result.groups[6]).find(t=>t.name==='Ascoli').pt,5);
  save(storage,0,[1,0]);
  assert.equal(standings(snapshot(storage).groups[6])[1].name,'Cagliari');
});

import {roundOf16,draw} from './coppa-round.js';
test('Tabellone del club: due metà separate e due seconde da definire',()=>{
  const teams=groups=>roundOf16(groups).map(pair=>pair.map(s=>s.name));
  assert.deepEqual(draw.map(d=>d[0]),['O1','O3','O5','O7','O2','O4','O6','O8']);
  assert.deepEqual(teams(groups),[
    ['Torino',null],['Cesena',null],['Pescara','Foggia'],['Reggiana','Sambenedettese'],
    ['Salernitana','Cavese'],['Pisa','Palermo'],['Genoa','SPAL'],['Sampdoria','Bologna']
  ]);
  for(const start of [0,4]) assert.equal(new Set(draw.slice(start,start+4).flatMap(d=>d.slice(1))).size,8);
  const data = new Map();
  const storage = {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  save(storage,0,[1,0]);
  save(storage,1,[1,0]);
  save(storage,2,[0,1]);
  const final=teams(snapshot(storage).groups);
  assert.deepEqual(final.slice(0,2),[['Torino','Cagliari'],['Cesena','Monza']]);
  assert.equal(final[5][0],'Pisa');
  assert.equal(new Set(final.flat()).size,16);
});
import {knockout,records} from './coppa-knockout.js';
import {persist} from './coppa-local.js';
test('Coppa: rigori obbligatori solo sui pareggi, avanzamento fino al titolo e correzione',()=>{
  const data=new Map([['scb:coppa1982:7:Cagliari:Ascoli','[1,0]']]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  save(storage,1,[1,0]);
  save(storage,2,[0,0]);
  const state=snapshot(storage);
  assert.equal(state.rounds[0][0].teams[1],'Cagliari');
  const results={};
  for(const match of state.rounds.flat()){
    const current=knockout(state.groups,results).flat().find(m=>m.id===match.id);
    assert.ok(current.ready);
    results[match.id]={teams:current.teams,scores:[1,1],penalties:[3,4]};
  }
  const rounds=knockout(state.groups,results);
  assert.equal(rounds[3][0].winner,'Bologna');
  persist(storage,state.version,state.games,rounds);
  assert.deepEqual(snapshot(storage).rounds,rounds);
  for(const penalties of [null,[1,1],[-1,2],[2,1.5]]){
    results.FIN.penalties=penalties;
    assert.throws(()=>knockout(state.groups,results));
  }
  results.FIN.penalties=[3,4];
  results.O8.scores=[2,0];
  const changed=records(knockout(state.groups,results));
  assert.equal(changed.O8.penalties,null);
  assert.equal(Object.keys(changed).length,12);
  for(const id of ['Q4','SF2','FIN']) assert.ok(!changed[id]);
  save(storage,0,[0,2]);
  assert.ok(!snapshot(storage).rounds[0][0].scores);
});
