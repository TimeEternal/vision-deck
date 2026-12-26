import React from 'react'
import { motion } from 'framer-motion'

interface GlassModalProps {
  children: React.ReactNode
  backdropClassName?: string
  panelClassName?: string
}

/**
 * Reusable VisionOS animated modal container providing uniform spring physics
 * and backdrop blur across all dashboard modals.
 */
export const GlassModal: React.FC<GlassModalProps> = ({
  children,
  backdropClassName = 'z-30 bg-black/55 backdrop-blur-lg p-8',
  panelClassName = 'w-full max-w-5xl rounded-[28px] p-6',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={`fixed inset-0 flex items-center justify-center ${backdropClassName}`}
    >
      <motion.div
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
