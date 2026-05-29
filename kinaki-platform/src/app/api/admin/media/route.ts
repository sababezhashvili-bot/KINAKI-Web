import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { uploadFile, deleteFile } from '@/lib/supabaseStorage'
import { randomUUID } from 'crypto'

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  try {
    const formData = await req.formData()
    const files = formData.getAll('files') as File[]
    const projectId = formData.get('projectId') as string
    const mediaCategory = formData.get('mediaCategory') as string || 'photo'
    const is360 = formData.get('is360') === 'true'

    if (!files.length) return new NextResponse('No files uploaded', { status: 400 })

    const savedMedia = []

    for (const file of files) {
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)

      const fileExtension = file.name.split('.').pop()
      const subfolder = mediaCategory === 'drawing' ? 'drawings' : mediaCategory === 'panorama' ? 'panoramas' : 'uploads'
      const fileName = `${subfolder}/${randomUUID()}.${fileExtension}`

      const url = await uploadFile(buffer, fileName, file.type)

      let fileType = 'image'
      if (file.type.includes('video')) fileType = 'video'
      else if (file.name.endsWith('.glb') || file.name.endsWith('.gltf')) fileType = 'model'
      else if (file.type.includes('gif')) fileType = 'gif'
      else if (file.type === 'application/pdf') fileType = 'pdf'

      const media = await prisma.media.create({
        data: {
          url,
          fileName: file.name,
          fileType,
          mimeType: file.type,
          size: file.size,
          projectId: projectId || null,
          mediaCategory,
          is360: is360 || mediaCategory === 'panorama',
        }
      })
      savedMedia.push(media)
    }

    return NextResponse.json(savedMedia.length === 1 ? savedMedia[0] : savedMedia)
  } catch (error: any) {
    console.error('[ADMIN_MEDIA_POST]', error)
    return new NextResponse(`Upload Error: ${error.message || 'Unknown'}`, { status: 500 })
  }
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  try {
    const media = await prisma.media.findMany({ orderBy: { createdAt: 'desc' } })
    return NextResponse.json(media)
  } catch (error) {
    return new NextResponse('Internal Error', { status: 500 })
  }
}

// PATCH — update sortOrder and/or displaySize for a single media item
export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  try {
    const body = await req.json()
    const { id, sortOrder, displaySize, caption } = body
    if (!id) return new NextResponse('Missing id', { status: 400 })

    const data: Record<string, any> = {}
    if (sortOrder   !== undefined) data.sortOrder   = sortOrder
    if (displaySize !== undefined) data.displaySize = displaySize
    if (caption     !== undefined) data.caption     = caption

    const media = await prisma.media.update({ where: { id }, data })
    return NextResponse.json(media)
  } catch (err: any) {
    console.error('[ADMIN_MEDIA_PATCH]', err)
    return new NextResponse(err?.message ?? 'Internal Error', { status: 500 })
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return new NextResponse('ID missing', { status: 400 })

  try {
    const media = await prisma.media.findUnique({ where: { id } })
    if (!media) return new NextResponse('Not found', { status: 404 })

    // Extract file path from URL: .../media/uploads/uuid.ext → uploads/uuid.ext
    const urlParts = media.url.split('/media/')
    if (urlParts[1]) {
      await deleteFile(urlParts[1])
    }

    await prisma.media.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[ADMIN_MEDIA_DELETE]', error)
    return new NextResponse('Internal Error', { status: 500 })
  }
}
