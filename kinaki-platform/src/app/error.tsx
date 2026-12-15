'use client'

import Link from 'next/link'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <p className="text-[10px] uppercase tracking-[0.3em] text-stone-400 mb-4">Something went wrong</p>
      <h1 className="text-4xl md:text-5xl font-light text-stone-900 mb-6">Unexpected error</h1>
      <div className="w-10 h-px bg-stone-300 mb-8" />
      <div className="flex gap-4">
        <button
          onClick={reset}
          className="bg-stone-900 hover:bg-stone-800 text-white text-[11px] uppercase tracking-[0.25em] px-8 py-3.5 transition-colors"
        >
          Try again
        </button>
        <Link
          href="/"
          className="border border-stone-300 hover:border-stone-900 text-stone-700 text-[11px] uppercase tracking-[0.25em] px-8 py-3.5 transition-colors"
        >
          Home
        </Link>
      </div>
    </div>
  )
}
