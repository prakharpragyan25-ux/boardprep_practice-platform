#!/usr/bin/env bash
# ./start.sh       builds the unified Next.js server once, then starts it.
# ./start.sh dev   runs the development server, which reloads on every save.
# Works on macOS and Linux. On Windows use start.bat.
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

# 3. Environment check: strictly use root directory .env
if [ ! -f "$ROOT/.env" ]; then
  if [ -f "$ROOT/.env.example" ]; then
    cp "$ROOT/.env.example" "$ROOT/.env"
    echo "[BoardPrep] Warning: .env was missing. Created .env from .env.example — fill in your keys."
  else
    echo "[BoardPrep] Warning: .env is missing in the root directory."
  fi
fi

if [ -f "$ROOT/.env" ]; then
  sed -i.bak 's/\r$//' "$ROOT/.env" 2>/dev/null && rm -f "$ROOT/.env.bak"
  echo "[BoardPrep] Using root directory .env."
  set -a
  # shellcheck disable=SC1091
  . "$ROOT/.env"
  set +a
  if [ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" ] && [ -n "${SUPABASE_URL:-}" ]; then
    export NEXT_PUBLIC_SUPABASE_URL="$SUPABASE_URL"
  fi
  if [ -z "${SUPABASE_URL:-}" ] && [ -n "${NEXT_PUBLIC_SUPABASE_URL:-}" ]; then
    export SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
  fi
fi

# 4. Local demo shortcut (009 in the email box). Only on your own computer.
export NEXT_PUBLIC_DEV_LOGIN=1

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

# 6. Find a free port starting at 3000 (up to 3010)
PORT=3000
while port_open "$PORT"; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 3010 ]; then
    echo "No free port between 3000 and 3010. Close another app and run this again."
    exit 1
  fi
done

# 7. Open the browser once the server answers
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

echo "Starting BoardPrep at http://localhost:$PORT . Press Ctrl+C to stop."
echo "Sign in with your school email. Tip: type 009 in the email box for a demo sign-in."
cd "$ROOT/webapp" || exit 1
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
