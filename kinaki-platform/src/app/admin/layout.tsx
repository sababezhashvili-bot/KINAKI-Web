import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import AdminNav from '@/components/admin/AdminNav'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  return (
    <div className="flex min-h-screen bg-stone-50">
      <AdminNav />
      <main className="flex-1 min-w-0 pt-[calc(3rem+4.5rem)] md:pt-[calc(3rem+3.5rem)]">
        <div className="px-5 md:px-10 pb-28 max-w-[1600px] mx-auto">{children}</div>
      </main>
    </div>
  )
}
