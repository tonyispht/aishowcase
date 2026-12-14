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

function commentItem(c) {
  return el('li', {},
    el('div', { className: 'label' },
      el('h2', {}, c.title),
      el('p', { className: 'by' }, `${c.name}, ${new Date(c.created_at).toLocaleString()}${c.status === 'hidden' ? ' (hidden)' : ''}`),
      el('p', { className: 'desc' }, c.body),
      c.reports ? el('p', { className: 'error' }, `Reported ${c.reports} time(s)`) : null,
      el('div', { className: 'actions' },
        c.status === 'hidden' || c.reports ? el('button', { type: 'button', className: 'primary', onclick: () => act(`comments/${c.id}/show`, 'POST') }, c.status === 'hidden' ? 'Show it' : 'Keep it') : null,
        c.status !== 'hidden' ? el('button', { type: 'button', onclick: () => act(`comments/${c.id}/hide`, 'POST') }, 'Hide') : null,
        el('button', { type: 'button', onclick: () => confirm('Delete this comment for good?') && act(`comments/${c.id}`, 'DELETE') }, 'Delete'),
        el('a', { href: `./#p=${c.project_id}`, target: '_blank' }, 'View project'))));
}

async function load() {
  $('#message').textContent = 'Loading';
  const showing = tab;
  try {
    const data = await api(showing === 'comments' ? '/api/admin/comments' : `/api/admin?status=${showing}`, { headers: auth() });
    $('#login').hidden = true;
    $('#panel').hidden = false;
    watchVisitors();
    const rows = showing === 'comments' ? data.comments.map(commentItem) : await Promise.all(data.projects.map(item));
    $('#list').replaceChildren(...rows);
    $('#message').textContent = rows.length ? `${rows.length} here` : 'Nothing here.';
  } catch (e) {
    $('#message').textContent = e.message;
    $('#login').hidden = false;
    $('#panel').hidden = true;
  }
}

/* ---------- Visitors: stats and the arrival sound ---------- */
let seen = null; // number of the newest visit already accounted for
let watching = false;
let checking = false;
let audio = null;
let soundOn = false;
try {
  $('#site').value = localStorage.getItem('visitSite') || '';
  if ($('#site').selectedIndex < 0) $('#site').value = '';
  soundOn = localStorage.getItem('visitSound') === 'on';
  $('#soundWhen').value = localStorage.getItem('visitSoundWhen') === 'new' ? 'new' : 'all';
} catch {}
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function paintSound() {
  $('#sound').textContent = `Visitor sound: ${soundOn ? 'on' : 'off'}`;
  $('#sound').setAttribute('aria-pressed', String(soundOn));
  $('#soundNote').textContent = !soundOn ? ''
    : audio?.state === 'running' ? 'Keep this page open to hear visitors arrive. It checks every 10 seconds.'
    : 'Tap anywhere on this page to let your browser play the sound.';
}

// Browsers only allow sound after a tap or key press, so this runs from those.
function unlockAudio() {
  audio ||= new AudioContext();
  audio.onstatechange = paintSound;
  return audio.resume().then(paintSound);
}

// Two rising notes for a returning visitor, three for someone new.
function chime(fresh) {
  if (audio?.state !== 'running') return;
  (fresh ? [659, 880, 1319] : [659, 880]).forEach((hz, i) => {
    const t = audio.currentTime + i * 0.14;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.55);
  });
}

const when = (at) => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

async function loadStats() {
  const s = await api(`/api/admin/stats?tz=${new Date().getTimezoneOffset()}&site=${$('#site').value}`, { headers: auth() });
  $('#tiles').replaceChildren(...[['Today', s.today], ['Last 7 days', s.week], ['Last 30 days', s.month], ['All time', s.all]].map(([name, v]) =>
    el('div', {}, el('dt', {}, name), el('dd', {}, String(v.visitors)), el('dd', { className: 'hint' }, `${v.visitors === 1 ? 'visitor' : 'visitors'}, ${v.visits} ${v.visits === 1 ? 'visit' : 'visits'}`))));
  const top = Math.max(1, ...s.days.map((d) => d.visits));
  const label = (d) => new Date(d.at + 12 * 3600_000).toLocaleDateString([], { month: 'short', day: 'numeric' });
  $('#bars').setAttribute('aria-label', `Visits per day: ${s.days.map((d) => `${label(d)} ${d.visits}`).join(', ')}`);
  $('#bars').replaceChildren(...s.days.map((d) => {
    const bar = el('i', {});
    bar.style.height = `${(d.visits / top) * 100}%`;
    return el('div', { title: `${label(d)}: ${d.visits} visits, ${d.fresh} first-time` },
      el('span', {}, d.visits ? String(d.visits) : ''), el('b', {}, bar), el('small', {}, String(new Date(d.at + 12 * 3600_000).getDate())));
  }));
  $('#recent').replaceChildren(...(s.recent.length ? s.recent.map((v) =>
    el('li', {}, el('span', {}, when(v.at)), el('span', { className: 'hint' }, `${v.site_name}, ${v.is_new ? 'first time' : 'returning'}${v.source ? `, from ${v.source}` : ''}`)))
    : [el('li', { className: 'hint' }, 'No visits counted yet.')]));
  $('#sources').replaceChildren(...(s.sources.length ? s.sources.map((x) =>
    el('li', {}, el('span', {}, x.name || 'Direct or unknown'), el('span', { className: 'hint' }, String(x.n))))
    : [el('li', { className: 'hint' }, 'Nothing yet.')]));
  $('#gallery').textContent = `Gallery: ${s.gallery.live} live, ${s.gallery.waiting} waiting, ${s.gallery.ratings} ratings. Your own signed-in browser is not counted.`;
}

async function checkVisitors() {
  if (checking) return;
  checking = true;
  try {
    const site = $('#site').value;
    const p = await api(`/api/admin/pulse?after=${seen ?? 0}&site=${site}`, { headers: auth() });
    if (site !== $('#site').value) return; // the choice changed while waiting
    const first = seen === null;
    seen = p.latest;
    if (!first && p.visits) {
      if (soundOn && (p.fresh || $('#soundWhen').value === 'all')) chime(p.fresh > 0);
    }
    if (first || p.visits) await loadStats();
  } catch (e) {
    $('#gallery').textContent = `Stats are not updating: ${e.message}`;
  } finally { checking = false; }
}

function watchVisitors() {
  if (watching) return;
  watching = true;
  paintSound();
  checkVisitors();
  // A worker keeps the 10 second beat when this tab is in the background, where page timers slow down.
  const beat = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 10000)'], { type: 'text/javascript' })));
  beat.onmessage = checkVisitors;
}

$('#sound').addEventListener('click', async () => {
  soundOn = !soundOn;
  remember('visitSound', soundOn ? 'on' : 'off');
  paintSound();
  if (soundOn) { await unlockAudio(); chime(false); }
});
$('#testSound').addEventListener('click', async () => { await unlockAudio(); chime(true); });
$('#soundWhen').addEventListener('change', (e) => remember('visitSoundWhen', e.target.value));
// Switching sites starts counting afresh, so older visits do not chime.
$('#site').addEventListener('change', (e) => { remember('visitSite', e.target.value); seen = null; checkVisitors(); loadStats().catch(() => {}); });
for (const type of ['pointerdown', 'keydown']) {
  document.addEventListener(type, () => { if (soundOn && audio?.state !== 'running') unlockAudio(); });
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
