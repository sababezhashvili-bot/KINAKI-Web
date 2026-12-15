'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight, Box, MapPin, X } from 'lucide-react'

interface PanelProject {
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
  area?: string | null
  landArea?: number | null
  buildingArea?: number | null
  isDraft?: boolean
}

interface ProjectPreviewPanelProps {
  project: PanelProject | null
  hasModel?: boolean
  onClose: () => void
}

export default function ProjectPreviewPanel({ project, hasModel, onClose }: ProjectPreviewPanelProps) {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const check = () => setMobile(window.innerWidth < 640)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const stats = project
    ? [
        project.landArea ? { label: 'Land', value: `${project.landArea} m²` } : null,
        project.buildingArea ? { label: 'Building', value: `${project.buildingArea} m²` } : null,
        !project.landArea && !project.buildingArea && project.area ? { label: 'Area', value: project.area } : null,
        { label: 'Year', value: String(project.year) },
      ].filter(Boolean) as { label: string; value: string }[]
    : []

  return (
    <AnimatePresence>
      {project && (
        <motion.aside
          key={project.id}
          initial={mobile ? { y: '100%', opacity: 0 } : { x: '100%', opacity: 0 }}
          animate={{ x: 0, y: 0, opacity: 1 }}
          exit={mobile ? { y: '100%', opacity: 0 } : { x: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 260 }}
          className="fixed inset-x-0 bottom-0 h-[48vh] sm:h-auto sm:inset-x-auto sm:right-0 sm:top-12 z-30 w-full sm:w-[400px] bg-white border-t sm:border-t-0 sm:border-l border-stone-100 shadow-2xl flex flex-col"
          aria-label={`${project.title} preview`}
        >
          <button
            onClick={onClose}
            aria-label="Close project"
            className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center bg-white/90 backdrop-blur border border-stone-200 hover:border-stone-900 transition-colors"
          >
            <X size={15} className="text-stone-600" />
          </button>

          <div className="relative h-32 sm:h-60 bg-stone-100 shrink-0 overflow-hidden">
            {project.coverImage ? (
              <Image src={project.coverImage} alt={project.title} fill className="object-cover" sizes="400px" priority />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-stone-300">
                <Box size={36} strokeWidth={1} />
              </div>
            )}
            <div className="absolute bottom-4 left-4 flex gap-2">
              <span className="bg-white text-[10px] uppercase tracking-[0.2em] text-stone-700 px-3 py-1.5">
                {project.category}
              </span>
              {hasModel && (
                <span className="flex items-center gap-1.5 bg-stone-900 text-white text-[10px] uppercase tracking-[0.2em] px-3 py-1.5">
                  <Box size={11} /> 3D
                </span>
              )}
              {project.isDraft && (
                <span className="bg-amber-100 text-amber-800 text-[10px] uppercase tracking-[0.2em] px-3 py-1.5">Draft</span>
              )}
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-7 flex flex-col overflow-y-auto">
            <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-stone-400 mb-3">
              <MapPin size={11} />
              {[project.city, project.country].filter(Boolean).join(', ')}
            </p>

            <h2 className="text-2xl font-light text-stone-900 leading-snug mb-4">{project.title}</h2>

            {project.shortDesc && (
              <p className="text-[13px] text-stone-500 leading-relaxed mb-6">{project.shortDesc}</p>
            )}

            <dl className="grid grid-cols-2 gap-px bg-stone-100 border border-stone-100 mb-auto">
              {stats.map(s => (
                <div key={s.label} className="bg-white px-4 py-3.5">
                  <dt className="text-[9px] uppercase tracking-[0.2em] text-stone-400 mb-1">{s.label}</dt>
                  <dd className="text-[13px] text-stone-800">{s.value}</dd>
                </div>
              ))}
            </dl>

            {hasModel && (
              <p className="mt-6 text-[10px] uppercase tracking-[0.18em] text-stone-400 leading-relaxed">
                Drag to pan · Right-drag or Ctrl+drag to rotate &amp; tilt · Scroll to zoom
              </p>
            )}

            <Link
              href={`/projects/${project.categorySlug}/${project.slug}`}
              className="mt-6 flex items-center justify-between w-full bg-stone-900 text-white text-[11px] uppercase tracking-[0.2em] px-6 py-4 hover:bg-black transition-colors"
            >
              View Project <ArrowUpRight size={15} />
            </Link>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
