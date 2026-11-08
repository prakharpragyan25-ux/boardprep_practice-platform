#!/usr/bin/env bash
# ./start.sh       sets up the database, builds the real site once, then runs it (fast).
# ./start.sh dev   same, but runs the development version, which reloads on every save but is slower.
# SKIP_DB=1 ./start.sh   skips the database step.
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

# ---- Database: run the .mjs scripts in database/ (needs DATABASE_URL in .env at the project root)
if [ -z "$SKIP_DB" ]; then
  cd "$ROOT/database" || exit 1
  if [ ! -d node_modules ]; then
    echo "Installing database packages..."
    npm install --no-audit --no-fund || { echo "Database package install failed."; exit 1; }
  fi
  for script in migrate policies seed; do
    echo "[database] node $script.mjs"
    node "$script.mjs"
    code=$?
    if [ "$code" -eq 2 ]; then
      echo "[database] No DATABASE_URL, so the database step is skipped. Starting the app anyway."
      break
    elif [ "$code" -ne 0 ]; then
      echo "[database] $script.mjs failed. Fix the error above, or run SKIP_DB=1 ./start.sh to skip the database step."
      exit 1
    fi
  done
fi

# ---- App
cd "$ROOT/frontend" || exit 1
if [ ! -d node_modules ]; then
  echo "Installing packages. This takes a few minutes the first time."
  npm install
fi

# 4. Local admin shortcut (009 in the email box). Only on your own computer.
export NEXT_PUBLIC_DEV_LOGIN=1

# 5. Build both parts, unless "dev"
if [ "$1" != "dev" ]; then
  echo "Building the API and the site. This takes about a minute."
  if ! (cd backend && npm run build) || ! (cd frontend && npm run build); then
    echo "Clearing build cache and retrying..."
    rm -rf backend/.next frontend/.next
    if ! (cd backend && npm run build) || ! (cd frontend && npm run build); then
      echo "The build failed. Read the message above, or run: bash start.sh dev"
      exit 1
    fi
  fi
fi

# 6. The API always uses port 4000. The website uses 3000, or the next free port up to 3010.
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

# 7. Start the API in the background, then the website here. Ctrl+C stops both.
export BACKEND_URL=http://localhost:4000
if [ "$1" = "dev" ]; then (cd backend && npm run dev) & else (cd backend && npm run start) & fi
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT

echo "Starting BoardPrep at http://localhost:$PORT . Press Ctrl+C to stop."
echo "Sign in with your school email. Tip: type 009 in the email box for the local admin screens."
cd frontend
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
