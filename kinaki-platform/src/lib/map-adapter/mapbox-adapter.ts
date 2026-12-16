import type { MapAdapter, MapOptions, LngLat, MarkerOptions, CameraState } from './types'
import { addModelLayer } from './model-layer'

let mapboxgl: typeof import('mapbox-gl') | null = null

class MapboxAdapterClass implements MapAdapter {
  private _map: any | null = null
  private markers: Map<string, any> = new Map()
  private static instance: MapboxAdapterClass

  private constructor() {}

  public static getInstance(): MapboxAdapterClass {
    if (!MapboxAdapterClass.instance) {
      MapboxAdapterClass.instance = new MapboxAdapterClass()
    }
    return MapboxAdapterClass.instance
  }

  private terrainEnabled = false
  private highlighted: any | null = null

  private eventQueue: Array<{ event: string, handler: (e?: unknown) => void }> = []

  async init(options: MapOptions) {
    if (typeof window === 'undefined') return

    // If already initialized with this container, don't recreate
    if (this._map) {
      if (this._map.getContainer() === options.container) {
        this.flushEventQueue()
        return
      } else {
        this.destroy()
      }
    }

    // Lazy-load mapbox-gl only on client
    const module = await import('mapbox-gl')
    mapboxgl = (module as any).default || module
    
    // Check multiple possible env var names for the token
    const rawToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || 
                     process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || 
                     ''
    
    const token = rawToken.trim()

    if (typeof window !== 'undefined') {
      ;(window as any)._kinakiMapTokenStatus = token ? 'PRESENT' : 'MISSING'
      if (token) {
      }
    }

    ;(mapboxgl as any).accessToken = token

    if (!mapboxgl) throw new Error('[MapboxAdapter] mapbox-gl failed to load')
    
    this._map = new mapboxgl.Map({
      container: options.container,
      style: options.style || 'mapbox://styles/mapbox/light-v11',
      center: [options.center.lng, options.center.lat],
      zoom: options.zoom,
      // MSAA on a retina canvas quadruples fill cost for little visible gain
      antialias: (window.devicePixelRatio || 1) < 2,
      attributionControl: false,
      fadeDuration: 150,
      dragRotate: true,
      touchZoomRotate: true,
    })

    this._map.on('load', () => {
      this.flushEventQueue()
    })

    this._map.on('style.load', () => {
      if (!this._map.getSource('mapbox-dem')) {
        this._map.addSource('mapbox-dem', {
          'type': 'raster-dem',
          'url': 'mapbox://mapbox.mapbox-terrain-dem-v1',
          'tileSize': 512,
          'maxzoom': 14
        })
      }
      this.applyPerformanceDefaults()
    })

    // Expose to window
    if (typeof window !== 'undefined') {
      ;(window as any).kinakiAdapter = this
    }
  }

  /**
   * The studio style imports Mapbox Standard, which ships with 3D terrain on.
   * Terrain re-renders every layer into drape textures each frame and was the
   * main cause of the map stuttering — keep it off unless the user asks for it.
   */
  private applyPerformanceDefaults() {
    const map = this._map
    if (!map) return
    try {
      if (!this.terrainEnabled && map.getTerrain?.()) map.setTerrain(null)
    } catch {}
    const config: Record<string, unknown> = {
      showPointOfInterestLabels: false,
      showTransitLabels: false,
      showLandmarkIcons: false,
      colorBuildingSelect: '#1c1917',
    }
    Object.entries(config).forEach(([key, value]) => {
      try { map.setConfigProperty('basemap', key, value) } catch {}
    })
  }

  /**
   * Mark the real-world building under `coords` as selected (it changes colour),
   * or clear the current selection with null. Returns false when no building is
   * rendered at that point yet — callers can retry once tiles have loaded.
   */
  highlightBuildingAt(coords: LngLat | null): boolean {
    const map = this._map
    if (!map) return false
    if (this.highlighted) {
      try { map.setFeatureState(this.highlighted, { select: false }) } catch {}
      this.highlighted = null
    }
    if (!coords) return true
    try {
      const point = map.project([coords.lng, coords.lat])
      const features = map.queryRenderedFeatures(point, {
        target: { featuresetId: 'buildings', importId: 'basemap' },
      })
      const building = features?.[0]
      if (!building) return false
      map.setFeatureState(building, { select: true })
      this.highlighted = building
      return true
    } catch {
      return false
    }
  }

  isReady() {
    return !!this._map && this._map.loaded()
  }

  setStyle(styleUrl: string) {
    this._map?.setStyle(styleUrl)
  }

  flyTo(coords: LngLat, zoom = 12, options = {}) {
    this._map?.flyTo({ center: [coords.lng, coords.lat], zoom, ...options })
  }

  easeTo(coords: LngLat, zoom?: number, options = {}) {
    this._map?.easeTo({
      center: [coords.lng, coords.lat],
      ...(zoom !== undefined ? { zoom } : {}),
      ...options,
    })
  }

  addMarker(id: string, coords: LngLat, opts: MarkerOptions = {}) {
    if (!mapboxgl || !this._map) return

    // Remove existing if it exists (idempotency)
    if (this.markers.has(id)) this.removeMarker(id)

    // The outer element is positioned by Mapbox (via transform) — all visual
    // styling and hover animation lives on the inner dot.
    const el = document.createElement('div')
    el.className = opts.className || 'kinaki-marker'
    el.dataset.markerId = id
    const size = opts.size || 18
    el.style.width = `${size}px`
    el.style.height = `${size}px`
    el.style.cursor = opts.onClick ? 'pointer' : 'default'
    if (opts.label) el.setAttribute('aria-label', opts.label)
    if (opts.color) el.style.setProperty('--marker-color', opts.color)

    const dot = document.createElement('span')
    dot.className = 'kinaki-marker__dot'
    el.appendChild(dot)

    if (opts.onClick) {
      el.setAttribute('role', 'button')
      el.setAttribute('tabindex', '0')
      el.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()
        opts.onClick?.()
      })
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          opts.onClick?.()
        }
      })
    }

    const markerOptions: any = { element: el }
    if (opts.draggable) markerOptions.draggable = true

    const marker = new (mapboxgl as any).Marker(markerOptions)
      .setLngLat([Number(coords.lng), Number(coords.lat)])
      .addTo(this._map)

    if (opts.draggable && opts.onDragEnd) {
      marker.on('dragend', () => {
        const lngLat = marker.getLngLat()
        opts.onDragEnd?.({ lng: lngLat.lng, lat: lngLat.lat })
      })
    }

    this.markers.set(id, marker)
  }

  setMarkerVisibility(id: string, visible: boolean) {
    const el = this.markers.get(id)?.getElement() as HTMLElement | undefined
    if (el) el.style.display = visible ? '' : 'none'
  }

  setMarkerActive(id: string | null) {
    this.markers.forEach((m, key) => {
      ;(m.getElement() as HTMLElement).classList.toggle('kinaki-marker--active', key === id)
    })
  }

  getCamera(): CameraState {
    const c = this._map?.getCenter()
    return {
      center: { lng: c?.lng ?? 0, lat: c?.lat ?? 0 },
      zoom: this._map?.getZoom() ?? 0,
      pitch: this._map?.getPitch() ?? 0,
      bearing: this._map?.getBearing() ?? 0,
    }
  }

  flyToCamera(camera: Partial<CameraState> & { center: LngLat }, options: object = {}) {
    this._map?.flyTo({
      center: [camera.center.lng, camera.center.lat],
      ...(camera.zoom !== undefined ? { zoom: camera.zoom } : {}),
      ...(camera.pitch !== undefined ? { pitch: camera.pitch } : {}),
      ...(camera.bearing !== undefined ? { bearing: camera.bearing } : {}),
      essential: true,
      ...options,
    })
  }

  stopMotion() {
    this._map?.stop()
  }

  async addModel(placement: any, opts: any = {}) {
    if (!this._map || !mapboxgl) return null
    return addModelLayer(this._map, mapboxgl, placement, opts)
  }

  removeMarker(id: string) {
    this.markers.get(id)?.remove()
    this.markers.delete(id)
  }

  setLayerVisibility(layerId: string, visible: boolean) {
    if (!this._map) {
      console.warn('[MapboxAdapter] Map instance not ready for layer:', layerId)
      return
    }

    if (layerId === 'buildings3d' || layerId === '3d-buildings') {
      const realId = '3d-buildings'
      if (visible) {
        if (!this._map.getLayer(realId)) {
          // Find available vector source (usually 'composite' or 'mapbox')
          const hasComposite = !!this._map.getSource('composite')
          const hasMapbox = !!this._map.getSource('mapbox')
          const sourceId = hasComposite ? 'composite' : (hasMapbox ? 'mapbox' : null)

          if (!sourceId) {
            console.warn('[MapboxAdapter] No compatible vector source found for 3D buildings. Skipping layer.')
            return
          }

          try {
            this._map.addLayer({
              'id': realId,
              'source': sourceId,
              'source-layer': 'building',
              'filter': ['==', 'extrude', 'true'],
              'type': 'fill-extrusion',
              'minzoom': 15,
              'paint': {
                'fill-extrusion-color': '#e0e0e0',
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-base': ['get', 'min_height'],
                'fill-extrusion-opacity': 0.8
              }
            })
          } catch (layerErr) {
            console.error('[MapboxAdapter] Failed to add 3D buildings layer:', layerErr)
          }
        } else {
          this._map.setLayoutProperty(realId, 'visibility', 'visible')
        }
      } else {
        if (this._map.getLayer(realId)) {
          this._map.setLayoutProperty(realId, 'visibility', 'none')
        }
      }
      return
    }

    try {
      if (!this._map.isStyleLoaded()) {
        setTimeout(() => this.setLayerVisibility(layerId, visible), 100)
        return
      }

      if (this._map.getLayer(layerId)) {
        this._map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')
      }
    } catch (err) {
      console.error(`[MapboxAdapter] Error setting visibility for ${layerId}:`, err)
    }
  }

  setTerrain(enabled: boolean) {
    if (!this._map) return
    const was = this.terrainEnabled
    this.terrainEnabled = enabled
    if (enabled) {
      this._map.setTerrain({ 'source': 'mapbox-dem', 'exaggeration': 1.5 })
      if (!was) this.setPitch(45)
    } else {
      try { this._map.setTerrain(null as any) } catch {}
      // Only level the camera when the user actually switched terrain off
      if (was) this.setPitch(0)
    }
  }

  setPitch(pitch: number) {
    if (!this._map) return
    this._map.easeTo({ pitch, duration: 1000 })
  }

  setWaterHighlight(enabled: boolean) {
    if (!this._map) return
    const color = enabled ? '#dbe9ee' : '#f0f0f0'
    const opacity = enabled ? 0.8 : 1.0
    
    try {
      if (!this._map.isStyleLoaded()) {
        setTimeout(() => this.setWaterHighlight(enabled), 200)
        return
      }

      if (this._map.getLayer('water')) {
        this._map.setPaintProperty('water', 'fill-color', color)
        this._map.setPaintProperty('water', 'fill-opacity', opacity)
      }
      if (this._map.getLayer('waterway')) {
        this._map.setPaintProperty('waterway', 'line-color', color)
        this._map.setPaintProperty('waterway', 'line-opacity', opacity)
      }
    } catch (err) {
      console.warn('[MapboxAdapter] Error in setWaterHighlight:', err)
    }
  }

  setPaintProperty(layerId: string, name: string, value: unknown) {
    if (!this._map?.isStyleLoaded()) {
      setTimeout(() => this.setPaintProperty(layerId, name, value), 200)
      return
    }
    if (!this._map?.getLayer(layerId)) return
    this._map?.setPaintProperty(layerId, name, value)
  }

  setFilter(layerId: string, filter: unknown[]) {
    if (!this._map?.isStyleLoaded()) {
      setTimeout(() => this.setFilter(layerId, filter), 200)
      return
    }
    if (!this._map?.getLayer(layerId)) return
    this._map?.setFilter(layerId, filter as any)
  }

  private flushEventQueue() {
    if (!this._map) return
    const alreadyLoaded = this._map.loaded()
    while (this.eventQueue.length > 0) {
      const { event, handler } = this.eventQueue.shift()!
      if (event === 'load' && alreadyLoaded) {
        // The map already fired 'load' — re-registering via .on() won't re-fire it.
        // Call the handler directly so callers (KinakiMap, PinManager) still get notified.
        try { handler() } catch (e) {
          console.error('[MapboxAdapter] Error in queued load handler:', e)
        }
      } else {
        this._map.on(event, handler)
      }
    }
  }

  on(event: string, handler: (e?: unknown) => void) {
    if (this._map) {
      this._map.on(event, handler)
    } else {
      this.eventQueue.push({ event, handler })
    }
  }

  off(event: string, handler: (e?: unknown) => void) {
    if (this._map) {
      this._map.off(event, handler)
    } else {
      this.eventQueue = this.eventQueue.filter(q => !(q.event === event && q.handler === handler))
    }
  }

  resize() {
    this._map?.resize()
  }

  destroy() {
    this.markers.forEach(m => m.remove())
    this.markers.clear()
    this._map?.remove()
    this._map = null
    this.highlighted = null
    this.terrainEnabled = false
    this.eventQueue = []
  }

  getZoom() {
    return this._map?.getZoom() ?? 0
  }

  getMarkersInfo() {
    const list: Array<{ id: string, lng: number, lat: number }> = []
    this.markers.forEach((m, id) => {
      const ll = m.getLngLat()
      list.push({ id, lng: ll.lng, lat: ll.lat })
    })
    return list
  }

  getCenter(): LngLat {
    const c = this._map?.getCenter()
    return { lng: c?.lng ?? 0, lat: c?.lat ?? 0 }
  }

  isStyleLoaded() {
    return this._map?.isStyleLoaded() ?? false
  }
}

export const MapboxAdapter = MapboxAdapterClass.getInstance()
