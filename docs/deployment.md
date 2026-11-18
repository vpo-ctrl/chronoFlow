# ChronoFlow deployment

## Status

Containerized and verified locally on the mini PC (build, start, login, check-in,
restart-persistence all tested end-to-end). **Not yet exposed outside localhost** —
the Cloudflare Tunnel route is a separate step requiring explicit go-ahead, since
it touches the shared tunnel config other apps (daily-worker-count, am-hostels-contracts)
depend on.

## Containers

- `chronoflow-backend` — Node + Express + SQLite. Local-only bind `127.0.0.1:8793`.
  Data persisted in the named volume `chronoflow_chronoflow-data` (SQLite file at
  `/data/chronoflow.db` inside the container). 512 MiB RAM / 1 CPU limit.
- `chronoflow-frontend` — static Vite build served by `nginx:1.27-alpine`. Local-only
  bind `127.0.0.1:3183`. 128 MiB RAM / 0.5 CPU limit. No `cap_drop: ALL` here —
  nginx's own entrypoint needs `CAP_CHOWN` to prepare its cache dirs at startup.

Both attach to the existing external `am-hostels-edge` Docker network (not yet
routed through the tunnel — see below).

## Before going live

1. **JWT secret**: `backend/.env` needs a real `JWT_SECRET` (generate with
   `openssl rand -hex 32`). Never commit this file — it's gitignored.
2. **SMTP**: fill `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM` in `backend/.env`
   if you want the correction-request admin-notification email to actually send.
   Leaving it blank just skips sending (no crash).
3. **Public API URL**: the frontend bakes `VITE_API_URL` in **at build time**, not
   runtime — Vite env vars don't exist after `npm run build`. Once the real public
   hostname is decided, rebuild the frontend image with:
   `CHRONOFLOW_PUBLIC_API_URL=https://<real-hostname>/chronoflow-api docker compose build frontend`
4. **Real data**: run `node scripts/migrate.js`, then
   `node scripts/1-prepare-import-data.js && node scripts/2-apply-import-data.js`
   inside the backend container (or mount the staged JSON in) to load the actual
   migrated employee data — not included in the image or in git.

## Going live on the shared tunnel (not done yet — needs sign-off)

Following the same pattern already used for `am-hostels-contracts`:

1. Add an ingress rule on the existing Cloudflare Tunnel: a narrow path-prefix
   (e.g. `^/chronoflow/`) routed to `http://chronoflow-backend:8793`, placed
   **above** any catch-all route on the same hostname.
2. Decide the frontend's public hostname (own subdomain, or a path behind the
   same hostname — if the latter, the frontend's build-time `VITE_API_URL` must
   point at the `/chronoflow/` prefix, not `chronoflow-backend` directly).
3. Verify both the new route and every pre-existing route on that hostname still
   return their expected responses before considering this done.

Do not expose port 8793 or 3183 on the router/firewall directly — Compose already
binds both to `127.0.0.1` only; the tunnel is the only intended public path.

## Operational notes

- `docker compose build` takes a few minutes the first time (better-sqlite3 and
  bcrypt both need a native compile — `python3`/`make`/`g++` are installed in the
  backend's build stage only, not the final image).
- Backup: back up the `chronoflow_chronoflow-data` volume (one SQLite file) on
  whatever schedule the other mini PC apps use. Test a restore before relying on it.
- Reboot recovery: `restart: unless-stopped` on both services; no manual restart
  needed after a host reboot as long as Docker itself is set to start on boot.
