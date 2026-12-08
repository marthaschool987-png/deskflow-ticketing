import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, hashPassword } from '../server/db.js';
import { createApp } from '../server/app.js';

test('complete user/admin workflow, authorization, validation, and persistence', async () => {
  const folder = mkdtempSync(join(tmpdir(),'deskflow-test-'));
  const filename = join(folder,'test.sqlite');
  let db = openDatabase(filename);
  db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)').run('Admin','admin@test.local',hashPassword('AdminPass123!'),'admin');
  let server = createApp(db,{secret:'test-session-secret'}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  let base=`http://127.0.0.1:${server.address().port}`;
  function client(){let cookie='';return async(path,method='GET',body)=>{
    const response=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',Cookie:cookie},body:body===undefined?undefined:JSON.stringify(body)});
    if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
    return {status:response.status,body:await response.json()};
  };}
  const user=client(),other=client(),admin=client(),anonymous=client();
  const payload={title:'Printer offline',description:'The library printer is not accepting any print jobs.',category:'Hardware',priority:'High'};
  try {
    assert.equal((await anonymous('/tickets')).status,401);
    assert.equal((await anonymous('/register','POST',[])).status,400);
    assert.equal((await user('/register','POST',{name:'Student',email:'student@test.local',password:'UserPass123!',role:'admin'})).body.role,'user');
    assert.equal((await user('/register','POST',{name:'Student',email:'student@test.local',password:'UserPass123!'})).status,409);
    assert.equal((await user('/tickets','POST',{...payload,title:' '})).status,400);
    const created=await user('/tickets','POST',payload);assert.equal(created.status,201);
    const id=created.body.id;
    assert.equal((await user('/tickets')).body[0].requester_name,'Student');
    assert.equal((await user(`/tickets/${id}`,'PUT',{...payload,title:'Updated printer issue'})).status,200);
    await other('/register','POST',{name:'Other',email:'other@test.local',password:'UserPass123!'});
    assert.equal((await other('/tickets')).body.length,0);
    for(const method of ['GET','PUT','DELETE'])assert.equal((await other(`/tickets/${id}`,method,method==='PUT'?payload:undefined)).status,404);
    assert.equal((await user(`/tickets/${id}`,'PUT',{...payload,status:'Resolved',resolution:'Fake admin'})).status,403);
    assert.equal((await admin('/login','POST',{email:'admin@test.local',password:'wrong'})).status,401);
    assert.equal((await admin('/login','POST',{email:'admin@test.local',password:'AdminPass123!'})).status,200);
    assert.equal((await admin('/tickets')).body.length,1);
    assert.equal((await admin(`/tickets/${id}`,'PUT',{...payload,status:'Resolved',resolution:''})).status,400);
    assert.equal((await admin(`/tickets/${id}`,'PUT',{...payload,status:'In progress',resolution:'Checking the printer.'})).status,200);
    assert.equal((await user(`/tickets/${id}`,'DELETE')).status,403);
    assert.equal((await user(`/tickets/${id}`,'PUT',payload)).status,403);
    assert.equal((await admin(`/tickets/${id}`,'PUT',{...payload,status:'Resolved',resolution:'Reconnected the printer.'})).status,200);
    assert.equal((await user(`/tickets/${id}`)).body.resolution,'Reconnected the printer.');
    await new Promise(resolve=>server.close(resolve)); db.close();
    db=openDatabase(filename);
    server=createApp(db,{secret:'test-session-secret'}).listen(0,'127.0.0.1');
    await new Promise(resolve=>server.once('listening',resolve)); base=`http://127.0.0.1:${server.address().port}`;
    await user('/login','POST',{email:'student@test.local',password:'UserPass123!'});
    assert.equal((await user(`/tickets/${id}`)).body.status,'Resolved');
    await admin('/login','POST',{email:'admin@test.local',password:'AdminPass123!'});
    assert.equal((await admin(`/tickets/${id}`,'DELETE')).status,200);
    assert.equal((await admin('/tickets')).body.length,0);
    await user('/logout','POST');assert.equal((await user('/tickets')).status,401);
  } finally { await new Promise(resolve=>server.close(resolve));db.close();rmSync(folder,{recursive:true,force:true}); }
});
