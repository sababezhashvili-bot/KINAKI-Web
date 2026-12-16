'use client'

import dynamic from 'next/dynamic'
import { useState, useCallback, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, RotateCw } from 'lucide-react'
import MapControlPanel from '@/components/map/MapControlPanel'
import ProjectPreviewPanel from '@/components/map/ProjectPreviewPanel'
import type { MapAdapter, CameraState } from '@/lib/map-adapter'
import type { ModelLayerHandle } from '@/lib/map-adapter/model-layer'
import type { MapObject } from '@/lib/map-data'
import { EditControl } from '@/components/admin/EditControl'
import { cn } from '@/lib/utils'

// Mapbox needs the browser — load it client-side only
const MainMap = dynamic(() => import('@/components/map/MainMap'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 bg-stone-100 flex items-center justify-center">
      <span className="text-[11px] uppercase tracking-[0.25em] text-stone-400 animate-pulse">
        Loading Map…
      </span>
    </div>
  ),
})

const CATEGORY_MARKER_CLASS: Record<string, string> = {
  architecture: 'kinaki-marker kinaki-marker--arch',
  'interior-design': 'kinaki-marker kinaki-marker--int',
  'furniture-design': 'kinaki-marker kinaki-marker--furn',
  pin: 'kinaki-marker kinaki-marker--pin',
}

// Which map-panel toggle controls which project category
const LAYER_TO_CATEGORY: Record<string, string> = {
  archProjects: 'architecture',
  intProjects: 'interior-design',
  furnProjects: 'furniture-design',
}

const PANEL_WIDTH = 400

export function HomeMapClient({ projects }: { projects: MapObject[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [adapter, setAdapter] = useState<MapAdapter | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [modelState, setModelState] = useState<'none' | 'loading' | 'ready' | 'error'>('none')
  const [orbiting, setOrbiting] = useState(false)
  const [hiddenCategories, setHiddenCategories] = useState<Record<string, boolean>>({})

  const overviewCamera = useRef<CameraState | null>(null)
  const modelHandle = useRef<ModelLayerHandle | null>(null)
  const focusToken = useRef(0)

  const selected = projects.find(p => p.id === selectedId && p.type === 'project') ?? null

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // ── Select via marker click or ?project=slug deep link ──────────────────
  const slugParam = searchParams.get('project')
  useEffect(() => {
    if (!slugParam) return
    const found = projects.find(p => p.slug === slugParam && p.type === 'project')
    if (found) setSelectedId(found.id)
  }, [slugParam, projects])

  const handleMarkerClick = useCallback(
    (item: MapObject) => {
      setSelectedId(item.id)
      router.replace(`/?project=${item.slug}`, { scroll: false })
    },
    [router]
  )

  const handleClose = useCallback(() => {
    setSelectedId(null)
    router.replace('/', { scroll: false })
  }, [router])

  // ── Markers ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!adapter) return

    const render = () => {
      projects.forEach(item => {
        const isProject = item.type === 'project'
        adapter.addMarker(item.id, { lat: item.lat, lng: item.lng }, {
          className: CATEGORY_MARKER_CLASS[item.categorySlug] || 'kinaki-marker',
          size: isProject ? 18 : 10,
          label: item.title,
          onClick: isProject ? () => handleMarkerClick(item) : undefined,
        })
        const hidden = hiddenCategoriesRef.current[item.categorySlug]
        if (hidden) adapter.setMarkerVisibility(item.id, false)
      })
      adapter.setMarkerActive(selectedIdRef.current)
    }

    render()
    return () => projects.forEach(p => adapter.removeMarker(p.id))
  }, [adapter, projects, handleMarkerClick])

  // Keep latest UI state readable inside the marker effect without re-creating markers
  const hiddenCategoriesRef = useRef(hiddenCategories)
  const selectedIdRef = useRef(selectedId)
  useEffect(() => {
    hiddenCategoriesRef.current = hiddenCategories
    if (!adapter) return
    projects.forEach(p => adapter.setMarkerVisibility(p.id, !hiddenCategories[p.categorySlug]))
  }, [hiddenCategories, adapter, projects])
  useEffect(() => {
    selectedIdRef.current = selectedId
    adapter?.setMarkerActive(selectedId)
  }, [selectedId, adapter])

  const handleProjectLayerToggle = useCallback((layerId: string, active: boolean) => {
    const category = LAYER_TO_CATEGORY[layerId]
    if (category) setHiddenCategories(prev => ({ ...prev, [category]: !active }))
  }, [])

  // ── Camera focus: fly in, drop the 3D model, fly back on close ──────────
  useEffect(() => {
    if (!adapter) return
    const token = ++focusToken.current

    // Leaving whatever was focused before
    setOrbiting(false)
    modelHandle.current?.remove()
    modelHandle.current = null
    adapter.highlightBuildingAt(null)

    if (!selected) {
      setModelState('none')
      if (overviewCamera.current) {
        adapter.flyToCamera(overviewCamera.current, {
          duration: 2200,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
        })
        overviewCamera.current = null
      }
      return
    }

    if (!overviewCamera.current) overviewCamera.current = adapter.getCamera()

    const hasModel = !!selected.model
    const cam = selected.camera ?? { zoom: 16, pitch: 55, bearing: 0 }
    const target = hasModel
      ? { lat: selected.model!.lat, lng: selected.model!.lng }
      : { lat: selected.lat, lng: selected.lng }

    adapter.flyToCamera(
      {
        center: target,
        zoom: hasModel ? cam.zoom : Math.min(cam.zoom, 16),
        pitch: hasModel ? cam.pitch : 50,
        bearing: hasModel ? cam.bearing : 0,
      },
      {
        duration: 3400,
        curve: 1.5,
        padding: {
          top: 0,
          bottom: isMobile ? Math.round(window.innerHeight * 0.48) : 0,
          left: 0,
          right: isMobile ? 0 : PANEL_WIDTH,
        },
      }
    )

    if (!hasModel) {
      setModelState('none')
      // No uploaded model: mark the real building under the pin once the
      // camera has landed and its tiles are drawn — it switches colour.
      let done = false
      const mark = () => {
        if (done || token !== focusToken.current) return
        done = adapter.highlightBuildingAt(target)
      }
      const onLanded = () => { mark(); if (!done) adapter.on('idle', mark) }
      adapter.on('moveend', onLanded)
      const fallback = setTimeout(mark, 4600)
      return () => {
        clearTimeout(fallback)
        adapter.off('moveend', onLanded)
        adapter.off('idle', mark)
      }
    }

    setModelState('loading')
    let revealed = false
    let handle: ModelLayerHandle | null = null
    let loaded = false
    const tryReveal = () => {
      if (revealed || !handle || !loaded) return
      revealed = true
      handle.reveal()
    }
    const onMoveEnd = () => {
      flightDone = true
      tryReveal()
    }
    let flightDone = false
    adapter.on('moveend', onMoveEnd)
    // Safety net — never leave the model hidden if moveend is swallowed
    const safety = setTimeout(() => { flightDone = true; tryReveal() }, 4200)

    adapter
      .addModel(
        { ...selected.model!, url: selected.model!.url },
        {
          autoReveal: false,
          onLoaded: () => {
            if (token !== focusToken.current) return
            loaded = true
            setModelState('ready')
            if (flightDone) tryReveal()
          },
          onError: () => {
            if (token === focusToken.current) setModelState('error')
          },
        }
      )
      .then(h => {
        if (!h) return
        if (token !== focusToken.current) { h.remove(); return }
        handle = h
        modelHandle.current = h
        tryReveal()
      })

    return () => {
      clearTimeout(safety)
      adapter.off('moveend', onMoveEnd)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, selected?.id])

  // Remove model on unmount
  useEffect(() => () => { modelHandle.current?.remove() }, [])

  // ── Slow orbit around the building ──────────────────────────────────────
  useEffect(() => {
    if (!orbiting || !adapter) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = now - last
      last = now
      const cam = adapter.getCamera()
      adapter.flyToCamera(
        { center: cam.center, bearing: cam.bearing + dt * 0.012 },
        { duration: 0, animate: false }
      )
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const stop = () => setOrbiting(false)
    adapter.on('mousedown', stop)
    adapter.on('touchstart', stop)
    adapter.on('wheel', stop)
    return () => {
      cancelAnimationFrame(raf)
      adapter.off('mousedown', stop)
      adapter.off('touchstart', stop)
      adapter.off('wheel', stop)
    }
  }, [orbiting, adapter])

  // Esc closes the focused project
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && handleClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, handleClose])

  const handleMapReady = useCallback((a: MapAdapter) => setAdapter(a), [])

  const count = (slug: string) => projects.filter(p => p.categorySlug === slug).length

  return (
    <div className="fixed inset-0">
      <MainMap onMapReady={handleMapReady}>
        <MapControlPanel
          adapter={adapter}
          isMobile={isMobile}
          onProjectLayerToggle={handleProjectLayerToggle}
          projectCounts={{
            architecture: count('architecture'),
            interior: count('interior-design'),
            furniture: count('furniture-design'),
          }}
        />

        <div className="absolute top-20 left-6 z-30">
          <EditControl
            type="add"
            label="Add New Project/Pin"
            onClick={() => router.push('/admin/projects/new')}
          />
        </div>

        {/* Focus-mode toolbar */}
        {selected && (
          <div
            className={cn(
              'absolute z-20 top-16 md:top-auto md:bottom-8 left-1/2 -translate-x-1/2 flex items-stretch bg-white border border-stone-200 shadow-lg',
              !isMobile && 'left-[calc(50%-200px)]'
            )}
          >
            <button
              onClick={handleClose}
              className="flex items-center gap-2 px-5 py-3 text-[10px] uppercase tracking-[0.2em] text-stone-600 hover:text-stone-900 transition-colors"
            >
              <ArrowLeft size={13} /> Overview
            </button>
            {selected.model && (
              <>
                <div className="w-px bg-stone-200" />
                <button
                  onClick={() => setOrbiting(o => !o)}
                  disabled={modelState !== 'ready'}
                  className={cn(
                    'flex items-center gap-2 px-5 py-3 text-[10px] uppercase tracking-[0.2em] transition-colors disabled:opacity-40',
                    orbiting ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                  )}
                >
                  <RotateCw size={13} className={orbiting ? 'animate-spin [animation-duration:3s]' : ''} />
                  Orbit
                </button>
              </>
            )}
            {modelState === 'loading' && (
              <>
                <div className="w-px bg-stone-200" />
                <span className="flex items-center px-5 text-[10px] uppercase tracking-[0.2em] text-stone-400 animate-pulse">
                  Loading 3D…
                </span>
              </>
            )}
            {modelState === 'error' && (
              <>
                <div className="w-px bg-stone-200" />
                <span className="flex items-center px-5 text-[10px] uppercase tracking-[0.2em] text-red-500">
                  3D model unavailable
                </span>
              </>
            )}
          </div>
        )}
      </MainMap>

      <ProjectPreviewPanel
        project={selected}
        hasModel={!!selected?.model}
        onClose={handleClose}
      />
    </div>
  )
}
