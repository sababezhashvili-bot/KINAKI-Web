import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const key = searchParams.get('key')

  if (!key) return new NextResponse('Missing key', { status: 400 })

  try {
    const page = await prisma.page.findUnique({ where: { key } })
    return NextResponse.json(page)
  } catch (error) {
    console.error('[ADMIN_PAGES_GET]', error)
    return new NextResponse('Internal Error', { status: 500 })
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  try {
    const body = await req.json()
    const { key, title, content, metaTitle, metaDesc } = body

    if (!key) return new NextResponse('Missing key', { status: 400 })

    // Only include fields that were explicitly provided — never pass undefined
    // to Prisma because it validates required-field constraints on the create
    // branch of upsert even when only the update path will be taken.
    const updateData: Record<string, any> = {}
    if (title     !== undefined) updateData.title     = title
    if (content   !== undefined) updateData.content   = content
    if (metaTitle !== undefined) updateData.metaTitle = metaTitle
    if (metaDesc  !== undefined) updateData.metaDesc  = metaDesc

    const page = await prisma.page.upsert({
      where:  { key },
      update: updateData,
      create: {
        key,
        title:     title    ?? key,   // required — fall back to key name
        content:   content  ?? '{}',  // required — fall back to empty JSON
        metaTitle: metaTitle ?? null,
        metaDesc:  metaDesc  ?? null,
      },
    })

    return NextResponse.json(page)
  } catch (error: any) {
    console.error('[ADMIN_PAGES_PATCH]', error)
    return new NextResponse(error?.message ?? 'Internal Error', { status: 500 })
  }
}
