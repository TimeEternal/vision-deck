import { ui } from '../../strings'
import React from 'react'
import { Sparkles, X } from 'lucide-react'
import { EmbeddedAppTarget } from '../../types'
import { GlassModal } from '../common/GlassModal'

interface EmbeddedAppModalProps {
  target: EmbeddedAppTarget
  onClose: () => void
}

export const EmbeddedAppModal: React.FC<EmbeddedAppModalProps> = ({ target, onClose }) => {
  return (
    <GlassModal label={target.title}
      backdropClassName="z-40 bg-black/60 backdrop-blur-lg p-5"
      panelClassName="w-full h-full max-w-6xl max-h-[88vh] rounded-[26px] overflow-hidden flex flex-col"
    >
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="w-4 h-4 text-sky-300" />
          <span>{target.title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-full bg-white/18 hover:bg-white/28 text-xs font-medium flex items-center gap-1.5 transition"
        >
          <X className="w-3.5 h-3.5" /> {ui.returnHome}
        </button>
      </div>
      <iframe
        src={target.url}
        title={target.title}
        className="w-full flex-1 border-0 bg-slate-950"
      />
    </GlassModal>
  )
}
