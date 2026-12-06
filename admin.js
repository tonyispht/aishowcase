let key = '';
let tab = 'pending';
try { key = localStorage.getItem('adminKey') || ''; } catch {}
const auth = () => ({ Authorization: `Bearer ${key}` });

async function act(path, method) {
  try { await api(`/api/admin/${path}`, { method, headers: auth() }); await load(); }
  catch (e) { $('#message').textContent = e.message; }
}

async function item(p) {
  const img = el('img', { alt: `Screenshot of ${p.title}` });
  // Unapproved screenshots need the key, so they are fetched and shown from memory.
  fetch(`${window.API_BASE}/img/${p.id}`, { headers: auth() }).then((r) => r.blob()).then((b) => { img.src = URL.createObjectURL(b); });
  return el('li', {},
    el('div', { className: 'frame' }, img),
    el('div', { className: 'label' },
      el('h2', {}, p.title),
      el('p', { className: 'by' }, `by ${p.maker}`),
      el('p', { className: 'medium' }, `Made with ${p.ai_model} (${p.ai_service}), ${p.category}`),
      el('p', {}, el('a', { href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer' }, p.url)),
      p.maker_url ? el('p', {}, 'Profile: ', el('a', { href: safeUrl(p.maker_url), target: '_blank', rel: 'noopener noreferrer' }, p.maker_url)) : null,
      el('p', { className: 'desc' }, p.description),
      p.reports ? el('p', { className: 'error' }, `Reported ${p.reports} time(s)`) : null,
      el('div', { className: 'actions' },
        p.status !== 'approved' || p.reports ? el('button', { type: 'button', className: 'primary', onclick: () => act(`${p.id}/approve`, 'POST') }, p.status === 'approved' ? 'Keep it' : 'Approve') : null,
        p.status !== 'hidden' ? el('button', { type: 'button', onclick: () => act(`${p.id}/hide`, 'POST') }, 'Hide') : null,
        el('button', { type: 'button', onclick: () => confirm(`Delete "${p.title}" for good?`) && act(p.id, 'DELETE') }, 'Delete'))));
}

async function load() {
  $('#message').textContent = 'Loading';
  try {
    const data = await api(`/api/admin?status=${tab}`, { headers: auth() });
    $('#login').hidden = true;
    $('#panel').hidden = false;
    $('#list').replaceChildren(...(await Promise.all(data.projects.map(item))));
    $('#message').textContent = data.projects.length ? `${data.projects.length} here` : 'Nothing here.';
  } catch (e) {
    $('#message').textContent = e.message;
    $('#login').hidden = false;
    $('#panel').hidden = true;
  }
}

$('#login').addEventListener('submit', (e) => {
  e.preventDefault();
  key = $('#key').value.trim();
  try { localStorage.setItem('adminKey', key); } catch {}
  load();
});
$('#testAlert').addEventListener('click', async () => {
  $('#message').textContent = 'Sending';
  try {
    await api('/api/admin/test-alert', { method: 'POST', headers: auth() });
    $('#message').textContent = 'Test alert sent. Check your phone.';
  } catch (e) { $('#message').textContent = e.message; }
});
$('#signout').addEventListener('click', () => { try { localStorage.removeItem('adminKey'); } catch {} location.reload(); });
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  load();
}));
if (key) load(); else $('#message').textContent = '';
