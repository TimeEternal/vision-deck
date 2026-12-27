import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Bell, Camera, CheckCircle2, Eye, Film, RefreshCw, Save, Volume2, X } from 'lucide-react'
import { AppSettings, PresenceStatus } from '../types'
import { GlassModal } from './common/GlassModal'
import {
  CheckboxCardField,
  NumberField,
  RangeField,
  SelectField,
  SelectOption,
  TextField,
} from './settings/SettingsFields'

interface SettingsModalProps {
  open: boolean
  presence?: PresenceStatus
  onClose: () => void
  onSaved: () => void
  onRefreshWallpapers: () => void
  onNotify: (msg: string) => void
}

const TTS_VOICE_OPTIONS: SelectOption[] = [
  { value: 'zh-CN-XiaoxiaoNeural', label: '晓晓 · 温暖女声（推荐）' },
  { value: 'zh-CN-XiaoyiNeural', label: '晓伊 · 清甜女声' },
  { value: 'zh-CN-YunxiNeural', label: '云希 · 阳光男声' },
  { value: 'zh-CN-YunjianNeural', label: '云健 · 沉稳播音男声' },
]

const CAMERA_SENSITIVITY_OPTIONS: SelectOption[] = [
  { value: 'high', label: '高灵敏（轻微动作即亮）' },
  { value: 'medium', label: '标准（推荐）' },
  { value: 'low', label: '低灵敏（防光影误触）' },
]

const WALLPAPER_SOURCE_OPTIONS: SelectOption[] = [
  { value: 'both', label: 'Bing 每日壁纸 + Windows 聚焦（推荐）' },
  { value: 'bing', label: '仅 Bing 每日壁纸' },
  { value: 'spotlight', label: '仅 Windows 聚焦' },
]

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  presence,
  onClose,
  onSaved,
  onRefreshWallpapers,
  onNotify,
}) => {
  const [form, setForm] = useState<AppSettings>({})
  const [saving, setSaving] = useState(false)
  const [savedTip, setSavedTip] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    fetch('/api/settings', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AppSettings | null) => {
        if (d && !controller.signal.aborted) setForm(d)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [open])

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const r = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!r.ok) {
        onNotify('保存设置失败，请检查配置格式')
        return
      }
      setSavedTip(true)
      onSaved()
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current)
      savedTimerRef.current = setTimeout(() => {
        savedTimerRef.current = null
        setSavedTip(false)
      }, 1800)
    } catch {
      onNotify('网络异常，保存设置失败')
    } finally {
      setSaving(false)
    }
  }

  const runTestEvent = async (kind: string, label: string) => {
    setTesting(kind)
    try {
      const r = await fetch('/api/events/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, speak: !!form.tts_enabled }),
      })
      if (!r.ok) {
        onNotify(`触发「${label}」测试失败`)
        return
      }
      onSaved()
      onNotify(`已触发「${label}」测试`)
    } catch {
      onNotify(`网络异常，无法触发「${label}」测试`)
    } finally {
      setTesting(null)
    }
  }

  const runTestTts = async () => {
    setTesting('tts')
    try {
      const r = await fetch('/api/events/test-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '你好，VisionDeck 语音播报与扬声器测试正常。' }),
      })
      const d = await r.json().catch(() => ({}))
      onNotify(r.ok && d.ok ? '扬声器语音播报成功' : `播报失败：${d.reason || '未知错误'}`)
    } catch {
      onNotify('网络异常，语音播报测试失败')
    } finally {
      setTesting(null)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <GlassModal
          backdropClassName="z-50 bg-black/55 backdrop-blur-md p-6"
          panelClassName="w-full max-w-2xl max-h-[88vh] rounded-3xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-medium tracking-tight">VisionDeck v3.0 偏好与硬件设置</h2>
              <p className="text-xs text-white/55 mt-0.5">
                控制沉浸影音接管、全屋事件语音播报、摄像头人来亮屏与夜间护眼模式
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-6 text-sm">
            {/* v3 Feature 1: Immersive Media & Whole-Home Alerts / TTS */}
            <section className="space-y-3">
              <div className="text-xs uppercase tracking-wider text-emerald-300/95 font-semibold flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" /> 影音沉浸屏 & 全屋事件灵动弹窗 / 语音播报
              </div>

              <div className="grid grid-cols-2 gap-3">
                <CheckboxCardField
                  label="Emby / Navidrome 开播自动切沉浸屏"
                  checked={!!form.auto_immersive_media}
                  accentClass="accent-emerald-400"
                  onChange={(v) => update('auto_immersive_media', v)}
                />
                <CheckboxCardField
                  label="全屋事件灵动弹窗（X2D / 体脂秤 / 新片）"
                  checked={!!form.event_alerts_enabled}
                  onChange={(v) => update('event_alerts_enabled', v)}
                />
                <CheckboxCardField
                  label="启用 E545 内置扬声器语音播报"
                  checked={!!form.tts_enabled}
                  onChange={(v) => update('tts_enabled', v)}
                />
                <CheckboxCardField
                  label="夜间护眼时段自动静音不打扰"
                  checked={!!form.tts_quiet_hours}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('tts_quiet_hours', v)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="播报音色（Edge Neural）"
                  value={form.tts_voice || 'zh-CN-XiaoxiaoNeural'}
                  options={TTS_VOICE_OPTIONS}
                  onChange={(v) => update('tts_voice', v)}
                />
                <RangeField
                  label={`扬声器音量：${form.tts_volume ?? 80}%`}
                  min={15}
                  max={100}
                  value={form.tts_volume ?? 80}
                  onChange={(v) => update('tts_volume', v)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={runTestTts}
                  className="px-3 py-1.5 rounded-full bg-sky-500/25 hover:bg-sky-500/35 text-sky-200 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  <Volume2 className="w-3.5 h-3.5" /> 测试扬声器语音
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('x2d_finish', 'X2D 打印完成')}
                  className="px-3 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  <Bell className="w-3 h-3" /> 测试 X2D 弹窗
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('scale_weighin', '体脂秤称重')}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  测试体脂秤弹窗
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('emby_new', 'Emby 新片入库')}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  测试新片弹窗
                </button>
              </div>
            </section>

            {/* v3 Feature 2: Camera Presence Wake */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-cyan-300/95 font-semibold flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> 摄像头人来亮屏 / 人走息屏（/dev/video0）
                </span>
                {presence && (
                  <span className="text-[11px] font-mono text-white/60">
                    {presence.active
                      ? `运行中 · 波动 ${presence.motion_score} · 静止 ${presence.idle_sec}s`
                      : presence.available
                        ? '设备就绪（未开启）'
                        : '未检测到摄像头'}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 items-center">
                <CheckboxCardField
                  label="启用感应唤醒"
                  checked={!!form.camera_wake_enabled}
                  accentClass="accent-cyan-400"
                  onChange={(v) => update('camera_wake_enabled', v)}
                />
                <SelectField
                  label="运动灵敏度"
                  value={form.camera_sensitivity || 'medium'}
                  options={CAMERA_SENSITIVITY_OPTIONS}
                  onChange={(v) => update('camera_sensitivity', v)}
                />
                <NumberField
                  label="无人自动息屏（分钟）"
                  min={1}
                  max={180}
                  value={form.camera_idle_sleep_min ?? 15}
                  onChange={(v) => update('camera_idle_sleep_min', v)}
                />
              </div>
            </section>

            {/* v3 Feature 3: Eye-Care Night Mode */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-xs uppercase tracking-wider text-amber-300/95 font-semibold flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" /> 夜间护眼自动模式（自动暗屏 + 硬件降亮度）
              </div>
              <div className="grid grid-cols-2 gap-3">
                <CheckboxCardField
                  label="启用夜间自动护眼时钟"
                  checked={!!form.night_mode_enabled}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_mode_enabled', v)}
                />
                <CheckboxCardField
                  label="21 点后客厅关灯也自动进入护眼"
                  checked={!!form.night_follow_living_light}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_follow_living_light', v)}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <NumberField
                  label="开始小时"
                  min={0}
                  max={23}
                  value={form.night_start_hour ?? 23}
                  onChange={(v) => update('night_start_hour', v)}
                />
                <NumberField
                  label="结束小时"
                  min={0}
                  max={23}
                  value={form.night_end_hour ?? 7}
                  onChange={(v) => update('night_end_hour', v)}
                />
                <NumberField
                  label="人走回暗时长（分钟）"
                  min={1}
                  max={60}
                  value={form.night_wake_hold_min ?? 2}
                  onChange={(v) => update('night_wake_hold_min', v)}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <RangeField
                  label={`夜间时钟亮度 ${form.night_brightness ?? 15}%`}
                  min={5}
                  max={50}
                  value={form.night_brightness ?? 15}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_brightness', v)}
                />
                <RangeField
                  label={`夜间挥手亮起 ${form.night_wake_brightness ?? 45}%`}
                  min={20}
                  max={100}
                  value={form.night_wake_brightness ?? 45}
                  accentClass="accent-emerald-400"
                  onChange={(v) => update('night_wake_brightness', v)}
                />
                <RangeField
                  label={`白天亮度 ${form.day_brightness ?? 100}%`}
                  min={30}
                  max={100}
                  value={form.day_brightness ?? 100}
                  onChange={(v) => update('day_brightness', v)}
                />
              </div>
            </section>

            {/* Existing Home Assistant */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-xs uppercase tracking-wider text-sky-300/90 font-semibold">
                Home Assistant（智能家居 / X2D / 群晖 / 华为健康）
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="HA 地址"
                  value={form.ha_url || ''}
                  onChange={(v) => update('ha_url', v)}
                />
                <TextField
                  label="HA 长期访问令牌"
                  type="password"
                  value={form.ha_token || ''}
                  onChange={(v) => update('ha_token', v)}
                />
              </div>
            </section>

            {/* Wallpaper */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-amber-300/90 font-semibold">
                  壁纸引擎（Bing 每日壁纸 / Windows 聚焦）
                </span>
                <button
                  type="button"
                  onClick={onRefreshWallpapers}
                  className="text-xs px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" /> 立即抓新壁纸
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="壁纸来源"
                  value={form.wallpaper_source || 'both'}
                  options={WALLPAPER_SOURCE_OPTIONS}
                  compact={false}
                  onChange={(v) => update('wallpaper_source', v)}
                />
                <NumberField
                  label="自动切换间隔（分钟）"
                  min={1}
                  max={1440}
                  value={form.wallpaper_interval_min ?? 10}
                  compact={false}
                  onChange={(v) => update('wallpaper_interval_min', v)}
                />
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={!!form.auto_collapse_x2d_idle}
                  onChange={(e) => update('auto_collapse_x2d_idle', e.target.checked)}
                  className="rounded accent-sky-400"
                />
                <span className="text-xs text-white/80">
                  拓竹 X2D 空闲未打印时自动折叠为精简状态条
                </span>
              </label>
            </section>

            {/* PVE & Media */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-xs uppercase tracking-wider text-purple-300/90 font-semibold">
                PVE / Kuma / 影音凭据
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="PVE API Token ID"
                  value={form.pve_token_id || ''}
                  onChange={(v) => update('pve_token_id', v)}
                />
                <TextField
                  label="PVE Token Secret"
                  type="password"
                  value={form.pve_token_secret || ''}
                  onChange={(v) => update('pve_token_secret', v)}
                />
                <TextField
                  label="Navidrome 用户名"
                  value={form.navidrome_user || ''}
                  onChange={(v) => update('navidrome_user', v)}
                />
                <TextField
                  label="Navidrome 密码"
                  type="password"
                  value={form.navidrome_pass || ''}
                  onChange={(v) => update('navidrome_pass', v)}
                />
                <TextField
                  label="Emby API Key"
                  type="password"
                  value={form.emby_api_key || ''}
                  onChange={(v) => update('emby_api_key', v)}
                />
                <TextField
                  label="AI 助手链接（可选）"
                  value={form.ai_url || ''}
                  onChange={(v) => update('ai_url', v)}
                />
              </div>
            </section>
          </div>

          <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between">
            <div className="text-xs text-emerald-300 flex items-center gap-1.5">
              {savedTip && (
                <>
                  <CheckCircle2 className="w-4 h-4" /> 已保存并立即生效
                </>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs"
              >
                关闭
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 rounded-full bg-sky-500/85 hover:bg-sky-400 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? '保存中...' : '保存设置'}
              </button>
            </div>
          </div>
        </GlassModal>
      )}
    </AnimatePresence>
  )
}
