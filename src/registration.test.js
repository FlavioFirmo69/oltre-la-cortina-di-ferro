import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialCandidates,allocation,validateTeam} from './registration.js';
test('14 iscritti, Begnozzi in A, Diego e Mirko in B anche senza squadra',()=>{
  const cs=initialCandidates();
  assert.equal(allocation(cs).pending,14);
  cs.forEach(c=>c.status='confirmed');
  const a=allocation(cs.reverse());
  assert.equal(a.size,7);
  assert.equal(a.divisions.get('p7'),'A');
  for(const id of ['p8','p13','p14'])assert.equal(a.divisions.get(id),'B');
  assert.equal(a.ready,true);
  cs[0].status='declined';
  assert.equal(allocation(cs).ready,false);
});
test('Squadre: normalizzazione, duplicati, revoca e nomi non validi',()=>{
  const cs=initialCandidates();assert.equal(validateTeam('  Real   Madrid ',cs,'p1'),'Real Madrid');
  cs[0].team='Real Madrid';assert.throws(()=>validateTeam(' real madrid ',cs,'p2'));
  assert.equal(validateTeam('Real Madrid',cs,'p1'),'Real Madrid');
  for(const s of ['   ','a'.repeat(61)])assert.throws(()=>validateTeam(s,cs,'p2'));
  cs[0].team=null;assert.equal(validateTeam('Real Madrid',cs,'p2'),'Real Madrid');
});
