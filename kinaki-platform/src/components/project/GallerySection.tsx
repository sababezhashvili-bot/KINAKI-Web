'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Image from 'next/image'
import { PhotoLightbox } from './PhotoLightbox'

interface GallerySectionProps {
  images: string[]
  title: string
}

// ── Layout row types ──────────────────────────────────────────
type RowType = 'full' | 'split-big' | 'three' | 'half' | 'split-small'

const ROW_CYCLE: RowType[] = ['full', 'split-big', 'three', 'full', 'half', 'split-small']

interface Slot { src: string; idx: number }
interface Row { type: RowType; slots: Slot[] }

function buildRows(images: string[]): Row[] {
  const slots: Slot[] = images.map((src, idx) => ({ src, idx }))
  const rows: Row[] = []
  let i = 0

  const needed = (t: RowType) => {
    if (t === 'full') return 1
    if (t === 'split-big' || t === 'split-small') return 2
    if (t === 'half') return 2
    if (t === 'three') return 3
    return 1
  }

  while (i < slots.length) {
    const remaining = slots.length - i
    const candidate = ROW_CYCLE[rows.length % ROW_CYCLE.length]
    const req = needed(candidate)

    const type: RowType = remaining >= req ? candidate : 'full'
    const count = Math.min(needed(type), remaining)
    rows.push({ type, slots: slots.slice(i, i + count) })
    i += count
  }
  return rows
}

// ── Single interactive gallery image ─────────────────────────
function GalleryImg({
  slot,
  delay = 0,
  sizes = '100vw',
  onClick,
}: {
  slot: Slot
  delay?: number
  sizes?: string
  onClick: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.85, ease: [0.25, 0.46, 0.45, 0.94], delay }}
      className="gallery-item relative w-full h-full overflow-hidden cursor-pointer group"
      onClick={onClick}
    >
      <Image
        src={slot.src}
        alt={`Project image ${slot.idx + 1}`}
        fill
        className="object-cover"
        sizes={sizes}
      />
      {/* Expand hint */}
      <div className="absolute inset-0 flex items-end justify-end p-4 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
        <div className="w-8 h-8 border border-white/50 flex items-center justify-center bg-black/20">
          <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        </div>
      </div>
    </motion.div>
  )
}

// ── Main component ────────────────────────────────────────────
export function GallerySection({ images, title }: GallerySectionProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const rows = buildRows(images)

  return (
    <>
      <section className="w-full overflow-hidden bg-white">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="px-6 md:px-16 pt-16 pb-10 flex items-baseline gap-6"
        >
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">
            Gallery
          </h2>
          <span className="text-[10px] text-stone-300 tracking-widest">
            {images.length} {images.length === 1 ? 'image' : 'images'}
          </span>
        </motion.div>

        {/* Plansheet grid — rows separated by 2px gaps */}
        <div className="flex flex-col gap-[2px] bg-stone-100">
          {rows.map((row, ri) => {
            const open = (slot: Slot) => setLightboxIdx(slot.idx)

            if (row.type === 'full') {
              return (
                <div key={ri} className="relative w-full aspect-[21/9] bg-stone-100">
                  <GalleryImg slot={row.slots[0]} onClick={() => open(row.slots[0])} sizes="100vw" />
                </div>
              )
            }

            if (row.type === 'split-big') {
              return (
                <div key={ri} className="flex gap-[2px]">
                  <div className="relative bg-stone-100" style={{ flex: 2.5, aspectRatio: '4/3' }}>
                    <GalleryImg slot={row.slots[0]} onClick={() => open(row.slots[0])} delay={0} sizes="60vw" />
                  </div>
                  <div className="relative bg-stone-100" style={{ flex: 1, aspectRatio: '4/3' }}>
                    <GalleryImg slot={row.slots[1] || row.slots[0]} onClick={() => open(row.slots[1] || row.slots[0])} delay={0.08} sizes="35vw" />
                  </div>
                </div>
              )
            }

            if (row.type === 'split-small') {
              return (
                <div key={ri} className="flex gap-[2px]">
                  <div className="relative bg-stone-100" style={{ flex: 1, aspectRatio: '4/3' }}>
                    <GalleryImg slot={row.slots[0]} onClick={() => open(row.slots[0])} delay={0} sizes="35vw" />
                  </div>
                  <div className="relative bg-stone-100" style={{ flex: 2.5, aspectRatio: '4/3' }}>
                    <GalleryImg slot={row.slots[1] || row.slots[0]} onClick={() => open(row.slots[1] || row.slots[0])} delay={0.08} sizes="60vw" />
                  </div>
                </div>
              )
            }

            if (row.type === 'half') {
              return (
                <div key={ri} className="flex gap-[2px]">
                  {row.slots.map((slot, ii) => (
                    <div key={ii} className="relative bg-stone-100" style={{ flex: 1, aspectRatio: '4/3' }}>
                      <GalleryImg slot={slot} onClick={() => open(slot)} delay={ii * 0.09} sizes="50vw" />
                    </div>
                  ))}
                </div>
              )
            }

            if (row.type === 'three') {
              return (
                <div key={ri} className="flex gap-[2px]">
                  {row.slots.map((slot, ii) => (
                    <div key={ii} className="relative bg-stone-100" style={{ flex: 1, aspectRatio: '1/1' }}>
                      <GalleryImg slot={slot} onClick={() => open(slot)} delay={ii * 0.07} sizes="33vw" />
                    </div>
                  ))}
                </div>
              )
            }

            return null
          })}
        </div>
      </section>

      {/* Lightbox — all images in full color */}
      <AnimatePresence>
        {lightboxIdx !== null && (
          <PhotoLightbox
            key="lightbox"
            images={images}
            initialIndex={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
