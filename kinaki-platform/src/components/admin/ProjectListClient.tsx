'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Box, ExternalLink, Pencil, Search, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ProjectListClientProps {
  projects: any[]
}

type StatusFilter = 'all' | 'published' | 'draft'

export default function ProjectListClient({ projects }: ProjectListClientProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [category, setCategory] = useState('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const categories = useMemo(() => {
    const map = new Map<string, string>()
    projects.forEach(p => p.category?.slug && map.set(p.category.slug, p.category.name))
    return Array.from(map, ([slug, name]) => ({ slug, name }))
  }, [projects])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projects.filter(p => {
      if (status !== 'all' && p.status !== status) return false
      if (category !== 'all' && p.category?.slug !== category) return false
      if (!q) return true
      return [p.title, p.slug, p.city, p.country].some(v => String(v || '').toLowerCase().includes(q))
    })
  }, [projects, query, status, category])

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'published' ? 'draft' : 'published'
    setBusyId(id)
    setError(null)
    try {
      const res = await fetch(`/api/admin/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) throw new Error()
      router.refresh()
    } catch {
      setError('Could not update status. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete project "${title}"? This cannot be undone.`)) return
    setBusyId(id)
    setError(null)
    try {
      const res = await fetch(`/api/admin/projects/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete project')
      }
      router.refresh()
    } catch (err: any) {
      setError(err.message || 'Failed to delete project')
    } finally {
      setBusyId(null)
    }
  }

  const pill = (active: boolean) =>
    cn(
      'px-3.5 py-1.5 text-[10px] uppercase tracking-[0.18em] border transition-colors',
      active ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-500 border-stone-200 hover:border-stone-900'
    )

  return (
    <div className="space-y-5">
      {/* Search + filters */}
      <div className="flex flex-col lg:flex-row gap-4 lg:items-center bg-white border border-stone-100 p-4">
        <label className="flex-1 flex items-center gap-3 px-2">
          <Search size={16} className="text-stone-300" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by title, slug or city…"
            aria-label="Search projects"
            className="w-full text-[13px] font-light outline-none bg-transparent"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'published', 'draft'] as StatusFilter[]).map(s => (
            <button key={s} onClick={() => setStatus(s)} className={pill(status === s)}>
              {s}
            </button>
          ))}
          {categories.length > 1 && (
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] border border-stone-200 bg-white text-stone-600 outline-none focus:border-stone-900"
            >
              <option value="all">All categories</option>
              {categories.map(c => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          )}
          <span className="text-[11px] text-stone-400 uppercase tracking-widest pl-2">
            {filtered.length} / {projects.length}
          </span>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[12px] text-red-600 bg-red-50 border border-red-100 px-4 py-3">{error}</p>
      )}

      <div className="bg-white border border-stone-100 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-100">
              {['Project', 'Category', 'Location', 'Status', 'Map', ''].map((h, i) => (
                <th
                  key={i}
                  className={cn(
                    'px-6 py-4 text-[10px] uppercase tracking-[0.2em] font-medium text-stone-400',
                    i === 0 && 'min-w-[260px]',
                    i === 5 && 'text-right'
                  )}
                >
                  {h || 'Actions'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {filtered.map(project => {
              const hasModel = project.modelLat != null && project.modelLng != null
              return (
                <tr key={project.id} className={cn('hover:bg-stone-50/50 transition-colors', busyId === project.id && 'opacity-50 pointer-events-none')}>
                  <td className="px-6 py-4">
                    <Link href={`/admin/projects/${project.id}`} className="flex items-center gap-4 group">
                      <div className="relative w-16 h-12 bg-stone-100 shrink-0 overflow-hidden">
                        {project.coverImage && (
                          <Image src={project.coverImage} alt="" fill sizes="64px" className="object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] text-stone-900 font-light group-hover:underline underline-offset-4 truncate">{project.title}</p>
                        <p className="text-[10px] text-stone-400 font-mono tracking-tight truncate">{project.slug}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[11px] uppercase tracking-[0.1em] text-stone-500">{project.category?.name || 'Uncategorized'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-[13px] text-stone-500 font-light">{[project.city, project.country].filter(Boolean).join(', ') || '—'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleToggleStatus(project.id, project.status)}
                      title={project.status === 'published' ? 'Click to unpublish' : 'Click to publish'}
                      className={cn(
                        'px-3 py-1 text-[9px] uppercase tracking-[0.2em] rounded-full border cursor-pointer hover:opacity-70 transition-opacity',
                        project.status === 'published'
                          ? 'border-green-100 text-green-600 bg-green-50'
                          : 'border-amber-100 text-amber-600 bg-amber-50'
                      )}
                    >
                      {project.status}
                    </button>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      {project.pin || (project.latitude != null && project.longitude != null) ? (
                        <span className="flex items-center gap-1.5 text-[11px] text-stone-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-stone-900" /> Pin
                        </span>
                      ) : (
                        <span className="text-stone-300 text-[11px] italic">No pin</span>
                      )}
                      {hasModel && (
                        <span className="flex items-center gap-1 bg-stone-900 text-white text-[9px] uppercase tracking-[0.15em] px-2 py-1">
                          <Box size={10} /> 3D
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-4">
                      {project.status === 'published' && project.category?.slug && (
                        <Link
                          href={`/projects/${project.category.slug}/${project.slug}`}
                          target="_blank"
                          aria-label={`View ${project.title} on site`}
                          title="View on site"
                          className="text-stone-300 hover:text-stone-900 transition-colors"
                        >
                          <ExternalLink size={16} />
                        </Link>
                      )}
                      <Link
                        href={`/admin/projects/${project.id}`}
                        aria-label={`Edit ${project.title}`}
                        title="Edit"
                        className="text-stone-300 hover:text-stone-900 transition-colors"
                      >
                        <Pencil size={16} />
                      </Link>
                      <button
                        onClick={() => handleDelete(project.id, project.title)}
                        aria-label={`Delete ${project.title}`}
                        title="Delete"
                        className="text-stone-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-8 py-20 text-center text-stone-400 text-[12px] uppercase tracking-widest font-light">
                  {projects.length === 0 ? 'No projects yet.' : 'No projects match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
