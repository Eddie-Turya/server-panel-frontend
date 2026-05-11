# Server Panel — Frontend

React + TypeScript + Vite + Tailwind frontend for the Server Panel
management dashboard.

This is the UI only. It talks to a REST / WebSocket backend (not included
in this repo). See **Backend API contract** below for what to implement.

## Stack

- React 18 · TypeScript · Vite 5
- Tailwind CSS 3
- React Router 6
- TanStack Query v5
- Sonner (toasts)
- Recharts (live CPU / memory / network graphs)
- xterm.js + node-pty adapter (browser terminal)
- Lucide (icons)

## Screens

Dashboard · Projects · Processes · Domains · SSL · Firewall · Deploy webhooks ·
Databases (MySQL + PostgreSQL) · Secrets · Backups · Files · Logs · Cron ·
Terminal · Alerts · Audit · Mail · Settings · Login · Setup.

## Quick start

```bash
git clone <your-fork-url> server-panel-frontend
cd server-panel-frontend
npm install

# set the backend URL (optional — defaults to /api via the dev proxy)
cp .env.example .env

npm run dev        # http://localhost:5173
npm run build      # production build → dist/
```

## Configuration

All runtime config goes via Vite environment variables. Copy `.env.example`
to `.env` and edit:

| Var | What it does | Default |
|-----|---|---|
| `VITE_API_BASE`  | Base URL for `/api/*` calls | `/api` (proxied via nginx) |
| `VITE_WS_PATH`   | WebSocket endpoint path     | `/ws` |
| `VITE_MYSQL_DBS` | CSV of MySQL DBs shown as quick-backup targets | `""` |
| `VITE_PG_DBS`    | CSV of PostgreSQL DBs shown as quick-backup targets | `""` |

## Dev proxy

`vite.config.ts` proxies `/api` and `/ws` to the backend. Update the target
there if your backend runs somewhere other than `http://localhost:4500`.

## Deployment

The frontend is a standard Vite SPA — serve the contents of `dist/` from any
static host, or let your backend serve it (common pattern: mount `dist/` under
the Node/Express backend and fall back to `index.html` for unknown paths).

## Backend API contract

The UI expects a backend exposing these endpoints. Shape is documented in the
route handlers the project was originally paired with. Contact the maintainer
of the full stack for the reference backend.

Endpoints (all under `/api`, protected by `Authorization: Bearer <jwt>` or
`X-API-Key: <key>`):

```
/auth/*               # login, setup, TOTP, API keys
/system/*             # system info, stats, reboot
/processes/*          # PM2 processes
/projects/*           # unified PM2 + nginx view
/domains  /nginx/*    # nginx site management
/ssl/*                # certbot SSL
/firewall/*           # UFW rules
/webhooks/*           # deploy webhooks (public: /webhooks/incoming/:id)
/databases/*          # MySQL + PostgreSQL explorer
/secrets/*            # per-project .env manager
/backups/*            # mysqldump / pg_dump + rclone
/files/*              # file manager
/logs/*               # log files + live streaming
/cron/*               # system crontab
/alerts/*             # alert rules + history
/mail/*               # mail domains + mailboxes + aliases
/audit/*              # audit log
```

WebSocket (single endpoint, first message is `{type:"auth",token,mode}`):

```
terminal  →  cols, rows → output / exit / error
stats     →  stats frames every 2s
logs      →  path → line / log_start / log_end
```

## License

MIT — see [LICENSE](./LICENSE).

No secrets, credentials, personal data or real domain names are included in
this repo. Before deploying, audit your fork for anything you added.
