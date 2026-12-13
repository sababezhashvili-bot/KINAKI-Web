'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, Crosshair } from 'lucide-react'
import type { ModelLayerHandle, ModelInfo } from '@/lib/map-adapter/model-layer'

export interface ModelPlacementValue {
  modelLat: number
  modelLng: number
  modelAltitude: number
  modelHeading: number
  modelScale: number
  camZoom: number
  camPitch: number
  camBearing: number
}

interface Props {
  modelUrl: string
  /** the project's pin — used as the default model position */
  projectLat: number
  projectLng: number
  value: ModelPlacementValue
  onChange: (next: ModelPlacementValue) => void
}

const STYLE = 'mapbox://styles/sabuka629/cmmsflpto006m01s9hgf7678u'

export default function ModelPlacementEditor({ modelUrl, projectLat, projectLng, value, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const mapboxRef = useRef<any>(null)
  const markerRef = useRef<any>(null)
  const handleRef = useRef<ModelLayerHandle | null>(null)
  const valueRef = useRef(value)
  const onChangeRef = useRef(onChange)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)

  useEffect(() => { valueRef.current = value }, [value])
  useEffect(() => { onChangeRef.current = onChange }, [onChange])

  const patch = (p: Partial<ModelPlacementValue>) => onChangeRef.current({ ...valueRef.current, ...p })

  // ── Map + model (re-created only when the model file changes) ──────────
  useEffect(() => {
    let disposed = false
    let map: any

    ;(async () => {
      const mod: any = await import('mapbox-gl')
      const mapboxgl = mod.default || mod
      mapboxRef.current = mapboxgl
      const token = (process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '').trim()
      if (!token) { setMapError('NEXT_PUBLIC_MAPBOX_TOKEN is not set'); return }
      mapboxgl.accessToken = token
      if (disposed || !containerRef.current) return

      const v = valueRef.current
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: STYLE,
        center: [v.modelLng, v.modelLat],
        zoom: v.camZoom,
        pitch: v.camPitch,
        bearing: v.camBearing,
        antialias: true,
        attributionControl: false,
      })
      mapRef.current = map
      map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right')

      const marker = new mapboxgl.Marker({ color: '#1c1917', draggable: true })
        .setLngLat([v.modelLng, v.modelLat])
        .addTo(map)
      marker.on('dragend', () => {
        const ll = marker.getLngLat()
        patch({ modelLat: ll.lat, modelLng: ll.lng })
      })
      markerRef.current = marker

      map.on('load', async () => {
        if (disposed) return
        try {
          const { addModelLayer } = await import('@/lib/map-adapter/model-layer')
          const cur = valueRef.current
          const handle = await addModelLayer(
            map,
            mapboxgl,
            {
              url: modelUrl,
              lat: cur.modelLat,
              lng: cur.modelLng,
              altitude: cur.modelAltitude,
              heading: cur.modelHeading,
              scale: cur.modelScale,
            },
            {
              onLoaded: i => { if (!disposed) { setInfo(i); setStatus('ready') } },
              onError: () => { if (!disposed) setStatus('error') },
            }
          )
          if (disposed) handle.remove()
          else handleRef.current = handle
        } catch (e) {
          console.error(e)
          if (!disposed) setStatus('error')
        }
      })
    })()

    return () => {
      disposed = true
      handleRef.current?.remove()
      handleRef.current = null
      markerRef.current?.remove()
      map?.remove()
      mapRef.current = null
    }
  }, [modelUrl])

  // ── Push placement edits into the live layer ───────────────────────────
  useEffect(() => {
    handleRef.current?.update({
      lat: value.modelLat,
      lng: value.modelLng,
      altitude: value.modelAltitude,
      heading: value.modelHeading,
      scale: value.modelScale,
    })
    markerRef.current?.setLngLat([value.modelLng, value.modelLat])
  }, [value.modelLat, value.modelLng, value.modelAltitude, value.modelHeading, value.modelScale])

  const captureCamera = () => {
    const m = mapRef.current
    if (!m) return
    patch({
      camZoom: Math.round(m.getZoom() * 100) / 100,
      camPitch: Math.round(m.getPitch()),
      camBearing: Math.round(m.getBearing()),
    })
  }

  const centerOnPin = () => {
    patch({ modelLat: projectLat, modelLng: projectLng })
    mapRef.current?.easeTo({ center: [projectLng, projectLat] })
  }

  const slider = ({
    label, unit, min, max, step, field,
  }: { label: string; unit?: string; min: number; max: number; step: number; field: keyof ModelPlacementValue }) => (
    <div className="space-y-2">
      <div className="flex justify-between">
        <label className="text-[10px] uppercase tracking-widest text-stone-500">{label}</label>
        <input
          type="number" step={step} value={value[field]}
          onChange={e => { const n = parseFloat(e.target.value); if (!isNaN(n)) patch({ [field]: n }) }}
          className="w-20 text-right text-[11px] font-mono bg-white border border-stone-200 px-2 py-0.5 outline-none focus:ring-1 focus:ring-stone-900"
        />
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value[field]}
        onChange={e => patch({ [field]: parseFloat(e.target.value) })}
        className="w-full accent-stone-900"
      />
      {unit && <p className="text-[9px] text-stone-300 uppercase tracking-widest text-right">{unit}</p>}
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="relative h-[460px] w-full bg-stone-100 border border-stone-200">
        <div ref={containerRef} className="absolute inset-0" />
        {status === 'loading' && !mapError && (
          <div className="absolute top-3 left-3 bg-white/90 px-3 py-1.5 text-[10px] uppercase tracking-widest text-stone-500 animate-pulse">
            Loading model…
          </div>
        )}
        {status === 'error' && (
          <div className="absolute top-3 left-3 bg-red-50 text-red-600 px-3 py-1.5 text-[10px] uppercase tracking-widest">
            Could not load the model file
          </div>
        )}
        {mapError && (
          <div className="absolute inset-0 flex items-center justify-center text-[11px] uppercase tracking-widest text-red-500">
            {mapError}
          </div>
        )}
        <div className="absolute bottom-3 left-3 bg-white/90 px-3 py-1.5 text-[9px] uppercase tracking-widest text-stone-500">
          Drag the pin to move the model · Right-drag to tilt &amp; rotate the camera
        </div>
      </div>

      {info && (
        <p className="text-[10px] uppercase tracking-widest text-stone-400">
          Model size at scale ×1 — {info.size.x.toFixed(1)} × {info.size.z.toFixed(1)} m footprint, {info.size.y.toFixed(1)} m tall
        </p>
      )}

      <div className="grid md:grid-cols-3 gap-8">
        {slider({ label: "Rotation", unit: "degrees", min: 0, max: 360, step: 1, field: "modelHeading" })}
        {slider({ label: "Scale", unit: "× (1 = metres)", min: 0.01, max: 20, step: 0.01, field: "modelScale" })}
        {slider({ label: "Height offset", unit: "metres", min: -50, max: 200, step: 0.5, field: "modelAltitude" })}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button" onClick={centerOnPin}
          className="flex items-center gap-2 px-4 py-2 border border-stone-200 text-[10px] uppercase tracking-[0.2em] text-stone-600 hover:border-stone-900 hover:text-stone-900 transition-colors"
        >
          <Crosshair size={13} /> Snap to project pin
        </button>
        <button
          type="button" onClick={captureCamera}
          className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-colors"
        >
          <Camera size={13} /> Use this view as visitor camera
        </button>
        <p className="self-center text-[10px] uppercase tracking-widest text-stone-400">
          Camera: zoom {value.camZoom.toFixed(1)} · pitch {Math.round(value.camPitch)}° · bearing {Math.round(value.camBearing)}°
        </p>
      </div>
    </div>
  )
}
