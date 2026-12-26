import React, { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Bell, Camera, CheckCircle2, Eye, Film, RefreshCw, Save, Volume2, X } from 'lucide-react'
import { PresenceStatus } from '../types'
import { GlassModal } from './common/GlassModal'

interface SettingsModalProps {
  open: boolean
  presence?: PresenceStatus
  onClose: () => void
  onSaved: () => void
  onRefreshWallpapers: () => void
  onNotify: (msg: string) => void
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  presence,
  onClose,
  onSaved,
  onRefreshWallpapers,
  onNotify,
}) => {
  const [form, setForm] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [savedTip, setSavedTip] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => setForm(d))
      .catch(() => {})
  }, [open])

  const update = (k: string, v: any) => setForm((prev) => ({ ...prev, [k]: v }))

  const handleSave = async () => {
    setSaving(true)
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      setSavedTip(true)
      onSaved()
      setTimeout(() => setSavedTip(false), 1800)
    } finally {
      setSaving(false)
    }
  }

  const runTestEvent = async (kind: string, label: string) => {
    setTesting(kind)
    try {
      await fetch('/api/events/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, speak: !!form.tts_enabled }),
      })
      onSaved()
      onNotify(`已触发「${label}」测试`)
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
      onNotify(d.ok ? '扬声器语音播报成功' : `播报失败：${d.reason || '未知错误'}`)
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
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.auto_immersive_media}
                  onChange={(e) => update('auto_immersive_media', e.target.checked)}
                  className="rounded accent-emerald-400"
                />
                <span className="text-xs text-white/85">Emby / Navidrome 开播自动切沉浸屏</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.event_alerts_enabled}
                  onChange={(e) => update('event_alerts_enabled', e.target.checked)}
                  className="rounded accent-sky-400"
                />
                <span className="text-xs text-white/85">全屋事件灵动弹窗（X2D / 体脂秤 / 新片）</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.tts_enabled}
                  onChange={(e) => update('tts_enabled', e.target.checked)}
                  className="rounded accent-sky-400"
                />
                <span className="text-xs text-white/85">启用 E545 内置扬声器语音播报</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.tts_quiet_hours}
                  onChange={(e) => update('tts_quiet_hours', e.target.checked)}
                  className="rounded accent-amber-400"
                />
                <span className="text-xs text-white/85">夜间护眼时段自动静音不打扰</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">播报音色（Edge Neural）</span>
                <select
                  value={form.tts_voice || 'zh-CN-XiaoxiaoNeural'}
                  onChange={(e) => update('tts_voice', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                >
                  <option value="zh-CN-XiaoxiaoNeural">晓晓 · 温暖女声（推荐）</option>
                  <option value="zh-CN-XiaoyiNeural">晓伊 · 清甜女声</option>
                  <option value="zh-CN-YunxiNeural">云希 · 阳光男声</option>
                  <option value="zh-CN-YunjianNeural">云健 · 沉稳播音男声</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-white/60">扬声器音量：{form.tts_volume ?? 80}%</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={form.tts_volume ?? 80}
                  onChange={(e) => update('tts_volume', Number(e.target.value))}
                  className="mt-2.5 w-full accent-sky-400"
                />
              </label>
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
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.camera_wake_enabled}
                  onChange={(e) => update('camera_wake_enabled', e.target.checked)}
                  className="rounded accent-cyan-400"
                />
                <span className="text-xs text-white/85">启用感应唤醒</span>
              </label>
              <label className="block">
                <span className="text-xs text-white/60">运动灵敏度</span>
                <select
                  value={form.camera_sensitivity || 'medium'}
                  onChange={(e) => update('camera_sensitivity', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                >
                  <option value="high">高灵敏（轻微动作即亮）</option>
                  <option value="medium">标准（推荐）</option>
                  <option value="low">低灵敏（防光影误触）</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-white/60">无人自动息屏（分钟）</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={form.camera_idle_sleep_min ?? 15}
                  onChange={(e) => update('camera_idle_sleep_min', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                />
              </label>
            </div>
          </section>

          {/* v3 Feature 3: Eye-Care Night Mode */}
          <section className="space-y-3 border-t border-white/10 pt-4">
            <div className="text-xs uppercase tracking-wider text-amber-300/95 font-semibold flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" /> 夜间护眼自动模式（自动暗屏 + 硬件降亮度）
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.night_mode_enabled}
                  onChange={(e) => update('night_mode_enabled', e.target.checked)}
                  className="rounded accent-amber-400"
                />
                <span className="text-xs text-white/85">启用夜间自动护眼时钟</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer bg-white/5 rounded-xl px-3 py-2.5 border border-white/10">
                <input
                  type="checkbox"
                  checked={!!form.night_follow_living_light}
                  onChange={(e) => update('night_follow_living_light', e.target.checked)}
                  className="rounded accent-amber-400"
                />
                <span className="text-xs text-white/85">21 点后客厅关灯也自动进入护眼</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">开始小时</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={form.night_start_hour ?? 23}
                  onChange={(e) => update('night_start_hour', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">结束小时</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={form.night_end_hour ?? 7}
                  onChange={(e) => update('night_end_hour', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">人走回暗时长（分钟）</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={form.night_wake_hold_min ?? 2}
                  onChange={(e) => update('night_wake_hold_min', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white text-xs outline-none"
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">夜间时钟亮度 {form.night_brightness ?? 15}%</span>
                <input
                  type="range"
                  min={5}
                  max={50}
                  value={form.night_brightness ?? 15}
                  onChange={(e) => update('night_brightness', Number(e.target.value))}
                  className="mt-2.5 w-full accent-amber-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">夜间挥手亮起 {form.night_wake_brightness ?? 45}%</span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={form.night_wake_brightness ?? 45}
                  onChange={(e) => update('night_wake_brightness', Number(e.target.value))}
                  className="mt-2.5 w-full accent-emerald-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">白天亮度 {form.day_brightness ?? 100}%</span>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={form.day_brightness ?? 100}
                  onChange={(e) => update('day_brightness', Number(e.target.value))}
                  className="mt-2.5 w-full accent-sky-400"
                />
              </label>
            </div>
          </section>

          {/* Existing Home Assistant */}
          <section className="space-y-3 border-t border-white/10 pt-4">
            <div className="text-xs uppercase tracking-wider text-sky-300/90 font-semibold">
              Home Assistant（智能家居 / X2D / 群晖 / 华为健康）
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">HA 地址</span>
                <input
                  value={form.ha_url || ''}
                  onChange={(e) => update('ha_url', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">HA 长期访问令牌</span>
                <input
                  type="password"
                  value={form.ha_token || ''}
                  onChange={(e) => update('ha_token', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
            </div>
          </section>

          {/* Wallpaper */}
          <section className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-amber-300/90 font-semibold">
                壁纸引擎（Bing 每日壁纸 / Windows 聚焦）
              </span>
              <button
                onClick={onRefreshWallpapers}
                className="text-xs px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" /> 立即抓新壁纸
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">壁纸来源</span>
                <select
                  value={form.wallpaper_source || 'both'}
                  onChange={(e) => update('wallpaper_source', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                >
                  <option value="both">Bing 每日壁纸 + Windows 聚焦（推荐）</option>
                  <option value="bing">仅 Bing 每日壁纸</option>
                  <option value="spotlight">仅 Windows 聚焦</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-white/60">自动切换间隔（分钟）</span>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={form.wallpaper_interval_min ?? 10}
                  onChange={(e) => update('wallpaper_interval_min', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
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
              <label className="block">
                <span className="text-xs text-white/60">PVE API Token ID</span>
                <input
                  value={form.pve_token_id || ''}
                  onChange={(e) => update('pve_token_id', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">PVE Token Secret</span>
                <input
                  type="password"
                  value={form.pve_token_secret || ''}
                  onChange={(e) => update('pve_token_secret', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">Navidrome 用户名</span>
                <input
                  value={form.navidrome_user || ''}
                  onChange={(e) => update('navidrome_user', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">Navidrome 密码</span>
                <input
                  type="password"
                  value={form.navidrome_pass || ''}
                  onChange={(e) => update('navidrome_pass', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">Emby API Key</span>
                <input
                  type="password"
                  value={form.emby_api_key || ''}
                  onChange={(e) => update('emby_api_key', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">AI 助手链接（可选）</span>
                <input
                  value={form.ai_url || ''}
                  onChange={(e) => update('ai_url', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none"
                />
              </label>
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
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs"
            >
              关闭
            </button>
            <button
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
