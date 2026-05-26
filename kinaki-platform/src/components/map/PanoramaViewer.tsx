'use client'

import React, { useEffect, useRef, useState } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

interface PanoramaViewerProps {
  images: string[]
  initialIndex?: number
  onClose: () => void
}

export default function PanoramaViewer({ images, initialIndex = 0, onClose }: PanoramaViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<any>(null)
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    let viewer: any = null

    const init = async () => {
      if (!containerRef.current || !images[currentIndex]) return
      setIsLoaded(false)

      // Inject PSV CSS once
      if (!document.getElementById('psv-css')) {
        const link = document.createElement('link')
        link.id = 'psv-css'
        link.rel = 'stylesheet'
        link.href = 'https://cdn.jsdelivr.net/npm/@photo-sphere-viewer/core@5/index.min.css'
        document.head.appendChild(link)
      }

      // Dynamically import to avoid SSR
      const { Viewer } = await import('@photo-sphere-viewer/core')

      // Destroy previous viewer
      if (viewerRef.current) {
        try { viewerRef.current.destroy() } catch {}
        viewerRef.current = null
      }

      viewer = new Viewer({
        container: containerRef.current,
        panorama: images[currentIndex],
        defaultZoomLvl: 50,
        navbar: ['zoom', 'fullscreen'],
      })

      viewer.addEventListener('ready', () => setIsLoaded(true))
      viewerRef.current = viewer
    }

    init()

    return () => {
      if (viewerRef.current) {
        try { viewerRef.current.destroy() } catch {}
        viewerRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, images])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setCurrentIndex(i => (i + 1) % images.length)
      if (e.key === 'ArrowLeft') setCurrentIndex(i => (i - 1 + images.length) % images.length)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, images.length])

  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col">
      {/* Toolbar */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <span className="text-white text-[11px] uppercase tracking-[0.2em] font-medium">
            360° Panorama {images.length > 1 && `· ${currentIndex + 1} / ${images.length}`}
          </span>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
        >
          <X size={16} className="text-white" />
        </button>
      </div>

      {/* Viewer */}
      <div ref={containerRef} className="flex-1 w-full" />

      {/* Loading state */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-black z-5">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border border-white/30 border-t-white rounded-full animate-spin" />
            <span className="text-white/50 text-[10px] uppercase tracking-widest">Loading panorama</span>
          </div>
        </div>
      )}

      {/* Navigation arrows */}
      {images.length > 1 && (
        <>
          <button
            onClick={() => setCurrentIndex(i => (i - 1 + images.length) % images.length)}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-black/50 hover:bg-black/70 border border-white/20 flex items-center justify-center transition-colors"
          >
            <ChevronLeft size={20} className="text-white" />
          </button>
          <button
            onClick={() => setCurrentIndex(i => (i + 1) % images.length)}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-black/50 hover:bg-black/70 border border-white/20 flex items-center justify-center transition-colors"
          >
            <ChevronRight size={20} className="text-white" />
          </button>
        </>
      )}

      {/* Dots */}
      {images.length > 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex gap-2">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`w-1.5 h-1.5 rounded-full transition-all ${i === currentIndex ? 'bg-white w-4' : 'bg-white/40'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
