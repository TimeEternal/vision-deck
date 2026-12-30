import React, { useLayoutEffect, useRef } from 'react'
import { motion } from 'framer-motion'

interface GlassModalProps {
  label: string
  children: React.ReactNode
  backdropClassName?: string
  panelClassName?: string
}

/**
 * Reusable VisionOS animated modal container providing uniform spring physics
 * and backdrop blur across all dashboard modals.
 */
export const GlassModal: React.FC<GlassModalProps> = ({
  label,
  children,
  backdropClassName = 'z-30 bg-black/55 backdrop-blur-lg p-8',
  panelClassName = 'w-full max-w-5xl rounded-[28px] p-6',
}) => {
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const trigger = document.activeElement
    const container = panel.current!
    container.focus({ preventScroll: true })
    return () => {
      if (!(trigger instanceof HTMLElement)) return
      // Restore after React has removed the dialog and finished its own focus handling.
      queueMicrotask(() => {
        if (trigger.isConnected && document.activeElement === document.body) {
          trigger.focus({ preventScroll: true })
        }
      })
    }
  }, [])

  // A loading state may replace the currently focused retry button.
  useLayoutEffect(() => {
    if (document.activeElement === document.body) panel.current?.focus({ preventScroll: true })
  })

  function containFocus(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button, input, select, textarea, a[href], iframe, [tabindex]'
    )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
    const first = elements[0]
    const last = elements[elements.length - 1]
    if (!first || event.target === event.currentTarget || event.target === (event.shiftKey ? first : last)) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      next?.focus()
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={`fixed inset-0 flex items-center justify-center ${backdropClassName}`}
    >
      <motion.div
        ref={panel}
        role="dialog"
        aria-label={label}
        aria-modal="true"
        tabIndex={-1}
        onKeyDown={containFocus}
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className={`vision-glass ${panelClassName}`}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
