import './style.css';
import { attachConversation } from './conversation.js';
import { queryTickets } from './ticket-query.js';
import { guardDialog, lockDialog } from './dialog-guard.js';
import { api } from './api.js';
const root = document.querySelector('#app');
const state = { user:null, tickets:[], status:'All', search:'', priority:'All', category:'All', sort:'updated', portal:'user', register:false };
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge = value => `<span class="badge ${value.toLowerCase().replaceAll(' ','-')}">${escape(value)}</span>`;
const date = value => new Date(value).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
function notice(message,error=false) {
  const target = document.querySelector('#notice');
  target.textContent = message; target.className = error ? 'notice error' : 'notice';
}
function authView() {
  root.innerHTML = `<main class="auth-layout"><section class="intro"><a class="brand" href="#">▦ <span>deskflow</span></a><div><p class="eyebrow">LESS FRICTION. MORE SUPPORT.</p><h1>A clear path<br>from problem<br>to solved<span>.</span></h1><p>One place to ask for help, keep track of progress, and get back to what matters.</p><div class="intro-tags"><span>Submit a request</span><span>Stay in the loop</span><span>Get it resolved</span></div></div><small>YOUR EVERYDAY SUPPORT DESK</small></section><section class="auth-panel"><div class="auth-card"><p class="eyebrow">WELCOME TO DESKFLOW</p><h2>${state.register?'Create your account':'Good to see you.'}</h2><p class="muted">${state.register?'Your next step toward getting help.':'Choose your portal and sign in to continue.'}</p><div class="portal-switch"><button id="user-portal" class="${state.portal==='user'?'active':''}">User portal</button><button id="admin-portal" class="${state.portal==='admin'?'active':''}">Admin portal</button></div><form id="auth-form">${state.register?'<label>Full name<input name="name" autocomplete="name" required minlength="2" maxlength="80"></label>':''}<label>Email address<input name="email" type="email" autocomplete="username" placeholder="you@school.edu" required maxlength="254"></label><label>Password<input name="password" type="password" autocomplete="${state.register?'new-password':'current-password'}" required ${state.register?'minlength="10"':''} maxlength="128"></label><div id="notice" role="status" aria-live="polite"></div><button class="primary full" type="submit">${state.register?'Create account':'Sign in'}</button></form>${state.portal==='user'?`<p class="switch-copy">${state.register?'Already have an account?':'New here?'} <button id="register-toggle" class="text-button">${state.register?'Sign in':'Create an account'}</button></p>`:'<p class="switch-copy">Admin access is provided by your support team.</p>'}<details class="demo"><summary>Demo access for this project</summary><p>User: user@deskflow.test<br>Password: UserPass123!</p><p>Admin: admin@deskflow.test<br>Password: AdminPass123!</p></details></div></section></main>`;
  document.querySelector('#user-portal').onclick = () => {state.portal='user';state.register=false;authView();};
  document.querySelector('#admin-portal').onclick = () => {state.portal='admin';state.register=false;authView();};
  document.querySelector('#register-toggle')?.addEventListener('click',() => {state.register=!state.register;authView();});
  document.querySelector('#auth-form').onsubmit = async event => {
    event.preventDefault(); const button = event.target.querySelector('[type=submit]');button.disabled=true; notice('Signing you in…');
    try {
      const user = await api(state.register?'/register':'/login','POST',Object.fromEntries(new FormData(event.target)));
      if (user.role !== state.portal) { await api('/logout','POST'); throw new Error(`This account belongs to the ${user.role==='admin'?'admin':'user'} portal. Choose that portal above.`); }
      state.user=user;state.status='All';state.search='';state.priority='All';state.category='All';state.sort='updated';await dashboard();
    } catch(error) {notice(error.message,true);button.disabled=false;}
  };
}
async function dashboard() {
  state.tickets=[];
  shell();
  try {state.tickets=await api('/tickets');renderStats();renderRows();return true;}
  catch(error) {notice(error.message,true);document.querySelector('#rows').innerHTML='<p class="empty">Tickets could not be loaded. Use Refresh to try again.</p>';return false;}
}
async function afterWrite(message){
  const refreshed=await dashboard();
  notice(refreshed?message:`${message} The queue could not reload. Use Refresh to see the latest data.`,!refreshed);
}
function shell() {
  const admin=state.user.role==='admin';
  root.innerHTML=`<div class="workspace"><aside class="sidebar"><a class="brand" href="#">▦ <span>deskflow</span></a><div class="workspace-label">${admin?'ADMIN WORKSPACE':'USER WORKSPACE'}</div><a class="nav-item" href="#">▤ &nbsp; ${admin?'Ticket queue':'My tickets'}</a><div class="sidebar-bottom"><div class="avatar">${escape(state.user.name.slice(0,1))}</div><strong>${escape(state.user.name)}</strong><span>${admin?'Support administrator':'Support portal'}</span><button id="logout">Sign out</button></div></aside><main class="main"><header class="topbar"><span>${admin?'Support operations':'Your support workspace'}</span><span class="portal-pill">${admin?'Admin portal':'User portal'}</span></header><section class="content"><div class="page-heading"><div><p class="eyebrow">${admin?'KEEP THINGS MOVING':'WE’RE HERE TO HELP'}</p><h1>${admin?'Ticket queue':'My tickets'}<span class="heading-dot">.</span></h1><p class="muted">${admin?'A little clarity for every request. Review, respond, and resolve.':'Submit a request and follow its progress, all in one place.'}</p></div><button class="primary" id="new-ticket">＋ New ticket</button></div><div class="stats" id="stats"></div><div id="notice" role="status" aria-live="polite"></div><section class="ticket-panel"><div class="panel-heading"><h2>${admin?'All requests':'Your requests'}</h2><button class="subtle" id="refresh">Refresh</button></div><div class="filters"><div class="tabs">${['All','Open','In progress','Resolved'].map(s=>`<button class="tab ${state.status===s?'selected':''}" data-status="${s}">${s}</button>`).join('')}</div><div class="search-group"><label class="sr-only" for="search">Search tickets</label><input id="search" placeholder="Search tickets…" value="${escape(state.search)}"><label class="sr-only" for="priority-filter">Filter priority</label><select id="priority-filter">${['All','High','Medium','Low'].map(p=>`<option value="${p}" ${state.priority===p?'selected':''}>${p==='All'?'All priorities':p}</option>`).join('')}</select></div></div><div id="rows" aria-live="polite"><p class="empty">Loading tickets…</p></div></section><footer>Support starts with a conversation. We’ll take it from here.</footer></section></main></div><dialog id="ticket-dialog"></dialog>`;
  document.querySelector('#logout').onclick=async()=>{try{await api('/logout','POST');state.user=null;authView();}catch(e){notice(e.message,true);}};
  document.querySelector('#new-ticket').onclick=()=>ticketDialog();
  document.querySelector('#refresh').onclick=()=>dashboard();
  document.querySelectorAll('[data-status]').forEach(button=>button.onclick=()=>{state.status=button.dataset.status;document.querySelectorAll('[data-status]').forEach(b=>b.classList.toggle('selected',b===button));renderRows();});
  document.querySelector('#search').oninput=event=>{state.search=event.target.value;renderRows();};
  document.querySelector('#priority-filter').onchange=event=>{state.priority=event.target.value;renderRows();};
  document.querySelector('.filters').insertAdjacentHTML('beforeend', `<div class="queue-controls"><label>Category<select id="category-filter">${['All','Hardware','Software','Network','Account','Other'].map(value=>`<option ${value===state.category?'selected':''}>${value}</option>`).join('')}</select></label><label>Sort tickets<select id="sort-tickets">${[['updated','Recently updated'],['priority','Highest priority'],['oldest','Oldest first'],['newest','Newest first']].map(([value,label])=>`<option value="${value}" ${value===state.sort?'selected':''}>${label}</option>`).join('')}</select></label><button id="clear-filters" class="subtle">Clear filters</button></div>`);
  document.querySelector('#category-filter').onchange=event=>{state.category=event.target.value;renderRows();};
  document.querySelector('#sort-tickets').onchange=event=>{state.sort=event.target.value;renderRows();};
  document.querySelector('#clear-filters').onclick=()=>{state.status='All';state.search='';state.priority='All';state.category='All';state.sort='updated';shell();renderStats();renderRows();document.querySelector('#search').focus();};
}
function renderStats(){document.querySelector('#stats').innerHTML=['All','Open','In progress','Resolved'].map((s,i)=>`<div class="stat"><span>${['Total tickets','Awaiting support','In progress','Resolved'][i]}</span><div><strong>${state.tickets.filter(t=>s==='All'||t.status===s).length}</strong><span class="stat-icon">${['▤','◷','◈','✓'][i]}</span></div></div>`).join('');}
function renderRows(){
  const tickets=queryTickets(state.tickets,state);
  document.querySelector('#rows').innerHTML=tickets.length?`<div class="table-scroll"><table><thead><tr><th>Ticket / subject</th>${state.user.role==='admin'?'<th>Requester</th>':''}<th>Status</th><th>Priority</th><th>Updated</th><th><span class="sr-only">Action</span></th></tr></thead><tbody>${tickets.map(t=>`<tr><td><span class="ticket-id">TKT-${String(t.id).padStart(4,'0')} · ${escape(t.category)}</span><strong class="ticket-title">${escape(t.title)}</strong></td>${state.user.role==='admin'?`<td>${escape(t.requester_name)}</td>`:''}<td>${badge(t.status)}</td><td>${badge(t.priority)}</td><td class="date">${date(t.updated_at)}</td><td><button class="open-ticket" data-id="${t.id}" aria-label="View ticket ${t.id}">View</button></td></tr>`).join('')}</tbody></table></div><div class="table-footer">${tickets.length} ${tickets.length===1?'ticket':'tickets'} shown</div>`:'<div class="empty"><span class="empty-icon">▤</span><h3>No tickets here yet</h3><p>Try a different filter or create a new request.</p></div>';
  document.querySelectorAll('[data-id]').forEach(button=>button.onclick=()=>ticketDialog(state.tickets.find(t=>t.id===Number(button.dataset.id))));
}
function ticketDialog(ticket){
  const dialog=document.querySelector('#ticket-dialog'), admin=state.user.role==='admin', editable=!ticket||admin||ticket.status==='Open';
  const select=(name,values,current)=>`<select name="${name}" ${editable?'':'disabled'}>${values.map(v=>`<option ${v===current?'selected':''}>${v}</option>`).join('')}</select>`;
  dialog.innerHTML=`<form id="ticket-form"><div class="dialog-head"><div><p class="eyebrow">${ticket?`TKT-${String(ticket.id).padStart(4,'0')}`:'LET’S GET IT SORTED'}</p><h2>${ticket?'Ticket details':'New support ticket'}</h2></div><button type="button" id="close-dialog" class="close" aria-label="Close dialog">×</button></div>${ticket?`<p class="muted">Requested by ${escape(ticket.requester_name)} · ${date(ticket.created_at)}</p>`:'<p class="muted">Tell us what’s happening. A little detail goes a long way.</p>'}<label>Subject<input name="title" placeholder="A short summary of the issue" value="${escape(ticket?.title)}" required minlength="3" maxlength="120" ${editable?'':'disabled'}></label><div class="form-grid"><label>Category${select('category',['Hardware','Software','Network','Account','Other'],ticket?.category||'Hardware')}</label><label>Priority${select('priority',['Low','Medium','High'],ticket?.priority||'Medium')}</label></div><label>Description<textarea name="description" rows="4" placeholder="What happened, and what have you tried?" required minlength="10" maxlength="5000" ${editable?'':'disabled'}>${escape(ticket?.description)}</textarea></label>${ticket&&admin?`<div class="admin-section"><h3>Support workspace</h3><label>Status${select('status',['Open','In progress','Resolved'],ticket.status)}</label><label>Support / resolution notes<textarea name="resolution" rows="3" maxlength="5000" placeholder="Share an update with the requester">${escape(ticket.resolution)}</textarea></label><small>Notes are visible to the requester. A note is required to resolve a ticket.</small></div>`:ticket?`<div class="support-note"><strong>Support update · ${escape(ticket.status)}</strong><p>${escape(ticket.resolution||'Your request is in the queue. Support updates will appear here.')}</p></div>`:''}<div id="form-notice" role="status" aria-live="polite"></div><div class="dialog-actions">${ticket&&editable?'<button type="button" id="delete-ticket" class="danger">Delete ticket</button>':'<span></span>'}<div><button type="button" id="cancel-dialog" class="subtle">Close</button>${editable?`<button type="submit" class="primary">${ticket?'Save changes':'Submit ticket'}</button>`:''}</div></div></form>`;
  if (ticket) attachConversation(dialog, ticket.id, api, escape);
  dialog.showModal();
  const guardedClose = guardDialog(dialog);
  document.querySelector('#close-dialog').onclick=document.querySelector('#cancel-dialog').onclick=guardedClose;
  const feedback=(text,error=false)=>{const el=document.querySelector('#form-notice');el.textContent=text;el.className=error?'notice error':'notice';};
  document.querySelector('#ticket-form').onsubmit=async event=>{
    event.preventDefault();if(dialog.dataset.busy)return;
    if(dialog.querySelector('.reply-form textarea')?.value.trim()){feedback('Send or clear your draft reply before saving ticket changes.',true);return;}
    const unlock=lockDialog(dialog);feedback('Saving your ticket…');
    try{const body=Object.fromEntries(new FormData(event.target));if(ticket)body.version=ticket.version;await api(ticket?`/tickets/${ticket.id}`:'/tickets',ticket?'PUT':'POST',body);dialog.close();await afterWrite(ticket?'Ticket updated successfully.':'Your ticket has been submitted.');}
    catch(error){feedback(error.message,true);}
    finally{unlock();}
  };
  document.querySelector('#delete-ticket')?.addEventListener('click',async event=>{
    if(dialog.dataset.busy)return;
    if(!confirm('Permanently delete this ticket? This cannot be undone.'))return;
    const unlock=lockDialog(dialog);
    try{await api(`/tickets/${ticket.id}`,'DELETE');dialog.close();await afterWrite('Ticket deleted.');}catch(error){feedback(error.message,true);}finally{unlock();}
  });
}
root.innerHTML='<p class="empty">Loading your workspace…</p>';
async function init(){
  root.innerHTML='<p class="empty">Loading your workspace…</p>';
  try{state.user=await api('/me');await dashboard();}
  catch(error){
    if(error.status===401){authView();return;}
    root.innerHTML=`<main class="empty"><h1>Unable to connect</h1><p role="alert">${escape(error.message)}</p><button id="retry-start" class="primary">Try again</button></main>`;
    document.querySelector('#retry-start').onclick=init;
  }
}
init();
