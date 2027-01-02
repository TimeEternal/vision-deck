#!/usr/bin/env bash
# ThinkPad E545 (Debian 13 XFCE) 一键部署 VisionDeck 本地服务 + GPU 全屏 Kiosk + 电池锁电脚本
set -euo pipefail

APP_DIR="/opt/vision-dashboard"
TARGET_USER="${SUDO_USER:-$USER}"
TARGET_HOME="$(eval echo "~${TARGET_USER}")"

echo "==> [1/6] 安装基础组件（Chromium、Python、TLP电池保护、亮度控制、自动隐藏鼠标）"
sudo apt-get update
sudo apt-get install -y \
  python3 python3-venv python3-pip \
  chromium unclutter xdotool brightnessctl \
  tlp tlp-rdw firmware-amd-graphics curl

echo "==> [2/6] 配置 ThinkPad 电池长期插电保护（充电阈值 60% ~ 75%）"
sudo tee /etc/tlp.d/99-visiondeck-battery.conf >/dev/null <<'EOF'
START_CHARGE_THRESH_BAT0=60
STOP_CHARGE_THRESH_BAT0=75
EOF
sudo systemctl enable --now tlp || true

echo "==> [3/6] 禁用合盖休眠与系统自动息屏（后续可由脚本或定时控制背光）"
sudo mkdir -p /etc/systemd/logind.conf.d
sudo tee /etc/systemd/logind.conf.d/99-visiondeck.conf >/dev/null <<'EOF'
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
IdleAction=ignore
EOF

echo "==> [4/6] 安装 VisionDeck 后端 Python 虚拟环境并注册 systemd 服务"
if [ ! -d "$APP_DIR/backend" ]; then
  echo "请先把 vision-dashboard 目录复制到 $APP_DIR 再执行本脚本！"
  exit 1
fi
python3 -m venv "$APP_DIR/.venv"
"$APP_DIR/.venv/bin/pip" install --upgrade pip
"$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/backend/requirements.txt"

sudo tee /etc/systemd/system/visiondeck.service >/dev/null <<EOF
[Unit]
Description=VisionDeck Smart Home & Homelab Glass Dashboard
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${TARGET_USER}
WorkingDirectory=${APP_DIR}/backend
Environment=VISION_DATA_DIR=${APP_DIR}/data
Environment=VISION_DIST_DIR=${APP_DIR}/frontend/dist
ExecStart=${APP_DIR}/.venv/bin/uvicorn app:app --host 0.0.0.0 --port 8015
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now visiondeck

echo "==> [5/6] 配置 XFCE 开机自动启动全屏 Kiosk（启用 GPU 硬件加速以保证毛玻璃丝滑）"
mkdir -p "${TARGET_HOME}/.config/autostart"
cat > "${TARGET_HOME}/.config/autostart/visiondeck-kiosk.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=VisionDeck Kiosk
Exec=/opt/vision-dashboard/scripts/launch-kiosk.sh
X-GNOME-Autostart-enabled=true
EOF

cat > "${APP_DIR}/scripts/launch-kiosk.sh" <<'EOF'
#!/usr/bin/env bash
# 等待本地后端启动
for i in $(seq 1 30); do
  curl -sf http://127.0.0.1:8015/api/health >/dev/null && break
  sleep 1
done

# 关闭 X11 自动屏保与 DPMS 熄屏
xset s off || true
xset -dpms || true
xset s noblank || true
xfconf-query -c xfce4-power-manager -p /xfce4-power-manager/dpms-enabled -s false --create -t bool || true
xfconf-query -c xfce4-power-manager -p /xfce4-power-manager/presentation-mode -s true --create -t bool || true

# 3秒不动自动隐藏鼠标指针
unclutter -idle 3 -root &

# 启动 GPU 加速无边框全屏 Chromium
exec chromium \
  --kiosk \
  --password-store=basic \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --autoplay-policy=no-user-gesture-required \
  --enable-gpu-rasterization \
  --enable-zero-copy \
  --ignore-gpu-blocklist \
  --check-for-update-interval=31536000 \
  "http://127.0.0.1:8015"
EOF
chmod +x "${APP_DIR}/scripts/launch-kiosk.sh"
chown -R "${TARGET_USER}:${TARGET_USER}" "${TARGET_HOME}/.config/autostart" "${APP_DIR}"

echo "==> [6/6] 完成！重启 E545 后将自动全屏进入 VisionDeck (http://127.0.0.1:8015)"
