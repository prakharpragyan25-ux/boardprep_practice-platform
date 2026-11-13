#!/usr/bin/env bash
# ==================================================================================
#  BoardPrep Setup (setup.sh)
#  1. Uses root directory .env file or injected system/Railway environment variables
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

has_injected_env() {
  [ -n "${RAILWAY_ENVIRONMENT:-}" ] || \
  [ -n "${RAILWAY_PROJECT_ID:-}" ] || \
  [ -n "${NEXT_PUBLIC_SUPABASE_URL:-}" ] || \
  [ -n "${SUPABASE_URL:-}" ] || \
  [ -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ] || \
  [ -n "${DATABASE_URL:-}" ]
}

load_root_env() {
  local env_file="$1"
  [ -f "$env_file" ] || return 0
  sed -i.bak 's/\r$//' "$env_file" 2>/dev/null && rm -f "$env_file.bak"
  while IFS= read -r raw_line || [ -n "$raw_line" ]; do
    local line="${raw_line#"${raw_line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    [ -z "$line" ] || [ "${line#\#}" != "$line" ] && continue
    line="${line#export }"
    case "$line" in
      *=*)
        local key="${line%%=*}"
        local val="${line#*=}"
        key="${key#"${key%%[![:space:]]*}"}"
        key="${key%"${key##*[![:space:]]}"}"
        val="${val#"${val%%[![:space:]]*}"}"
        val="${val%"${val##*[![:space:]]}"}"
        if [[ "$val" == \"*\" && "$val" == *\" ]] || [[ "$val" == \'*\' && "$val" == *\' ]]; then
          val="${val:1:${#val}-2}"
        else
          val="${val%% #*}"
          val="${val%"${val##*[![:space:]]}"}"
        fi
        if [ -n "$key" ] && [ -n "$val" ] && [ -z "${!key:-}" ]; then
          export "$key=$val"
        fi
        ;;
    esac
  done < "$env_file"
}

# 1. Check Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "[setup] Error: Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "[setup] Error: Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi

# 2. Check root directory .env or system/Railway environment variables
if [ ! -f "$ROOT/.env" ]; then
  if has_injected_env || [ "${NODE_ENV:-}" = "production" ]; then
    echo "[setup] Using environment variables from system/Railway environment."
  elif [ -f "$ROOT/.env.example" ]; then
    cp "$ROOT/.env.example" "$ROOT/.env"
    echo "[setup] Created .env from .env.example. Fill in your keys in .env."
  fi
fi

if [ -f "$ROOT/.env" ]; then
  echo "[setup] Loading root directory .env (preserving any existing environment variables)."
  load_root_env "$ROOT/.env"
elif ! has_injected_env; then
  echo "[setup] Warning: .env is missing in the root directory and no environment variables were detected."
fi

if [ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" ] && [ -n "${SUPABASE_URL:-}" ]; then
  export NEXT_PUBLIC_SUPABASE_URL="$SUPABASE_URL"
fi
if [ -z "${SUPABASE_URL:-}" ] && [ -n "${NEXT_PUBLIC_SUPABASE_URL:-}" ]; then
  export SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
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
