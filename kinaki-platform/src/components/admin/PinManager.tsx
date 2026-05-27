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
  onLocationSelect
}: PinManagerProps) {
  const [coords, setCoords] = useState({ lat: initialLat, lng: initialLng })

  // Store adapter in a ref — avoids stale closures in click handlers
  const adapterRef = useRef<MapAdapter | null>(null)
  // Keep onLocationSelect current without re-creating callbacks
  const onLocationSelectRef = useRef(onLocationSelect)
  useEffect(() => { onLocationSelectRef.current = onLocationSelect }, [onLocationSelect])

  const updatePin = useCallback((a: MapAdapter, newCoords: LngLat) => {
    setCoords({ lat: newCoords.lat, lng: newCoords.lng })
    onLocationSelectRef.current(newCoords.lat, newCoords.lng)
    a.addMarker('temp-pin', newCoords, {
      color: '#171717',
      size: 24,
      draggable: true,
      onDragEnd: (draggedCoords) => updatePin(a, draggedCoords),
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleMapReady = useCallback((a: MapAdapter) => {
    adapterRef.current = a
    updatePin(a, { lat: initialLat, lng: initialLng })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updatePin])

  // Stable click handler — reads adapter from ref, never goes stale
  const handleMapClick = useCallback((c: LngLat) => {
    const a = adapterRef.current
    if (a) updatePin(a, c)
  }, [updatePin])

  const handleAddressSelect = useCallback((lat: number, lng: number, placeName: string) => {
    const a = adapterRef.current
    if (a) {
      updatePin(a, { lat, lng })
      a.flyTo({ lat, lng }, 14)
    } else {
      setCoords({ lat, lng })
    }
    onLocationSelectRef.current(lat, lng, placeName)
  }, [updatePin])

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-end">
        <div>
          <h3 className="text-[11px] uppercase tracking-[0.2em] font-bold text-stone-900 mb-1">Project Pin Location</h3>
          <p className="text-[11px] text-stone-400 uppercase tracking-widest leading-relaxed">
            Search an address or click on the map to place the marker.
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-widest text-stone-400">Latitude</span>
            <input
              type="number"
              step="any"
              value={coords.lat}
              onChange={(e) => {
                const val = parseFloat(e.target.value)
                if (!isNaN(val) && adapterRef.current) updatePin(adapterRef.current, { ...coords, lat: val })
              }}
              className="text-[11px] font-mono text-stone-900 bg-white px-3 py-1.5 border border-stone-200 w-24 outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-widest text-stone-400">Longitude</span>
            <input
              type="number"
              step="any"
              value={coords.lng}
              onChange={(e) => {
                const val = parseFloat(e.target.value)
                if (!isNaN(val) && adapterRef.current) updatePin(adapterRef.current, { ...coords, lng: val })
              }}
              className="text-[11px] font-mono text-stone-900 bg-white px-3 py-1.5 border border-stone-200 w-24 outline-none focus:ring-1 focus:ring-stone-900"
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

      <div className="h-80 w-full relative">
        <MainMap
          interactive={true}
          onLocationSelect={handleMapClick}
          onMapReady={handleMapReady}
          projects={allProjects}
          initialCenter={{ lat: initialLat, lng: initialLng }}
          initialZoom={6}
        />
      </div>
    </div>
  )
}
