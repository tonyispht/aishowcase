const state = { q: '', ai_service: '', category: '', maker: '', sort: 'top', projects: [], total: 0 };
const CATEGORIES = ['Game', 'App', 'Website', 'Art', 'Music', 'Video', 'Writing', 'Tool', 'Other'];
const SERVICES = ['Claude', 'ChatGPT', 'Gemini', 'Grok', 'Copilot', 'Meta AI', 'Mistral', 'DeepSeek', 'Cursor', 'Lovable', 'Replit', 'Bolt', 'v0', 'Midjourney', 'Suno'];
const PAGE = 24;
let request = 0;
let shot = '';

const imageUrl = (p) => `${window.API_BASE}/img/${p.id}`;

function voterId() {
  let id = null;
  try { id = localStorage.getItem('voter'); } catch {}
  if (!id) {
    id = crypto.randomUUID();
    try { localStorage.setItem('voter', id); } catch {}
  }
  return id;
}
const myRating = (id) => { try { return Number(localStorage.getItem('rated:' + id)) || 0; } catch { return 0; } };

function stars(p) {
  const meter = el('span', { className: 'meter', 'aria-hidden': 'true' }, el('span'));
  meter.style.setProperty('--fill', `${(p.rating / 5) * 100}%`);
  const words = p.rating_count ? `${p.rating.toFixed(1)} (${p.rating_count})` : 'Not rated yet';
  return el('span', { className: 'stars', 'aria-label': p.rating_count ? `Rated ${p.rating.toFixed(1)} out of 5 by ${p.rating_count}` : 'Not rated yet' }, meter, words);
}

function card(p) {
  return el('li', {},
    el('button', { className: 'frame', type: 'button', onclick: () => open(p), 'aria-label': `Open ${p.title}` },
      el('img', { src: imageUrl(p), alt: `Screenshot of ${p.title}`, loading: 'lazy' })),
    el('div', { className: 'label' },
      el('h2', {}, p.title),
      el('p', { className: 'by' }, 'by ', el('button', { type: 'button', className: 'linkish', onclick: () => { state.maker = p.maker; load(); } }, p.maker)),
      el('p', { className: 'medium' }, `Made with ${p.ai_model}`),
      el('p', { className: 'by' }, `${p.ai_service}, ${p.category.toLowerCase()}`),
      el('div', { className: 'row' }, stars(p), el('a', { href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer ugc' }, 'Visit project'))));
}

function render() {
  const grid = $('#grid');
  grid.replaceChildren(...state.projects.map(card));
  const filtered = state.q || state.ai_service || state.category || state.maker;
  $('#count').textContent = `${state.total} ${state.total === 1 ? 'project' : 'projects'}${state.maker ? ` by ${state.maker}` : ''}`;
  $('#clear').hidden = !filtered;
  $('#empty').hidden = state.total > 0;
  $('#emptyTitle').textContent = filtered ? 'Nothing matches that yet' : 'The walls are bare';
  $('#emptyText').textContent = filtered ? 'Try different words or clear the filters.' : 'Be the first to hang something up.';
  $('#more').hidden = state.sort === 'random' || state.projects.length >= state.total;
}

async function load(append = false) {
  const mine = ++request;
  const params = new URLSearchParams({ sort: state.sort, limit: PAGE, offset: append ? state.projects.length : 0 });
  for (const k of ['q', 'ai_service', 'category', 'maker']) if (state[k]) params.set(k, state[k]);
  try {
    const data = await api(`/api/projects?${params}`);
    if (mine !== request) return;
    state.projects = append ? state.projects.concat(data.projects) : data.projects;
    state.total = data.total;
    render();
  } catch (e) {
    if (mine !== request) return;
    $('#count').textContent = e.message;
  }
}

async function loadFilters() {
  try {
    const f = await api('/api/facets');
    $('#service').replaceChildren(el('option', { value: '' }, 'Any AI'), ...f.services.map((s) => el('option', { value: s.name }, `${s.name} (${s.n})`)));
  } catch {}
}

function open(p) {
  const dialog = $('#detail');
  const note = el('output', { 'aria-live': 'polite' });
  const summary = el('div', {}, stars(p));
  let mine = myRating(p.id);
  const paint = (n) => buttons.forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-pressed', String(i + 1 === mine)); });
  const buttons = [1, 2, 3, 4, 5].map((n) =>
    el('button', {
      type: 'button', 'aria-label': `Rate ${n} out of 5`,
      onmouseenter: () => paint(n),
      onclick: async () => {
        try {
          const updated = await post(`/api/projects/${p.id}/rate`, { stars: n, voter: voterId() });
          mine = n;
          try { localStorage.setItem('rated:' + p.id, n); } catch {}
          Object.assign(p, updated);
          summary.replaceChildren(stars(p));
          note.textContent = `You gave it ${n}`;
          paint(n);
          render();
        } catch (e) { note.textContent = e.message; }
      },
    }, '★'));
  paint(mine);
  note.textContent = mine ? `You gave it ${mine}` : 'Rate this project';

  const copy = el('button', { type: 'button', onclick: async () => {
    const link = `${location.origin}${location.pathname}#p=${p.id}`;
    try { await navigator.clipboard.writeText(link); copy.textContent = 'Link copied'; } catch { prompt('Copy this link', link); }
  } }, 'Copy link');
  const report = el('button', { type: 'button', className: 'linkish', onclick: async () => {
    try { await post(`/api/projects/${p.id}/report`, {}); report.textContent = 'Reported'; report.disabled = true; }
    catch (e) { report.textContent = e.message; }
  } }, 'Report');

  $('.sheet', dialog).replaceChildren(
    el('div', { className: 'sheet-head' },
      el('div', {},
        el('h2', {}, p.title),
        el('div', { className: 'by' }, 'by ', p.maker_url ? el('a', { href: safeUrl(p.maker_url), target: '_blank', rel: 'noopener noreferrer ugc' }, p.maker) : p.maker),
        el('div', { className: 'medium' }, `Made with ${p.ai_model} (${p.ai_service})`)),
      el('button', { type: 'button', 'data-close': '' }, 'Close')),
    el('div', { className: 'shot' }, el('img', { src: imageUrl(p), alt: `Screenshot of ${p.title}` })),
    p.description ? el('p', { className: 'desc' }, p.description) : null,
    summary,
    el('div', { className: 'rate', onmouseleave: () => paint(mine) }, ...buttons, note),
    el('div', { className: 'actions' }, el('a', { className: 'button primary', href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer ugc' }, 'Visit project'), copy, report));
  history.replaceState(null, '', `#p=${p.id}`);
  dialog.showModal();
}

/* ---------- submitting ---------- */
async function shrink(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file for the screenshot.');
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('That image could not be opened. Try a PNG or JPEG.'); });
  let width = Math.min(1280, bitmap.width);
  for (let quality = 0.86; ; quality -= 0.1, width = Math.round(width * 0.85)) {
    const height = Math.round((bitmap.height / bitmap.width) * width);
    const canvas = el('canvas', { width, height });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    let data = canvas.toDataURL('image/webp', quality);
    if (!data.startsWith('data:image/webp')) data = canvas.toDataURL('image/jpeg', quality);
    if (data.length < 600_000 || quality < 0.4) return data;
  }
}

async function useFile(file) {
  const error = $('#formError');
  error.textContent = '';
  try {
    shot = await shrink(file);
    $('#preview').src = shot;
    $('#preview').hidden = false;
    $('#dropText').textContent = 'Choose a different screenshot';
  } catch (e) { error.textContent = e.message; }
}

function openSubmit(prefill) {
  const form = $('#form');
  if (prefill) for (const [k, v] of prefill) if (form.elements[k]) form.elements[k].value = v;
  $('#formError').textContent = '';
  $('#thanks').hidden = true;
  form.hidden = false;
  $('#submit').showModal();
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const error = $('#formError');
  const send = $('#send');
  error.textContent = '';
  if (!shot) { error.textContent = 'Add a screenshot.'; return; }
  send.disabled = true;
  send.textContent = 'Sending';
  try {
    await post('/api/projects', { ...Object.fromEntries(new FormData(form)), screenshot: shot });
    form.reset();
    shot = '';
    $('#preview').hidden = true;
    $('#dropText').textContent = 'Tap to choose, drop or paste a screenshot';
    form.hidden = true;
    $('#thanks').hidden = false;
  } catch (err) { error.textContent = err.message; }
  send.disabled = false;
  send.textContent = 'Send for review';
});

$('#file').addEventListener('change', (e) => e.target.files[0] && useFile(e.target.files[0]));
const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); useFile(e.dataTransfer.files[0]); });
document.addEventListener('paste', (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
  if (file && $('#submit').open) useFile(file);
});

/* ---------- controls ---------- */
let typing;
$('#search').addEventListener('input', (e) => { clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); load(); }, 250); });
$('#service').addEventListener('change', (e) => { state.ai_service = e.target.value; load(); });
$('#sort').addEventListener('change', (e) => { state.sort = e.target.value; load(); });
$('#surprise').addEventListener('click', async () => {
  try {
    const data = await api('/api/projects?sort=random&limit=1');
    if (data.projects[0]) open(data.projects[0]);
    else $('#count').textContent = 'No projects to pick from yet.';
  } catch (e) { $('#count').textContent = e.message; }
});
$('#more').addEventListener('click', () => load(true));
$('#clear').addEventListener('click', () => {
  Object.assign(state, { q: '', ai_service: '', category: '', maker: '' });
  $('#search').value = '';
  $('#service').value = '';
  chips();
  load();
});
function chips() {
  $('#chips').replaceChildren(...['', ...CATEGORIES].map((c) =>
    el('button', { type: 'button', 'aria-pressed': String(state.category === c), onclick: () => { state.category = c; chips(); load(); } }, c || 'Everything')));
}
document.querySelectorAll('[data-rules]').forEach((b) => b.addEventListener('click', () => $('#rules').showModal()));
document.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => openSubmit()));
$('#connectButton').addEventListener('click', () => $('#connect').showModal());
$('#detail').addEventListener('close', () => history.replaceState(null, '', location.pathname));
$('#mcpUrl').textContent = `${window.API_BASE}/mcp`;

// Counts this visit for the owner's stats. The owner's own signed-in browser is left out.
function countVisit() {
  try { if (localStorage.getItem('adminKey')) return; } catch {}
  if (navigator.webdriver) return;
  let source = '';
  try { const host = new URL(document.referrer).hostname; if (host !== location.hostname) source = host; } catch {}
  fetch(`${window.API_BASE}/api/visit`, { method: 'POST', body: JSON.stringify({ visitor: voterId(), source }), keepalive: true }).catch(() => {});
}

async function route() {
  const hash = location.hash.slice(1);
  if (hash === 'rules') {
    $('#rules').showModal();
  } else if (hash.startsWith('p=')) {
    try { open(await api(`/api/projects/${encodeURIComponent(hash.slice(2))}`)); } catch (e) { $('#count').textContent = e.message; }
  } else if (hash === 'submit' || hash.startsWith('submit&')) {
    openSubmit(new URLSearchParams(hash.slice(7)));
    history.replaceState(null, '', location.pathname);
  }
}

$('#category').replaceChildren(...CATEGORIES.map((c) => el('option', {}, c)));
$('#services').replaceChildren(...SERVICES.map((s) => el('option', { value: s })));
chips();
loadFilters();
load().then(route);
countVisit();
addEventListener('hashchange', route);
