import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-4">Error 404</p>
      <h1 className="text-4xl md:text-6xl font-light text-stone-900 mb-6">Page not found</h1>
      <div className="w-10 h-px bg-stone-300 mb-8" />
      <p className="text-[14px] font-light text-stone-500 max-w-sm mb-10">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="bg-stone-900 hover:bg-stone-800 text-white text-[11px] uppercase tracking-[0.25em] px-8 py-3.5 transition-colors"
      >
        Back to the map
      </Link>
    </div>
  )
}
