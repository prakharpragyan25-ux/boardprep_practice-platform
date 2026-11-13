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

# 2. If node_modules are not downloaded yet, run setup.sh
if [ ! -d "$ROOT/webapp/node_modules" ]; then
  echo "[BoardPrep] node_modules not found. Running setup.sh..."
  bash "$ROOT/setup.sh" || {
    echo "Setup failed. Fix the error above and try again."
    exit 1
  }
fi

# 3. Environment check: webapp/.env.local holds every key
if [ ! -f "$ROOT/webapp/.env.local" ]; then
  echo "[BoardPrep] Warning: webapp/.env.local is missing. Copy webapp/.env.example and fill in your keys."
fi

# 4. Local demo shortcut (009 in the email box).
#    Server-only and checked at run time, never baked into the build. A deployment that
#    starts the app without this variable rejects 009 and "Bearer admin".
export BOARDPREP_DEMO_LOGIN=1
echo "[BoardPrep] Demo login (009) is ENABLED for this run. Do not expose this server to the internet."

# 5. Build the unified Next.js server (unless "dev")
if [ "$1" != "dev" ]; then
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
