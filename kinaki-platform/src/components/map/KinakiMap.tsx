'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import { getMapAdapter } from '@/lib/map-adapter'
import type { LngLat } from '@/lib/map-adapter'
import { MapScale } from './MapScale'

interface KinakiMapProps {
  defaultCenter?: LngLat
  defaultZoom?: number
  onMapReady?: (adapter: ReturnType<typeof getMapAdapter>) => void
  children?: React.ReactNode
}

const KINAKI_MONOCHROME_STYLE = 'mapbox://styles/sabuka629/cmmsflpto006m01s9hgf7678u'

const HIDDEN_LAYERS = [
  'poi-label',
  'transit-label',
  'airport-label',
  'settlement-minor-label',
  'settlement-major-label',
]

const GEORGIA_CENTER: LngLat = { lng: 43.35, lat: 42.32 }

export default function KinakiMap({
  defaultCenter = GEORGIA_CENTER,
  defaultZoom = 5.8,
  onMapReady,
  children,
}: KinakiMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const adapterRef = useRef(getMapAdapter())
  const isInitialized = useRef(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [currentZoom, setCurrentZoom] = useState(defaultZoom)

  // Capture initial values in refs — map only needs them at mount time
  const initialCenterRef = useRef(defaultCenter)
  const initialZoomRef = useRef(defaultZoom)
  // Keep onMapReady ref fresh without re-running the init effect
  const onMapReadyRef = useRef(onMapReady)
  useEffect(() => { onMapReadyRef.current = onMapReady }, [onMapReady])

  const hideCommercialLayers = useCallback(() => {
    const adapter = adapterRef.current
    HIDDEN_LAYERS.forEach(layerId => {
      try { adapter.setLayerVisibility(layerId, false) } catch {}
    })
  }, [])

  useEffect(() => {
    if (!containerRef.current || isInitialized.current) return
    isInitialized.current = true

    const adapter = adapterRef.current
    let active = true // guard against stale callbacks after unmount

    // Only re-render React when the zoom changed enough to alter the scale bar —
    // updating state on every camera frame made panning and flying stutter.
    let lastZoom = -1
    const updateZoom = () => {
      if (!active) return
      const z = adapter.getZoom()
      if (Math.abs(z - lastZoom) < 0.05) return
      lastZoom = z
      setCurrentZoom(z)
    }

    const handleResize = () => adapter.resize()
    window.addEventListener('resize', handleResize)

    // ─── async setup: await init so this._map is set before we register events ───
    const run = async () => {
      try {
        await adapter.init({
          container: containerRef.current!,
          center: initialCenterRef.current,
          zoom: initialZoomRef.current,
          style: KINAKI_MONOCHROME_STYLE,
        })
      } catch (err: any) {
        console.error('[KinakiMap] Critical init error:', err)
        if (active) setMapError(err.message || 'Failed to initialize map engine')
        return
      }

      if (!active) return // component unmounted while init was in flight

      // After await, this._map is guaranteed to be set
      const handleReady = () => {
        if (!active) return
        if (typeof window !== 'undefined') {
          ;(window as any).kinakiAdapter = adapter
        }
        updateZoom()
        hideCommercialLayers()
        onMapReadyRef.current?.(adapter)
      }

      if (adapter.isReady()) {
        handleReady()
      } else {
        adapter.on('load', handleReady)
      }

      adapter.on('zoom', updateZoom)
      adapter.on('moveend', updateZoom)

      adapter.on('error', (e: any) => {
        if (!active) return
        console.warn('[KinakiMap] Internal map error (logged but not blocking):', e)
        if (e?.error?.status === 401 || e?.error?.status === 403) {
          setMapError(`Mapbox Error (${e.error.status}). Check Token or Style restrictions.`)
        }
      })
    }

    run()

    return () => {
      active = false
      window.removeEventListener('resize', handleResize)
      adapter.destroy()
      isInitialized.current = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tokenMissing = typeof window !== 'undefined' && (window as any)._kinakiMapTokenStatus === 'MISSING'
  const showError = tokenMissing || !!mapError

  return (
    <div className="relative w-full h-full min-h-[400px]">
      <div
        ref={containerRef}
        id="kinaki-map"
        className="absolute inset-0 w-full h-full bg-stone-50"
        style={{ background: '#f5f5f0' }}
      />

      <div className="absolute bottom-6 right-6 z-10 pointer-events-none">
        <MapScale zoom={currentZoom} />
      </div>

      {showError && (
        <div className="absolute inset-0 z-[9999] flex flex-col items-center justify-center bg-stone-100/90 backdrop-blur-sm p-8 text-center">
          <div className="text-stone-400 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h3 className="text-[11px] uppercase tracking-[0.2em] font-bold text-stone-900 mb-2">
            {tokenMissing ? 'Map Configuration Missing' : 'Map Initialization Error'}
          </h3>
          <p className="text-[10px] text-stone-500 max-w-xs leading-relaxed uppercase tracking-wider">
            {tokenMissing
              ? 'Mapbox access token is not configured correctly. Please check settings.'
              : mapError || 'An unexpected error occurred while loading the map.'}
          </p>
        </div>
      )}

      {children}
    </div>
  )
}
