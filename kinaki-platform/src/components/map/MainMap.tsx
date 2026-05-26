'use client'

import React, { useCallback, useRef, useState, useEffect } from 'react'
import KinakiMap from './KinakiMap'
import type { MapAdapter, LngLat } from '@/lib/map-adapter/types'
import ProjectMarkers from './ProjectMarkers'

interface MainMapProps {
  interactive?: boolean
  onLocationSelect?: (coords: LngLat) => void
  onMapReady?: (adapter: MapAdapter) => void
  onMarkerClick?: (project: any) => void
  projects?: any[]
  initialCenter?: LngLat
  initialZoom?: number
  children?: React.ReactNode
}

export default function MainMap({
  interactive = false,
  onLocationSelect,
  onMapReady,
  onMarkerClick,
  projects = [],
  initialCenter,
  initialZoom,
  children,
}: MainMapProps) {
  const [adapter, setAdapter] = useState<MapAdapter | null>(null)

  // Keep refs up-to-date so click handlers never go stale
  const onLocationSelectRef = useRef(onLocationSelect)
  const onMapReadyRef = useRef(onMapReady)
  useEffect(() => { onLocationSelectRef.current = onLocationSelect }, [onLocationSelect])
  useEffect(() => { onMapReadyRef.current = onMapReady }, [onMapReady])

  // Stable callback — never changes reference, so KinakiMap never re-mounts
  const handleMapReady = useCallback((a: MapAdapter) => {
    setAdapter(a)

    if (interactive) {
      a.on('click', (e: any) => {
        const coords = e.lngLat
        if (coords && onLocationSelectRef.current) {
          onLocationSelectRef.current({ lng: coords.lng, lat: coords.lat })
        }
      })
    }

    onMapReadyRef.current?.(a)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive])

  return (
    <KinakiMap
      onMapReady={handleMapReady}
      defaultCenter={initialCenter}
      defaultZoom={initialZoom}
    >
      {adapter && projects.length > 0 && (
        <ProjectMarkers
          adapter={adapter}
          projects={projects}
          onMarkerClick={onMarkerClick || (() => {})}
          visibleCategories={{ architecture: true, 'interior-design': true, 'furniture-design': true }}
        />
      )}
      {children}
    </KinakiMap>
  )
}
