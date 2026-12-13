'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

// ─── Size system ───────────────────────────────────────────
export type SizeKey = '1/4' | '1/3' | '1/2' | '2/3' | '3/4' | '1/1'

export const SIZES: { key: SizeKey; label: string; span: number; pct: string }[] = [
  { key: '1/4', label: '¼',  span: 3,  pct: '25%'  },
  { key: '1/3', label: '⅓',  span: 4,  pct: '33%'  },
  { key: '1/2', label: '½',  span: 6,  pct: '50%'  },
  { key: '2/3', label: '⅔',  span: 8,  pct: '66%'  },
  { key: '3/4', label: '¾',  span: 9,  pct: '75%'  },
  { key: '1/1', label: '1',  span: 12, pct: '100%' },
]

// maps a SizeKey to a Tailwind col-span class (12-col grid)
export function sizeToColClass(size: SizeKey | string | undefined): string {
  switch (size) {
    case '1/4': return 'col-span-12 md:col-span-3'
    case '1/3': return 'col-span-12 md:col-span-4'
    case '1/2': return 'col-span-12 md:col-span-6'
    case '2/3': return 'col-span-12 md:col-span-8'
    case '3/4': return 'col-span-12 md:col-span-9'
    case '1/1': return 'col-span-12'
    default:    return 'col-span-12 md:col-span-6'
  }
}

// ─── Types ─────────────────────────────────────────────────
export interface LayoutMediaItem {
  id: string
  url: string
  fileType: string
  mimeType?: string
  fileName?: string
  displaySize: SizeKey
  sortOrder: number
  mediaCategory: string
  is360: boolean
}

interface SortableItemProps {
  item: LayoutMediaItem
  isCover: boolean
  onSizeChange: (id: string, size: SizeKey) => void
  onDelete: (id: string) => void
  onSetCover?: (url: string) => void
  isDragOverlay?: boolean
}

// ─── Single sortable item ──────────────────────────────────
function SortableItem({
  item, isCover, onSizeChange, onDelete, onSetCover, isDragOverlay = false,
}: SortableItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  const sizeInfo = SIZES.find(s => s.key === item.displaySize) ?? SIZES[2]

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${sizeToColClass(item.displaySize)} group`}
    >
      <div className={`flex flex-col border ${isCover ? 'border-stone-900' : 'border-stone-200'} bg-white`}>
        {/* Thumbnail */}
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
          {item.fileType === 'video' ? (
            <video src={item.url} className="w-full h-full object-cover" muted playsInline preload="metadata" />
          ) : item.mimeType === 'application/pdf' ? (
            <div className="w-full h-full flex items-center justify-center bg-stone-50">
              <svg className="w-8 h-8 text-stone-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
              </svg>
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.url} alt="" className="w-full h-full object-cover" />
          )}

          {/* Drag handle */}
          {!isDragOverlay && (
            <div
              {...attributes}
              {...listeners}
              className="absolute top-0 inset-x-0 h-8 flex items-center justify-center cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-b from-black/50 to-transparent"
              title="Drag to reorder"
            >
              <svg className="w-4 h-4 text-white/80" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm8-12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>
              </svg>
            </div>
          )}

          {/* Badges */}
          {isCover && (
            <div className="absolute top-2 left-2 bg-stone-900 text-white text-[8px] uppercase tracking-wider px-1.5 py-0.5">
              Cover
            </div>
          )}
          {item.is360 && (
            <div className="absolute top-2 right-2 bg-blue-600 text-white text-[8px] uppercase tracking-wider px-1.5 py-0.5">
              360°
            </div>
          )}
        </div>

        {/* Controls bar */}
        <div className="px-2 py-1.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-2">
          {/* Size buttons */}
          <div className="flex items-center gap-0.5" title="Display width">
            {SIZES.map(s => (
              <button
                key={s.key}
                type="button"
                onClick={() => onSizeChange(item.id, s.key)}
                title={s.pct}
                className={`text-[9px] w-[22px] h-[18px] font-medium transition-colors leading-none
                  ${item.displaySize === s.key
                    ? 'bg-stone-900 text-white'
                    : 'bg-white border border-stone-200 text-stone-400 hover:border-stone-500 hover:text-stone-700'
                  }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {onSetCover && item.fileType !== 'video' && !isCover && (
              <button
                type="button"
                onClick={() => onSetCover(item.url)}
                className="text-[8px] uppercase tracking-wider text-stone-400 hover:text-stone-900 transition-colors whitespace-nowrap"
              >
                ★ Cover
              </button>
            )}
            {item.fileName && (
              <span className="text-[8px] text-stone-300 truncate max-w-[80px]" title={item.fileName}>
                {item.fileName}
              </span>
            )}
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="text-stone-300 hover:text-red-500 transition-colors ml-1"
              title="Delete"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Layout Editor ────────────────────────────────────
interface LayoutMediaEditorProps {
  projectId: string
  initialItems: LayoutMediaItem[]
  currentCover?: string
  onSetCover?: (url: string) => void
  accept?: string
  mediaCategory?: string
  hint?: string
}

export default function LayoutMediaEditor({
  projectId,
  initialItems,
  currentCover,
  onSetCover,
  accept = 'image/jpeg,image/png,image/webp',
  mediaCategory = 'photo',
  hint = 'JPG, PNG, WebP',
}: LayoutMediaEditorProps) {
  const [items, setItems] = useState<LayoutMediaItem[]>(
    [...initialItems].sort((a, b) => a.sortOrder - b.sortOrder)
  )
  const [isUploading, setIsUploading] = useState(false)
  const [isSaving,    setIsSaving]    = useState(false)
  const [activeId,    setActiveId]    = useState<string | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // ── Auto-save (debounced 600ms) ──────────────────────────
  const scheduleSave = useCallback((updated: LayoutMediaItem[]) => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      setIsSaving(true)
      try {
        await Promise.all(
          updated.map((item, idx) =>
            fetch('/api/admin/media', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: item.id, sortOrder: idx, displaySize: item.displaySize }),
            })
          )
        )
      } finally {
        setIsSaving(false)
      }
    }, 600)
  }, [])

  // ── DnD handlers ────────────────────────────────────────
  const handleDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))
  const handleDragEnd   = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over || active.id === over.id) return
    setItems(prev => {
      const oldIdx = prev.findIndex(i => i.id === active.id)
      const newIdx = prev.findIndex(i => i.id === over.id)
      const next   = arrayMove(prev, oldIdx, newIdx)
      scheduleSave(next)
      return next
    })
  }

  // ── Size change ──────────────────────────────────────────
  const handleSizeChange = useCallback((id: string, size: SizeKey) => {
    setItems(prev => {
      const next = prev.map(it => it.id === id ? { ...it, displaySize: size } : it)
      scheduleSave(next)
      return next
    })
  }, [scheduleSave])

  // ── Delete ───────────────────────────────────────────────
  const handleDelete = useCallback(async (id: string) => {
    if (!confirm('Delete this file?')) return
    const res = await fetch(`/api/admin/media?id=${id}`, { method: 'DELETE' })
    if (res.ok) setItems(prev => prev.filter(i => i.id !== id))
    else alert('Delete failed')
  }, [])

  // ── Upload ───────────────────────────────────────────────
  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return
    setIsUploading(true)
    try {
      for (const file of Array.from(files)) {
        // 1. sign
        const signRes = await fetch('/api/admin/media/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, fileType: file.type, mediaCategory }),
        })
        if (!signRes.ok) throw new Error(await signRes.text())
        const { signedUrl, path } = await signRes.json()

        // 2. upload to storage
        const upRes = await fetch(signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        })
        if (!upRes.ok) throw new Error(`Storage upload failed: ${upRes.status}`)

        // 3. register
        const regRes = await fetch('/api/admin/media/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path, fileName: file.name, mimeType: file.type,
            size: file.size, mediaCategory,
            is360: mediaCategory === 'panorama',
            projectId,
          }),
        })
        if (!regRes.ok) throw new Error(await regRes.text())
        const newItem = await regRes.json()
        setItems(prev => [...prev, { ...newItem, displaySize: newItem.displaySize ?? '1/2' }])
      }
    } catch (err: any) {
      alert(`Upload failed: ${err.message}`)
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }, [projectId, mediaCategory])

  const activeItem = activeId ? items.find(i => i.id === activeId) : null

  return (
    <div className="space-y-4">

      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <p className="text-[9px] uppercase tracking-[0.3em] text-stone-400">
            Drag to reorder · click size button to resize
          </p>
          {isSaving && (
            <span className="text-[9px] uppercase tracking-widest text-stone-300 animate-pulse">
              saving…
            </span>
          )}
        </div>

        <label className="cursor-pointer bg-stone-900 text-white px-5 py-2 text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-colors flex items-center gap-2">
          {isUploading ? (
            <>
              <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
              </svg>
              Uploading…
            </>
          ) : (
            <>+ Add {hint}</>
          )}
          <input
            type="file"
            multiple
            accept={accept}
            className="hidden"
            onChange={handleUpload}
            disabled={isUploading}
          />
        </label>
      </div>

      {/* ── Size legend ── */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[9px] text-stone-300 uppercase tracking-widest mr-2">Width:</span>
        {SIZES.map(s => (
          <span key={s.key} className="flex items-center gap-1 border border-stone-200 px-1.5 py-0.5">
            <strong className="text-[9px] text-stone-700">{s.label}</strong>
            <span className="text-[8px] text-stone-400">{s.pct}</span>
          </span>
        ))}
        <span className="text-[9px] text-stone-300 ml-2">↕ drag grip (top of image)</span>
      </div>

      {/* ── Grid / WYSIWYG canvas ── */}
      {items.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={items.map(i => i.id)} strategy={rectSortingStrategy}>
            {/* This grid uses the same 12-col system as the public GallerySection */}
            <div className="grid grid-cols-12 gap-[2px] bg-stone-200 border border-stone-200">
              {items.map(item => (
                <SortableItem
                  key={item.id}
                  item={item}
                  isCover={currentCover === item.url}
                  onSizeChange={handleSizeChange}
                  onDelete={handleDelete}
                  onSetCover={onSetCover}
                />
              ))}
            </div>
          </SortableContext>

          {/* Ghost while dragging */}
          <DragOverlay>
            {activeItem ? (
              <div className="opacity-90 shadow-2xl ring-2 ring-stone-900">
                <SortableItem
                  item={activeItem}
                  isCover={currentCover === activeItem.url}
                  onSizeChange={() => {}}
                  onDelete={() => {}}
                  isDragOverlay
                />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="border border-dashed border-stone-200 py-20 flex flex-col items-center justify-center gap-3">
          <svg className="w-8 h-8 text-stone-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          <p className="text-stone-300 text-[10px] uppercase tracking-[0.2em]">No {hint} uploaded yet</p>
        </div>
      )}
    </div>
  )
}
