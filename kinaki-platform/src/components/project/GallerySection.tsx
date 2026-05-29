'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { PhotoLightbox } from './PhotoLightbox'
import { sizeToColClass, type SizeKey } from '@/components/admin/LayoutMediaEditor'

// ── Types ─────────────────────────────────────────────────
export interface GalleryMediaItem {
  url: string
  displaySize?: string
}

interface GallerySectionProps {
  /** New: media items with layout metadata */
  media?: GalleryMediaItem[]
  /** Legacy fallback: plain URL array (renders all at 1/2) */
  images?: string[]
  title: string
}

// ── Single image cell ──────────────────────────────────────
function GalleryCell({
  src, idx, size, onClick,
}: {
  src: string
  idx: number
  size: SizeKey | string
  onClick: () => void
}) {
  return (
    <motion.div
      className={`${sizeToColClass(size as SizeKey)} relative aspect-[4/3] overflow-hidden`}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <div
        className="gallery-item absolute inset-0 cursor-pointer group"
        onClick={onClick}
      >
        <Image
          src={src}
          alt={`Image ${idx + 1}`}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 66vw, 50vw"
        />
        {/* Expand hint */}
        <div className="absolute inset-0 flex items-end justify-end p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
          <div className="w-7 h-7 border border-white/50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"/>
            </svg>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ── Main section ───────────────────────────────────────────
export function GallerySection({ media, images, title }: GallerySectionProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  // Normalise to a flat list with displaySize
  const items: GalleryMediaItem[] =
    media && media.length > 0
      ? media
      : (images ?? []).map(url => ({ url, displaySize: '1/2' }))

  const urls = items.map(i => i.url)
  if (items.length === 0) return null

  return (
    <>
      <section className="w-full overflow-hidden bg-white">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="px-6 md:px-16 pt-16 pb-10 flex items-baseline gap-6"
        >
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">Gallery</h2>
          <span className="text-[10px] text-stone-300 tracking-widest">
            {items.length} {items.length === 1 ? 'image' : 'images'}
          </span>
        </motion.div>

        {/* 12-col grid — same CSS as admin editor → WYSIWYG */}
        <div className="grid grid-cols-12 gap-[2px] bg-stone-200">
          {items.map((item, i) => (
            <GalleryCell
              key={item.url + i}
              src={item.url}
              idx={i}
              size={item.displaySize ?? '1/2'}
              onClick={() => setLightboxIdx(i)}
            />
          ))}
        </div>
      </section>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && (
          <PhotoLightbox
            key="lightbox"
            images={urls}
            initialIndex={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
