'use client'

import { useEffect, useRef, useState } from 'react'

// Register the model-viewer web component type for TypeScript
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        alt?: string
        poster?: string
        'auto-rotate'?: boolean | string
        'camera-controls'?: boolean | string
        'shadow-intensity'?: string
        exposure?: string
        'environment-image'?: string
        loading?: string
        reveal?: string
        ar?: boolean | string
        'ar-modes'?: string
        'interaction-prompt'?: string
        style?: React.CSSProperties
      }
    }
  }
}

interface ModelViewerProps {
  src: string
  fileName?: string
}

export function ModelViewer({ src, fileName }: ModelViewerProps) {
  const [scriptLoaded, setScriptLoaded] = useState(false)
  const didLoad = useRef(false)

  useEffect(() => {
    if (didLoad.current) return
    didLoad.current = true

    // Load the model-viewer ES module via dynamic script injection (supports type="module")
    const script = document.createElement('script')
    script.type = 'module'
    script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/3.3.0/model-viewer.min.js'
    script.onload = () => setScriptLoaded(true)
    // If already loaded from a previous render, mark as ready
    if (customElements.get('model-viewer')) {
      setScriptLoaded(true)
    } else {
      document.head.appendChild(script)
    }
  }, [])

  return (
    <div className="relative w-full h-[520px] bg-stone-50 overflow-hidden">
      {!scriptLoaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="text-[10px] uppercase tracking-[0.3em] text-stone-300 animate-pulse">
            Loading 3D model…
          </p>
        </div>
      )}

      {scriptLoaded && (
        <model-viewer
          src={src}
          alt={fileName || '3D model'}
          auto-rotate
          camera-controls
          shadow-intensity="1.2"
          exposure="0.8"
          environment-image="neutral"
          loading="lazy"
          reveal="auto"
          interaction-prompt="auto"
          style={{
            width: '100%',
            height: '100%',
            background: '#f5f5f0',
          }}
        />
      )}

      {/* Label */}
      <div className="absolute bottom-4 left-4 pointer-events-none">
        <p className="text-[9px] uppercase tracking-[0.3em] text-stone-400">
          3D Model · Drag to rotate · Scroll to zoom
        </p>
      </div>
    </div>
  )
}

// ── Section that renders all models ─────────────────────────
interface ModelSectionProps {
  models: Array<{ url: string; fileName?: string }>
}

export function ModelSection({ models }: ModelSectionProps) {
  if (!models.length) return null
  return (
    <div className="mt-0">
      <div className="px-6 md:px-16 pt-16 pb-10">
        <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">
          3D Models
        </h2>
      </div>
      <div className="flex flex-col gap-4 px-6 md:px-16 pb-16">
        {models.map((m, i) => (
          <ModelViewer key={i} src={m.url} fileName={m.fileName} />
        ))}
      </div>
    </div>
  )
}
