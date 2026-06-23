const input  = document.getElementById('api-key');
const status = document.getElementById('status');

chrome.storage.sync.get('apiKey', ({ apiKey }) => {
  if (apiKey) input.value = apiKey;
});

function flash(msg, isError) {
  status.textContent = msg;
  status.className = `status ${isError ? 'err' : 'ok'}`;
  setTimeout(() => { status.textContent = ''; }, 3000);
}

document.getElementById('btn-save').addEventListener('click', async () => {
  const key = input.value.trim();
  if (!key) { flash('Enter an API key.', true); return; }
  if (!key.startsWith('sk-ant-')) { flash('Key should start with sk-ant-', true); return; }
  await chrome.storage.sync.set({ apiKey: key });
  flash('Saved!', false);
});

document.getElementById('btn-clear').addEventListener('click', async () => {
  await chrome.storage.sync.remove('apiKey');
  input.value = '';
  flash('Cleared.', false);
});
