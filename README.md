<div align="center">

# VisionDeck

**Apple VisionOS 风格全屋智能家居 + Homelab 战情物理中控屏**

专为闲置老笔记本（如 ThinkPad E545 / Debian 13 XFCE）打造的零边框全屏空间仪表盘。  
聚合 **Bing 每日壁纸 / Windows 聚焦**、**Home Assistant**、**拓竹 Bambu Lab + 双 AMS**、**Proxmox VE**、**黑群晖 DSM**、**Uptime Kuma**、**Netdata**、**qBittorrent**、**Emby**、**Navidrome**、**Spoolman** 与 **RomM**。

[![CI](https://github.com/TimeEternal/vision-deck/actions/workflows/ci.yml/badge.svg)](https://github.com/TimeEternal/vision-deck/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-sky.svg)](LICENSE)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Tailwind](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Tailwind-38bdf8?logo=react&logoColor=white)](https://react.dev/)

</div>

---

## 实机效果与视觉预览

### ThinkPad E545（1366×768 · Debian 13 GPU Kiosk）实机截屏
> 实时接入 Home Assistant、拓竹 X2D + 双 AMS 2 Pro、PVE-8505、群晖 SA6400（6 盘实时温度）、Uptime Kuma、qBittorrent、Emby、Navidrome 与 Bing 每日壁纸（高透光 VisionOS 液态毛玻璃）：

![ThinkPad E545 实机截屏](docs/images/live-e545.png)

### 1080p 空间毛玻璃设计预览（活跃播放与打印态）

![VisionDeck 设计预览](docs/images/design-preview.jpg)

---

## 核心特性

| 模块 | 功能亮点 |
| :--- | :--- |
| **动态壁纸引擎** | 自动抓取 **Bing 每日壁纸** 与 **Windows 聚焦（Spotlight）** 高清风景图并本地磁盘缓存（自动清理多余旧图）；**24/7 Kiosk 常开每 2 小时自动同步当日新图**，采用**双层预加载 1.2s 交叉淡入淡出**无闪烁切换（默认 10 分钟轮播），支持「纯净壁纸时钟」客厅模式 |
| **高透光液态毛玻璃** | 仿 Apple VisionOS / macOS 空间玻璃质感：低遮罩高透光底色 + `blur(15px)` 自然散射 + **45° 方向性镜面高光描边（Specular Rim Light）**，壁纸光影柔和穿透卡片且文字清晰锐利 |
| **全屋智能中控** | 直连 Home Assistant 状态与服务 API，支持一键控制灯光、空调、除湿机、电暖器、音箱，顶部悬浮双房间温湿度与个人健康步数/心率 |
| **3D 打印工作台** | 紧凑型 **拓竹 Bambu Lab（X2D / X1 / P1 / H2D）** 卡片：实时仓内摄像头画面、双喷嘴/仓温监控、双 AMS 8 槽彩色耗材圆点、支持空闲自动折叠及点击放大；内置 **Spoolman 耗材余量墙** |
| **Homelab 战情监控** | 直连 **Proxmox VE API**（宿主机 CPU/内存）、**Netdata**（实时双向流量曲线）、**Uptime Kuma**（原生 `/metrics` 精准统计与异常告警）、**群晖 DSM**（卷容量与全盘实时温度） |
| **智能影音卡片** | **该空的时候空**：空闲态极简留白；一旦 **Emby** 或 **Navidrome** 开始播放，自动展开高清海报/专辑封面、剧集季集/无损音质徽章、实时进度条（本地秒级平滑插值）与音频律动条；集成 **qBittorrent** 做种与速率 |
| **防卡死页内浮窗** | 针对 Chromium `--kiosk` 模式优化：点击 Navidrome / Emby / Spoolman / RomM 全部在**页内 VisionOS 毛玻璃浮窗**打开，支持右上角一键关闭与全局 **`Esc`** 返回总览 |
| **老本护机 & 常亮控制** | 一键脚本自动配置 ThinkPad **`tlp` 电池 60%–75% 充电阈值**防鼓包、关闭 `xfce4-power-manager` 自动 DPMS 熄屏保持大屏常亮，同时保留底部 Dock 月亮按钮与硬件 API 按需手动/联动熄屏 |

---

## 系统架构与设计模式

项目前后端均按职责清晰分层，避免单体脚本难以维护的问题：

```mermaid
flowchart LR
  subgraph E545["ThinkPad E545 (Debian 13 + Chromium GPU Kiosk)"]
    UI["React 18 + Tailwind SPA<br/>(Custom Hooks + Domain Widgets)"]
    API["FastAPI Routers<br/>(dashboard / wallpapers / media / ha / host)"]
    AGG["DashboardAggregator<br/>(Facade Pattern)"]
    WP["WallpaperService<br/>(Strategy Pattern: Bing / Spotlight)"]
    REPO["SettingsRepository + entities.json<br/>(Repository Pattern)"]
    UI --> API
    API --> AGG
    API --> WP
    API --> REPO
  end

  subgraph LAN["Homelab & Smart Home LAN"]
    HA["Home Assistant<br/>(Smart Home / Bambu X2D / DSM)"]
    PVE["Proxmox VE API"]
    KUMA["Uptime Kuma /metrics"]
    NET["Netdata"]
    MEDIA["qBittorrent / Emby / Navidrome / Spoolman / RomM"]
  end

  AGG -->|Adapter + TTLCache| HA
  AGG -->|Adapter| PVE
  AGG -->|Adapter| KUMA
  AGG -->|Adapter| NET
  AGG -->|Adapter + TTLCache| MEDIA
```

### 目录结构

```text
vision-dashboard/
├── backend/
│   ├── app.py                        # 极简 FastAPI 入口（~30行）
│   ├── config.py                     # Repository 模式：配置读写、环境变量回退与脱敏
│   ├── entities.py                   # 声明式实体注册表（自动加载私有 data/entities.json）
│   ├── entities.example.json         # 脱敏实体映射模板
│   ├── routers/                      # 路由分层：dashboard / wallpapers / media / ha / host
│   └── services/
│       ├── cache.py                  # 泛型 TTLCache<T>
│       ├── wallpaper.py              # Strategy 模式：Bing & Windows Spotlight 壁纸引擎
│       ├── aggregator.py             # Facade 模式：并发聚合与异常隔离
│       └── collectors/               # Adapter 模式：ha / infra / media 采集器
├── frontend/src/
│   ├── hooks/                        # useClock / useWallpapers / useDashboard
│   ├── utils/                        # format.ts 格式化工具
│   └── components/                   # 独立业务卡片 + overlays/* 浮层视图
├── scripts/
│   └── setup-e545.sh                 # Debian 13 XFCE 老笔记本一键 Kiosk 部署脚本
├── Dockerfile & compose.yaml         # 多阶段 Docker 容器构建
└── .github/workflows/ci.yml          # GitHub Actions 自动构建与检查
```

---

## 快速开始

### 方式一：部署到闲置笔记本（推荐，Debian 13 XFCE）

1. 克隆仓库到目标机器（如 `/opt/vision-dashboard`）：
   ```bash
   git clone https://github.com/TimeEternal/vision-deck.git /opt/vision-dashboard
   cd /opt/vision-dashboard
   ```
2. 构建前端静态资源：
   ```bash
   cd frontend && npm ci && npm run build && cd ..
   ```
3. 准备私有配置（两种方式二选一）：
   - 复制 `.env.example` 为 `.env` 并填入你的局域网地址与 Token；
   - 或直接运行后在页面右下角 **设置（齿轮）** 中可视化填写（自动加密/脱敏保存于 `backend/data/settings.json`）。
   - 如需自定义 Home Assistant 实体 ID，复制 `backend/entities.example.json` 为 `backend/data/entities.json` 按实际实体修改。
4. 运行一键 Kiosk 安装脚本（安装 Chromium GPU Kiosk、`tlp` 电池锁电、防休眠、`visiondeck.service`）：
   ```bash
   sudo bash /opt/vision-dashboard/scripts/setup-e545.sh
   ```

### 方式二：Docker Compose 一键运行

```bash
cp .env.example .env
# 编辑 .env 填入你的 HA / PVE / 媒体库配置
docker compose up -d --build
```

浏览器打开 **`http://<你的IP>:8015`** 即可访问。

---

## 密钥安全与 GitHub Secrets 规范

本仓库已全面脱敏，**源码中不包含任何密码、API Token、设备序列号或私有实体 ID**（`backend/data/` 与 `.env` 均在 `.gitignore` 中严格忽略）。

如通过 GitHub Actions 管理或同步部署配置，建议在仓库 `Settings → Secrets and variables → Actions` 中配置以下 Secrets：

| Secret 名称 | 用途说明 |
| :--- | :--- |
| `HA_TOKEN` | Home Assistant 长期访问令牌 |
| `HA_ENTITIES_JSON` | 私有 `entities.json` 实体映射（含具体传感器与打印机实体 ID） |
| `PVE_TOKEN_ID` / `PVE_TOKEN_SECRET` | Proxmox VE 只读 API 令牌 |
| `KUMA_USER` / `KUMA_PASS` | Uptime Kuma `/metrics` Basic Auth 凭据 |
| `QBIT_USER` / `QBIT_PASS` | qBittorrent Web UI 凭据 |
| `EMBY_API_KEY` | Emby 媒体服务器 API 密钥 |
| `NAVIDROME_USER` / `NAVIDROME_PASS` | Navidrome Subsonic API 凭据 |

---

## 硬件屏幕控制 API（可联动 Home Assistant）

当运行在 Linux 笔记本本地时，VisionDeck 自动暴露以下硬件接口，方便接入 HA `rest_command` 实现语音开关屏或告警自动亮屏：

```bash
# 查询电池电量与当前背光亮度
curl http://<E545-IP>:8015/api/host/status

# 调节背光亮度（5 ~ 100）
curl -X POST http://<E545-IP>:8015/api/host/brightness -H "Content-Type: application/json" -d '{"percent": 75}'

# 控制屏幕熄屏 / 唤醒（mode: on | off | day | night）
curl -X POST http://<E545-IP>:8015/api/host/screen -H "Content-Type: application/json" -d '{"mode": "off"}'
```

---

## License

[MIT](LICENSE) © TimeEternal
