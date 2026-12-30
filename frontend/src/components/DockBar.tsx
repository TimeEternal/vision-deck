import { ui } from '../strings'
import React from 'react'
import { motion } from 'framer-motion'
import {
  Box,
  Camera,
  Disc3,
  Eye,
  Gamepad2,
  Image as ImageIcon,
  LayoutGrid,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Video,
} from 'lucide-react'
import { DockTab, EmbeddedAppTarget, WallpaperItem } from '../types'

interface DockBarProps {
  activeTab: DockTab
  aiUrl?: string
  mediaPlaying?: boolean
  presenceActive?: boolean
  nightModeActive?: boolean
  currentWallpaper: WallpaperItem | null
  onSelectTab: (tab: DockTab) => void
  onOpenApp: (target: EmbeddedAppTarget) => void
  onNextWallpaper: () => void
  onToggleNightMode: () => void
  onSleepScreen: () => void
  onOpenSettings: () => void
}

const DOCK_ITEMS: { id: DockTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: ui.overview, icon: LayoutGrid },
  { id: 'x2d', label: ui.printerTab, icon: Video },
  { id: 'spoolman', label: ui.spools, icon: Box },
  { id: 'romm', label: ui.games, icon: Gamepad2 },
  { id: 'wallpaper', label: ui.wallpaper, icon: ImageIcon },
]

export const DockBar: React.FC<DockBarProps> = ({
  activeTab,
  aiUrl,
  mediaPlaying,
  presenceActive,
  nightModeActive,
  currentWallpaper,
  onSelectTab,
  onOpenApp,
  onNextWallpaper,
  onToggleNightMode,
  onSleepScreen,
  onOpenSettings,
}) => {
  return (
    <div className="relative flex items-center justify-center pt-2">
      <div className="vision-dock rounded-full px-2 py-1.5 flex items-center gap-1">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon
          const isAct = activeTab === item.id
          return (
            <motion.button
              type="button"
              key={item.id}
              whileTap={{ scale: 0.94 }}
              onClick={() => onSelectTab(item.id)}
              className={`relative px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 transition-colors ${
                isAct ? 'text-white font-medium' : 'text-white/70 hover:text-white'
              }`}
            >
              {isAct && (
                <motion.span
                  layoutId="vision-dock-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
                  className="absolute inset-0 rounded-full bg-white/22 shadow-sm border border-white/20"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </span>
            </motion.button>
          )
        })}

        {mediaPlaying && (
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => onSelectTab('immersive')}
            className="px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 bg-emerald-400/20 text-emerald-200 hover:bg-emerald-400/30 transition"
          >
            <Disc3 className="w-3.5 h-3.5 animate-spin" />
            <span>{ui.immersivePlayback}</span>
          </motion.button>
        )}

        {aiUrl && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onOpenApp({ title: ui.assistant, url: aiUrl })}
            className="px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>AI</span>
          </motion.button>
        )}

        <div className="w-px h-4 bg-white/15 mx-1" />

        {presenceActive && (
          <div
            title={ui.presence}
            className="px-2 py-1 rounded-full bg-emerald-400/15 text-emerald-300 flex items-center gap-1 text-[10px]"
          >
            <Camera className="w-3 h-3" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.88, rotate: 90 }}
          onClick={onNextWallpaper}
          title={ui.nextWallpaper}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onToggleNightMode}
          title={ui.nightMode}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
            nightModeActive
              ? 'bg-amber-400/25 text-amber-200'
              : 'text-white/70 hover:text-white hover:bg-white/12'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onSleepScreen}
          title={ui.sleep}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <Moon className="w-3.5 h-3.5" />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onOpenSettings}
          title={ui.settings}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <Settings className="w-3.5 h-3.5" />
        </motion.button>
      </div>

      {currentWallpaper && (
        <div className="absolute right-0 bottom-1 max-w-[16vw] truncate text-xs text-white/85 tracking-wide hidden xl:block">
          {currentWallpaper.source} · {currentWallpaper.location}
        </div>
      )}
    </div>
  )
}
