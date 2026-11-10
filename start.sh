#!/usr/bin/env bash
# ./start.sh       builds the real site once, then runs it (fast).
# ./start.sh dev   runs the development version, which reloads on every save.
ROOT="$(cd "$(dirname "$0")" && pwd)"

# 1. Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi

# 2. Install dependencies for frontend and backend if missing
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "[Frontend] Installing packages. This takes a few minutes the first time."
  (cd "$ROOT/frontend" && npm install) || exit 1
fi

if [ ! -d "$ROOT/backend/node_modules" ]; then
  echo "[Backend] Installing packages..."
  (cd "$ROOT/backend" && npm install) || exit 1
fi

# 3. Local admin shortcut (009 in the email box). Only on your own computer.
export NEXT_PUBLIC_DEV_LOGIN=1

# 4. Build both parts, unless "dev"
cd "$ROOT" || exit 1
if [ "$1" != "dev" ]; then
  echo "Building the API and the site. This takes about a minute."
  if ! (cd "$ROOT/backend" && npm run build) || ! (cd "$ROOT/frontend" && npm run build); then
    echo "Clearing build cache and retrying..."
    rm -rf "$ROOT/backend/.next" "$ROOT/frontend/.next"
    if ! (cd "$ROOT/backend" && npm run build) || ! (cd "$ROOT/frontend" && npm run build); then
      echo "The build failed. Read the message above, or run: bash start.sh dev"
      exit 1
    fi
  fi
fi

# 5. The API always uses port 4000. The website uses 3000, or the next free port up to 3010.
if (echo > "/dev/tcp/127.0.0.1/4000") 2>/dev/null; then
  echo "Port 4000 is already in use, and the API needs it. Close the other app and run this again."
  exit 1
fi
PORT=3000
while (echo > "/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 3010 ]; then
    echo "No free port between 3000 and 3010. Close another app and run this again."
    exit 1
  fi
done

# 6. Start the API in the background, then the website here. Ctrl+C stops both.
export BACKEND_URL=http://localhost:4000
if [ "$1" = "dev" ]; then (cd "$ROOT/backend" && npm run dev) & else (cd "$ROOT/backend" && npm run start) & fi
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT

echo "Starting BoardPrep at http://localhost:$PORT . Press Ctrl+C to stop."
echo "Sign in with your school email. Tip: type 009 in the email box for the local admin screens."
cd "$ROOT/frontend" || exit 1
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
