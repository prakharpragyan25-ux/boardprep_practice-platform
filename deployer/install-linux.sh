#!/usr/bin/env bash
# Installs the deployer as a systemd service on Ubuntu/Debian: starts at boot, restarts if it stops.
# Run once, from the deployer folder:   sudo bash install-linux.sh /opt/boardprep/deployer.config.json
set -euo pipefail

CONFIG="${1:-}"
if [ -z "$CONFIG" ] || [ ! -f "$CONFIG" ]; then echo "Usage: sudo bash install-linux.sh /path/to/deployer.config.json"; exit 1; fi
if [ "$(id -u)" -ne 0 ]; then echo "Run this with sudo."; exit 1; fi

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_USER="${SUDO_USER:-root}"
NODE_BIN="$(command -v node || true)"
[ -n "$NODE_BIN" ] || { echo "Node.js is not installed (need version 20 or newer)."; exit 1; }
[ "$("$NODE_BIN" -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "Node.js 20 or newer is needed."; exit 1; }
command -v docker >/dev/null || { echo "Docker is not installed."; exit 1; }
id -nG "$RUN_USER" | grep -qw docker || { echo "User $RUN_USER is not in the docker group. Run: sudo usermod -aG docker $RUN_USER  (then log out and in)"; exit 1; }

chmod 600 "$CONFIG"
chown "$RUN_USER" "$CONFIG"

cat > /etc/systemd/system/boardprep-deployer.service <<EOF
[Unit]
Description=BoardPrep auto deployer (watch main, test, swap)
After=network-online.target docker.service
Wants=network-online.target
Requires=docker.service

[Service]
Type=simple
User=$RUN_USER
WorkingDirectory=$HERE
ExecStart=$NODE_BIN $HERE/deployer.mjs run --config $CONFIG
Restart=always
RestartSec=10
# a deploy in progress is allowed to finish before the service stops
TimeoutStopSec=900
KillSignal=SIGTERM

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now boardprep-deployer
echo
echo "Installed. Useful commands:"
echo "  systemctl status boardprep-deployer     is it running?"
echo "  journalctl -u boardprep-deployer -f     watch it live"
echo "  node $HERE/deployer.mjs status --config $CONFIG"
