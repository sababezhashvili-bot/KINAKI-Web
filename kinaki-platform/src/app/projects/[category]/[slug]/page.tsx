export const dynamic = 'force-dynamic'
export const revalidate = 0

import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { prisma } from '@/lib/db'
import { parseJsonArray } from '@/lib/utils'
import { EditControl } from '@/components/admin/EditControl'
import ProjectGallery from '@/components/map/ProjectGallery'
import { GallerySection } from '@/components/project/GallerySection'
import { ModelSection } from '@/components/project/ModelViewer'

interface Props {
  params: Promise<{ category: string; slug: string }>
}

async function getProject(slug: string) {
  try {
    return await prisma.project.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        categoryId: true,
        shortDesc: true,
        fullDesc: true,
        country: true,
        city: true,
        year: true,
        client: true,
        area: true,
        landArea: true,
        buildingArea: true,
        designDate: true,
        locationAddress: true,
        latitude: true,
        longitude: true,
        status: true,
        coverImage: true,
        metaTitle: true,
        metaDescription: true,
        ogImage: true,
        updatedAt: true,
        category: { select: { name: true, slug: true } },
        media: {
          select: { url: true, fileType: true, mimeType: true, sortOrder: true, is360: true, mediaCategory: true, fileName: true },
          orderBy: { sortOrder: 'asc' }
        }
      },
    })
  } catch (error) {
    console.error('getProject error:', error)
    return null
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  let project: any = null
  try { project = await getProject(slug) } catch {}
  if (!project) return { title: 'Project' }
  return {
    title: project.metaTitle || project.title,
    description: project.metaDescription || project.shortDesc,
    openGraph: {
      title: project.metaTitle || project.title,
      description: project.metaDescription || project.shortDesc,
      images: project.ogImage ? [project.ogImage] : project.coverImage ? [project.coverImage] : [],
    },
    twitter: { card: 'summary_large_image', title: project.metaTitle || project.title },
  }
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug, category: categorySlug } = await params
  let project: any = null
  try { project = await getProject(slug) } catch (error) {
    console.error('ProjectDetailPage fetch error:', error)
  }

  if (!project || project.status === 'archived') notFound()
  if (project.category?.slug !== categorySlug) notFound()

  const allMedia: any[] = project.media || []
  const photos    = allMedia.filter((m: any) => (!m.mediaCategory || m.mediaCategory === 'photo') && !m.is360 && m.fileType !== 'video')
  const panoramas = allMedia.filter((m: any) => m.is360 || m.mediaCategory === 'panorama')
  const videos    = allMedia.filter((m: any) => m.mediaCategory === 'video' || m.fileType === 'video')
  const drawings  = allMedia.filter((m: any) => m.mediaCategory === 'drawing')
  const models    = allMedia.filter((m: any) => m.fileType === 'model' || m.mediaCategory === 'model')

  // Fallback for old schema
  const gallery: string[] = photos.length > 0
    ? photos.map((m: any) => m.url)
    : parseJsonArray(project.gallery || '[]')

  const services = parseJsonArray(project.services || '[]')
  const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN

  return (
    <article className="min-h-screen bg-white">

      {/* ── HERO (full-screen) ──────────────────────────────── */}
      <div className="relative h-screen bg-stone-100 overflow-hidden">
        {project.coverImage && (
          <Image
            src={project.coverImage}
            alt={project.title}
            fill
            priority
            className="object-cover scale-105"
            sizes="100vw"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/60" />

        {/* Category breadcrumb */}
        <div className="absolute top-28 left-8 md:left-16">
          <Link
            href={`/projects/${project.category?.slug}`}
            className="text-[9px] uppercase tracking-[0.4em] text-white/50 hover:text-white/80 transition-colors"
          >
            ← {project.category?.name || 'Projects'}
          </Link>
        </div>

        {/* Title block */}
        <div className="absolute bottom-14 left-8 md:left-16 right-8 md:right-16">
          <EditControl type="edit" label="Edit Hero & Title" href={`/admin/projects/${project.id}`}>
            <p className="text-[9px] uppercase tracking-[0.4em] text-white/40 mb-3">
              {project.city}{project.country ? `, ${project.country}` : ''}
              {project.year ? ` — ${project.year}` : ''}
            </p>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light text-white leading-none tracking-tight max-w-4xl">
              {project.title}
            </h1>
          </EditControl>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-40">
          <div className="w-px h-8 bg-white animate-[pulse_2s_ease-in-out_infinite]" />
        </div>
      </div>

      {/* ── PROJECT INFO ────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 md:px-16 py-20 md:py-28">
        <div className="grid md:grid-cols-3 gap-16 md:gap-20">

          {/* Description */}
          <div className="md:col-span-2 space-y-8">
            <EditControl type="edit" label="Edit Description" href={`/admin/projects/${project.id}`}>
              {project.shortDesc && (
                <p className="text-xl md:text-2xl font-light text-stone-700 leading-relaxed">
                  {project.shortDesc}
                </p>
              )}
              {project.fullDesc && (
                <div className="prose prose-stone font-light text-stone-500 leading-relaxed whitespace-pre-line text-[15px] mt-8 border-t border-stone-100 pt-8">
                  {project.fullDesc}
                </div>
              )}
            </EditControl>
          </div>

          {/* Sidebar metadata */}
          <div className="space-y-8 md:border-l md:border-stone-100 md:pl-10 pt-8 md:pt-0 border-t border-stone-100">
            <EditControl type="edit" label="Edit Metadata" href={`/admin/projects/${project.id}`}>
              <div className="space-y-7">
                {[
                  { label: 'Category', value: project.category?.name },
                  { label: 'Year', value: project.year?.toString() },
                  project.designDate && {
                    label: 'Design Date',
                    value: new Date(project.designDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
                  },
                  { label: 'Location', value: project.locationAddress || `${project.city}, ${project.country}` },
                  project.client && { label: 'Client', value: project.client },
                  project.landArea && { label: 'Land Area', value: `${project.landArea} m²` },
                  project.buildingArea && { label: 'Building Area', value: `${project.buildingArea} m²` },
                  project.area && { label: 'Total Area', value: project.area },
                  services.length > 0 && { label: 'Services', value: services.join('\n') },
                ]
                  .filter(Boolean)
                  .map((item: any) => (
                    <div key={item.label}>
                      <p className="text-[9px] uppercase tracking-[0.3em] text-stone-300 mb-1.5">{item.label}</p>
                      <p className="text-[13px] text-stone-600 font-light whitespace-pre-line leading-relaxed">{item.value}</p>
                    </div>
                  ))}
              </div>
            </EditControl>
          </div>
        </div>
      </div>

      {/* ── PHOTO GALLERY (full-width plansheet) ────────────── */}
      {gallery.length > 0 && (
        <GallerySection images={gallery} title={project.title} />
      )}

      {/* ── VIDEOS ──────────────────────────────────────────── */}
      {videos.length > 0 && (
        <div className="max-w-6xl mx-auto px-6 md:px-16 py-16">
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 mb-10 font-light">Videos</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {videos.map((v: any, i: number) => (
              <div key={i} className="relative aspect-video bg-stone-100 overflow-hidden">
                <video src={v.url} controls className="w-full h-full object-cover" preload="metadata" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 360° PANORAMAS ──────────────────────────────────── */}
      {panoramas.length > 0 && (
        <div className="max-w-6xl mx-auto px-6 md:px-16 py-16">
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 mb-10 font-light">360° Panoramas</h2>
          <ProjectGallery panoramas={panoramas.map((p: any) => p.url)} />
        </div>
      )}

      {/* ── 3D MODELS ───────────────────────────────────────── */}
      {models.length > 0 && (
        <ModelSection models={models} />
      )}

      {/* ── DRAWINGS & PLANS ────────────────────────────────── */}
      {drawings.length > 0 && (
        <div className="max-w-6xl mx-auto px-6 md:px-16 py-16">
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 mb-10 font-light">Drawings & Plans</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {drawings.map((d: any, i: number) => (
              <a
                key={i}
                href={d.url}
                target="_blank"
                rel="noopener noreferrer"
                className="bw-hover-trigger group relative aspect-[3/4] bg-stone-50 border border-stone-100 hover:border-stone-300 overflow-hidden transition-colors duration-300"
              >
                {d.mimeType === 'application/pdf' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                    <svg className="w-8 h-8 text-stone-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="text-[9px] uppercase tracking-widest text-stone-400 text-center px-2 truncate w-full text-center">
                      {d.fileName || 'PDF'}
                    </span>
                  </div>
                ) : (
                  <div className="bw-hover absolute inset-0">
                    <Image src={d.url} alt={d.fileName || `Drawing ${i + 1}`} fill className="object-contain p-3" sizes="25vw" />
                  </div>
                )}
                <div className="absolute bottom-2 inset-x-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span className="block text-center text-[8px] uppercase tracking-widest text-stone-400 bg-white/90 py-1">
                    Open
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ── LOCATION MAP ────────────────────────────────────── */}
      {project.latitude && project.longitude && MAPBOX_TOKEN && (
        <div className="max-w-6xl mx-auto px-6 md:px-16 py-16">
          <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 mb-10 font-light">Location</h2>
          <div className="relative h-72 overflow-hidden bg-stone-100">
            <img
              src={`https://api.mapbox.com/styles/v1/mapbox/light-v11/static/pin-l+171717(${project.longitude},${project.latitude})/${project.longitude},${project.latitude},15,0/1400x290@2x?access_token=${MAPBOX_TOKEN}`}
              alt="Project location"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-4 left-4 bg-white/90 px-4 py-2">
              <p className="text-[10px] uppercase tracking-[0.2em] text-stone-600">
                {project.locationAddress || `${project.city}, ${project.country}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bottom spacer */}
      <div className="h-16" />
    </article>
  )
}
