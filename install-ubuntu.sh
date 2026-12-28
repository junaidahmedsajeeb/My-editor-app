#!/usr/bin/env bash
set -euo pipefail

# One-command installer for Cutframe Studio on Ubuntu 20.04 (2 GB RAM · 8 vCPU · 200 GB HDD)
# Usage:
#   REPO_URL="https://github.com/YOUR_USERNAME/YOUR_REPO.git" bash install-ubuntu.sh

SERVER_IP="${SERVER_IP:-103.112.206.142}"
APP_DIR="/var/www/cutframe-studio"
REPO_URL="${REPO_URL:-}"

echo "==> [1/6] Checking 4 GB swap for 2 GB RAM stability..."
if ! swapon --show | grep -q '/swapfile'; then
  sudo fallocate -l 4G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi
sudo sysctl -w vm.swappiness=20 >/dev/null
sudo sysctl -w vm.vfs_cache_pressure=50 >/dev/null
free -h

echo "==> [2/6] Installing Node.js 20 LTS, Python edge-tts (FREE Bangla/English neural voices), FFmpeg, Nginx & PM2..."
sudo apt update -y
sudo apt remove -y nodejs npm libnode64 nodejs-doc libnode-dev 2>/dev/null || true
sudo apt install -y curl git build-essential ffmpeg nginx ufw python3 python3-pip fonts-noto-core fonts-beng 2>/dev/null || \
  sudo apt install -y curl git build-essential ffmpeg nginx ufw python3 python3-pip

if ! node -v 2>/dev/null | grep -q '^v20'; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt install -y nodejs
fi

sudo npm install -g pm2

if ! command -v uv >/dev/null 2>&1; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
fi
export PATH="$HOME/.local/bin:/root/.local/bin:$PATH"
uv tool install --force --python 3.11 edge-tts || sudo pip3 install --upgrade "edge-tts==7.3.1" || true
if [ -x "$HOME/.local/bin/edge-tts" ]; then
  sudo ln -sf "$HOME/.local/bin/edge-tts" /usr/local/bin/edge-tts
fi

echo "Node: $(node -v) | NPM: $(npm -v) | PM2: $(pm2 -v) | edge-tts: $(command -v edge-tts || echo missing)"

echo "==> [3/6] Fetching Cutframe Studio source into ${APP_DIR}..."
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER:$USER" "$APP_DIR"
if [ -n "$REPO_URL" ]; then
  rm -rf /tmp/cutframe-src
  git clone --depth 1 "$REPO_URL" /tmp/cutframe-src
  rm -f "$APP_DIR/package-lock.json"
  cp -rf /tmp/cutframe-src/. "$APP_DIR/"
  rm -rf /tmp/cutframe-src
elif [ ! -f "$APP_DIR/package.json" ]; then
  echo "ERROR: $APP_DIR/package.json not found. Pass REPO_URL=https://github.com/YOU/REPO.git"
  exit 1
fi

echo "==> [4/6] Installing dependencies & building safely within 2 GB RAM (8 vCPU)..."
cd "$APP_DIR"
export NODE_OPTIONS="--max-old-space-size=1280"
export UV_THREADPOOL_SIZE=8
npm install --include=dev --legacy-peer-deps --no-audit --no-fund
npm run build

if [ ! -f "$APP_DIR/.env" ]; then
  cat << EOF > "$APP_DIR/.env"
NODE_ENV=production
PORT=3000
APP_URL="http://${SERVER_IP}"
# Optional: only needed if you want Gemini voices/planning in addition to FREE built-in Bangla/English tools
# GEMINI_API_KEY=""
EOF
fi

cat << EOF > "$APP_DIR/ecosystem.config.cjs"
module.exports = {
  apps: [{
    name: "cutframe-studio",
    cwd: "${APP_DIR}",
    script: "server.js",
    instances: 1,
    exec_mode: "fork",
    max_memory_restart: "1100M",
    env: {
      NODE_ENV: "production",
      PORT: 3000,
      NODE_OPTIONS: "--max-old-space-size=1024",
      UV_THREADPOOL_SIZE: "8"
    }
  }]
};
EOF

echo "==> [5/6] Starting PM2 & configuring Nginx..."
pm2 delete cutframe-studio 2>/dev/null || true
pm2 start "$APP_DIR/ecosystem.config.cjs"
pm2 save
pm2 install pm2-logrotate 2>/dev/null || true
pm2 set pm2-logrotate:max_size 25M >/dev/null 2>&1 || true
pm2 set pm2-logrotate:retain 5 >/dev/null 2>&1 || true

sudo tee /etc/nginx/sites-available/cutframe-studio > /dev/null << EOF
server {
    listen 80;
    server_name ${SERVER_IP};
    client_max_body_size 500M;

    gzip on;
    gzip_vary on;
    gzip_comp_level 5;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;

    location /assets/ {
        alias ${APP_DIR}/dist/assets/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 300s;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/cutframe-studio /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

sudo ufw allow OpenSSH >/dev/null 2>&1 || true
sudo ufw allow 'Nginx Full' >/dev/null 2>&1 || true
sudo ufw --force enable >/dev/null 2>&1 || true

echo "==> [6/6] Done! Open http://${SERVER_IP}"
pm2 status
