import { openDatabase } from './db.js';
import { createApp } from './app.js';
const db = openDatabase();
const port = process.env.PORT || 3001;
createApp(db).listen(port, '127.0.0.1', () => console.log(`Deskflow API: http://127.0.0.1:${port}`));
