# AI Showcase

A public gallery of AI-made projects: submissions, screenshots, star ratings, search, and light/dark themes.

- Gallery: https://tonyispht.github.io/aishowcase/
- Review queue (owner): https://tonyispht.github.io/aishowcase/admin.html
- AI connector (MCP): https://ai-showcase-api.tonyispht.workers.dev/mcp

## Layout

The site is the files at the top level, served by GitHub Pages. The back end is `worker/` (Cloudflare Worker `ai-showcase-api`, D1 database `made-with`). Worker bindings: `DB`, `ADMIN_KEY` (secret), `SALT` (secret), `SITE_URL`.

To change the admin key, edit the `ADMIN_KEY` secret on the Worker in the Cloudflare dashboard.
