'use client'

import React, { useEffect, useState } from 'react'
import { Image as ImageIcon, Video, Globe, FileText, Box } from 'lucide-react'
import LayoutMediaEditor, { type LayoutMediaItem } from './LayoutMediaEditor'

type MediaCategory = 'photo' | 'video' | 'panorama' | 'drawing' | 'model'

interface MediaItem {
  id: string
  url: string
  fileName?: string
  fileType: string
  mimeType?: string
  mediaCategory: string
  displaySize?: string
  is360: boolean
  sortOrder: number
}

interface MediaManagerProps {
  projectId?: string
  initialMedia?: MediaItem[]
  currentCover?: string
  onSetCover?: (url: string) => void
  /** Fires whenever the project's media list changes (used to detect an uploaded 3D model) */
  onMediaChange?: (media: MediaItem[]) => void
}

// ── Tabs that use the WYSIWYG layout editor
const LAYOUT_TABS: MediaCategory[] = ['photo', 'drawing']

const TABS: { id: MediaCategory; label: string; icon: React.ReactNode; accept: string; hint: string }[] = [
  { id: 'photo',   label: 'Photos',   icon: <ImageIcon size={13} />, accept: 'image/jpeg,image/png,image/webp,image/gif', hint: 'JPG, PNG, WebP' },
  { id: 'video',   label: 'Videos',   icon: <Video size={13} />,     accept: 'video/mp4,video/webm,video/quicktime',      hint: 'MP4, WebM, MOV' },
  { id: 'panorama',label: '360°',     icon: <Globe size={13} />,     accept: 'image/jpeg,image/png,image/webp',           hint: 'Equirectangular JPG/PNG' },
  { id: 'drawing', label: 'Drawings', icon: <FileText size={13} />,  accept: 'image/jpeg,image/png,image/webp,image/svg+xml,application/pdf', hint: 'JPG, PNG, SVG, PDF' },
  { id: 'model',   label: '3D Model', icon: <Box size={13} />,       accept: '.glb,.gltf,model/gltf-binary,model/gltf+json,application/octet-stream', hint: 'GLB, GLTF' },
]

export default function MediaManager({
  projectId, initialMedia = [], currentCover, onSetCover, onMediaChange,
}: MediaManagerProps) {
  const [media,     setMedia]     = useState<MediaItem[]>(initialMedia)
  const [activeTab, setActiveTab] = useState<MediaCategory>('photo')
  const [isUploading, setIsUploading] = useState(false)

  useEffect(() => { onMediaChange?.(media) }, [media]) // eslint-disable-line react-hooks/exhaustive-deps

  const tabConfig = TABS.find(t => t.id === activeTab)!

  // ── "Save first" placeholder ──────────────────────────────
  if (!projectId) {
    return (
      <div className="space-y-6">
        <div className="border-b border-stone-100 pb-4">
          <h3 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-900">Project Media</h3>
          <p className="text-[10px] text-stone-400 uppercase tracking-widest mt-1">
            Photos · Videos · 360° · Drawings · 3D Models
          </p>
        </div>
        <div className="py-16 border border-dashed border-stone-200 flex flex-col items-center justify-center gap-3 text-center">
          <svg className="w-8 h-8 text-stone-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
          </svg>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em]">Save the project first</p>
          <p className="text-stone-300 text-[10px] uppercase tracking-widest max-w-xs">
            Fill in title, category and descriptions above, then click{' '}
            <strong className="text-stone-400">Save Project</strong>.
          </p>
        </div>
      </div>
    )
  }

  // ── Simple upload for non-layout tabs (video, panorama, model) ──
  const handleSimpleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return
    setIsUploading(true)
    try {
      for (const file of Array.from(files)) {
        // Browsers report an empty MIME type for .glb/.gltf — give storage a real one
        const lower = file.name.toLowerCase()
        const contentType = file.type
          || (lower.endsWith('.glb') ? 'model/gltf-binary'
            : lower.endsWith('.gltf') ? 'model/gltf+json'
            : 'application/octet-stream')
        const signRes = await fetch('/api/admin/media/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, fileType: contentType, mediaCategory: activeTab }),
        })
        if (!signRes.ok) throw new Error(await signRes.text())
        const { signedUrl, path } = await signRes.json()

        const upRes = await fetch(signedUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file })
        if (!upRes.ok) throw new Error(`Storage upload failed: ${upRes.status}`)

        const regRes = await fetch('/api/admin/media/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path, fileName: file.name, mimeType: contentType, size: file.size,
            mediaCategory: activeTab, is360: activeTab === 'panorama', projectId,
          }),
        })
        if (!regRes.ok) throw new Error(await regRes.text())
        const newMedia: MediaItem = await regRes.json()
        setMedia(prev => [...prev, newMedia])
        if (!currentCover && onSetCover && activeTab === 'photo') onSetCover(newMedia.url)
      }
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`)
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this file?')) return
    const res = await fetch(`/api/admin/media?id=${id}`, { method: 'DELETE' })
    if (res.ok) setMedia(prev => prev.filter(m => m.id !== id))
    else alert('Delete failed')
  }

  const filteredMedia = media
    .filter(m => {
      if (activeTab === 'model') return m.mediaCategory === 'model' || m.fileType === 'model'
      return m.mediaCategory === activeTab || (!m.mediaCategory && activeTab === 'photo')
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)

  const isLayoutTab = LAYOUT_TABS.includes(activeTab)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center border-b border-stone-100 pb-4">
        <div>
          <h3 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-900">Project Media</h3>
          <p className="text-[10px] text-stone-400 uppercase tracking-widest mt-1">
            Photos · Videos · 360° · Drawings · 3D Models
          </p>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-0 border border-stone-200">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] font-medium transition-colors flex-1 justify-center
              ${activeTab === tab.id ? 'bg-stone-900 text-white' : 'bg-white text-stone-400 hover:text-stone-700 hover:bg-stone-50'}`}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* ── Layout editor for photos + drawings ── */}
      {isLayoutTab && (
        <LayoutMediaEditor
          key={activeTab}
          projectId={projectId}
          initialItems={filteredMedia as LayoutMediaItem[]}
          currentCover={activeTab === 'photo' ? currentCover : undefined}
          onSetCover={activeTab === 'photo' ? onSetCover : undefined}
          accept={tabConfig.accept}
          mediaCategory={activeTab}
          hint={tabConfig.hint}
        />
      )}

      {/* ── Simple grid for video / panorama / model ── */}
      {!isLayoutTab && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-[10px] text-stone-400 uppercase tracking-widest">{tabConfig.hint}</p>
            <label className="cursor-pointer bg-stone-900 text-white px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-all">
              {isUploading ? 'Uploading...' : `Add ${tabConfig.label}`}
              <input
                type="file" multiple className="hidden"
                onChange={handleSimpleUpload}
                disabled={isUploading}
                accept={tabConfig.accept}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {filteredMedia.map(item => (
              <div
                key={item.id}
                className="relative group border border-stone-100 overflow-hidden aspect-video bg-stone-50"
              >
                {item.fileType === 'video' ? (
                  <video src={item.url} className="w-full h-full object-cover" muted loop autoPlay playsInline />
                ) : item.fileType === 'model' ? (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-stone-400 bg-stone-100">
                    3D MODEL
                  </div>
                ) : item.is360 ? (
                  <img src={item.url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <img src={item.url} alt="" className="w-full h-full object-cover" />
                )}

                {/* Overlay */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="text-white/60 hover:text-red-400 transition-colors text-[9px] uppercase tracking-[0.2em]"
                  >
                    Delete
                  </button>
                </div>

                {/* Badge */}
                {item.is360 && (
                  <div className="absolute top-2 right-2 bg-blue-600 text-white text-[8px] uppercase tracking-wider px-1.5 py-0.5">360°</div>
                )}
                <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/40 text-white text-[8px] uppercase tracking-widest">
                  {item.mediaCategory || item.fileType}
                </div>
              </div>
            ))}

            {filteredMedia.length === 0 && !isUploading && (
              <div className="col-span-full py-16 border border-dashed border-stone-200 flex flex-col items-center justify-center gap-3">
                {tabConfig.icon}
                <p className="text-stone-300 text-[10px] uppercase tracking-[0.2em]">No {tabConfig.label.toLowerCase()} uploaded</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
