// Railway Infrastructure as Code for the Vanguardia Financial platform.
//
// Apply with the Railway CLI (5.42.1 or newer), after `npm install` at the
// repo root and `railway link` to the target project/environment:
//
//   railway config plan
//   railway config apply
//
// Railway does not run docker-compose.yml. Each service below maps to one
// Railway service. docker-compose.yml stays in the repo for local development.
import { defineRailway, github, group, postgres, project, redis, service } from "railway/iac";

const REPO = "skygasllc-crypto/Vanguardia-Financial-Raikway";
const BRANCH = "master";

export default defineRailway(() => {
  // Managed Postgres and Redis. Services reach them over Railway's private
  // network through reference variables (db.env.*, cache.env.*).
  const db = postgres("vanguardia-db");
  const cache = redis("vanguardia-redis");

  const backend = service("vanguardia-backend", {
    source: github(REPO, { branch: BRANCH, rootDirectory: "backend" }),
    // The root directory holds backend/Dockerfile. The container listens on
    // port 8000 (EXPOSE 8000, uvicorn --port 8000).
    build: { builder: "DOCKERFILE" },
    // Same pre-deploy steps as the old Render blueprint. `scripts/seed.py` is
    // deliberately left out: it creates a demo admin with a known password.
    preDeploy: [
      "alembic upgrade head",
      "python -m scripts.seed_universe",
      "python -m scripts.seed_deposit_wallets",
    ],
    healthcheck: "/api/health",
    healthcheckTimeout: 100,
    domains: [{ domain: "api.vanguardiafinancial.com", port: 8000 }],
    env: {
      ENVIRONMENT: "production",
      DEBUG: "false",
      DATABASE_URL: db.env.DATABASE_URL,
      REDIS_URL: cache.env.REDIS_URL,
      // Generated once per environment and kept on later applies.
      SECRET_KEY: { generator: "${{secret(64)}}", isSealed: true },
      CORS_ORIGINS: "https://vanguardiafinancial.com,https://www.vanguardiafinancial.com",
      MARKET_DATA_SOURCE: "live",
    },
  });

  const frontend = service("vanguardia-frontend", {
    source: github(REPO, { branch: BRANCH, rootDirectory: "frontend-next" }),
    // frontend-next/Dockerfile builds the static export and serves it with
    // nginx on port 80.
    build: { builder: "DOCKERFILE" },
    healthcheck: "/",
    healthcheckTimeout: 60,
    domains: [
      { domain: "vanguardiafinancial.com", port: 80 },
      { domain: "www.vanguardiafinancial.com", port: 80 },
    ],
    // NEXT_PUBLIC_* values are baked into the static files at build time.
    // Railway passes service variables to the Docker build as build args when
    // the Dockerfile declares them with ARG.
    env: {
      NEXT_PUBLIC_API_BASE_URL: "https://api.vanguardiafinancial.com",
      NEXT_PUBLIC_SITE_URL: "https://vanguardiafinancial.com",
    },
  });

  return project("vanguardia-financial", {
    // Optional market-data key. Set it in the dashboard without editing this
    // file; IaC leaves it alone.
    variables: { ignore: ["TWELVEDATA_API_KEY"] },
    resources: [group("Backend", [db, cache, backend]), frontend],
  });
});
