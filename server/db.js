import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
export function openDatabase(filename = process.env.DB_PATH || resolve('data/helpdesk.sqlite')) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  // Add the revision column to existing installations without losing ticket data.
  if (!db.prepare('PRAGMA table_info(tickets)').all().some(column => column.name === 'version')) {
    db.exec('ALTER TABLE tickets ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  }
  return db;
}
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64));
}
