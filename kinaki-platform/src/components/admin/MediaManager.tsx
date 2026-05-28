'use client'

import React, { useState } from 'react'
import { Image as ImageIcon, Video, Globe, FileText, Box } from 'lucide-react'

type MediaCategory = 'photo' | 'video' | 'panorama' | 'drawing' | 'model'

interface MediaItem {
  id: string
  url: string
  fileName?: string
  fileType: string
  mimeType?: string
  mediaCategory: string
  is360: boolean
  sortOrder: number
}

interface MediaManagerProps {
  projectId?: string
  initialMedia?: MediaItem[]
  currentCover?: string
  onSetCover?: (url: string) => void
}

const TABS: { id: MediaCategory; label: string; icon: React.ReactNode; accept: string; hint: string }[] = [
  {
    id: 'photo',
    label: 'Photos',
    icon: <ImageIcon size={13} />,
    accept: 'image/jpeg,image/png,image/webp,image/gif',
    hint: 'JPG, PNG, WebP',
  },
  {
    id: 'video',
    label: 'Videos',
    icon: <Video size={13} />,
    accept: 'video/mp4,video/webm,video/quicktime',
    hint: 'MP4, WebM, MOV',
  },
  {
    id: 'panorama',
    label: '360°',
    icon: <Globe size={13} />,
    accept: 'image/jpeg,image/png,image/webp',
    hint: 'Equirectangular JPG/PNG',
  },
  {
    id: 'drawing',
    label: 'Drawings',
    icon: <FileText size={13} />,
    accept: 'image/jpeg,image/png,image/webp,image/svg+xml,application/pdf',
    hint: 'JPG, PNG, SVG, PDF',
  },
  {
    id: 'model',
    label: '3D Model',
    icon: <Box size={13} />,
    accept: '.glb,.gltf,model/gltf-binary,model/gltf+json,application/octet-stream',
    hint: 'GLB, GLTF',
  },
]

export default function MediaManager({ projectId, initialMedia = [], currentCover, onSetCover }: MediaManagerProps) {
  const [media, setMedia] = useState<MediaItem[]>(initialMedia)
  const [activeTab, setActiveTab] = useState<MediaCategory>('photo')
  const [isUploading, setIsUploading] = useState(false)

  const activeTabConfig = TABS.find(t => t.id === activeTab)!

  // If no projectId yet (new project not saved), show a placeholder
  if (!projectId) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center border-b border-stone-100 pb-4">
          <div>
            <h3 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-900">Project Media</h3>
            <p className="text-[10px] text-stone-400 uppercase tracking-widest mt-1">
              Photos · Videos · 360° · Drawings · 3D Models
            </p>
          </div>
        </div>
        <div className="py-16 border border-dashed border-stone-200 flex flex-col items-center justify-center gap-3 text-center">
          <svg className="w-8 h-8 text-stone-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em]">Save the project first</p>
          <p className="text-stone-300 text-[10px] uppercase tracking-widest max-w-xs">
            Fill in the title, category and descriptions above, then click <strong className="text-stone-400">Save Project</strong>. You will be taken to the edit page where you can upload all media.
          </p>
        </div>
      </div>
    )
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return

    setIsUploading(true)
    try {
      for (const file of Array.from(files)) {
        // 1. Get a signed upload URL from the server (avoids Vercel 4.5MB body limit)
        const signRes = await fetch('/api/admin/media/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            fileType: file.type,
            mediaCategory: activeTab,
          }),
        })
        if (!signRes.ok) {
          const txt = await signRes.text()
          throw new Error(`Could not get upload URL: ${txt}`)
        }
        const { signedUrl, path } = await signRes.json()

        // 2. Upload directly from browser to Supabase Storage
        const uploadRes = await fetch(signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        })
        if (!uploadRes.ok) throw new Error(`Storage upload failed: ${uploadRes.status}`)

        // 3. Register the media record in the database
        const registerRes = await fetch('/api/admin/media/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path,
            fileName: file.name,
            mimeType: file.type,
            size: file.size,
            mediaCategory: activeTab,
            is360: activeTab === 'panorama',
            projectId: projectId || null,
          }),
        })
        if (!registerRes.ok) {
          const txt = await registerRes.text()
          throw new Error(`Failed to register media: ${txt}`)
        }
        const newMedia: MediaItem = await registerRes.json()
        setMedia(prev => [...prev, newMedia])
        if (!currentCover && onSetCover && activeTab === 'photo') {
          onSetCover(newMedia.url)
        }
      }
    } catch (err: any) {
      alert(`Upload Failed: ${err.message}`)
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this asset?')) return
    try {
      const res = await fetch(`/api/admin/media?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Delete failed')
      setMedia(prev => prev.filter(m => m.id !== id))
    } catch {
      alert('Delete failed')
    }
  }

  const filteredMedia = media
    .filter(m => {
      if (activeTab === 'model') return m.mediaCategory === 'model' || m.fileType === 'model'
      return m.mediaCategory === activeTab || (!m.mediaCategory && activeTab === 'photo')
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)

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

      {/* Tabs */}
      <div className="flex gap-0 border border-stone-200">
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-5 py-2.5 text-[10px] uppercase tracking-[0.2em] font-medium transition-colors flex-1 justify-center
              ${activeTab === tab.id
                ? 'bg-stone-900 text-white'
                : 'bg-white text-stone-400 hover:text-stone-700 hover:bg-stone-50'
              }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Upload button for active tab */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-stone-400 uppercase tracking-widest">{activeTabConfig.hint}</p>
        <label className="cursor-pointer bg-stone-900 text-white px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-all shadow-sm">
          {isUploading ? 'Uploading...' : `Add ${activeTabConfig.label}`}
          <input
            type="file"
            multiple
            className="hidden"
            onChange={handleUpload}
            disabled={isUploading}
            accept={activeTabConfig.accept}
          />
        </label>
      </div>

      {/* Grid */}
      <div className={`grid gap-4 ${activeTab === 'drawing' ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'}`}>
        {filteredMedia.map((item) => {
          const isCover = currentCover === item.url
          return (
            <div
              key={item.id}
              className={`relative group border overflow-hidden transition-all duration-300
                ${activeTab === 'drawing' ? 'aspect-[3/4]' : 'aspect-[4/5]'}
                ${isCover ? 'border-stone-900 ring-1 ring-stone-900' : 'border-stone-100'}
                bg-stone-50`}
            >
              {item.fileType === 'video' ? (
                <video src={item.url} className="w-full h-full object-cover" muted loop autoPlay playsInline />
              ) : item.fileType === 'model' ? (
                <div className="w-full h-full flex items-center justify-center text-[10px] text-stone-400 bg-stone-100">3D MODEL</div>
              ) : item.mediaCategory === 'drawing' && item.mimeType === 'application/pdf' ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-stone-100">
                  <FileText size={28} className="text-stone-400" />
                  <span className="text-[9px] text-stone-400 uppercase tracking-widest px-2 text-center truncate w-full text-center">{item.fileName}</span>
                </div>
              ) : (
                <img src={item.url} alt="" className="w-full h-full object-cover" />
              )}

              {/* Overlay */}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3">
                {!isCover && activeTab === 'photo' && (
                  <button
                    onClick={() => onSetCover?.(item.url)}
                    className="bg-white text-black px-4 py-2 text-[9px] uppercase tracking-[0.2em] font-medium hover:bg-stone-100 transition-colors"
                  >
                    Set as Cover
                  </button>
                )}
                <button
                  onClick={() => handleDelete(item.id)}
                  className="text-white/60 hover:text-red-400 transition-colors text-[9px] uppercase tracking-[0.2em]"
                >
                  Delete
                </button>
              </div>

              {/* Badges */}
              {isCover && (
                <div className="absolute top-2 left-2 px-2 py-0.5 bg-stone-900 text-white text-[8px] uppercase tracking-[0.2em] font-bold">
                  Cover
                </div>
              )}
              {item.is360 && (
                <div className="absolute top-2 right-2 px-2 py-0.5 bg-blue-600 text-white text-[8px] uppercase tracking-[0.15em] font-bold">
                  360°
                </div>
              )}
              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/40 text-white text-[8px] uppercase tracking-widest rounded-sm">
                {item.mediaCategory || item.fileType}
              </div>
            </div>
          )
        })}

        {filteredMedia.length === 0 && !isUploading && (
          <div className="col-span-full py-16 border border-dashed border-stone-200 flex flex-col items-center justify-center gap-3">
            {activeTabConfig.icon}
            <p className="text-stone-300 text-[10px] uppercase tracking-[0.2em]">No {activeTabConfig.label.toLowerCase()} uploaded</p>
          </div>
        )}
      </div>
    </div>
  )
}
