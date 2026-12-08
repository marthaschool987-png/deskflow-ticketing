export function guardDialog(dialog) {
  const values = () => [...dialog.querySelectorAll('input,textarea,select')].map(input => input.value);
  const initial = JSON.stringify(values());
  const dirty = () => JSON.stringify(values()) !== initial;
  const beforeUnload = event => {
    if (dialog.open && (dirty() || dialog.dataset.busy)) { event.preventDefault(); event.returnValue = ''; }
  };
  window.addEventListener('beforeunload', beforeUnload);
  dialog.addEventListener('close', () => window.removeEventListener('beforeunload', beforeUnload), { once: true });
  const close = () => {
    if (dialog.dataset.busy) return;
    if (!dirty() || confirm('Discard your unsaved ticket edits or reply?')) dialog.close();
  };
  dialog.oncancel = event => { event.preventDefault(); close(); };
  return close;
}

// Prevent saving/deleting a ticket while a reply is still being sent (and vice versa).
export function lockDialog(dialog) {
  dialog.dataset.busy = 'true';
  const buttons = [...dialog.querySelectorAll('button')].map(button => [button, button.disabled]);
  buttons.forEach(([button]) => { button.disabled = true; });
  return () => { delete dialog.dataset.busy; buttons.forEach(([button, disabled]) => { button.disabled = disabled; }); };
}
