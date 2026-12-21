# AI Showcase

A public gallery of AI-made projects: submissions, screenshots, star ratings, comments, search, and light/dark themes.

- Gallery: https://tonyispht.github.io/aishowcase/
- Owner page (review queue and visitor stats): https://tonyispht.github.io/aishowcase/admin.html
- AI connector (MCP): https://ai-showcase-api.tonyispht.workers.dev/mcp

## Layout

The site is the files at the top level, served by GitHub Pages. The back end is `worker/` (Cloudflare Worker `ai-showcase-api`, D1 database `made-with`). Worker bindings: `DB`, `ADMIN_KEY` (secret), `SALT` (secret), `SITE_URL`.

To change the admin key, edit the `ADMIN_KEY` secret on the Worker in the Cloudflare dashboard.

## Phone alerts

New public submissions send a push through [ntfy](https://ntfy.sh). Set the Worker secret `NTFY_TOPIC` to a long random name and subscribe to it in the ntfy app. Keep the name private. The review page has a "Send test alert" button.

## Comments

Comments appear immediately. Links are refused, each network can post 20 a day, and three reports hide a comment until it is reviewed under Comments on the owner page.

## Visitor stats and sound

The same counter also serves other games: each sends its `site` name to `/api/visit`, and the owner page can show all sites or one. To add one, add it to `SITES` in `worker/worker.js` and to the list in `admin.html`.

The gallery counts a visit when a browser opens it after at least 30 minutes away. Only a salted hash of a random browser ID and the referring site's name are stored. The owner page shows the totals and can chime on new visits while it is open.

## Game play stats (Appalachian Trail dashboard)

Games listed in `GAME_SITES` (`worker/worker.js`) send a ping every 30 seconds (`/api/ping`, "players online" = pinged in the last 2 minutes) and a few named events (`/api/event`). The owner reads them from `/api/admin/dashboard` (admin key required); the Appalachian Trail game shows them in its owner dashboard. The tables `gp_sessions` and `gp_events` create themselves on first use. Only a salted hash of a random browser ID is stored, with no IP address.

### Leaderboard
`POST /api/board` (a game posts a character's name, mile and counters), `GET /api/board?tab=furthest|fastest|falls&mode=&me=` (public), `GET /api/admin/board` and `POST /api/admin/board/remove` (owner). The `gp_board` table creates itself. Names are filtered, rows are capped at five per browser, and a player can hide all of their rows.
