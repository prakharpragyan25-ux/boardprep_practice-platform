#!/usr/bin/env bash
# BoardPrep launcher and one-time setup for Mac and Linux. Run:  bash start.sh
#   First run:  checks Node.js, installs every package, creates the two key files, builds, starts.
#   Later runs: installs only what changed (fast), builds, starts.
#   bash start.sh dev   developer mode: reloads on every save but is slower.
# It starts two servers: the website at http://localhost:3000 and the API at http://localhost:4000.
set -e
cd "$(dirname "$0")"

# 1. Node.js 20 or newer
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi

# 2. Install the packages of every part. Fast when nothing changed.
for part in frontend backend database; do
  if [ -f "$part/package.json" ]; then
    echo "Installing packages for $part ..."
    (cd "$part" && npm install --no-audit --no-fund)
  fi
done

# 3. First run: create the two key files from their examples, so you only have to fill in the values.
NEW=""
for part in frontend backend; do
  if [ ! -f "$part/.env.local" ]; then
    cp "$part/.env.example" "$part/.env.local"
    NEW=1
  fi
done
if [ -n "$NEW" ]; then
  echo
  echo "Created frontend/.env.local and backend/.env.local. Open them and fill in your keys."
  echo "Without them the site starts, but sign-in will say it is not connected."
  echo
fi

# 4. Local admin shortcut (009 in the email box). Only on your own computer.
export NEXT_PUBLIC_DEV_LOGIN=1

# 5. Build both parts, unless "dev"
if [ "$1" != "dev" ]; then
  echo "Building the API and the site. This takes about a minute."
  if ! (cd backend && npm run build) || ! (cd frontend && npm run build); then
    echo "The build failed. Read the message above, or run: bash start.sh dev"
    exit 1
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
