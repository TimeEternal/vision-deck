import React from 'react'
import {
  Box,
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
  currentWallpaper: WallpaperItem | null
  onSelectTab: (tab: DockTab) => void
  onOpenApp: (target: EmbeddedAppTarget) => void
  onNextWallpaper: () => void
  onSleepScreen: () => void
  onOpenSettings: () => void
}

const DOCK_ITEMS: { id: DockTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: '总览', icon: LayoutGrid },
  { id: 'x2d', label: 'X2D 监控', icon: Video },
  { id: 'spoolman', label: '耗材库', icon: Box },
  { id: 'romm', label: '复古游戏', icon: Gamepad2 },
  { id: 'wallpaper', label: '纯净壁纸', icon: ImageIcon },
]

export const DockBar: React.FC<DockBarProps> = ({
  activeTab,
  aiUrl,
  currentWallpaper,
  onSelectTab,
  onOpenApp,
  onNextWallpaper,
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
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 transition-all ${
                isAct
                  ? 'bg-white/22 text-white font-medium shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          )
        })}

        {aiUrl && (
          <button
            type="button"
            onClick={() => onOpenApp({ title: 'AI 助手', url: aiUrl })}
            className="px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>AI</span>
          </button>
        )}

        <div className="w-px h-4 bg-white/15 mx-1" />

        <button
          onClick={onNextWallpaper}
          title="切换下一张 Bing/聚焦壁纸"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onSleepScreen}
          title="立即熄屏（动鼠标或按任意键唤醒）"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <Moon className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenSettings}
          title="设置"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/12 transition"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>

      {currentWallpaper && (
        <div className="absolute right-0 bottom-1 text-[11px] text-white/55 tracking-wide hidden md:block">
          {currentWallpaper.source} · {currentWallpaper.location}
        </div>
      )}
    </div>
  )
}
