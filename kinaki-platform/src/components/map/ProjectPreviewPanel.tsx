'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Project {
  id: string
  slug: string
  title: string
  categorySlug: string
  category: string
  shortDesc: string
  coverImage: string
  city: string
  country: string
  year: number
  latitude?: number
  longitude?: number
  area?: string
  landArea?: number
  buildingArea?: number
}

interface ProjectPreviewPanelProps {
  project: Project | null
  onClose: () => void
}

export default function ProjectPreviewPanel({ project, onClose }: ProjectPreviewPanelProps) {
  const router = useRouter()
  const panelRef = useRef<HTMLDivElement>(null)

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    if (project) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [project, onClose])

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          ref={panelRef}
          key={project.id}
          initial={{ x: '100%', opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 280 }}
          className={cn(
            'fixed right-0 top-0 bottom-0 z-30',
            'w-full sm:w-[400px]',
            'bg-white border-l border-stone-100 shadow-2xl',
            'flex flex-col'
          )}
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 z-10 w-8 h-8 flex items-center justify-center bg-white border border-stone-200 hover:border-stone-900 transition-all group"
          >
            <XIcon className="w-4 h-4 text-stone-500 group-hover:text-stone-900 transition-colors" />
          </button>

          {/* Cover Image */}
          <div className="relative h-64 bg-stone-100 shrink-0 overflow-hidden">
            {project.coverImage ? (
              <Image
                src={project.coverImage}
                alt={project.title}
                fill
                className="object-cover"
                sizes="400px"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <PlaceholderIcon className="w-12 h-12 text-stone-300" />
              </div>
            )}
            {/* Category badge */}
            <div className="absolute bottom-4 left-4">
              <span className="bg-white text-[10px] uppercase tracking-[0.2em] text-stone-600 px-3 py-1.5 shadow-sm">
                {project.category}
              </span>
            </div>
          </div>

          {/* Mini Map */}
          {project.latitude && project.longitude && (
            <div className="h-36 relative bg-stone-100 shrink-0 overflow-hidden border-t border-stone-100">
              <img
                src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-s+171717(${project.longitude},${project.latitude})/${project.longitude},${project.latitude},14,0/400x144@2x?access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`}
                alt="Project location"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-2 left-3 flex items-center gap-1.5 bg-white/90 px-2 py-1 shadow-sm">
                <MapPin size={10} className="text-stone-700" />
                <span className="text-[9px] uppercase tracking-widest text-stone-600">
                  {project.city}, {project.country}
                </span>
              </div>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 p-7 flex flex-col overflow-y-auto">
            <p className="text-[10px] uppercase tracking-[0.2em] text-stone-400 mb-2">
              {project.city}, {project.country} · {project.year}
            </p>

            <h2 className="text-2xl font-light text-stone-900 leading-snug mb-4">
              {project.title}
            </h2>

            <p className="text-[13px] text-stone-500 leading-relaxed mb-4">
              {project.shortDesc}
            </p>

            {/* Quick stats */}
            {(project.landArea || project.buildingArea || project.area) && (
              <div className="flex gap-4 border-t border-stone-50 pt-4 mb-auto">
                {project.landArea && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-stone-400">Land</p>
                    <p className="text-[12px] text-stone-700 font-medium">{project.landArea} m²</p>
                  </div>
                )}
                {project.buildingArea && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-stone-400">Building</p>
                    <p className="text-[12px] text-stone-700 font-medium">{project.buildingArea} m²</p>
                  </div>
                )}
                {!project.landArea && !project.buildingArea && project.area && (
                  <div>
                    <p className="text-[9px] uppercase tracking-widest text-stone-400">Area</p>
                    <p className="text-[12px] text-stone-700 font-medium">{project.area}</p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-6">
              <button
                onClick={() =>
                  router.push(`/projects/${project.categorySlug}/${project.slug}`)
                }
                className={cn(
                  'w-full bg-stone-900 text-white text-[11px] uppercase tracking-[0.2em]',
                  'py-3.5 hover:bg-stone-800 transition-colors'
                )}
              >
                View Project
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 3l10 10M13 3L3 13" />
    </svg>
  )
}

function PlaceholderIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="3" y="3" width="18" height="18" rx="0" />
      <path d="M3 15l5-5 4 4 3-3 5 5" />
    </svg>
  )
}
