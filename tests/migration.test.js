import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/db.js';

test('legacy databases gain ticket revisions without losing existing records', () => {
  const dir = mkdtempSync(join(tmpdir(),'deskflow-migration-'));
  const file = join(dir,'legacy.sqlite');
  try {
    const old = new DatabaseSync(file);
    old.exec(readFileSync('server/schema.sql','utf8').replace(' version INTEGER NOT NULL DEFAULT 1,',''));
    old.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)').run('Student','test@example.test','unused');
    old.prepare('INSERT INTO tickets (user_id,title,description,category) VALUES (?,?,?,?)').run(1,'Existing issue','A description that must survive.','Other');
    old.close();
    for (let i=0;i<2;i++) {
      const db = openDatabase(file);
      try { const row=db.prepare('SELECT * FROM tickets').get(); assert.equal(row.version,1);assert.equal(row.title,'Existing issue'); }
      finally {db.close();}
    }
  } finally {rmSync(dir,{recursive:true,force:true});}
});
