'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Folder,
  Tag,
  Image as ImageIcon,
  Map as MapIcon,
  Plus,
  ExternalLink,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Projects', href: '/admin/projects', icon: Folder },
  { label: 'Categories', href: '/admin/categories', icon: Tag },
  { label: 'Media', href: '/admin/media', icon: ImageIcon },
  { label: 'Map Settings', href: '/admin/settings', icon: MapIcon },
]

export default function AdminNav() {
  const pathname = usePathname()
  const isActive = (href: string) =>
    pathname === href || (href !== '/admin/dashboard' && pathname.startsWith(href + '/'))

  // The floating CTA would cover the Save bar on the project editor
  const showAdd = !pathname.startsWith('/admin/projects/')

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 bg-white border-r border-stone-100 flex-col sticky top-12 h-[calc(100vh-3rem)] z-20">
        <nav className="flex-1 px-4 pt-8 space-y-1" aria-label="Admin">
          {NAV_ITEMS.map(item => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-4 px-4 py-3 text-[12px] tracking-wide transition-all group rounded-sm border-l-2',
                  active
                    ? 'text-stone-900 bg-stone-50 border-stone-900'
                    : 'text-stone-500 border-transparent hover:text-stone-900 hover:bg-stone-50'
                )}
              >
                <item.icon
                  size={16}
                  className={cn('transition-colors', active ? 'text-stone-900' : 'text-stone-300 group-hover:text-stone-900')}
                />
                <span className={active ? 'font-normal' : 'font-light'}>{item.label}</span>
              </Link>
            )
          })}
        </nav>
        <div className="p-6 border-t border-stone-50 flex items-center justify-between">
          <p className="text-[10px] text-stone-300 uppercase tracking-widest font-light">KINAKI</p>
          <Link href="/" className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-stone-400 hover:text-stone-900 transition-colors">
            View site <ExternalLink size={11} />
          </Link>
        </div>
      </aside>

      {/* Mobile top tabs */}
      <nav
        className="md:hidden fixed top-12 inset-x-0 z-30 bg-white border-b border-stone-100 flex overflow-x-auto"
        aria-label="Admin"
      >
        {NAV_ITEMS.map(item => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? 'page' : undefined}
            className={cn(
              'shrink-0 px-4 py-3 text-[11px] uppercase tracking-[0.15em] border-b-2',
              isActive(item.href) ? 'text-stone-900 border-stone-900' : 'text-stone-400 border-transparent'
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {showAdd && (
        <Link
          href="/admin/projects/new"
          className="fixed bottom-6 right-6 md:bottom-10 md:right-10 z-[40] flex items-center gap-2.5 bg-stone-900 text-white px-6 py-3.5 text-[11px] uppercase tracking-[0.25em] hover:bg-black transition-colors rounded-full shadow-xl"
        >
          <Plus size={15} />
          Add Project
        </Link>
      )}
    </>
  )
}
