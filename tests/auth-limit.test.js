import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';

test('login and registration share a throttle that expires after its window', async () => {
  let now = 0;
  const db = openDatabase(':memory:');
  const server = createApp(db, { authLimit: { limit: 2, windowMs: 60000, now: () => now } }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const post = path => fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  try {
    assert.equal((await post('/login')).status, 401);
    assert.equal((await post('/register')).status, 400);
    const blocked = await post('/login');
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('retry-after'), '60');
    assert.match((await blocked.json()).error, /Too many/);
    now = 60001;
    assert.equal((await post('/login')).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); db.close(); }
});
