const $ = (s, root = document) => root.querySelector(s);

// Builds elements with text nodes only, so submitted content is never parsed as HTML.
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k.includes('-')) node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(window.API_BASE + path, options);
  } catch {
    throw new Error('Could not reach the gallery. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '#');

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-theme-toggle]')) {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  }
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});
