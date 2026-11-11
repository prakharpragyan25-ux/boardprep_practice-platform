#!/usr/bin/env bash
# Shared launcher for student.sh and teacher.sh. Works on macOS and Linux.
# Usage: bash portal-launcher.sh student   |   bash portal-launcher.sh teacher
ROOT="$(cd "$(dirname "$0")" && pwd)"
PORTAL="${1:-}"

# Double-clicked .command files start with a short PATH, so add Homebrew's node location.
if [ -d /opt/homebrew/bin ]; then
  PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
fi
if [ -d /usr/local/bin ]; then
  PATH="/usr/local/bin:$PATH"
fi
export PATH

case "$PORTAL" in
  student) LABEL="Student" ;;
  teacher) LABEL="Teacher" ;;
  *)
    echo "Usage: bash portal-launcher.sh student | teacher"
    exit 1
    ;;
esac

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

# ---- 1. Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed."
  echo "Install the LTS version from https://nodejs.org and run this file again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Node.js 20 or newer is needed (you have $(node -v))."
  echo "Install the LTS version from https://nodejs.org and run this file again."
  exit 1
fi

# ---- 2. If BoardPrep is already running, just open the right sign-in page
P=3000
while [ "$P" -le 3010 ]; do
  if port_open "$P"; then
    if curl -fsS --max-time 3 "http://127.0.0.1:$P/$PORTAL/login" >/dev/null 2>&1; then
      echo "BoardPrep is already running on port $P."
      open_url "http://localhost:$P/$PORTAL/login"
      exit 0
    fi
  fi
  P=$((P + 1))
done

# ---- 3. Create the key files on the first run (they stay empty until you fill them in)
if [ ! -f "$ROOT/frontend/.env.local" ] && [ -f "$ROOT/frontend/.env.example" ]; then
  cp "$ROOT/frontend/.env.example" "$ROOT/frontend/.env.local"
  echo "Created frontend/.env.local from .env.example."
fi
if [ ! -f "$ROOT/backend/.env.local" ] && [ -f "$ROOT/backend/.env.example" ]; then
  cp "$ROOT/backend/.env.example" "$ROOT/backend/.env.local"
  echo "Created backend/.env.local from .env.example."
fi

# ---- 4. Install packages the first time
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "Installing website packages. This takes a few minutes the first time..."
  (cd "$ROOT/frontend" && npm install) || {
    echo "Could not install the website packages. Check your internet connection and try again."
    exit 1
  }
fi
if [ ! -d "$ROOT/backend/node_modules" ]; then
  echo "Installing API packages. This takes a few minutes the first time..."
  (cd "$ROOT/backend" && npm install) || {
    echo "Could not install the API packages. Check your internet connection and try again."
    exit 1
  }
fi

# ---- 5. The API always uses port 4000
API_PID=""
if port_open 4000; then
  echo "API already running on port 4000."
else
  echo "Starting the API..."
  (cd "$ROOT/backend" && exec npm run dev) &
  API_PID=$!
fi

cleanup() {
  if [ -n "$API_PID" ]; then
    kill "$API_PID" 2>/dev/null
  fi
}
trap cleanup EXIT
trap 'cleanup; exit 130' INT TERM

# ---- 6. Pick a free website port: 3000 to 3010
PORT=3000
while port_open "$PORT"; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 3010 ]; then
    echo "No free port found between 3000 and 3010. Close another app and try again."
    exit 1
  fi
done

# ---- 7. Announce, open the browser when ready, then run the website here
echo ""
echo "=============================================================="
echo "  BoardPrep  -  $LABEL sign in"
echo ""
echo "  Sign in page : http://localhost:$PORT/$PORTAL/login"
echo "  Demo sign in : type 009 in the email box, then press Send code"
echo "  API server   : http://localhost:4000"
echo ""
echo "  Keep this window open. Press Ctrl+C to stop the website."
echo "=============================================================="
echo ""

(
  i=0
  while [ "$i" -lt 120 ]; do
    if curl -fsS --max-time 2 "http://127.0.0.1:$PORT/$PORTAL/login" >/dev/null 2>&1; then
      open_url "http://localhost:$PORT/$PORTAL/login"
      break
    fi
    sleep 1
    i=$((i + 1))
  done
) &

export NEXT_PUBLIC_DEV_LOGIN=1
export BACKEND_URL=http://localhost:4000
cd "$ROOT/frontend" || exit 1
npm run dev -- -p "$PORT"
