#!/usr/bin/env bash
# Starts BoardPrep on Mac or Linux. Run: bash start.sh
set -e
cd "$(dirname "$0")/frontend"

echo "[1/2] Running database migrations..."
node database/migrate.mjs

echo "[2/2] Starting application..."
cd frontend && npm run dev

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
echo "Starting BoardPrep at http://localhost:3000 . Press Ctrl+C to stop."
npm run dev