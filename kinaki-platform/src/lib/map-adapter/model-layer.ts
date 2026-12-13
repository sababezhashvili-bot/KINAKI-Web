/**
 * Renders a glTF/GLB building model on a Mapbox map as a custom 3D layer (three.js).
 * Used both on the public home map and in the admin placement editor, so what the
 * admin sees while placing the model is exactly what visitors see.
 */

export interface ModelPlacement {
  url: string
  lng: number
  lat: number
  /** metres above the ground */
  altitude: number
  /** degrees, clockwise rotation around the vertical axis */
  heading: number
  /** uniform scale multiplier (1 = model authored in metres) */
  scale: number
}

export interface ModelInfo {
  /** bounding-box size in model units (width, height, depth) */
  size: { x: number; y: number; z: number }
}

export interface ModelLayerHandle {
  update(placement: Partial<Omit<ModelPlacement, 'url'>>): void
  /** play the "rise out of the ground" intro animation */
  reveal(): void
  remove(): void
}

const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'

let counter = 0

export async function addModelLayer(
  map: any,
  mapboxgl: any,
  placement: ModelPlacement,
  opts: { onLoaded?: (info: ModelInfo) => void; onError?: (err: unknown) => void; autoReveal?: boolean } = {}
): Promise<ModelLayerHandle> {
  const THREE = await import('three')
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { DRACOLoader } = await import('three/examples/jsm/loaders/DRACOLoader.js')

  const layerId = `kinaki-model-${++counter}`
  let current = { ...placement }
  let revealStart: number | null = opts.autoReveal === false ? null : 0 // 0 → start when first rendered
  let revealed = opts.autoReveal !== false
  let removed = false

  const camera = new THREE.Camera()
  const scene = new THREE.Scene()
  const pivot = new THREE.Group() // heading rotation + scale live here
  scene.add(pivot)

  scene.add(new THREE.AmbientLight(0xffffff, 1.1))
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfb8ad, 0.9))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(60, 120, 80).normalize()
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xffffff, 0.7)
  fill.position.set(-80, 40, -60).normalize()
  scene.add(fill)

  let renderer: any = null

  const applyPlacement = () => {
    pivot.rotation.y = -(current.heading * Math.PI) / 180
  }
  applyPlacement()

  const loader = new GLTFLoader()
  const draco = new DRACOLoader()
  draco.setDecoderPath(DRACO_PATH)
  loader.setDRACOLoader(draco)

  loader.load(
    placement.url,
    (gltf: any) => {
      if (removed) return
      const root = gltf.scene
      // Sit the model on the ground and centre it on its footprint
      const box = new THREE.Box3().setFromObject(root)
      const centre = box.getCenter(new THREE.Vector3())
      root.position.x -= centre.x
      root.position.z -= centre.z
      root.position.y -= box.min.y
      pivot.add(root)
      const size = box.getSize(new THREE.Vector3())
      opts.onLoaded?.({ size: { x: size.x, y: size.y, z: size.z } })
      map.triggerRepaint()
    },
    undefined,
    (err: unknown) => {
      console.error('[ModelLayer] Failed to load model', err)
      opts.onError?.(err)
    }
  )

  const layer = {
    id: layerId,
    type: 'custom' as const,
    renderingMode: '3d' as const,
    onAdd(_m: any, gl: WebGLRenderingContext) {
      renderer = new THREE.WebGLRenderer({
        canvas: map.getCanvas(),
        context: gl,
        antialias: true,
      })
      renderer.autoClear = false
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.0
    },
    render(_gl: WebGLRenderingContext, matrix: number[]) {
      if (!renderer) return

      // Intro animation: grow out of the ground with an ease-out curve
      let k = 1
      if (!revealed) {
        k = 0.0001
      } else if (revealStart !== null) {
        if (revealStart === 0) revealStart = performance.now()
        const t = Math.min(1, (performance.now() - revealStart) / 1400)
        k = Math.max(0.0001, 1 - Math.pow(1 - t, 3))
        if (t >= 1) revealStart = null
        else map.triggerRepaint()
      }

      const origin = mapboxgl.MercatorCoordinate.fromLngLat([current.lng, current.lat], current.altitude)
      const s = origin.meterInMercatorCoordinateUnits() * current.scale

      const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2)
      const m = new THREE.Matrix4().fromArray(matrix)
      const l = new THREE.Matrix4()
        .makeTranslation(origin.x, origin.y, origin.z ?? 0)
        .scale(new THREE.Vector3(s, -s, s * 1))
        .multiply(rotX)
        .multiply(new THREE.Matrix4().makeScale(1, k, 1))

      camera.projectionMatrix = m.multiply(l)
      renderer.resetState()
      renderer.render(scene, camera)
    },
    onRemove() {
      renderer?.dispose?.()
      renderer = null
    },
  }

  map.addLayer(layer)

  return {
    update(next) {
      current = { ...current, ...next }
      applyPlacement()
      map.triggerRepaint()
    },
    reveal() {
      if (revealed && revealStart === null) return
      revealed = true
      revealStart = 0
      map.triggerRepaint()
    },
    remove() {
      removed = true
      try {
        if (map.getLayer(layerId)) map.removeLayer(layerId)
      } catch {}
      draco.dispose()
      pivot.traverse((obj: any) => {
        obj.geometry?.dispose?.()
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []
        mats.forEach((mat: any) => {
          Object.values(mat).forEach((v: any) => v?.isTexture && v.dispose())
          mat.dispose?.()
        })
      })
    },
  }
}
