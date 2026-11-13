#!/usr/bin/env bash
# ./start.sh       builds the unified Next.js server once, then starts it.
# ./start.sh dev   runs the development server, which reloads on every save.
# Works on macOS, Linux, and Railway/Docker. On Windows use start.bat.
ROOT="$(cd "$(dirname "$0")" && pwd)"

if [ -d /opt/homebrew/bin ]; then
  PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
fi
if [ -d /usr/local/bin ]; then
  PATH="/usr/local/bin:$PATH"
fi
export PATH

port_open() {
  (echo > "/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

open_url() {
  if command -v open >/dev/null 2>&1; then
    open "$1"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$1" >/dev/null 2>&1 &
  fi
}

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

# 1. Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi

# 2. If node_modules are missing, run setup.sh first
if [ ! -d "$ROOT/webapp/node_modules" ]; then
  echo "[BoardPrep] webapp/node_modules not found. Running setup.sh..."
  bash "$ROOT/setup.sh" || exit 1
fi

# 3. Environment check: support both root .env and system/Railway variables
if [ ! -f "$ROOT/.env" ]; then
  if has_injected_env || [ "${NODE_ENV:-}" = "production" ]; then
    echo "[BoardPrep] Using environment variables from system/Railway environment."
  elif [ -f "$ROOT/.env.example" ]; then
    cp "$ROOT/.env.example" "$ROOT/.env"
    echo "[BoardPrep] Warning: .env was missing. Created .env from .env.example — fill in your keys."
  else
    echo "[BoardPrep] Warning: .env is missing in the root directory."
  fi
fi

if [ -f "$ROOT/.env" ]; then
  echo "[BoardPrep] Using root directory .env (preserving any existing environment variables)."
  load_root_env "$ROOT/.env"
fi

if [ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" ] && [ -n "${SUPABASE_URL:-}" ]; then
  export NEXT_PUBLIC_SUPABASE_URL="$SUPABASE_URL"
fi
if [ -z "${SUPABASE_URL:-}" ] && [ -n "${NEXT_PUBLIC_SUPABASE_URL:-}" ]; then
  export SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
fi

# 4. Local demo shortcut (009 in the email box). Only on your own computer in non-production.
if [ "${NODE_ENV:-}" != "production" ] && [ -z "${RAILWAY_ENVIRONMENT:-}" ]; then
  export NEXT_PUBLIC_DEV_LOGIN=1
fi

# 5. Build the unified Next.js server unless running dev or using a prebuilt build
if [ "$1" != "dev" ] && [ "$1" != "--no-build" ]; then
  echo "Building BoardPrep..."
  if ! (cd "$ROOT/webapp" && npm run build); then
    echo "Clearing build cache and retrying..."
    rm -rf "$ROOT/webapp/.next"
    if ! (cd "$ROOT/webapp" && npm run build); then
      echo "The build failed. Read the message above, or run: bash start.sh dev"
      exit 1
    fi
  fi
fi

PORT=3000

# 6. Respect assigned PORT in production/Railway; otherwise find a free local port (3000-3010)
if [ -n "${PORT:-}" ] && { [ "${NODE_ENV:-}" = "production" ] || [ -n "${RAILWAY_ENVIRONMENT:-}" ]; }; then
  echo "Using assigned port $PORT."
else
  PORT="${PORT:-3000}"
  while port_open "$PORT"; do
    PORT=$((PORT + 1))
    if [ "$PORT" -gt 3010 ]; then
      echo "No free port between 3000 and 3010. Close another app and run this again."
      exit 1
    fi
  done
fi

# 7. Open the browser once the server answers (local desktop only)
if [ "${NODE_ENV:-}" != "production" ] && [ -z "${RAILWAY_ENVIRONMENT:-}" ]; then
  (
    i=0
    while [ "$i" -lt 120 ]; do
      if curl -fsS --max-time 2 "http://127.0.0.1:$PORT" >/dev/null 2>&1; then
        open_url "http://localhost:$PORT"
        break
      fi
      sleep 1
      i=$((i + 1))
    done
  ) &
fi

echo "Starting BoardPrep on port $PORT..."
cd "$ROOT/webapp" || exit 1
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
