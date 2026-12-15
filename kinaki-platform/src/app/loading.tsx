export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center" aria-busy="true" aria-live="polite">
      <div className="w-px h-10 bg-stone-400 animate-[pulse_1.4s_ease-in-out_infinite]" />
      <span className="sr-only">Loading</span>
    </div>
  )
}
