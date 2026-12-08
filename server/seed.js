import { openDatabase, hashPassword } from './db.js';
const db = openDatabase();
db.exec('CREATE TABLE IF NOT EXISTS seed_history (name TEXT PRIMARY KEY)');
db.exec('BEGIN');
try {
const alreadySeeded = db.prepare('SELECT name FROM seed_history WHERE name=?').get('demo-v1');
// Existing demo accounts identify databases initialized before seed_history existed.
const existingDemo = db.prepare('SELECT id FROM users WHERE email=?').get('user@deskflow.test');
const insert = db.prepare('INSERT OR IGNORE INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');
insert.run('Alex Morgan', 'user@deskflow.test', hashPassword('UserPass123!'), 'user');
insert.run('Jordan Lee', 'admin@deskflow.test', hashPassword('AdminPass123!'), 'admin');
const user = db.prepare('SELECT id FROM users WHERE email = ?').get('user@deskflow.test');
if (!alreadySeeded && !existingDemo && db.prepare('SELECT COUNT(*) AS count FROM tickets').get().count === 0) {
  const ticket = db.prepare('INSERT INTO tickets (user_id,title,description,category,priority,status,resolution) VALUES (?,?,?,?,?,?,?)');
  ticket.run(user.id, 'Laptop will not connect to classroom Wi-Fi', 'My laptop disconnects from the school Wi-Fi every few minutes in room 204.', 'Network', 'High', 'Open', '');
  ticket.run(user.id, 'Install design software in the media lab', 'Please install the approved design software on the media lab workstation.', 'Software', 'Medium', 'In progress', 'The license has been requested. Installation is scheduled for tomorrow.');
  ticket.run(user.id, 'Reset my staff portal access', 'I cannot sign into the staff portal after changing my password yesterday.', 'Account', 'Low', 'Resolved', 'Portal access restored. Please sign in with your updated password.');
}
db.prepare('INSERT OR IGNORE INTO seed_history (name) VALUES (?)').run('demo-v1');
db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
db.close();
console.log('Database seeded. See README for demo logins.');
