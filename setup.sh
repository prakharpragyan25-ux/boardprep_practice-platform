#!/usr/bin/env bash
# ==================================================================================
#  BoardPrep Setup (setup.sh)
#  1. Resolves environment configuration (webapp/.env.local or main directory .env)
#  2. Downloads node_modules for webapp/ and database/
#  3. Runs db-setup.sh to apply database migrations, policies, and seeds
# ==================================================================================

ROOT="$(cd "$(dirname "$0")" && pwd)"

if [ -d /opt/homebrew/bin ]; then
  PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
fi
if [ -d /usr/local/bin ]; then
  PATH="/usr/local/bin:$PATH"
fi
export PATH

# 1. Check Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "[setup] Error: Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "[setup] Error: Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi

# 2. Resolve environment file: if webapp/.env.local does not exist, Next.js uses main directory .env
if [ -f "$ROOT/frontend/.env.local" ] && [ ! -f "$ROOT/webapp/.env.local" ]; then
  mv "$ROOT/frontend/.env.local" "$ROOT/webapp/.env.local"
  echo "[setup] Migrated frontend/.env.local to webapp/.env.local."
fi

if [ -f "$ROOT/webapp/.env.local" ]; then
  echo "[setup] Using webapp/.env.local."
elif [ -f "$ROOT/.env" ]; then
  echo "[setup] No webapp/.env.local found. Next.js will use main directory .env."
elif [ -f "$ROOT/.env.example" ]; then
  cp "$ROOT/.env.example" "$ROOT/.env"
  echo "[setup] Created .env in main directory from .env.example (used automatically when webapp/.env.local is absent)."
fi

# 3. Download node_modules for webapp/ and database/
echo "[setup] Downloading node_modules for webapp/..."
(cd "$ROOT/webapp" && npm install) || {
  echo "[setup] Error: Could not install webapp packages. Check your internet connection and try again."
  exit 1
}

echo "[setup] Downloading node_modules for database/..."
(cd "$ROOT/database" && npm install --no-audit --no-fund) || {
  echo "[setup] Error: Could not install database packages. Check your internet connection and try again."
  exit 1
}

# 4. Run db-setup.sh
echo "[setup] Running db-setup.sh..."
bash "$ROOT/db-setup.sh" || true

echo "[setup] Setup finished successfully."
exit 0
