import { getServerSession } from 'next-auth'
import { authOptions } from './auth'
import { prisma } from './db'

export interface MapModel {
  url: string
  lat: number
  lng: number
  altitude: number
  heading: number
  scale: number
}

export interface MapCamera {
  zoom: number
  pitch: number
  bearing: number
}

export async function getMapData() {
  try {
    // Visitors only see published work; the signed-in admin also sees drafts.
    let isAdmin = false
    try {
      const session = await getServerSession(authOptions)
      isAdmin = !!session
    } catch {}

    const projects = await prisma.project.findMany({
      where: { status: isAdmin ? { in: ['published', 'draft'] } : 'published' },
      select: {
        id: true,
        slug: true,
        title: true,
        shortDesc: true,
        coverImage: true,
        city: true,
        country: true,
        year: true,
        area: true,
        landArea: true,
        buildingArea: true,
        status: true,
        category: { select: { name: true, slug: true } },
        latitude: true,
        longitude: true,
        modelLat: true,
        modelLng: true,
        modelAltitude: true,
        modelHeading: true,
        modelScale: true,
        camZoom: true,
        camPitch: true,
        camBearing: true,
        pin: { select: { lat: true, lng: true } },
        media: {
          where: { OR: [{ mediaCategory: 'model' }, { fileType: 'model' }] },
          select: { url: true },
          orderBy: { sortOrder: 'asc' },
          take: 1,
        },
      },
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    })

    const extraPins = await prisma.pin.findMany({
      where: { projectId: null, visible: true },
      select: { id: true, title: true, lat: true, lng: true, styleType: true },
    })

    const transformedProjects = projects
      .filter(p => (p.latitude !== null && p.longitude !== null) || p.pin !== null)
      .map(p => {
        const lat = Number(p.latitude ?? p.pin?.lat)
        const lng = Number(p.longitude ?? p.pin?.lng)
        const modelUrl = p.media[0]?.url
        const model: MapModel | null = modelUrl
          ? {
              url: modelUrl,
              lat: p.modelLat ?? lat,
              lng: p.modelLng ?? lng,
              altitude: p.modelAltitude,
              heading: p.modelHeading,
              scale: p.modelScale,
            }
          : null
        const camera: MapCamera = { zoom: p.camZoom, pitch: p.camPitch, bearing: p.camBearing }

        return {
          id: p.id,
          slug: p.slug,
          title: p.title,
          category: p.category?.name || 'Uncategorized',
          categorySlug: p.category?.slug || '',
          shortDesc: p.shortDesc || '',
          coverImage: p.coverImage || '',
          city: p.city || '',
          country: p.country || '',
          year: p.year || new Date().getFullYear(),
          area: p.area || null,
          landArea: p.landArea || null,
          buildingArea: p.buildingArea || null,
          isDraft: p.status !== 'published',
          lat,
          lng,
          model,
          camera,
          type: 'project' as const,
        }
      })

    const transformedPins = extraPins.map(pin => ({
      id: pin.id,
      slug: `pin-${pin.id}`,
      title: pin.title || 'Pinned Location',
      category: 'Location',
      categorySlug: 'pin',
      shortDesc: '',
      coverImage: '',
      city: '',
      country: '',
      year: new Date().getFullYear(),
      area: null,
      landArea: null,
      buildingArea: null,
      isDraft: false,
      lat: Number(pin.lat),
      lng: Number(pin.lng),
      model: null,
      camera: null,
      type: 'pin' as const,
    }))

    return [...transformedProjects, ...transformedPins]
  } catch (error) {
    console.error('[getMapData] Error:', error)
    return []
  }
}

export type MapObject = Awaited<ReturnType<typeof getMapData>>[number]
