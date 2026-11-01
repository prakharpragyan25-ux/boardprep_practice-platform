#!/usr/bin/env bash
# Starts BoardPrep on Mac or Linux. Run: bash start.sh
set -e
cd "$(dirname "$0")/frontend"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS version from https://nodejs.org and run this again."
  exit 1
fi
if [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Node.js 20 or newer is needed. Install the LTS version from https://nodejs.org."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Installing packages. This takes a few minutes the first time."
  npm install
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
echo 'Sign in with any email. Use an email with "teacher" in it for the teacher view.'
npm run dev -- -p "$PORT"