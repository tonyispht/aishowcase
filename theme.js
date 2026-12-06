// Runs before first paint so the page never flashes the wrong theme.
(() => {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch {}
  document.documentElement.dataset.theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
