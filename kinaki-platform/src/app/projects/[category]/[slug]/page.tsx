export const dynamic   = 'force-dynamic'
export const revalidate = 0

import { notFound }   from 'next/navigation'
import Image          from 'next/image'
import Link           from 'next/link'
import type { Metadata } from 'next'
import { prisma }     from '@/lib/db'
import { parseJsonArray } from '@/lib/utils'
import { EditControl }    from '@/components/admin/EditControl'
import ProjectGallery     from '@/components/map/ProjectGallery'
import { GallerySection } from '@/components/project/GallerySection'
import { ModelSection }   from '@/components/project/ModelViewer'
import { CustomVideoPlayer } from '@/components/project/CustomVideoPlayer'

interface Props {
  params: Promise<{ category: string; slug: string }>
}

async function getProject(slug: string) {
  try {
    return await prisma.project.findUnique({
      where: { slug },
      select: {
        id: true, title: true, slug: true, categoryId: true,
        shortDesc: true, fullDesc: true, country: true, city: true,
        year: true, client: true, area: true, landArea: true,
        buildingArea: true, designDate: true, locationAddress: true,
        latitude: true, longitude: true, status: true,
        coverImage: true, metaTitle: true, metaDescription: true,
        ogImage: true, updatedAt: true,
        category: { select: { name: true, slug: true } },
        media: {
          select: {
            url: true, fileType: true, mimeType: true,
            sortOrder: true, displaySize: true, is360: true, mediaCategory: true, fileName: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
      },
    })
  } catch (error) {
    console.error('getProject error:', error)
    return null
  }
}

async function getSiblings(categoryId: string, slug: string) {
  try {
    const list = await prisma.project.findMany({
      where: { categoryId, status: 'published' },
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      select: { slug: true, title: true, coverImage: true },
    })
    if (list.length < 2) return { prev: null, next: null }
    const i = list.findIndex(p => p.slug === slug)
    if (i === -1) return { prev: null, next: null }
    return {
      prev: list[(i - 1 + list.length) % list.length],
      next: list[(i + 1) % list.length],
    }
  } catch {
    return { prev: null, next: null }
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
  if (project.category?.slug !== categorySlug)   notFound()

  const allMedia: any[]  = project.media || []
  const photos    = allMedia.filter((m: any) => (!m.mediaCategory || m.mediaCategory === 'photo') && !m.is360 && m.fileType !== 'video')
  const panoramas = allMedia.filter((m: any) => m.is360 || m.mediaCategory === 'panorama')
  const videos    = allMedia.filter((m: any) => m.mediaCategory === 'video'  || m.fileType === 'video')
  const drawings  = allMedia.filter((m: any) => m.mediaCategory === 'drawing')
  const models    = allMedia.filter((m: any) => m.fileType === 'model' || m.mediaCategory === 'model')

  const gallery: string[] = photos.length > 0
    ? photos.map((m: any) => m.url)
    : parseJsonArray(project.gallery || '[]')

  const { next } = await getSiblings(project.categoryId, project.slug)
  const services  = parseJsonArray(project.services || '[]')
  const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN

  // ── Metadata rows (sidebar) ──────────────────────────────
  const locationStr = project.locationAddress
    || [project.city, project.country].filter(Boolean).join(', ')

  return (
    <article className="min-h-screen bg-white">

      {/* ── HERO (full-screen) ──────────────────────────────── */}
      <div className="relative h-screen bg-stone-100 overflow-hidden">
        {project.coverImage && (
          <Image
            src={project.coverImage}
            alt={project.title}
            fill priority
            className="object-cover scale-105"
            sizes="100vw"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/65" />

        {/* Breadcrumb */}
        <div className="absolute top-28 left-8 md:left-16">
          <Link
            href={`/projects/${project.category?.slug}`}
            className="text-[10px] uppercase tracking-[0.35em] text-white/80 hover:text-white transition-colors drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]"
          >
            ← {project.category?.name || 'Projects'}
          </Link>
        </div>

        {/* Title block */}
        <div className="absolute bottom-14 left-8 md:left-16 right-8 md:right-16">
          <EditControl type="edit" label="Edit Hero & Title" href={`/admin/projects/${project.id}`}>
            <p className="text-[10px] uppercase tracking-[0.35em] text-white/70 mb-3 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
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
        <div className="grid md:grid-cols-3 gap-16 md:gap-24">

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

          {/* ── Metadata sidebar — 2-column grid ── */}
          <div className="md:border-l md:border-stone-100 md:pl-10 pt-8 md:pt-0 border-t border-stone-100">
            <EditControl type="edit" label="Edit Metadata" href={`/admin/projects/${project.id}`}>
              <div>

                {/* Category — full width */}
                {project.category?.name && (
                  <div className="pb-7">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Category</p>
                    <p className="text-[13px] text-stone-700 font-light">{project.category.name}</p>
                  </div>
                )}

                {/* Year + Client — side by side */}
                {(project.year || project.client) && (
                  <div className={`grid gap-x-6 gap-y-7 border-t border-stone-100 py-7 ${project.year && project.client ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {project.year && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Year</p>
                        <p className="text-[13px] text-stone-700 font-light">{project.year}</p>
                      </div>
                    )}
                    {project.client && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Client</p>
                        <p className="text-[13px] text-stone-700 font-light">{project.client}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Location — full width */}
                {locationStr && (
                  <div className="border-t border-stone-100 py-7">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Location</p>
                    <p className="text-[13px] text-stone-700 font-light leading-relaxed">{locationStr}</p>
                    {project.latitude != null && project.longitude != null && (
                      <Link
                        href={`/?project=${project.slug}`}
                        className="inline-block mt-3 text-[10px] uppercase tracking-[0.25em] text-stone-500 hover:text-stone-900 border-b border-stone-300 hover:border-stone-900 pb-0.5 transition-colors"
                      >
                        {models.length > 0 ? 'View in 3D on map →' : 'View on map →'}
                      </Link>
                    )}
                  </div>
                )}

                {/* Area figures + Design Date — 2-col grid */}
                {(project.landArea || project.buildingArea || project.area || project.designDate) && (
                  <div className="grid grid-cols-2 gap-x-6 gap-y-7 border-t border-stone-100 pt-7">
                    {project.landArea && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Land Area</p>
                        <p className="text-[13px] text-stone-700 font-light">{project.landArea} m²</p>
                      </div>
                    )}
                    {project.buildingArea && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Building Area</p>
                        <p className="text-[13px] text-stone-700 font-light">{project.buildingArea} m²</p>
                      </div>
                    )}
                    {project.area && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Total Area</p>
                        <p className="text-[13px] text-stone-700 font-light">{project.area}</p>
                      </div>
                    )}
                    {project.designDate && (
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Design Date</p>
                        <p className="text-[13px] text-stone-700 font-light">
                          {new Date(project.designDate).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Services */}
                {services.length > 0 && (
                  <div className="border-t border-stone-100 pt-7 mt-7">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-1.5">Services</p>
                    <p className="text-[13px] text-stone-700 font-light whitespace-pre-line leading-relaxed">
                      {services.join('\n')}
                    </p>
                  </div>
                )}

              </div>
            </EditControl>
          </div>
        </div>
      </div>

      {/* ── PHOTO GALLERY (WYSIWYG layout from admin editor) ── */}
      {photos.length > 0 && (
        <GallerySection
          media={photos.map((m: any) => ({ url: m.url, displaySize: m.displaySize ?? '1/2' }))}
          title={project.title}
        />
      )}
      {/* Legacy fallback for projects with no media items */}
      {photos.length === 0 && gallery.length > 0 && (
        <GallerySection images={gallery} title={project.title} />
      )}

      {/* ── VIDEOS (full-bleed, custom player) ──────────────── */}
      {videos.length > 0 && (
        <section className="w-full">
          <div className="px-6 md:px-16 pt-16 pb-10">
            <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">Videos</h2>
          </div>
          <div className="flex flex-col gap-[2px] bg-stone-900">
            {videos.map((v: any, i: number) => (
              <CustomVideoPlayer key={i} src={v.url} fileName={v.fileName} />
            ))}
          </div>
        </section>
      )}

      {/* ── 360° PANORAMAS (full-width) ──────────────────────── */}
      {panoramas.length > 0 && (
        <section className="w-full py-16">
          <div className="px-6 md:px-16 mb-10">
            <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">360° Panoramas</h2>
          </div>
          <div className="px-6 md:px-16">
            <ProjectGallery panoramas={panoramas.map((p: any) => p.url)} />
          </div>
        </section>
      )}

      {/* ── 3D MODELS ───────────────────────────────────────── */}
      {models.length > 0 && (
        <ModelSection models={models} />
      )}

      {/* ── DRAWINGS & PLANS (full-bleed) ────────────────────── */}
      {drawings.length > 0 && (
        <section className="w-full">
          <div className="px-6 md:px-16 pt-16 pb-10">
            <h2 className="text-[10px] uppercase tracking-[0.45em] text-stone-400 font-light">Drawings & Plans</h2>
          </div>
          <div className="flex flex-col gap-[2px] bg-stone-100">
            {drawings.map((d: any, i: number) => (
              d.mimeType === 'application/pdf' ? (
                /* ── PDF: embed inline at full width ── */
                <div key={i} className="w-full bg-white">
                  <iframe
                    src={d.url}
                    title={d.fileName || `Drawing ${i + 1}`}
                    className="w-full block"
                    style={{ height: '82vh', border: 'none' }}
                  />
                  <div className="px-6 py-3 border-t border-stone-100 flex items-center justify-between bg-white">
                    <span className="text-[9px] uppercase tracking-[0.2em] text-stone-400">
                      {d.fileName || 'Drawing'}
                    </span>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[9px] uppercase tracking-[0.2em] text-stone-400 hover:text-stone-700 transition-colors"
                    >
                      Open PDF ↗
                    </a>
                  </div>
                </div>
              ) : (
                /* ── Image drawing: show full width ── */
                <div key={i} className="w-full bg-stone-50 relative overflow-hidden group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={d.url}
                    alt={d.fileName || `Drawing ${i + 1}`}
                    className="w-full h-auto block"
                    style={{ maxHeight: '90vh', objectFit: 'contain', objectPosition: 'center' }}
                  />
                  {/* Filename bar */}
                  <div className="px-6 py-3 border-t border-stone-100 bg-white flex items-center justify-between">
                    <span className="text-[9px] uppercase tracking-[0.2em] text-stone-400">
                      {d.fileName}
                    </span>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[9px] uppercase tracking-[0.2em] text-stone-400 hover:text-stone-700 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      Open ↗
                    </a>
                  </div>
                </div>
              )
            ))}
          </div>
        </section>
      )}

      {/* ── LOCATION MAP ────────────────────────────────────── */}
      {project.latitude != null && project.longitude != null && MAPBOX_TOKEN && (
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
                {locationStr}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── NEXT PROJECT ────────────────────────────────────── */}
      {next && (
        <Link
          href={`/projects/${categorySlug}/${next.slug}`}
          className="group relative block h-[46vh] min-h-[320px] overflow-hidden bg-stone-900"
        >
          {next.coverImage && (
            <Image
              src={next.coverImage}
              alt={next.title}
              fill
              sizes="100vw"
              className="object-cover opacity-60 group-hover:opacity-75 group-hover:scale-[1.03] transition-all duration-1000 ease-out"
            />
          )}
          <div className="absolute inset-0 flex flex-col justify-end px-6 md:px-16 pb-12">
            <p className="text-[10px] uppercase tracking-[0.4em] text-white/70 mb-3">Next project</p>
            <p className="text-3xl md:text-5xl font-light text-white tracking-tight">
              {next.title} <span className="inline-block transition-transform duration-500 group-hover:translate-x-2">→</span>
            </p>
          </div>
        </Link>
      )}
    </article>
  )
}
