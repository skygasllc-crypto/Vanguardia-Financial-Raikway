# Deploy on Railway

Railway does not run `docker-compose.yml`. The Railway project is defined in
`.railway/railway.ts` (Railway Infrastructure as Code). `docker-compose.yml`
stays in the repo for local development only.

## What `.railway/railway.ts` creates

| Railway service | Source | Notes |
| --- | --- | --- |
| `vanguardia-backend` | GitHub repo, root `backend`, `Dockerfile` | FastAPI on port 8000, health check `/api/health`. Pre-deploy runs `alembic upgrade head`, `seed_universe`, and `seed_deposit_wallets`. `scripts/seed.py` is not run. |
| `vanguardia-frontend` | GitHub repo, root `frontend-next`, `Dockerfile` | Static Next.js export served by nginx on port 80. |
| `vanguardia-db` | Railway managed Postgres | `DATABASE_URL` is a reference variable on the backend. |
| `vanguardia-redis` | Railway managed Redis | `REDIS_URL` is a reference variable on the backend. |

The backend gets a generated `SECRET_KEY`. `TWELVEDATA_API_KEY` is optional and
ignored by the file, so you can add it in the Railway dashboard.

## Steps

1. Install the Railway CLI (5.42.1 or newer):

   ```bash
   bash <(curl -fsSL railway.com/install.sh)
   ```

2. Install the IaC SDK at the repo root:

   ```bash
   npm install
   ```

3. Log in and link a Railway project. Create an empty project in the Railway
   dashboard first, and make sure the Railway GitHub app can access
   `skygasllc-crypto/Vanguardia-Financial-Raikway`.

   ```bash
   railway login
   railway link
   ```

4. Preview the changes, then apply them:

   ```bash
   railway config plan
   railway config apply
   ```

5. In the Railway dashboard, open each service's custom domain and add the
   `CNAME` and `TXT` records Railway shows to your DNS provider:

   - `api.vanguardiafinancial.com` → `vanguardia-backend`
   - `vanguardiafinancial.com` and `www.vanguardiafinancial.com` → `vanguardia-frontend`

   Both records are required. The domain stays unreachable until the `TXT`
   record verifies.

## Using Railway-provided domains instead

If you want `.up.railway.app` domains, remove the `domains` lines from
`.railway/railway.ts`, generate domains in the dashboard, then set:

- `NEXT_PUBLIC_API_BASE_URL` on `vanguardia-frontend` to the backend public URL
  (`https://<backend-domain>`), and redeploy the frontend.
- `CORS_ORIGINS` on `vanguardia-backend` to the frontend public URL
  (`https://<frontend-domain>`), and redeploy the backend.

`NEXT_PUBLIC_*` values are baked in at build time, so the frontend must rebuild
after that value changes.

## Notes

- The old `render.yaml` and `backend/railway.json` are removed. This file
  replaces both.
- `railway.json` / `railway.toml` (Config as Code) is deprecated by Railway.
  Do not add one back; edit `.railway/railway.ts` instead.
- Apply from the repo root. Do not run `railway config apply` from inside
  `backend/` or `frontend-next/`.
