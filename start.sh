#!/usr/bin/env bash
# ./start.sh       builds the real site once, then runs it (fast).
# ./start.sh dev   runs the development version, which reloads on every save.
# Works on macOS and Linux. On Windows use start.bat.
ROOT="$(cd "$(dirname "$0")" && pwd)"

# Double-clicked .command files start with a short PATH, so add Homebrew's node location.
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

# 2. Create the key files on the first run (they stay empty until you fill them in)
if [ ! -f "$ROOT/frontend/.env.local" ] && [ -f "$ROOT/frontend/.env.example" ]; then
  cp "$ROOT/frontend/.env.example" "$ROOT/frontend/.env.local"
  echo "[Frontend] Created frontend/.env.local from .env.example."
fi
if [ ! -f "$ROOT/backend/.env.local" ] && [ -f "$ROOT/backend/.env.example" ]; then
  cp "$ROOT/backend/.env.example" "$ROOT/backend/.env.local"
  echo "[Backend] Created backend/.env.local from .env.example."
fi

# 3. Install dependencies for frontend and backend if missing
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "[Frontend] Installing packages. This takes a few minutes the first time."
  (cd "$ROOT/frontend" && npm install) || {
    echo "Could not install the website packages. Check your internet connection and try again."
    exit 1
  }
fi

if [ ! -d "$ROOT/backend/node_modules" ]; then
  echo "[Backend] Installing packages..."
  (cd "$ROOT/backend" && npm install) || {
    echo "Could not install the API packages. Check your internet connection and try again."
    exit 1
  }
fi

# 4. Local demo shortcut (009 in the email box). Only on your own computer.
export NEXT_PUBLIC_DEV_LOGIN=1
export BACKEND_URL=http://localhost:4000

# 5. Build both parts, unless "dev"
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

# 6. The API always uses port 4000. The website uses 3000, or the next free port up to 3010.
if port_open 4000; then
  echo "Port 4000 is already in use, and the API needs it. Close the other app and run this again."
  exit 1
fi
PORT=3000
while port_open "$PORT"; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 3010 ]; then
    echo "No free port between 3000 and 3010. Close another app and run this again."
    exit 1
  fi
done

# 7. Start the API in the background, then the website here. Ctrl+C stops both.
if [ "$1" = "dev" ]; then
  (cd "$ROOT/backend" && exec npm run dev) &
else
  (cd "$ROOT/backend" && exec npm run start) &
fi
API_PID=$!

cleanup() {
  kill "$API_PID" 2>/dev/null
}
trap cleanup EXIT
trap 'cleanup; exit 130' INT TERM

# 8. Open the browser once the site answers.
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
echo "Separate portals: bash student.sh or bash teacher.sh (Windows: student.bat or teacher.bat)."
cd "$ROOT/frontend" || exit 1
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
