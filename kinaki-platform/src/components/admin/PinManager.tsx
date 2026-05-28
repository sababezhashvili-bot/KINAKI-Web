'use client'

import React, { useState, useRef, useCallback, useEffect } from 'react'
import MainMap from '@/components/map/MainMap'
import AddressSearch from '@/components/admin/AddressSearch'
import type { MapAdapter, LngLat } from '@/lib/map-adapter/types'

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || ''

interface PinManagerProps {
  initialLat?: number
  initialLng?: number
  allProjects?: any[]
  onLocationSelect: (lat: number, lng: number, address?: string) => void
}

export default function PinManager({
  initialLat = 42.1,
  initialLng = 44.2,
  allProjects = [],
  onLocationSelect,
}: PinManagerProps) {
  const [coords, setCoords] = useState({ lat: initialLat, lng: initialLng })
  const adapterRef = useRef<MapAdapter | null>(null)

  // Always-fresh callback refs — avoids stale closures in map event handlers
  const onLocationSelectRef = useRef(onLocationSelect)
  useEffect(() => { onLocationSelectRef.current = onLocationSelect }, [onLocationSelect])
  const initialLatRef = useRef(initialLat)
  const initialLngRef = useRef(initialLng)

  // Place (or move) the draggable pin marker
  const placePin = useCallback((a: MapAdapter, c: LngLat) => {
    a.addMarker('admin-pin', c, {
      color: '#171717',
      size: 26,
      draggable: true,
      onDragEnd: (dragged) => {
        setCoords({ lat: dragged.lat, lng: dragged.lng })
        onLocationSelectRef.current(dragged.lat, dragged.lng)
      },
    })
    setCoords({ lat: c.lat, lng: c.lng })
    onLocationSelectRef.current(c.lat, c.lng)
  }, [])

  // Called once when the map finishes loading
  const handleMapReady = useCallback((a: MapAdapter) => {
    adapterRef.current = a

    // Place pin at the project's saved location
    placePin(a, { lat: initialLatRef.current, lng: initialLngRef.current })

    // Register click handler directly on the underlying Mapbox map
    a.on('click', (e: any) => {
      const lngLat = e.lngLat
      if (lngLat) {
        placePin(a, { lat: lngLat.lat, lng: lngLat.lng })
      }
    })

    console.log('[PinManager] Map ready, initial pin placed, click handler registered')
  }, [placePin])

  const handleAddressSelect = useCallback((lat: number, lng: number, placeName: string) => {
    const a = adapterRef.current
    const c: LngLat = { lat, lng }
    if (a) {
      placePin(a, c)
      a.flyTo(c, 14)
    } else {
      setCoords(c)
    }
    onLocationSelectRef.current(lat, lng, placeName)
  }, [placePin])

  // Place pin at the current center of the visible map (always reliable)
  const handlePlaceAtCenter = useCallback(() => {
    const a = adapterRef.current
    if (!a) return
    const center = a.getCenter()
    placePin(a, center)
  }, [placePin])

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-end">
        <div>
          <h3 className="text-[11px] uppercase tracking-[0.2em] font-bold text-stone-900 mb-1">
            Project Pin Location
          </h3>
          <p className="text-[11px] text-stone-400 uppercase tracking-widest leading-relaxed">
            Search an address, click the map, or pan and use the button below.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-widest text-stone-400">Lat</span>
            <input
              type="number"
              step="any"
              value={coords.lat}
              onChange={(e) => {
                const v = parseFloat(e.target.value)
                if (!isNaN(v) && adapterRef.current) placePin(adapterRef.current, { lat: v, lng: coords.lng })
              }}
              className="text-[11px] font-mono text-stone-900 bg-white px-3 py-1.5 border border-stone-200 w-28 outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-widest text-stone-400">Lng</span>
            <input
              type="number"
              step="any"
              value={coords.lng}
              onChange={(e) => {
                const v = parseFloat(e.target.value)
                if (!isNaN(v) && adapterRef.current) placePin(adapterRef.current, { lat: coords.lat, lng: v })
              }}
              className="text-[11px] font-mono text-stone-900 bg-white px-3 py-1.5 border border-stone-200 w-28 outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
        </div>
      </div>

      {/* Address Search */}
      <div className="relative z-10">
        <AddressSearch
          mapboxToken={MAPBOX_TOKEN}
          onSelect={handleAddressSelect}
          placeholder="Search street, city, landmark..."
        />
      </div>

      {/* Place-at-center — always works regardless of click event handling */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handlePlaceAtCenter}
          className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white text-[10px] uppercase tracking-[0.2em] hover:bg-black transition-colors"
        >
          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
          Place Pin at Map Center
        </button>
        <p className="text-[10px] text-stone-400 uppercase tracking-widest">
          Pan map to location → click button
        </p>
      </div>

      {/* Map */}
      <div className="h-[400px] w-full relative">
        <MainMap
          onMapReady={handleMapReady}
          projects={[]}
          initialCenter={{ lat: initialLat, lng: initialLng }}
          initialZoom={6}
        />
      </div>
    </div>
  )
}
