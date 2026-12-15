'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import MediaManager from './MediaManager'
import PinManager from './PinManager'
import dynamic from 'next/dynamic'
import type { ModelPlacementValue } from './ModelPlacementEditor'

const ModelPlacementEditor = dynamic(() => import('./ModelPlacementEditor'), { ssr: false })

interface ProjectFormProps {
  initialData?: any
  categories: any[]
  allProjects?: any[]
}

export default function ProjectForm({ initialData, categories, allProjects = [] }: ProjectFormProps) {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [slugTouched, setSlugTouched] = useState(!!initialData?.id)
  
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    slug: initialData?.slug || '',
    categoryId: initialData?.categoryId || (categories[0]?.id || ''),
    shortDesc: initialData?.shortDesc || '',
    fullDesc: initialData?.fullDesc || '',
    year: initialData?.year || new Date().getFullYear(),
    city: initialData?.city || 'Tbilisi',
    country: initialData?.country || 'Georgia',
    client: initialData?.client || '',
    area: initialData?.area || '',
    landArea: initialData?.landArea || '',
    buildingArea: initialData?.buildingArea || '',
    designDate: initialData?.designDate
      ? new Date(initialData.designDate).toISOString().split('T')[0]
      : '',
    locationAddress: initialData?.locationAddress || '',
    status: initialData?.status || 'published',
    coverImage: initialData?.coverImage || '',
    featured: initialData?.featured || false,
    latitude: initialData?.latitude ?? initialData?.pin?.lat ?? 42.1,
    longitude: initialData?.longitude ?? initialData?.pin?.lng ?? 44.2,
  })

  const initialModel = (initialData?.media || []).find(
    (m: any) => m.mediaCategory === 'model' || m.fileType === 'model'
  )
  const [modelUrl, setModelUrl] = useState<string | null>(initialModel?.url ?? null)
  const [placement, setPlacement] = useState<ModelPlacementValue>({
    modelLat: initialData?.modelLat ?? initialData?.latitude ?? initialData?.pin?.lat ?? 42.1,
    modelLng: initialData?.modelLng ?? initialData?.longitude ?? initialData?.pin?.lng ?? 44.2,
    modelAltitude: initialData?.modelAltitude ?? 0,
    modelHeading: initialData?.modelHeading ?? 0,
    modelScale: initialData?.modelScale ?? 1,
    camZoom: initialData?.camZoom ?? 17.5,
    camPitch: initialData?.camPitch ?? 65,
    camBearing: initialData?.camBearing ?? -20,
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    if (name === 'slug') setSlugTouched(true)
    setFormError(null)
    setFormData(prev => {
      const next = { ...prev, [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value }
      // New project: derive the slug from the title until the user edits it
      if (name === 'title' && !slugTouched) {
        next.slug = String(value)
          .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
          .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      }
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Strict numeric validation
    const latNum = parseFloat(formData.latitude.toString())
    const lngNum = parseFloat(formData.longitude.toString())
    
    if (!formData.title?.trim()) {
      setFormError('Project title is required')
      return
    }

    if (isNaN(latNum) || isNaN(lngNum)) {
      setFormError('Latitude and longitude must be valid numeric coordinates')
      return
    }

    setIsSaving(true)
    setFormError(null)
    
    try {
      const url = initialData?.id 
        ? `/api/admin/projects/${initialData.id}` 
        : '/api/admin/projects'
        
      const res = await fetch(url, {
        method: initialData?.id ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          ...placement,
          lat: latNum,
          lng: lngNum
        })
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save project server-side')
      }

      if (initialData?.id) {
        // Editing existing project — go back to the list
        router.push('/admin/projects')
        router.refresh()
      } else {
        // New project — go to the edit page so media can be uploaded with the correct projectId
        router.push(`/admin/projects/${data.id}`)
        router.refresh()
      }
    } catch (err: any) {
      console.error('[ProjectForm Error]', err)
      setFormError(`Save failed: ${err.message}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-12 max-w-4xl pb-24 relative">
      {/* Header Info */}
      <section className="bg-white border border-stone-100 p-10 space-y-8">
        <h2 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-400">Basic Information</h2>
        
        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Project Title</label>
            <input
              name="title"
              value={formData.title}
              onChange={handleChange}
              className="w-full bg-stone-50 border border-stone-200 p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900 focus:bg-white transition-all shadow-sm"
              required
              placeholder="Project Name"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Slug (URL)</label>
            <input
              name="slug"
              value={formData.slug}
              onChange={handleChange}
              placeholder="e.g. mountain-retreat"
              className="w-full bg-stone-50 border border-stone-200 p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900 focus:bg-white transition-all shadow-sm"
              required
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Category</label>
            <select
              name="categoryId"
              value={formData.categoryId}
              onChange={handleChange}
              className="w-full bg-stone-50 border border-stone-200 p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
            >
              {categories.length === 0 && (
                <option value="" disabled>No categories — add them in Admin → Categories</option>
              )}
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Status</label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900 appearance-none"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Land Area (m²)</label>
            <input
              type="number"
              name="landArea"
              value={formData.landArea}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="e.g. 500"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Building Area (m²)</label>
            <input
              type="number"
              name="buildingArea"
              value={formData.buildingArea}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="e.g. 250"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Total Area (m²)</label>
            <input
              name="area"
              value={formData.area}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="e.g. 750"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Design Date</label>
            <input
              type="date"
              name="designDate"
              value={formData.designDate}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Year (Completion)</label>
            <input
              type="number"
              name="year"
              value={formData.year}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Client</label>
            <input
              name="client"
              value={formData.client}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="e.g. Private Investor"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">City</label>
            <input
              name="city"
              value={formData.city}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Country</label>
            <input
              name="country"
              value={formData.country}
              onChange={handleChange}
              className="w-full bg-stone-50 border-none p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900"
            />
          </div>
        </div>
      </section>

      {/* Location & Pin Section */}
      <section className="bg-white border border-stone-100 p-10 space-y-8">
        <PinManager
          initialLat={formData.latitude}
          initialLng={formData.longitude}
          allProjects={allProjects}
          onLocationSelect={(lat, lng, address) =>
            setFormData(p => ({
              ...p,
              latitude: lat,
              longitude: lng,
              locationAddress: address || p.locationAddress,
            }))
          }
        />
        {formData.locationAddress && (
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-stone-500">Address (auto-filled)</label>
            <input
              name="locationAddress"
              value={formData.locationAddress}
              onChange={handleChange}
              className="w-full bg-stone-50 border border-stone-200 p-4 text-[13px] font-light outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="Address"
            />
          </div>
        )}
      </section>

      {/* Details Section */}
      <section className="bg-white border border-stone-100 p-10 space-y-8">
        <h2 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-400">Content & Details</h2>
        
        <div className="space-y-2">
          <label className="text-[10px] uppercase tracking-widest text-stone-500">Short Description</label>
          <textarea
            name="shortDesc"
            value={formData.shortDesc}
            onChange={handleChange}
            rows={3}
            className="w-full bg-stone-50 border border-stone-200 p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900 focus:bg-white transition-all shadow-sm resize-none"
            required
            placeholder="A brief overview of the project (visible on map cards)"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] uppercase tracking-widest text-stone-500">Full Description</label>
          <textarea
            name="fullDesc"
            value={formData.fullDesc}
            onChange={handleChange}
            rows={10}
            className="w-full bg-stone-50 border border-stone-200 p-4 text-[14px] font-light outline-none focus:ring-1 focus:ring-stone-900 focus:bg-white transition-all shadow-sm resize-none"
            required
            placeholder="Detailed project description..."
          />
        </div>
      </section>

      {/* Media Management Section */}
      <section className="bg-white border border-stone-100 p-10 space-y-8">
        <MediaManager 
          projectId={initialData?.id} 
          initialMedia={initialData?.media || []} 
          currentCover={formData.coverImage}
          onSetCover={(url) => setFormData(prev => ({ ...prev, coverImage: url }))}
          onMediaChange={(items) => {
            const m = items.find(i => i.mediaCategory === 'model' || i.fileType === 'model')
            setModelUrl(m?.url ?? null)
          }}
        />
      </section>

      {/* 3D model placement on the home map */}
      {initialData?.id && (
        <section className="bg-white border border-stone-100 p-10 space-y-6">
          <div>
            <h2 className="text-[11px] uppercase tracking-[0.3em] font-bold text-stone-900">3D Model on Map</h2>
            <p className="text-[10px] text-stone-400 uppercase tracking-widest mt-1 leading-relaxed">
              When a visitor clicks this project on the map, the camera flies in and the model appears exactly as placed here.
            </p>
          </div>
          {modelUrl ? (
            <ModelPlacementEditor
              modelUrl={modelUrl}
              projectLat={parseFloat(String(formData.latitude)) || placement.modelLat}
              projectLng={parseFloat(String(formData.longitude)) || placement.modelLng}
              value={placement}
              onChange={setPlacement}
            />
          ) : (
            <div className="py-12 border border-dashed border-stone-200 text-center text-[10px] uppercase tracking-[0.2em] text-stone-400">
              Upload a GLB / GLTF file in the “3D Model” tab above to place it on the map
            </div>
          )}
          <p className="text-[10px] text-stone-400 uppercase tracking-widest">Remember to press “Save Project” to store the placement.</p>
        </section>
      )}


      {formError && (
        <p role="alert" className="text-[12px] text-red-600 bg-red-50 border border-red-100 px-5 py-4">{formError}</p>
      )}

      {/* Actions bar — sticks to the bottom so Save is always reachable */}
      <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur border border-stone-100 px-6 md:px-10 py-5 flex flex-wrap gap-4 justify-between items-center shadow-[0_-8px_24px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-8">
          <div className="text-[10px] uppercase tracking-widest text-stone-400">
            Last updated: {initialData?.updatedAt ? new Date(initialData.updatedAt).toLocaleString() : 'Never'}
          </div>
          {initialData?.id && (
            <button
              type="button"
              onClick={async () => {
                if (confirm(`Delete project "${formData.title}"? This action cannot be undone.`)) {
                  const res = await fetch(`/api/admin/projects/${initialData.id}`, { method: 'DELETE' })
                  if (res.ok) router.push('/admin/projects')
                }
              }}
              className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-red-500 hover:text-red-700 font-bold transition-colors border border-red-100 px-4 py-2 rounded-sm"
            >
              <Trash2 size={14} />
              Delete Project
            </button>
          )}
        </div>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-8 py-3 text-[11px] uppercase tracking-[0.2em] text-stone-400 hover:text-stone-900 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="bg-stone-900 text-white px-10 py-3 text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-black transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Project'}
          </button>
        </div>
      </div>
    </form>
  )
}
