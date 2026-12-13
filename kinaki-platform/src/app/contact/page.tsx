export const dynamic   = 'force-dynamic'
export const revalidate = 0

import { prisma } from '@/lib/db'
import type { Metadata } from 'next'
import ContactPageClient from './ContactPageClient'
import { SITE } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with KINAKI studio.',
}

export default async function ContactPage() {
  let page: any = null
  try {
    page = await prisma.page.findUnique({ where: { key: 'contact' } })
  } catch (error) {
    console.error('ContactPage fetch error:', error)
  }

  if (!page) {
    return <ContactPageClient page={{ title: 'Contact', content: '{}' } as any} content={{ phone: SITE.phone }} />
  }

  let content: Record<string, any> = {}
  try { content = JSON.parse(page.content) } catch {}

  // The studio's phone number is fixed site-wide
  content.phone = SITE.phone

  return <ContactPageClient page={page} content={content} />
}
