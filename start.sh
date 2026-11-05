#!/usr/bin/env bash
# ./start.sh       sets up the database, builds the real site once, then runs it (fast).
# ./start.sh dev   same, but runs the development version, which reloads on every save but is slower.
# SKIP_DB=1 ./start.sh   skips the database step.
ROOT="$(cd "$(dirname "$0")" && pwd)"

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

# Local copies keep the admin shortcut (001 in the email or school number box).
export NEXT_PUBLIC_DEV_LOGIN=1

if [ "$1" != "dev" ]; then
  echo "Building the site. This takes about a minute."
  if ! npm run build; then
    echo "The build failed. Read the message above, or run: ./start.sh dev"
    exit 1
  fi
fi

# Use port 3000, or the next free port up to 3010.
PORT=3000
while (echo > "/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; do
  PORT=$((PORT + 1))
  if [ "$PORT" -gt 3010 ]; then
    echo "No free port between 3000 and 3010. Close another app and run this again."
    exit 1
  fi
done

echo "Starting BoardPrep at http://localhost:$PORT . Press Ctrl+C to stop."
echo "Sign in with any email and school number. The code is shown on screen."
if [ "$1" = "dev" ]; then
  npm run dev -- -p "$PORT"
else
  npm run start -- -p "$PORT"
fi
