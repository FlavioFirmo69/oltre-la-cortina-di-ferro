import test from 'node:test';
import assert from 'node:assert/strict';
import {ties,members,owners} from './fa-data.js';
test('FA Cup 1982: 32 gare, 64 squadre diverse e proprietà riferite ai soci',()=>{
  const teams=new Set(ties.flatMap(([a,,b])=>[a,b]));
  assert.equal(ties.length,32);
  assert.equal(teams.size,64);
  assert.equal(Object.keys(members).length,14);
  for(const [team,id] of Object.entries(owners)){
    assert.ok(teams.has(team));
    assert.ok(members[id]);
  }
  assert.equal(ties[16][0],'Tottenham Hotspur');
  assert.equal(ties[16][2],'Arsenal');
  assert.equal(ties[31][2],'Liverpool');
});
import {bracket,change,pairings} from './fa-bracket.js';
test('Quarto turno senza incroci tra proprietari per ogni possibile vincente',()=>{
  const assigned=bracket()[0].filter(g=>g.teams.some(n=>owners[n])).map(g=>g.id);
  assert.deepEqual(pairings.flat().sort((a,b)=>a-b),ties.map((_,i)=>i+1));
  for(const pair of pairings) assert.ok(pair.filter(id=>assigned.includes(id)).length<=1);
});
test('FA Cup: risultati, rigori, titolo e correzioni selettive',()=>{
  let rounds=bracket();
  assert.throws(()=>change(rounds,33,{score:[2,0]}));
  for(const pens of [null,[3,3],[2,-1]]) assert.throws(()=>change(rounds,1,{score:[0,0],pens}));
  for(let id=1;id<=63;id++){
    const {results}=change(rounds,id,{score:[0,0],pens:[5,4]});
    rounds=bracket(JSON.parse(JSON.stringify(results)));
  }
  assert.equal(rounds[5][0].winner,'Enfield');
  assert.deepEqual(change(rounds,1,{score:[2,1]}).lost,[]);
  const corrected=change(rounds,1,{score:[0,1]});
  assert.deepEqual(corrected.lost,[33,49,57,61,63]);
  assert.equal(corrected.updated[1][0].teams[0],'Crystal Palace');
  assert.equal(corrected.updated[4][1].winner,rounds[4][1].winner);
  assert.equal(change(rounds,1,null).updated[1][0].teams[0],null);
});
