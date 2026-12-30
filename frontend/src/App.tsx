import { ui } from './strings'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { DockTab, EmbeddedAppTarget } from './types'
import { buildEmbeddedAppTarget } from './utils/format'
import { useClock } from './hooks/useClock'
import { useWallpapers } from './hooks/useWallpapers'
import { useDashboard } from './hooks/useDashboard'
import { useCrossfadeWallpaper } from './hooks/useCrossfadeWallpaper'
import { useImmersiveMedia } from './hooks/useImmersiveMedia'
import { useNightPresence } from './hooks/useNightPresence'
import { useEventAlerts } from './hooks/useEventAlerts'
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
import { ImmersiveMediaView } from './components/overlays/ImmersiveMediaView'
import { EventAlertBanner } from './components/overlays/EventAlertBanner'
import { NightClockView } from './components/overlays/NightClockView'

export default function App() {
  const { timeStr, dateStr } = useClock()
  const [activeTab, setActiveTab] = useState<DockTab>('overview')
  const [embeddedApp, setEmbeddedApp] = useState<EmbeddedAppTarget | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const showToast = useCallback((msg: string) => {
    toast(msg, {
      icon: <Sparkles className="w-3.5 h-3.5 text-sky-300" />,
      duration: 2600,
    })
  }, [])

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const blockedByModal = settingsOpen || !!embeddedApp

  const { data, lastUpdate, refreshFailed, busyId, camTick, elapsedOffsetSec, refresh, toggleControl, toggleX2DLight } =
    useDashboard(showToast, openSettings)

  const wallpapers = useWallpapers(data?.prefs?.wallpaper_interval_min || 10, showToast)
  const { activeBgUrl, prevBgUrl, bgFading, shade } = useCrossfadeWallpaper(wallpapers.current?.url || null)

  const { mediaPlaying, enterImmersive, exitImmersive } = useImmersiveMedia({
    data,
    activeTab,
    blockedByModal,
    setActiveTab,
  })

  const { showNightClock, toggleNightMode, exitNightClock } = useNightPresence({
    data,
    activeTab,
    blockedByModal,
    refresh,
    onNotify: showToast,
  })

  const { visibleEvents, dismissEvent, handleEventAction } = useEventAlerts({
    data,
    setActiveTab,
    setEmbeddedApp,
  })

  // Global Escape shortcut cleanly dismisses active overlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (embeddedApp) setEmbeddedApp(null)
      else if (settingsOpen) setSettingsOpen(false)
      else if (activeTab === 'immersive') exitImmersive()
      else if (activeTab !== 'overview') setActiveTab('overview')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [embeddedApp, settingsOpen, activeTab, exitImmersive])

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
      setEmbeddedApp(buildEmbeddedAppTarget('romm', data?.links))
      return
    }
    if (tab === 'immersive') {
      enterImmersive()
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
    <MotionConfig reducedMotion="user">
      <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans text-white">
        {/* Dual-Layer Crossfade Wallpaper Stage */}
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
            style={{ backgroundImage: `url(${activeBgUrl})` }}
          />
        )}
        <div className="absolute inset-0 wallpaper-shade pointer-events-none" style={{ opacity: shade }} />

        <Toaster
          position="top-center"
          theme="dark"
          visibleToasts={3}
          toastOptions={{ className: 'vision-sonner-toast' }}
        />

        <EventAlertBanner
          events={visibleEvents}
          camTick={camTick}
          onAction={handleEventAction}
          onDismiss={dismissEvent}
        />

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
                    onEnterImmersive={enterImmersive}
                  />
                </div>
              </div>

              <div className="w-[34%] max-w-[480px] min-w-[340px] flex flex-col justify-end gap-2.5 xl:gap-3.5 pb-0.5">
                <div className="flex justify-end text-xs tabular-nums">
                  {refreshFailed ? (
                    <button type="button" onClick={refresh}
                      className="rounded-full bg-amber-950/90 px-4 py-2 text-amber-100">
                      {lastUpdate ? ui.interrupted(lastUpdate.toLocaleTimeString()) : ui.connectionFailed} · {ui.retry}
                    </button>
                  ) : (
                    <span className="rounded-full bg-slate-950/60 px-3 py-1">
                      {lastUpdate ? ui.updated(lastUpdate.toLocaleTimeString()) : ui.connecting}
                    </span>
                  )}
                </div>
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
              mediaPlaying={mediaPlaying}
              presenceActive={!!data?.host?.presence?.active}
              nightModeActive={!!data?.night_mode?.active}
              currentWallpaper={wallpapers.current}
              onSelectTab={handleSelectTab}
              onOpenApp={setEmbeddedApp}
              onNextWallpaper={wallpapers.next}
              onToggleNightMode={toggleNightMode}
              onSleepScreen={handleSleepScreen}
              onOpenSettings={openSettings}
            />
          </div>
        )}

        <AnimatePresence>
          {activeTab === 'immersive' && mediaPlaying && (
            <ImmersiveMediaView
              key="immersive-media"
              timeStr={timeStr}
              data={data}
              elapsedOffsetSec={elapsedOffsetSec}
              onOpenApp={setEmbeddedApp}
              onExit={exitImmersive}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showNightClock && (
            <NightClockView
              key="night-clock"
              timeStr={timeStr}
              dateStr={dateStr}
              data={data}
              onExit={exitNightClock}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTab === 'x2d' && (
            <X2DModal
              key="x2d-modal"
              haConnected={!!data?.ha?.connected}
              x2d={data?.ha?.x2d}
              amsList={amsList}
              camTick={camTick}
              onToggleLight={toggleX2DLight}
              onClose={() => setActiveTab('overview')}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeTab === 'spoolman' && (
            <SpoolmanModal
              key="spoolman-modal"
              data={data}
              onOpenFull={setEmbeddedApp}
              onClose={() => setActiveTab('overview')}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {embeddedApp && (
            <EmbeddedAppModal
              key={embeddedApp.title}
              target={embeddedApp}
              onClose={() => setEmbeddedApp(null)}
            />
          )}
        </AnimatePresence>

        <SettingsModal
          open={settingsOpen}
          presence={data?.host?.presence}
          onClose={() => setSettingsOpen(false)}
          onSaved={refresh}
          onRefreshWallpapers={wallpapers.refresh}
          onNotify={showToast}
        />
      </div>
    </MotionConfig>
  )
}
