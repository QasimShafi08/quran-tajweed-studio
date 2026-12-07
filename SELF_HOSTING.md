# Self-Hosting Guide (3-Step Production Setup)

Run the complete **Quran Tajweed Studio** stack (Next.js PWA + FastAPI neural/sync server + Caddy automatic HTTPS + PostgreSQL 16 + Redis 7 + Watchtower auto-updater) on any Linux server with Docker Compose.

---

## Prerequisites

- Docker Engine `24+` and Docker Compose v2 (`docker compose version`)
- Ports `80` and `443` open to your server (with DNS `A` record pointing `DOMAIN` to your server IP for Let's Encrypt TLS)

---

## 3-Step Setup

### 1. Clone the repository

```bash
git clone https://github.com/QasimShafi08/quran-tajweed-studio.git
cd quran-tajweed-studio
```

### 2. Configure `.env`

```bash
cp .env.example .env
# Edit .env and set your domain, database password, and Quran Lab SDK key:
# DOMAIN=studio.yourdomain.com
# POSTGRES_PASSWORD=your-strong-random-password
# NEXT_PUBLIC_QURANLAB_KEY=your-quranlab-sdk-key
```

> **Note (`sdk.quranlab.ai`):** Add your live `https://$DOMAIN` origin in your dashboard at `https://sdk.quranlab.ai` so TajweedFormer V4 initializes cleanly on your custom domain without `needs_connection`.
>
> **Optional (`GITHUB_BUG_TOKEN`):** To let visitors submit **Report a problem** bugs in one click without a GitHub account, set `GITHUB_BUG_TOKEN` in `.env` to a fine-grained PAT scoped solely to `QasimShafi08/quran-tajweed-studio` with **Issues: Read & write**. If unset, Simple Mode automatically opens a pre-filled GitHub issue URL instead.

### 3. Start the production stack

```bash
docker compose up -d
```

That's it! Caddy will automatically provision a TLS certificate for `$DOMAIN`, routing:
- `/` -> Next.js PWA (`web:3000`, with `/ort/` WASM and `/models/tilawa/` lite ONNX bundled)
- `/v1/*` and `/api/v1/*` -> FastAPI backend (`api:8000`)

---

## Automatic Zero-Downtime Upgrades (`Watchtower`)

Every push to `main` that passes `CI / verify` automatically builds and publishes multi-arch (`linux/amd64`, `linux/arm64`) images to GHCR:
- `ghcr.io/qasimshafi08/quran-tajweed-studio-web:latest`
- `ghcr.io/qasimshafi08/quran-tajweed-studio-api:latest`

The included `watchtower` service polls GHCR every **5 minutes** (`WATCHTOWER_POLL_INTERVAL=300`) and automatically pulls, recreates, and cleans up (`WATCHTOWER_CLEANUP=true`) the `web` and `api` containers without manual intervention.

---

## Verifying Health

```bash
# Check container status
docker compose ps

# Check API health & compute device (cuda / mps / cpu)
curl -fsS https://$DOMAIN/api/v1/health
```

---

## Licensing Notice (`Quran-Lab NPL-1.3`)

The server-side classical Tajweed oracle (`Quran-Lab/quran-g2p` & `Quran-Lab/quran-p2g`) and `obadx/muaalem-model-v3_2` are licensed under the **Quran-Lab No-Profit License (`NPL-1.3`)**, which permits non-commercial and free public educational use. Ensure your self-hosted deployment complies with `NPL-1.3` terms.
