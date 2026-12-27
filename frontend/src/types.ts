export type DockTab = 'overview' | 'immersive' | 'x2d' | 'spoolman' | 'romm' | 'wallpaper'

export type EmbeddedAppId = 'emby' | 'navidrome' | 'spoolman' | 'romm'

export interface EmbeddedAppTarget {
  title: string
  url: string
}

export interface AppSettings {
  ha_url?: string
  ha_token?: string
  ha_configured?: boolean
  netdata_url?: string
  qbit_url?: string
  qbit_user?: string
  qbit_pass?: string
  spoolman_url?: string
  navidrome_url?: string
  navidrome_user?: string
  navidrome_pass?: string
  emby_url?: string
  emby_api_key?: string
  romm_url?: string
  kuma_url?: string
  kuma_user?: string
  kuma_pass?: string
  kuma_slug?: string
  kuma_db_path?: string
  pve_url?: string
  pve_token_id?: string
  pve_token_secret?: string
  pve_node?: string
  pve_configured?: boolean
  ai_url?: string
  wallpaper_source?: string
  wallpaper_interval_min?: number
  auto_collapse_x2d_idle?: boolean
  auto_immersive_media?: boolean
  event_alerts_enabled?: boolean
  tts_enabled?: boolean
  tts_voice?: string
  tts_volume?: number
  tts_quiet_hours?: boolean
  camera_wake_enabled?: boolean
  camera_idle_sleep_min?: number
  camera_sensitivity?: string
  night_mode_enabled?: boolean
  night_start_hour?: number
  night_end_hour?: number
  night_follow_living_light?: boolean
  night_brightness?: number
  night_wake_brightness?: number
  night_wake_hold_min?: number
  day_brightness?: number
}

export interface WallpaperItem {
  id: string
  source: string
  source_key: string
  title: string
  location: string
  date: string
  url: string
}

export interface SmartControl {
  id: string
  entity_id: string
  domain: string
  name: string
  icon: string
  active: boolean
  status: string
  accent: string
  controllable: boolean
  mode?: string
  target_temp?: number | null
  current_temp?: number | null
  target_humidity?: number | null
  current_humidity?: number | null
}

export interface AmsTray {
  slot: string
  name: string
  type: string
  color: string
  remain: number | null
  empty: boolean
}

export interface X2DState {
  online: boolean
  status: string
  stage: string
  printing: boolean
  progress: number
  remaining_min: number
  filename: string
  current_layer: string
  left_nozzle: number | null
  right_nozzle: number | null
  chamber_temp: number | null
  bed_temp: number | null
  chamber_light: boolean
  light_entity_id?: string
  camera_url: string
  ams: AmsTray[]
}

export interface DriveTemp {
  name: string
  temp: number | null
}

export interface EmbySession {
  id: string
  media_type?: string
  title: string
  subtitle: string
  overview?: string
  year?: number | null
  genres?: string[]
  rating?: number | null
  quality?: string
  device: string
  user: string
  paused: boolean
  position_sec: number
  duration_sec: number
  progress_pct: number
  cover_url: string
  cover_hd_url?: string
  backdrop_url?: string
}

export interface VisionEvent {
  id: string
  kind: 'x2d_finish' | 'x2d_alert' | 'scale_weighin' | 'emby_new' | 'kuma_down' | string
  level: 'info' | 'success' | 'warning' | 'critical' | string
  title: string
  subtitle: string
  detail?: string
  image_url?: string | null
  action?: 'open_x2d' | 'open_emby' | null
  action_label?: string | null
  created_at: number
  expires_at: number
}

export interface NightModeState {
  active: boolean
  reason: 'schedule' | 'living_light' | 'presence_awake' | 'manual' | 'manual_off' | 'off' | string
  override: 'auto' | 'on' | 'off' | string
  enabled: boolean
  in_night_window?: boolean
  presence_awake?: boolean
  target_brightness: number
  start_hour: number
  end_hour: number
}

export interface PresenceStatus {
  available: boolean
  enabled: boolean
  active: boolean
  motion_score: number
  ambient_luma?: number
  idle_sec: number
  slept_by_presence: boolean
  night_awake?: boolean
  last_error?: string | null
}

export interface DashboardData {
  ts: number
  ha: {
    connected: boolean
    reason?: string
    weather?: {
      condition: string
      temperature: number | null
      humidity: number | null
      wind_speed: number | null
    }
    environment?: {
      living_temp: number | null
      living_hum: number | null
      room2_temp: number | null
      room2_hum: number | null
    }
    health?: {
      steps: number
      heart_rate: number
      calories: number
      sleep_score: number
      sleep_duration: number | null
      weight_kg?: number | null
      body_fat_pct?: number | null
      bmi?: number | null
      muscle_mass_kg?: number | null
      body_score?: number | null
      weight_measured_at?: string | null
    }
    controls?: SmartControl[]
    x2d?: X2DState
    synology?: {
      cpu_pct: number | null
      ram_pct: number | null
      ram_avail_mb: number | null
      ram_total_mb: number | null
      temp: number | null
      upload_kb: number | null
      download_kb: number | null
      vol1_used_tb: number | null
      vol1_pct: number | null
      vol2_used_tb: number | null
      vol2_pct: number | null
      drives: DriveTemp[]
    }
    ax6?: {
      clients: number
      online: boolean
    }
  }
  netdata: {
    connected: boolean
    cpu_pct?: number | null
    ram_used_gb?: number | null
    ram_total_gb?: number | null
    down_mb?: number
    up_mb?: number
    net_history?: { rx: number; tx: number }[]
  }
  pve: {
    connected: boolean
    node?: string
    cpu_pct?: number
    ram_used_gb?: number
    ram_total_gb?: number
    uptime?: number
  }
  qbit: {
    connected: boolean
    up_mb?: number
    dl_mb?: number
    seeding?: number
    downloading?: number
  }
  spoolman: {
    connected: boolean
    count?: number
    total_kg?: number
    spools?: {
      id: number
      name: string
      vendor: string
      material: string
      color: string
      remaining_g: number
      initial_g: number
      location: string
    }[]
  }
  emby: {
    connected: boolean
    streams?: number
    now_playing?: string | null
    server_name?: string
    movies?: number
    series?: number
    session?: EmbySession | null
    latest_item?: {
      id: string
      type: string
      title: string
      subtitle: string
      cover_url?: string | null
    } | null
  }
  navidrome: {
    connected: boolean
    playing?: boolean
    id?: string
    title?: string
    artist?: string
    album?: string
    year?: number
    genre?: string
    duration?: number
    minutes_ago?: number
    bitrate?: number
    suffix?: string
    player?: string
    cover_url?: string | null
    cover_hd_url?: string | null
  }
  docker: {
    connected: boolean
    running?: number
    total?: number
  }
  kuma: {
    connected: boolean
    up?: number
    total?: number
    down?: string[]
  }
  night_mode?: NightModeState
  events?: VisionEvent[]
  host?: {
    presence?: PresenceStatus
    tts?: {
      available: boolean
      last_spoken?: string | null
      last_error?: string | null
    }
  }
  links: {
    spoolman: string
    romm: string
    navidrome: string
    emby: string
    ha: string
    kuma: string
    ai: string
  }
  prefs: {
    wallpaper_interval_min: number
    auto_collapse_x2d_idle: boolean
    auto_immersive_media?: boolean
    event_alerts_enabled?: boolean
    tts_enabled?: boolean
    camera_wake_enabled?: boolean
    night_mode_enabled?: boolean
  }
}
