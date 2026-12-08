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
      el('button', { type: 'button', className: 'linkish quiet', onclick: () => open(p, true) }, p.comment_count ? commentWords(p.comment_count) : 'Add a comment'),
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

const ago = (at) => {
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};
const commentWords = (n) => `${n} ${n === 1 ? 'comment' : 'comments'}`;
const savedName = () => { try { return localStorage.getItem('commentName') || ''; } catch { return ''; } };

function comments(p) {
  let total = p.comment_count || 0;
  let oldest = 0;
  const heading = el('h3', {});
  const list = el('ul', { className: 'comments' });
  const status = el('p', { className: 'by', 'aria-live': 'polite' }, 'Loading comments');
  const older = el('button', { type: 'button', hidden: true, onclick: () => fetchPage() }, 'Show older comments');
  const count = () => {
    heading.textContent = total ? commentWords(total) : 'Comments';
    status.textContent = total ? '' : 'No comments yet. Say what you liked or what you would try next.';
    if (p.comment_count !== total) { p.comment_count = total; render(); }
  };

  const item = (c) => {
    const report = el('button', { type: 'button', className: 'linkish quiet', onclick: async () => {
      try { await post(`/api/projects/${p.id}/comments/${c.id}/report`, {}); report.textContent = 'Reported'; report.disabled = true; }
      catch (e) { report.textContent = e.message; }
    } }, 'Report');
    return el('li', {},
      el('span', { className: 'avatar', 'aria-hidden': 'true' }, [...c.name][0].toUpperCase()),
      el('div', {},
        el('div', { className: 'who' }, el('strong', {}, c.name), el('time', { className: 'by' }, ago(c.created_at))),
        el('p', {}, c.body),
        report));
  };

  async function fetchPage() {
    older.disabled = true;
    try {
      const data = await api(`/api/projects/${p.id}/comments${oldest ? `?before=${oldest}` : ''}`);
      list.append(...data.comments.map(item));
      if (data.comments.length) oldest = data.comments[data.comments.length - 1].id;
      older.hidden = !data.more;
      total = data.total;
      count();
    } catch (e) { status.textContent = e.message; }
    older.disabled = false;
  }

  const name = el('input', { name: 'name', required: true, maxLength: 40, placeholder: 'Your name', 'aria-label': 'Your name', value: savedName() });
  const body = el('textarea', { name: 'body', required: true, maxLength: 500, placeholder: 'Add a comment', 'aria-label': 'Comment' });
  const trap = el('input', { name: 'website', className: 'trap', tabIndex: -1, autocomplete: 'off', 'aria-hidden': 'true' });
  const error = el('p', { className: 'error', role: 'alert' });
  const send = el('button', { className: 'primary' }, 'Post comment');
  const form = el('form', { className: 'say', onsubmit: async (e) => {
    e.preventDefault();
    error.textContent = '';
    send.disabled = true;
    try {
      const c = await post(`/api/projects/${p.id}/comments`, { name: name.value, body: body.value, website: trap.value });
      try { localStorage.setItem('commentName', name.value.trim()); } catch {}
      body.value = '';
      if (c.id) { list.prepend(item(c)); total += 1; count(); }
    } catch (err) { error.textContent = err.message; }
    send.disabled = false;
  } }, name, body, trap, error, el('div', { className: 'actions' }, send, el('span', { className: 'by' }, 'Public. No links.')));

  heading.textContent = total ? commentWords(total) : 'Comments';
  fetchPage();
  return el('section', { className: 'd-talk', 'aria-label': 'Comments' }, heading, form, status, list, older);
}

// Moves to the project before or after this one, in the order the gallery shows them.
function neighbor(p, step) {
  const i = state.projects.findIndex((x) => x.id === p.id);
  return i < 0 ? null : state.projects[i + step] || null;
}
let current = null;

function open(p, toComments = false) {
  const dialog = $('#detail');
  current = p;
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
  note.textContent = mine ? `You gave it ${mine}` : 'Tap a star to rate';

  const copy = el('button', { type: 'button', onclick: async () => {
    const link = `${location.origin}${location.pathname}#p=${p.id}`;
    try { await navigator.clipboard.writeText(link); copy.textContent = 'Link copied'; } catch { prompt('Copy this link', link); }
  } }, 'Copy link');
  const report = el('button', { type: 'button', className: 'linkish quiet', onclick: async () => {
    try { await post(`/api/projects/${p.id}/report`, {}); report.textContent = 'Reported'; report.disabled = true; }
    catch (e) { report.textContent = e.message; }
  } }, 'Report this project');

  const arrow = (step, symbol, label) => {
    const to = neighbor(p, step);
    return el('button', { type: 'button', className: 'round', 'data-step': String(step), 'aria-label': label, title: label, disabled: !to, onclick: () => to && open(to) }, symbol);
  };
  const talk = comments(p);

  $('.sheet', dialog).replaceChildren(
    el('div', { className: 'd-bar' },
      el('button', { type: 'button', className: 'back', 'data-close': '' }, '← Back to gallery'),
      neighbor(p, -1) || neighbor(p, 1) ? arrow(-1, '‹', 'Previous project') : null,
      neighbor(p, -1) || neighbor(p, 1) ? arrow(1, '›', 'Next project') : null,
      el('button', { type: 'button', className: 'round', 'data-close': '', 'aria-label': 'Close', title: 'Close (Esc)' }, '✕')),
    el('div', { className: 'd-body' },
      el('div', { className: 'd-shot shot' }, el('img', { src: imageUrl(p), alt: `Screenshot of ${p.title}` })),
      el('div', { className: 'd-side' },
        el('h2', {}, p.title),
        el('div', { className: 'by' }, 'by ', p.maker_url ? el('a', { href: safeUrl(p.maker_url), target: '_blank', rel: 'noopener noreferrer ugc' }, p.maker) : p.maker),
        el('ul', { className: 'tags' }, el('li', {}, `Made with ${p.ai_model}`), el('li', {}, p.ai_service), el('li', {}, p.category)),
        el('a', { className: 'button primary visit', href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer ugc' }, 'Visit project ↗'),
        p.description ? el('p', { className: 'desc' }, p.description) : null,
        el('div', { className: 'ratebox' }, summary, el('div', { className: 'rate', onmouseleave: () => paint(mine) }, ...buttons), note),
        el('div', { className: 'actions spread' }, copy, report)),
      talk));

  const hash = `#p=${p.id}`;
  if (location.hash !== hash) {
    // A new history entry lets the phone's back button close the pop-up.
    if (dialog.open) history.replaceState(history.state, '', hash);
    else history.pushState({ detail: true }, '', hash);
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (toComments) talk.scrollIntoView();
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
$('#detail').addEventListener('close', () => {
  current = null;
  if (history.state?.detail) history.back();
  else if (location.hash) history.replaceState(null, '', location.pathname);
});
addEventListener('popstate', () => { if (!location.hash.startsWith('#p=') && $('#detail').open) $('#detail').close(); });
$('#detail').addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!step || !current || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input, textarea')) return;
  const to = neighbor(current, step);
  if (to) { e.preventDefault(); open(to); $(`#detail [data-step="${step}"]`)?.focus(); }
});
// Tapping the dimmed area outside a pop-up closes it. The share form is left alone so typing is not lost by accident.
for (const id of ['#detail', '#rules', '#connect']) {
  const dialog = $(id);
  let outside = false;
  dialog.addEventListener('pointerdown', (e) => { outside = e.target === dialog; });
  dialog.addEventListener('click', (e) => { if (outside && e.target === dialog) dialog.close(); });
}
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
