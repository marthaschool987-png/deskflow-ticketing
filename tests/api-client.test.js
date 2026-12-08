import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/api.js';
test('connection failures give actionable feedback and never retry writes',async()=>{
  let calls=0;
  const api=createApi(async()=>{calls++;throw new TypeError('Failed to fetch');});
  await assert.rejects(api('/tickets','POST',{title:'Test'}),/may have reached the server/);
  assert.equal(calls,1);
});
test('HTML proxy failures and API validation errors remain understandable',async()=>{
  await assert.rejects(createApi(async()=>new Response('<html>Error</html>',{status:502}))('/tickets'),/unreadable response/);
  await assert.rejects(createApi(async()=>Response.json({error:'Please sign in.'},{status:401}))('/me'),error=>error.status===401&&error.message==='Please sign in.');
});
test('a hung request is aborted and reported as a timeout',async()=>{
  const api=createApi((url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')))),5);
  await assert.rejects(api('/tickets'),/timed out/);
});
