import { ui, preferences, TTS_VOICE_OPTIONS, CAMERA_SENSITIVITY_OPTIONS, WALLPAPER_SOURCE_OPTIONS } from '../strings'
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

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  presence,
  onClose,
  onSaved,
  onRefreshWallpapers,
  onNotify,
}) => {
  const [form, setForm] = useState<AppSettings>({})
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [retry, setRetry] = useState(0)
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
    setLoadState('loading')
    setSavedTip(false)
    if (!open) return
    const controller = new AbortController()
    fetch('/api/settings', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AppSettings | null) => {
        if (controller.signal.aborted) return
        if (d) setForm(d)
        setLoadState(d ? 'ready' : 'error')
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState('error')
      })
    return () => controller.abort()
  }, [open, retry])

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSavedTip(false)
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
        onNotify(preferences.invalidSettings)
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
      onNotify(preferences.saveError)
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
        onNotify(preferences.testFailed(label))
        return
      }
      onSaved()
      onNotify(preferences.testStarted(label))
    } catch {
      onNotify(preferences.testUnavailable(label))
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
        body: JSON.stringify({ text: preferences.testSpeech }),
      })
      const d = await r.json().catch(() => ({}))
      onNotify(r.ok && d.ok ? preferences.speechSuccess : preferences.speechFailed(d.reason))
    } catch {
      onNotify(preferences.speechError)
    } finally {
      setTesting(null)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <GlassModal label={preferences.title}
          backdropClassName="z-50 bg-black/55 backdrop-blur-md p-6"
          panelClassName="w-full max-w-2xl max-h-[88vh] rounded-3xl flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h2 className="text-lg font-medium tracking-tight">VisionDeck v3.0 {preferences.title}</h2>
              <p className="text-xs text-white/55 mt-0.5">
                {preferences.description}
              </p>
            </div>
            <button
              type="button"
              aria-label={preferences.closeSettings}
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {loadState !== 'ready' ? (
            <div role="status" className="p-8 text-center text-sm">
              {loadState === 'loading' ? preferences.loading : (
                <>{preferences.readError} <button className="vision-pill rounded-full px-4 py-2" onClick={() => setRetry(n => n + 1)}>{ui.retry}</button></>
              )}
            </div>
          ) : (
          <fieldset disabled={saving} className="min-w-0 p-6 overflow-y-auto space-y-6 text-sm">
            {/* v3 Feature 1: Immersive Media & Whole-Home Alerts / TTS */}
            <section className="space-y-3">
              <div className="text-xs uppercase tracking-wider text-emerald-300/95 font-semibold flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5" /> {preferences.eventSection}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <CheckboxCardField
                  label={preferences.autoImmersive}
                  checked={!!form.auto_immersive_media}
                  accentClass="accent-emerald-400"
                  onChange={(v) => update('auto_immersive_media', v)}
                />
                <CheckboxCardField
                  label={preferences.eventPopups}
                  checked={!!form.event_alerts_enabled}
                  onChange={(v) => update('event_alerts_enabled', v)}
                />
                <CheckboxCardField
                  label={preferences.speaker}
                  checked={!!form.tts_enabled}
                  onChange={(v) => update('tts_enabled', v)}
                />
                <CheckboxCardField
                  label={preferences.silent}
                  checked={!!form.tts_quiet_hours}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('tts_quiet_hours', v)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label={preferences.voice}
                  value={form.tts_voice || 'zh-CN-XiaoxiaoNeural'}
                  options={TTS_VOICE_OPTIONS}
                  onChange={(v) => update('tts_voice', v)}
                />
                <RangeField
                  label={preferences.volume(form.tts_volume ?? 80)}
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
                  <Volume2 className="w-3.5 h-3.5" /> {preferences.voiceTest}
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('x2d_finish', preferences.printerDone)}
                  className="px-3 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  <Bell className="w-3 h-3" /> {preferences.testPrinter}
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('scale_weighin', preferences.weighIn)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  {preferences.testScale}
                </button>
                <button
                  type="button"
                  disabled={!!testing}
                  onClick={() => runTestEvent('emby_new', preferences.newMovie)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 text-[11px] inline-flex items-center gap-1.5 transition"
                >
                  {preferences.testVideo}
                </button>
              </div>
            </section>

            {/* v3 Feature 2: Camera Presence Wake */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-cyan-300/95 font-semibold flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> {preferences.cameraSection}
                </span>
                {presence && (
                  <span className="text-[11px] font-mono text-white/60">
                    {presence.active
                      ? preferences.cameraActivity(presence.motion_score, presence.idle_sec)
                      : presence.available
                        ? preferences.cameraReady
                        : preferences.noCamera}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 items-center">
                <CheckboxCardField
                  label={preferences.wake}
                  checked={!!form.camera_wake_enabled}
                  accentClass="accent-cyan-400"
                  onChange={(v) => update('camera_wake_enabled', v)}
                />
                <SelectField
                  label={preferences.sensitivity}
                  value={form.camera_sensitivity || 'medium'}
                  options={CAMERA_SENSITIVITY_OPTIONS}
                  onChange={(v) => update('camera_sensitivity', v)}
                />
                <NumberField
                  label={preferences.sleepMinutes}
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
                <Eye className="w-3.5 h-3.5" /> {preferences.nightSection}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <CheckboxCardField
                  label={preferences.nightClock}
                  checked={!!form.night_mode_enabled}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_mode_enabled', v)}
                />
                <CheckboxCardField
                  label={preferences.lightsOff}
                  checked={!!form.night_follow_living_light}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_follow_living_light', v)}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <NumberField
                  label={preferences.startHour}
                  min={0}
                  max={23}
                  value={form.night_start_hour ?? 23}
                  onChange={(v) => update('night_start_hour', v)}
                />
                <NumberField
                  label={preferences.endHour}
                  min={0}
                  max={23}
                  value={form.night_end_hour ?? 7}
                  onChange={(v) => update('night_end_hour', v)}
                />
                <NumberField
                  label={preferences.dimMinutes}
                  min={1}
                  max={60}
                  value={form.night_wake_hold_min ?? 2}
                  onChange={(v) => update('night_wake_hold_min', v)}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <RangeField
                  label={preferences.nightBrightness(form.night_brightness ?? 15)}
                  min={5}
                  max={50}
                  value={form.night_brightness ?? 15}
                  accentClass="accent-amber-400"
                  onChange={(v) => update('night_brightness', v)}
                />
                <RangeField
                  label={preferences.wakeBrightness(form.night_wake_brightness ?? 45)}
                  min={20}
                  max={100}
                  value={form.night_wake_brightness ?? 45}
                  accentClass="accent-emerald-400"
                  onChange={(v) => update('night_wake_brightness', v)}
                />
                <RangeField
                  label={preferences.dayBrightness(form.day_brightness ?? 100)}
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
                {preferences.haSection}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label={preferences.haUrl}
                  value={form.ha_url || ''}
                  onChange={(v) => update('ha_url', v)}
                />
                <TextField
                  label={preferences.haToken}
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
                  {preferences.wallpaperSection}
                </span>
                <button
                  type="button"
                  onClick={onRefreshWallpapers}
                  className="text-xs px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" /> {preferences.refreshWallpaper}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label={preferences.wallpaperSource}
                  value={form.wallpaper_source || 'both'}
                  options={WALLPAPER_SOURCE_OPTIONS}
                  compact={false}
                  onChange={(v) => update('wallpaper_source', v)}
                />
                <NumberField
                  label={preferences.interval}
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
                  {preferences.collapsePrinter}
                </span>
              </label>
            </section>

            {/* PVE & Media */}
            <section className="space-y-3 border-t border-white/10 pt-4">
              <div className="text-xs uppercase tracking-wider text-purple-300/90 font-semibold">
                {preferences.credentials}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label={preferences.pveToken}
                  value={form.pve_token_id || ''}
                  onChange={(v) => update('pve_token_id', v)}
                />
                <TextField
                  label={preferences.pveSecret}
                  type="password"
                  value={form.pve_token_secret || ''}
                  onChange={(v) => update('pve_token_secret', v)}
                />
                <TextField
                  label={preferences.musicUser}
                  value={form.navidrome_user || ''}
                  onChange={(v) => update('navidrome_user', v)}
                />
                <TextField
                  label={preferences.musicPassword}
                  type="password"
                  value={form.navidrome_pass || ''}
                  onChange={(v) => update('navidrome_pass', v)}
                />
                <TextField
                  label={preferences.embyKey}
                  type="password"
                  value={form.emby_api_key || ''}
                  onChange={(v) => update('emby_api_key', v)}
                />
                <TextField
                  label={preferences.aiLink}
                  value={form.ai_url || ''}
                  onChange={(v) => update('ai_url', v)}
                />
              </div>
            </section>
          </fieldset>
          )}

          <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between">
            <div className="text-xs text-emerald-300 flex items-center gap-1.5">
              {savedTip && (
                <>
                  <CheckCircle2 className="w-4 h-4" /> {preferences.saved}
                </>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs"
              >
                {ui.close}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || loadState !== 'ready'}
                className="disabled:opacity-50 px-5 py-2 rounded-full bg-sky-500/85 hover:bg-sky-400 text-xs font-medium flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? preferences.saving : preferences.save}
              </button>
            </div>
          </div>
        </GlassModal>
      )}
    </AnimatePresence>
  )
}
