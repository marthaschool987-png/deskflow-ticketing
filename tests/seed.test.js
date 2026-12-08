import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.js';

test('seeding is repeatable and never resurrects deleted demo tickets', () => {
  const folder = mkdtempSync(join(tmpdir(), 'deskflow-seed-'));
  const filename = join(folder, 'test.sqlite');
  const seed = () => execFileSync(process.execPath, ['server/seed.js'], { env: { ...process.env, DB_PATH: filename } });
  try {
    seed();
    const db = openDatabase(filename);
    try {
      assert.equal(db.prepare('SELECT count(*) AS n FROM tickets').get().n, 3);
      seed();
      assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, 2);
      assert.equal(db.prepare('SELECT count(*) AS n FROM tickets').get().n, 3);
      db.exec('DELETE FROM tickets');
      seed();
      assert.equal(db.prepare('SELECT count(*) AS n FROM tickets').get().n, 0);
      // Simulate an older database without the seed marker.
      db.exec('DELETE FROM seed_history');
      seed();
      assert.equal(db.prepare('SELECT count(*) AS n FROM tickets').get().n, 0);
    } finally { db.close(); }
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
