/**
 * KINAKI Map Adapter — Provider-Agnostic Interface
 *
 * All map interactions go through this interface.
 * Switch providers by changing the implementation, not the callers.
 */

export interface LngLat {
  lng: number
  lat: number
}

export interface MapOptions {
  center: LngLat
  zoom: number
  style?: string
  container: string | HTMLElement
}

export interface MarkerOptions {
  color?: string
  size?: number
  label?: string
  className?: string
  onClick?: () => void
  draggable?: boolean
  onDragEnd?: (coords: LngLat) => void
}

export interface CameraState {
  center: LngLat
  zoom: number
  pitch: number
  bearing: number
}

export interface MapAdapter {
  init(options: MapOptions): Promise<void>
  setStyle(styleUrl: string): void
  flyTo(coords: LngLat, zoom?: number, options?: object): void
  easeTo(coords: LngLat, zoom?: number, options?: object): void
  addMarker(id: string, coords: LngLat, options?: MarkerOptions): void
  removeMarker(id: string): void
  setLayerVisibility(layerId: string, visible: boolean): void
  setPaintProperty(layerId: string, name: string, value: unknown): void
  setFilter(layerId: string, filter: unknown[]): void
  setTerrain(enabled: boolean): void
  setPitch(pitch: number): void
  setWaterHighlight(enabled: boolean): void
  on(event: string, handler: (e?: unknown) => void): void
  off(event: string, handler: (e?: unknown) => void): void
  resize(): void
  destroy(): void
  getZoom(): number
  getCenter(): LngLat
  isStyleLoaded(): boolean
  isReady(): boolean
  getMarkersInfo(): Array<{ id: string, lng: number, lat: number }>
  setMarkerVisibility(id: string, visible: boolean): void
  setMarkerActive(id: string | null): void
  getCamera(): CameraState
  flyToCamera(camera: Partial<CameraState> & { center: LngLat }, options?: object): void
  stopMotion(): void
  /** Select (recolour) the basemap building at a point; null clears. False = nothing found yet. */
  highlightBuildingAt(coords: LngLat | null): boolean
  /** Add a GLB model as a 3D layer. Returns a handle, or null when the map is not ready. */
  addModel(
    placement: import('./model-layer').ModelPlacement,
    opts?: Parameters<typeof import('./model-layer').addModelLayer>[3]
  ): Promise<import('./model-layer').ModelLayerHandle | null>
}

export type MapProvider = 'mapbox' | 'maplibre'
