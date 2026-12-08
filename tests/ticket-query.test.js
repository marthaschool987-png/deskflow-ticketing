import test from 'node:test';
import assert from 'node:assert/strict';
import { queryTickets } from '../src/ticket-query.js';
const tickets = [
  {id:1,title:'Wi-Fi',description:'Drops',category:'Network',priority:'Low',status:'Open',created_at:'2026-01-01',updated_at:'2026-01-03',requester_name:'Sam'},
  {id:2,title:'Printer',description:'Offline',category:'Hardware',priority:'High',status:'Open',created_at:'2026-01-02',updated_at:'2026-01-02',requester_name:'Jo'},
  {id:3,title:'Mouse',description:'Broken',category:'Hardware',priority:'High',status:'Resolved',created_at:'2026-01-03',updated_at:'2026-01-01',requester_name:'Sam'}
];
test('queue combines filters and searches formatted ticket numbers',()=>{
  assert.deepEqual(queryTickets(tickets,{category:'Hardware',status:'Open',priority:'High'}).map(t=>t.id),[2]);
  assert.deepEqual(queryTickets(tickets,{search:'  TKT-0001 '}).map(t=>t.id),[1]);
  assert.equal(queryTickets(tickets,{search:'missing'}).length,0);
});
test('priority ordering breaks ties by age without mutating the source list',()=>{
  assert.deepEqual(queryTickets(tickets,{sort:'priority'}).map(t=>t.id),[2,3,1]);
  assert.deepEqual(queryTickets(tickets,{sort:'newest'}).map(t=>t.id),[3,2,1]);
  assert.deepEqual(queryTickets(tickets,{sort:'oldest'}).map(t=>t.id),[1,2,3]);
  assert.deepEqual(tickets.map(t=>t.id),[1,2,3]);
});
