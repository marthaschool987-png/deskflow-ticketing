import express from 'express';
import session from 'express-session';
import { checkPassword, hashPassword } from './db.js';
import { resolve } from 'node:path';
import { authLimit } from './auth-limit.js';
const clean = value => typeof value === 'string' ? value.trim() : '';
const joined = 'SELECT tickets.*, users.name AS requester_name, users.email AS requester_email FROM tickets JOIN users ON users.id = tickets.user_id';
export function createApp(db, options = {}) {
  const app = express();
  const secret = options.secret || process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === 'production' && !secret) throw new Error('SESSION_SECRET required in production');
  app.use(express.json({ limit: '32kb' }));
  app.use(session({ secret: secret || 'local-demo-only-not-for-deployment', resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 28800000 } }));
  app.use('/api', (req, res, next) => {
    if (!['GET','HEAD'].includes(req.method) && req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error: 'Cross-site requests are not allowed.' });
    if (['POST','PUT'].includes(req.method) && req.path !== '/logout' && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) return res.status(400).json({ error: 'Send a JSON object with the required fields.' });
    next();
  });
  const auth = (req, res, next) => {
    req.user = db.prepare('SELECT id,name,email,role FROM users WHERE id = ?').get(req.session.userId || 0);
    if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
    next();
  };
  function login(req, res, user, status = 200) {
    req.session.regenerate(err => {
      if (err) return res.status(500).json({ error: 'Unable to start session.' });
      req.session.userId = user.id;
      req.session.save(err => err ? res.status(500).json({ error: 'Unable to save session.' }) : res.status(status).json(user));
    });
  }
  const limitAuth = authLimit(options.authLimit);
  app.post('/api/register', limitAuth, (req, res) => {
    const name = clean(req.body.name), email = clean(req.body.email).toLowerCase(), password = req.body.password;
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be 2–80 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 128) return res.status(400).json({ error: 'Password must be 10–128 characters.' });
    if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({ error: 'This email already has an account.' });
    const result = db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)').run(name,email,hashPassword(password),'user');
    login(req,res,{ id: Number(result.lastInsertRowid), name,email,role:'user' },201);
  });
  app.post('/api/login', limitAuth, (req,res) => {
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(clean(req.body.email));
    if (!user || typeof req.body.password !== 'string' || req.body.password.length > 128 || !checkPassword(req.body.password,user.password_hash)) return res.status(401).json({ error:'Incorrect email or password.' });
    const { password_hash, ...safe } = user;
    login(req,res,safe);
  });
  app.post('/api/logout',(req,res) => req.session.destroy(() => res.clearCookie('connect.sid').json({ message:'Signed out.' })));
  app.get('/api/me',auth,(req,res) => res.json(req.user));
  app.get('/api/tickets',auth,(req,res) => res.json(req.user.role === 'admin'
    ? db.prepare(`${joined} ORDER BY tickets.updated_at DESC, tickets.id DESC`).all()
    : db.prepare(`${joined} WHERE user_id=? ORDER BY tickets.updated_at DESC, tickets.id DESC`).all(req.user.id)));
  const find = (req,res,next) => {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error:'Invalid ticket ID.' });
    req.ticket = db.prepare('SELECT * FROM tickets WHERE id=?').get(Number(req.params.id));
    if (!req.ticket || (req.user.role !== 'admin' && req.ticket.user_id !== req.user.id)) return res.status(404).json({ error:'Ticket not found.' });
    next();
  };
  function validate(body) {
    if (clean(body.title).length < 3 || clean(body.title).length > 120) return 'Title must be 3–120 characters.';
    if (clean(body.description).length < 10 || clean(body.description).length > 5000) return 'Description must be 10–5000 characters.';
    if (!['Hardware','Software','Network','Account','Other'].includes(body.category)) return 'Choose a valid category.';
    if (!['Low','Medium','High'].includes(body.priority)) return 'Choose a valid priority.';
  }
  app.post('/api/tickets',auth,(req,res) => {
    const error = validate(req.body); if (error) return res.status(400).json({ error });
    const { title,description,category,priority } = req.body;
    const result = db.prepare('INSERT INTO tickets (user_id,title,description,category,priority) VALUES (?,?,?,?,?)').run(req.user.id,title.trim(),description.trim(),category,priority);
    res.status(201).json(db.prepare(`${joined} WHERE tickets.id=?`).get(result.lastInsertRowid));
  });
  app.get('/api/tickets/:id',auth,find,(req,res) => res.json(db.prepare(`${joined} WHERE tickets.id=?`).get(req.ticket.id)));
  const messages = db.prepare('SELECT ticket_messages.id, ticket_messages.body, ticket_messages.created_at, users.name AS author_name, users.role AS author_role FROM ticket_messages JOIN users ON users.id=ticket_messages.user_id WHERE ticket_id=? ORDER BY ticket_messages.id');
  app.get('/api/tickets/:id/messages',auth,find,(req,res) => res.json(messages.all(req.ticket.id)));
  app.post('/api/tickets/:id/messages',auth,find,(req,res) => {
    const body = clean(req.body.body);
    if (!body || body.length > 3000) return res.status(400).json({ error:'Message must be 1–3000 characters.' });
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO ticket_messages (ticket_id,user_id,body) VALUES (?,?,?)').run(req.ticket.id,req.user.id,body);
      db.prepare("UPDATE tickets SET updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(req.ticket.id);
      db.exec('COMMIT');
    } catch(error) { db.exec('ROLLBACK'); throw error; }
    res.status(201).json(messages.all(req.ticket.id));
  });
  app.put('/api/tickets/:id',auth,find,(req,res) => {
    const error = validate(req.body); if (error) return res.status(400).json({ error });
    const admin = req.user.role === 'admin';
    if (!admin && req.ticket.status !== 'Open') return res.status(403).json({ error:'Only open tickets can be edited by their requester.' });
    if (!admin && ('status' in req.body || 'resolution' in req.body)) return res.status(403).json({ error:'Only admins can change status or support notes.' });
    if (!Number.isSafeInteger(req.body.version) || req.body.version < 1) return res.status(400).json({ error:'A valid ticket version is required. Refresh your ticket before editing.' });
    if (req.body.version !== req.ticket.version) return res.status(409).json({ error:'This ticket has changed since you opened it. Copy your edits, then close and refresh the queue before trying again.' });
    const status = admin ? req.body.status : req.ticket.status;
    const resolution = admin ? clean(req.body.resolution) : req.ticket.resolution;
    if (!['Open','In progress','Resolved'].includes(status)) return res.status(400).json({ error:'Choose a valid status.' });
    if (resolution.length > 5000) return res.status(400).json({ error:'Support notes must be at most 5000 characters.' });
    if (status === 'Resolved' && !resolution) return res.status(400).json({ error:'Add a resolution note before resolving this ticket.' });
    const result = db.prepare("UPDATE tickets SET title=?,description=?,category=?,priority=?,status=?,resolution=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=?").run(clean(req.body.title),clean(req.body.description),req.body.category,req.body.priority,status,resolution,req.ticket.id,req.body.version);
    if (!result.changes) return res.status(409).json({ error:'This ticket changed while saving. Refresh the queue and try again.' });
    res.json(db.prepare(`${joined} WHERE tickets.id=?`).get(req.ticket.id));
  });
  app.delete('/api/tickets/:id',auth,find,(req,res) => {
    if (req.user.role !== 'admin' && req.ticket.status !== 'Open') return res.status(403).json({ error:'Only open tickets can be deleted by their requester.' });
    db.prepare('DELETE FROM tickets WHERE id=?').run(req.ticket.id);
    res.json({ message:'Ticket deleted.' });
  });
  app.use('/api',(req,res) => res.status(404).json({ error:'API route not found.' }));
  app.use(express.static(resolve('dist')));
  app.use((err,req,res,next) => {
    if (err instanceof SyntaxError || err.status === 413) return res.status(400).json({ error:'Request body is invalid or too large.' });
    console.error(err.message); res.status(500).json({ error:'Something went wrong. Please try again.' });
  });
  return app;
}
