import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { DockTab, EmbeddedAppTarget } from './types'
import { useClock } from './hooks/useClock'
import { useWallpapers } from './hooks/useWallpapers'
import { useDashboard } from './hooks/useDashboard'
import { HeroClock } from './components/HeroClock'
import { SmartHomeCard } from './components/SmartHomeCard'
import { MediaDownloadsCard } from './components/MediaDownloadsCard'
import { PrinterX2DCard } from './components/PrinterX2DCard'
import { InfrastructureCard } from './components/InfrastructureCard'
import { SynologyCard } from './components/SynologyCard'
import { DockBar } from './components/DockBar'
import { SettingsModal } from './components/SettingsModal'
import { X2DModal } from './components/overlays/X2DModal'
import { SpoolmanModal } from './components/overlays/SpoolmanModal'
import { EmbeddedAppModal } from './components/overlays/EmbeddedAppModal'
import { WallpaperCinemaView } from './components/overlays/WallpaperCinemaView'

export default function App() {
  const { timeStr, dateStr } = useClock()
  const [activeTab, setActiveTab] = useState<DockTab>('overview')
  const [embeddedApp, setEmbeddedApp] = useState<EmbeddedAppTarget | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }, [])

  const openSettings = useCallback(() => setSettingsOpen(true), [])

  const { data, busyId, camTick, elapsedOffsetSec, refresh, toggleControl, toggleX2DLight } =
    useDashboard(showToast, openSettings)

  const wallpapers = useWallpapers(data?.prefs?.wallpaper_interval_min || 10, showToast)

  // True dual-layer crossfade wallpaper state (preloads incoming image before fading)
  const [activeBgUrl, setActiveBgUrl] = useState<string | null>(null)
  const [prevBgUrl, setPrevBgUrl] = useState<string | null>(null)
  const [bgFading, setBgFading] = useState(false)

  useEffect(() => {
    const nextUrl = wallpapers.current?.url || null
    if (!nextUrl || nextUrl === activeBgUrl) return
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      setPrevBgUrl(activeBgUrl)
      setActiveBgUrl(nextUrl)
      setBgFading(true)
      const t = setTimeout(() => {
        if (!cancelled) {
          setBgFading(false)
          setPrevBgUrl(null)
        }
      }, 1300)
      return () => clearTimeout(t)
    }
    img.onerror = () => {
      if (!cancelled) setActiveBgUrl(nextUrl)
    }
    img.src = nextUrl
    return () => {
      cancelled = true
    }
  }, [wallpapers.current?.url, activeBgUrl])

  // Global Escape handler: cleanly closes overlays and restores overview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (embeddedApp) setEmbeddedApp(null)
      else if (settingsOpen) setSettingsOpen(false)
      else if (activeTab !== 'overview') setActiveTab('overview')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [embeddedApp, settingsOpen, activeTab])

  // Prefer live AMS 2 Pro trays when X2D is online; fallback to Spoolman inventory when powered off
  const amsList = useMemo(() => {
    const x2d = data?.ha?.x2d
    if (x2d?.online && x2d?.ams?.length) return x2d.ams
    if (data?.spoolman?.connected && data.spoolman.spools?.length) {
      return data.spoolman.spools.slice(0, 8).map((s, idx) => ({
        slot: `S${idx + 1}`,
        name: s.name,
        type: s.material,
        color: s.color,
        remain: s.initial_g > 0 ? Math.round((s.remaining_g / s.initial_g) * 100) : null,
        empty: false,
      }))
    }
    return []
  }, [data?.ha?.x2d, data?.spoolman])

  const handleSelectTab = (tab: DockTab) => {
    if (tab === 'romm') {
      setEmbeddedApp({
        title: 'RomM 复古游戏库',
        url: data?.links?.romm || 'http://192.168.1.100:8012',
      })
      return
    }
    setActiveTab(tab)
  }

  const handleSleepScreen = async () => {
    try {
      await fetch('/api/host/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'off' }),
      })
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans text-white">
      {/* Full-bleed Dual-Layer Crossfade Wallpaper Stage */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-[1.01]"
        style={{
          backgroundImage: prevBgUrl
            ? `url(${prevBgUrl})`
            : 'radial-gradient(circle at 30% 20%, #1e3a5f 0%, #0b1324 55%, #050811 100%)',
        }}
      />
      {activeBgUrl && (
        <div
          key={activeBgUrl}
          className={`absolute inset-0 bg-cover bg-center wallpaper-layer ${
            bgFading ? 'animate-[fadeInBg_1.25s_cubic-bezier(0.22,1,0.36,1)_forwards]' : 'opacity-100 scale-[1.01]'
          }`}
          style={{
            backgroundImage: `url(${activeBgUrl})`,
          }}
        />
      )}
      {/* Whisper-light edge scrim only for text readability, keeping wallpaper bright & glass ultra-clear */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/14 via-transparent to-black/22 pointer-events-none" />

      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 vision-dock px-4 py-2 rounded-full text-xs text-white/95 flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-sky-300" />
          {toast}
        </div>
      )}

      {activeTab === 'wallpaper' ? (
        <WallpaperCinemaView
          timeStr={timeStr}
          dateStr={dateStr}
          data={data}
          currentWallpaper={wallpapers.current}
          onNextWallpaper={wallpapers.next}
          onExit={() => setActiveTab('overview')}
        />
      ) : (
        <div className="relative z-10 w-full h-full flex flex-col justify-between px-5 xl:px-7 pt-4 xl:pt-6 pb-3 xl:pb-4">
          <div className="flex-1 flex justify-between gap-4 xl:gap-6 min-h-0">
            {/* Left Scenic Hero + Bottom Smart Home & Media Row */}
            <div className="flex-1 flex flex-col justify-between min-w-0 pr-1">
              <HeroClock
                timeStr={timeStr}
                dateStr={dateStr}
                data={data}
                onOpenSettings={openSettings}
              />

              <div className="grid grid-cols-12 gap-3 xl:gap-4 items-end pb-0.5">
                <SmartHomeCard
                  connected={!!data?.ha?.connected}
                  controls={data?.ha?.controls}
                  busyId={busyId}
                  onToggle={toggleControl}
                />
                <MediaDownloadsCard
                  data={data}
                  elapsedOffsetSec={elapsedOffsetSec}
                  onOpenApp={setEmbeddedApp}
                />
              </div>
            </div>

            {/* Right Column: Compact X2D + PVE/Network + Synology SA6400 */}
            <div className="w-[33%] max-w-[440px] min-w-[330px] flex flex-col justify-end gap-2.5 xl:gap-3.5 pb-0.5">
              <PrinterX2DCard
                data={data}
                amsList={amsList}
                camTick={camTick}
                onExpand={() => setActiveTab('x2d')}
              />
              <InfrastructureCard data={data} />
              <SynologyCard data={data} />
            </div>
          </div>

          <DockBar
            activeTab={activeTab}
            aiUrl={data?.links?.ai}
            currentWallpaper={wallpapers.current}
            onSelectTab={handleSelectTab}
            onOpenApp={setEmbeddedApp}
            onNextWallpaper={wallpapers.next}
            onSleepScreen={handleSleepScreen}
            onOpenSettings={openSettings}
          />
        </div>
      )}

      {activeTab === 'x2d' && (
        <X2DModal
          haConnected={!!data?.ha?.connected}
          x2d={data?.ha?.x2d}
          amsList={amsList}
          camTick={camTick}
          onToggleLight={toggleX2DLight}
          onClose={() => setActiveTab('overview')}
        />
      )}

      {activeTab === 'spoolman' && (
        <SpoolmanModal
          data={data}
          onOpenFull={setEmbeddedApp}
          onClose={() => setActiveTab('overview')}
        />
      )}

      {embeddedApp && (
        <EmbeddedAppModal target={embeddedApp} onClose={() => setEmbeddedApp(null)} />
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={refresh}
        onRefreshWallpapers={wallpapers.refresh}
      />
    </div>
  )
}
