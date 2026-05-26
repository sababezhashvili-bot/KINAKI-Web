'use client'

import React, { useState } from 'react'
import { Globe } from 'lucide-react'
import dynamic from 'next/dynamic'

const PanoramaViewer = dynamic(() => import('./PanoramaViewer'), { ssr: false })

interface ProjectGalleryProps {
  panoramas: string[]
}

export default function ProjectGallery({ panoramas }: ProjectGalleryProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {panoramas.map((url, i) => (
          <button
            key={i}
            onClick={() => setOpenIndex(i)}
            className="relative aspect-video bg-stone-100 overflow-hidden group border border-stone-100 hover:border-stone-400 transition-all"
          >
            <img src={url} alt={`Panorama ${i + 1}`} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="flex items-center gap-2 bg-white/90 px-4 py-2">
                <Globe size={14} className="text-stone-900" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-stone-900 font-medium">View 360°</span>
              </div>
            </div>
            <div className="absolute top-2 right-2 bg-blue-600 text-white text-[8px] uppercase tracking-widest px-1.5 py-0.5 font-bold">
              360°
            </div>
          </button>
        ))}
      </div>

      {openIndex !== null && (
        <PanoramaViewer
          images={panoramas}
          initialIndex={openIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </>
  )
}
