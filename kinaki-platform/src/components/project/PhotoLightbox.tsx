'use client'

import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'

interface PhotoLightboxProps {
  images: string[]
  initialIndex: number
  onClose: () => void
}

export function PhotoLightbox({ images, initialIndex, onClose }: PhotoLightboxProps) {
  const [current, setCurrent] = useState(initialIndex)
  const [direction, setDirection] = useState(0) // 1 = forward, -1 = back

  const navigate = useCallback((dir: number) => {
    setDirection(dir)
    setCurrent(i => (i + dir + images.length) % images.length)
  }, [images.length])

  // Keyboard navigation + body scroll lock
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') navigate(1)
      if (e.key === 'ArrowLeft') navigate(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose, navigate])

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? '55%' : '-55%',
      opacity: 0,
      scale: 0.94,
    }),
    center: { x: 0, opacity: 1, scale: 1 },
    exit: (dir: number) => ({
      x: dir > 0 ? '-55%' : '55%',
      opacity: 0,
      scale: 0.94,
    }),
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[9999] bg-stone-950/97 flex flex-col select-none lightbox-backdrop"
      onClick={onClose}
    >
      {/* Top bar */}
      <div
        className="flex justify-between items-center px-8 py-5 shrink-0"
        onClick={e => e.stopPropagation()}
      >
        <span className="text-white/25 text-[10px] uppercase tracking-[0.4em] font-light">
          {String(current + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
        </span>
        <button
          onClick={onClose}
          className="text-white/30 hover:text-white/80 transition-colors duration-200 p-2"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Main image area */}
      <div
        className="flex-1 relative overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <AnimatePresence custom={direction} mode="popLayout">
          <motion.div
            key={current}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="absolute inset-0 flex items-center justify-center px-16 py-4"
          >
            <div className="relative w-full h-full">
              <Image
                src={images[current]}
                alt={`Image ${current + 1} of ${images.length}`}
                fill
                className="object-contain"
                sizes="100vw"
                priority
                quality={90}
              />
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Prev / Next */}
        {images.length > 1 && (
          <>
            <button
              onClick={e => { e.stopPropagation(); navigate(-1) }}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/80 transition-all duration-300 hover:scale-110 p-3 z-10 group"
              aria-label="Previous image"
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={0.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={e => { e.stopPropagation(); navigate(1) }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/80 transition-all duration-300 hover:scale-110 p-3 z-10 group"
              aria-label="Next image"
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={0.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </>
        )}
      </div>

      {/* Dot / line navigation strip */}
      {images.length > 1 && (
        <div
          className="flex justify-center items-center gap-1.5 py-5 shrink-0"
          onClick={e => e.stopPropagation()}
        >
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => { setDirection(i > current ? 1 : -1); setCurrent(i) }}
              className={`h-px transition-all duration-400 ${
                i === current ? 'w-10 bg-white/70' : 'w-3 bg-white/15 hover:bg-white/35'
              }`}
              aria-label={`Go to image ${i + 1}`}
            />
          ))}
        </div>
      )}
    </motion.div>
  )
}
