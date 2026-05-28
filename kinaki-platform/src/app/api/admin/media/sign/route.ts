import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { supabaseAdmin, STORAGE_BUCKET } from '@/lib/supabaseStorage'
import { randomUUID } from 'crypto'

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) return new NextResponse('Unauthorized', { status: 401 })

  try {
    const { fileName, fileType, mediaCategory } = await req.json()

    const ext = fileName?.split('.').pop() || 'bin'
    const subfolder = mediaCategory === 'drawing' ? 'drawings'
      : mediaCategory === 'panorama' ? 'panoramas'
      : mediaCategory === 'model' ? 'models'
      : 'uploads'
    const path = `${subfolder}/${randomUUID()}.${ext}`

    const { data, error } = await supabaseAdmin.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(path)

    if (error || !data) {
      return new NextResponse(`Failed to create upload URL: ${error?.message}`, { status: 500 })
    }

    return NextResponse.json({ signedUrl: data.signedUrl, path })
  } catch (err: any) {
    console.error('[MEDIA_SIGN]', err)
    return new NextResponse(`Error: ${err.message}`, { status: 500 })
  }
}
