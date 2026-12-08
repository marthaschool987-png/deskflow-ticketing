import { lockDialog } from './dialog-guard.js';
export function attachConversation(dialog, ticketId, api, escape) {
  const section = document.createElement('section');
  section.className = 'conversation';
  section.setAttribute('aria-labelledby', 'conversation-title');
  section.innerHTML = `<h3 id="conversation-title">Conversation</h3><p class="muted">Messages are shared with the requester and the support team.</p><div class="messages" aria-live="polite">Loading messages…</div><button class="subtle retry-messages" type="button">Refresh conversation</button><form class="reply-form"><label>Add a reply<textarea name="body" rows="3" required maxlength="3000" placeholder="Ask a question or share an update"></textarea></label><p class="reply-feedback" role="status" aria-live="polite"></p><button class="primary" type="submit">Send reply</button></form>`;
  dialog.append(section);
  const list = section.querySelector('.messages');
  const feedback = section.querySelector('.reply-feedback');
  function render(messages) {
    list.innerHTML = messages.length ? messages.map(message => `<article class="message"><header><strong>${escape(message.author_name)}</strong><span>${message.author_role === 'admin' ? 'Support team' : 'Requester'} · ${escape(new Date(message.created_at).toLocaleString())}</span></header><p>${escape(message.body)}</p></article>`).join('') : '<p class="muted">No messages yet. Start the conversation below.</p>';
    list.scrollTop = list.scrollHeight;
  }
  async function load() {
    const button = section.querySelector('.retry-messages');
    button.disabled = true;
    try { render(await api(`/tickets/${ticketId}/messages`)); feedback.textContent = ''; }
    catch(error) { feedback.textContent = error.message; feedback.className = 'reply-feedback notice error'; }
    finally { button.disabled = false; }
  }
  section.querySelector('.retry-messages').onclick = load;
  section.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    if(dialog.dataset.busy)return;
    const form = event.target, button = form.querySelector('button'), input = form.elements.body;
    const body = input.value.trim();
    if (!body) { feedback.textContent = 'Enter a message before sending.'; input.focus(); return; }
    const unlock = lockDialog(dialog); input.disabled = true;
    feedback.textContent = 'Sending…'; feedback.className = 'reply-feedback';
    try { render(await api(`/tickets/${ticketId}/messages`, 'POST', { body })); input.value = ''; feedback.textContent = 'Reply sent.'; }
    catch(error) { feedback.textContent = error.message; feedback.className = 'reply-feedback notice error'; }
    finally { unlock(); input.disabled = false; input.focus(); }
  };
  load();
}
