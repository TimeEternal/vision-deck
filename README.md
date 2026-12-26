<div align="center">

# VisionDeck v3.0

**Apple VisionOS 风格全屋智能家居 + Homelab 战情物理中控屏**

专为闲置老笔记本（如 ThinkPad E545 / Debian 13 XFCE）打造的零边框全屏空间仪表盘。  
聚合 **Bing 每日壁纸 / Windows 聚焦**、**Home Assistant（含华为手表 & Scale 3 体脂秤）**、**拓竹 Bambu Lab + 双 AMS**、**Proxmox VE**、**黑群晖 DSM**、**Uptime Kuma**、**Netdata**、**qBittorrent**、**Emby**、**Navidrome**、**Spoolman** 与 **RomM**。

[![CI](https://github.com/TimeEternal/vision-deck/actions/workflows/ci.yml/badge.svg)](https://github.com/TimeEternal/vision-deck/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-sky.svg)](LICENSE)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Tailwind](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Framer%20Motion-38bdf8?logo=react&logoColor=white)](https://react.dev/)

</div>

---

## 实机效果与视觉预览

### ThinkPad E545（1366×768 · Debian 13 GPU Kiosk）v3.0 实机截屏
> 实时接入 Home Assistant、华为健康（手表 + Scale 3 体脂秤）、拓竹 X2D + 双 AMS 2 Pro、PVE-8505、群晖 SA6400（6 盘实时温度）、Uptime Kuma、qBittorrent、Emby、Navidrome、摄像头人体感应与 Bing 每日壁纸：

![ThinkPad E545 实机截屏](docs/images/live-e545.png)

### 1080p 空间毛玻璃设计预览（活跃播放与打印态）

![VisionDeck 设计预览](docs/images/design-preview.jpg)

---

## 核心特性（v3.0）

| 模块 | 功能亮点 |
| :--- | :--- |
| **Apple VisionOS 空间交互** | 高透光液态毛玻璃 + 45° 镜面高光描边；基于 **Framer Motion** 实现 Dock 栏液态弹簧滑块、模态窗阻尼进出场与家电按压回弹；基于 **NumberFlow** 实现大时钟丝滑滚轮翻页；基于 **Sonner** 实现可堆叠毛玻璃通知栈 |
| **影音沉浸接管屏** | 播放开始**自动全屏接管**，点击或按 `Esc` 退回总览（同一首/同一集不重复抢屏）：<br>• **Emby 影院模式**：高清电影海报 + 全屏剧照背景 + 分辨率/HDR 徽章 + 实时进度条<br>• **Navidrome 黑胶歌词屏**：旋转黑胶封面流光 + OpenSubsonic `getLyricsBySongId` 实时同步滚动 LRC 歌词 |
| **全屋事件灵动弹窗 + 语音播报** | 插件化规则引擎实时检测 **拓竹 X2D 打印完成/暂停告警**、**华为 Scale 3 新称重对比（较上次 ±kg）**、**Emby 新片入库** 与 **Uptime Kuma 服务离线**；支持通过主机内置扬声器（`edge-tts` + PulseAudio）语音播报，夜间自动静音 |
| **三段式摄像头人体感应** | 零外部依赖纯 Python V4L2（`/dev/video0` YUYV 帧差分 + 暗光自适应增益 + 亮度跳变防自激）：<br>• **人来/挥手**：立即点亮屏幕并温和亮起总览（夜间柔和 `45%` 亮度）<br>• **短暂离开（2 分钟）**：夜间自动回落至 `15%` 极简护眼时钟<br>• **长期无人（15 分钟）**：DPMS 自动熄屏（影音播放期间不息屏） |
| **夜间护眼自动模式** | 按时间段（如 `23:00–07:00`）或 **21 点后客厅主灯关闭** 自动进入纯黑暖色极简时钟，并联动 `brightnessctl` 自动调节物理屏幕背光 |
| **全屋智能 & 3D 打印工作台** | 直连 Home Assistant 状态与服务 API，支持一键控灯/空调/除湿机/电暖器/音箱；顶部悬浮双房间温湿度与华为健康（步数/心率/体脂秤）；紧凑型拓竹 X2D 实时摄像头 + 双 AMS 8 槽耗材圆点 + **Spoolman 耗材库** |
| **Homelab 战情监控** | 直连 **Proxmox VE API**、**Netdata**（双向流量曲线）、**Uptime Kuma**（`/metrics` 统计）、**群晖 DSM**（卷容量与全盘实时温度）与 **qBittorrent** 做种速率 |
| **动态壁纸引擎 & 老本护机** | 自动抓取 **Bing 每日壁纸** & **Windows 聚焦** 并本地缓存、1.2s 双层无闪烁淡入淡出；一键脚本自动配置 ThinkPad `tlp` 电池 60%–75% 充电阈值防鼓包 |

---

## 系统架构与设计模式

项目前后端遵循清晰的分层与经典设计模式，避免巨石文件与模块循环依赖：

| 层级 | 模块 | 采用的设计模式 | 职责说明 |
| :--- | :--- | :--- | :--- |
| **后端组合根** | `backend/app.py` | **Composition Root + Observer** | 统一挂载路由、生命周期任务，并在启动时解耦绑定 `PresenceWatcher` ↔ `NightModeController` 双向回调 |
| **硬件抽象层** | `backend/services/hardware.py` | **Adapter + Strategy** | `LumaFrameSampler` / `V4l2YuyvSampler` 封装 Linux V4L2 摄像头采集；`DisplayController` 封装 `brightnessctl` 与 X11 DPMS |
| **事件规则层** | `backend/services/event_rules.py` + `events.py` | **Strategy + Repository + Mediator** | 独立可扩展的 `EventRule` 规则类（X2D / 体脂秤 / Emby / Kuma）+ `EventStateRepository` 持久化基线 + `EventEngine` 事件总线 |
| **数据聚合层** | `backend/services/aggregator.py` + `collectors/` | **Facade + Adapter + TTLCache** | 并发聚合 9 路异构数据源并做异常隔离与分层缓存 |
| **壁纸与配置** | `services/wallpaper.py` + `config.py` | **Strategy + Repository** | Bing / Spotlight 策略抓取；`SettingsRepository` 管理配置读写与敏感字段脱敏 |
| **前端状态层** | `frontend/src/hooks/` | **Custom Hooks（关注点分离）** | 拆分为 `useDashboard` / `useImmersiveMedia` / `useNightPresence` / `useEventAlerts` / `useCrossfadeWallpaper` / `useNavidromeLyrics` |
| **前端视图层** | `components/common/` + `components/overlays/` | **Composition + Strategy** | 复用 `RollingClock`、`GlassModal`；`ImmersiveMediaView` 按媒体源分发 `EmbyCinemaScene` / `NavidromeVinylScene` |

```mermaid
flowchart LR
  subgraph E545["ThinkPad E545 (Debian 13 + Chromium GPU Kiosk)"]
    UI["React 18 + Framer Motion + NumberFlow + Sonner<br/>(Custom Hooks + Shared GlassModal/RollingClock)"]
    API["FastAPI Routers<br/>(dashboard / wallpapers / media / ha / host / events)"]
    AGG["DashboardAggregator (Facade)"]
    EVT["EventEngine (Mediator) + EventRules (Strategy) + Edge-TTS"]
    HW["PresenceWatcher + NightModeController<br/>↔ Hardware Adapters (V4L2 / DPMS / Backlight)"]
    UI --> API
    API --> AGG
    AGG --> EVT
    AGG --> HW
  end

  subgraph LAN["Homelab & Smart Home LAN"]
    HA["Home Assistant<br/>(Smart Home / Bambu X2D / Huawei Health & Scale 3 / DSM)"]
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
│   ├── app.py                        # Composition Root：FastAPI 入口、生命周期与 Observer 装配
│   ├── config.py                     # Repository 模式：配置读写、环境变量回退与脱敏
│   ├── entities.py                   # 声明式 HA 实体注册表（自动加载私有 data/entities.json）
│   ├── entities.example.json         # 脱敏实体映射模板（含 Scale 3 体脂秤）
│   ├── routers/                      # 路由分层：dashboard / wallpapers / media / ha / host / events
│   └── services/
│       ├── hardware.py               # Adapter 模式：V4L2 YUYV 摄像头采样 + Backlight/DPMS 控制
│       ├── event_rules.py            # Strategy + Repository：X2D / 体脂秤 / Emby / Kuma 事件规则
│       ├── events.py                 # Mediator 模式：全屋事件引擎与 TTS 播报分发
│       ├── presence.py               # 三段式人体感应与暗光自适应状态机
│       ├── night_mode.py             # 夜间护眼三段亮度控制器
│       ├── tts.py                    # Edge-TTS + PulseAudio 本地扬声器播报服务
│       ├── cache.py                  # 泛型 TTLCache<T>
│       ├── wallpaper.py              # Strategy 模式：Bing & Windows Spotlight 壁纸引擎
│       ├── aggregator.py             # Facade 模式：并发聚合与异常隔离
│       └── collectors/               # Adapter 模式：ha / infra / media 采集器
├── frontend/src/
│   ├── hooks/                        # useClock / useWallpapers / useDashboard / useCrossfadeWallpaper
│   │                                 # useImmersiveMedia / useNightPresence / useEventAlerts / useNavidromeLyrics
│   ├── utils/                        # format.ts 格式化工具
│   └── components/
│       ├── common/                   # RollingClock / GlassModal 公共基础组件
│       ├── overlays/                 # ImmersiveMediaView / EmbyCinemaScene / NavidromeVinylScene
│       │                             # EventAlertBanner / NightClockView / X2DModal / SpoolmanModal / ...
│       └── *.tsx                     # 独立业务卡片与 DockBar / SettingsModal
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
2. 构建前端静态资源并安装后端依赖：
   ```bash
   cd frontend && npm ci && npm run build && cd ..
   python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
   ```
3. 准备私有配置（两种方式二选一）：
   - 复制 `.env.example` 为 `.env` 并填入你的局域网地址与 Token；
   - 或直接运行后在页面右下角 **设置（齿轮）** 中可视化填写（自动脱敏保存于 `backend/data/settings.json`）。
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

## 硬件与事件控制 API（可联动 Home Assistant）

当运行在 Linux 笔记本本地时，VisionDeck 自动暴露以下接口，方便接入 HA `rest_command` 或外部脚本：

```bash
# 查询电池电量、背光亮度、摄像头人体感应与 TTS 状态
curl http://<E545-IP>:8015/api/host/status
curl http://<E545-IP>:8015/api/host/presence

# 调节背光亮度（5 ~ 100）
curl -X POST http://<E545-IP>:8015/api/host/brightness -H "Content-Type: application/json" -d '{"percent": 75}'

# 控制屏幕熄屏 / 唤醒（mode: on | off | day | night）
curl -X POST http://<E545-IP>:8015/api/host/screen -H "Content-Type: application/json" -d '{"mode": "off"}'

# 切换夜间护眼模式（mode: auto | on | off，ttl_min 为临时覆盖分钟数）
curl -X POST http://<E545-IP>:8015/api/host/night-mode -H "Content-Type: application/json" -d '{"mode": "auto"}'

# 触发自定义扬声器语音播报 / 测试事件弹窗
curl -X POST http://<E545-IP>:8015/api/events/test-tts -H "Content-Type: application/json" -d '{"text": "拓竹 X2D 打印已完成"}'
curl -X POST http://<E545-IP>:8015/api/events/test -H "Content-Type: application/json" -d '{"kind": "x2d_finish", "speak": true}'
```

---

## License

[MIT](LICENSE) © TimeEternal
