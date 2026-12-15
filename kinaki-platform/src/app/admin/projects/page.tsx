import { prisma } from '@/lib/db'
import ProjectListClient from '@/components/admin/ProjectListClient'

export const dynamic = 'force-dynamic'

export default async function AdminProjectsPage() {
  const projects = await prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      category: { select: { name: true, slug: true } },
      pin: { select: { lat: true, lng: true } }
    }
  })

  return (
    <div className="space-y-10">
      <header className="flex justify-between items-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-light text-stone-900">Projects</h1>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-light">Manage your architectural portfolio · {projects.length} total</p>
        </div>
      </header>

      {/* Project Table/Grid - Handled by Client Component */}
      <ProjectListClient projects={JSON.parse(JSON.stringify(projects))} />
    </div>
  )
}
