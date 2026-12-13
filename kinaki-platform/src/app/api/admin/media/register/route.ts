import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { supabaseAdmin, STORAGE_BUCKET } from '@/lib/supabaseStorage'

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  try {
    const { path, fileName, mimeType, size, mediaCategory, is360, projectId } = await req.json()

    const { data: urlData } = supabaseAdmin.storage.from(STORAGE_BUCKET).getPublicUrl(path)

    let fileType = 'image'
    if (mimeType?.includes('video')) fileType = 'video'
    else if (/\.(glb|gltf)$/i.test(fileName || '') || mediaCategory === 'model') fileType = 'model'
    else if (mimeType === 'application/pdf') fileType = 'pdf'

    const media = await prisma.media.create({
      data: {
        url: urlData.publicUrl,
        fileName: fileName || path.split('/').pop() || 'file',
        fileType,
        mimeType: mimeType || '',
        size: size || 0,
        projectId: projectId || null,
        mediaCategory: mediaCategory || 'photo',
        is360: is360 || mediaCategory === 'panorama',
      }
    })

    return NextResponse.json(media)
  } catch (err: any) {
    console.error('[MEDIA_REGISTER]', err)
    return new NextResponse(`Error: ${err.message}`, { status: 500 })
  }
}
