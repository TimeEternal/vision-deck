import React, { useEffect, useState } from 'react'
import { X, Save, RefreshCw, CheckCircle2 } from 'lucide-react'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
  onSaved: () => void
  onRefreshWallpapers: () => void
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onSaved,
  onRefreshWallpapers,
}) => {
  const [form, setForm] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [savedTip, setSavedTip] = useState(false)

  useEffect(() => {
    if (!open) return
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => setForm(d))
      .catch(() => {})
  }, [open])

  if (!open) return null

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-6">
      <div className="vision-glass w-full max-w-2xl max-h-[86vh] rounded-3xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-medium tracking-tight">VisionDeck 连接与偏好设置</h2>
            <p className="text-xs text-white/55 mt-0.5">
              填入 Home Assistant 长期访问令牌后，智能家居、拓竹 X2D、群晖硬盘温度和华为健康将实时接管
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Home Assistant */}
          <section className="space-y-3">
            <div className="text-xs uppercase tracking-wider text-sky-300/90 font-semibold">
              Home Assistant（核心：智能家居 / X2D / 群晖 / 华为健康）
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
                <span className="text-xs text-white/60">HA 长期访问令牌 (Long-Lived Token)</span>
                <input
                  type="password"
                  placeholder="在 HA 个人资料 → 安全 → 长期访问令牌生成"
                  value={form.ha_token || ''}
                  onChange={(e) => update('ha_token', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
            </div>
          </section>

          {/* Wallpaper */}
          <section className="space-y-3">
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
                  value={form.wallpaper_interval_min ?? 30}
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
                拓竹 X2D 空闲未打印时自动折叠为精简状态条（把更多画面让给风景壁纸）
              </span>
            </label>
          </section>

          {/* PVE & Uptime Kuma */}
          <section className="space-y-3">
            <div className="text-xs uppercase tracking-wider text-emerald-300/90 font-semibold">
              PVE 宿主机 & Uptime Kuma（可选增强）
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-white/60">PVE API Token ID（如 root@pam!vision）</span>
                <input
                  value={form.pve_token_id || ''}
                  onChange={(e) => update('pve_token_id', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">PVE Token Secret</span>
                <input
                  type="password"
                  value={form.pve_token_secret || ''}
                  onChange={(e) => update('pve_token_secret', e.target.value)}
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">Uptime Kuma 状态页 Slug（如 default）</span>
                <input
                  value={form.kuma_slug || ''}
                  onChange={(e) => update('kuma_slug', e.target.value)}
                  placeholder="在 Kuma 创建状态页后填入，留空自动读挂载 DB"
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="block">
                <span className="text-xs text-white/60">本地 AI (Basalt / new-api) 链接</span>
                <input
                  value={form.ai_url || ''}
                  onChange={(e) => update('ai_url', e.target.value)}
                  placeholder="如 http://192.168.1.xx:3000"
                  className="mt-1 w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-white outline-none focus:border-sky-400"
                />
              </label>
            </div>
          </section>

          {/* Media */}
          <section className="space-y-3">
            <div className="text-xs uppercase tracking-wider text-purple-300/90 font-semibold">
              Navidrome & Emby 正在播放（可选）
            </div>
            <div className="grid grid-cols-3 gap-3">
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
              取消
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
      </div>
    </div>
  )
}
