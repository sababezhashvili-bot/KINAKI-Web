'use client'

import { useRef, useState, useCallback, useEffect } from 'react'

interface CustomVideoPlayerProps {
  src: string
  fileName?: string
}

export function CustomVideoPlayer({ src, fileName }: CustomVideoPlayerProps) {
  const videoRef   = useRef<HTMLVideoElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hideTimer  = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const [playing,      setPlaying]      = useState(false)
  const [progress,     setProgress]     = useState(0)
  const [duration,     setDuration]     = useState(0)
  const [currentTime,  setCurrentTime]  = useState(0)
  const [volume,       setVolume]       = useState(1)
  const [muted,        setMuted]        = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isDragging,   setIsDragging]   = useState(false)

  const fmt = (s: number) => {
    if (!isFinite(s) || isNaN(s)) return '0:00'
    const m   = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const scheduleHide = useCallback(() => {
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setShowControls(false), 2800)
  }, [])

  const revealControls = useCallback(() => {
    setShowControls(true)
    if (playing) scheduleHide()
  }, [playing, scheduleHide])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) v.play(); else v.pause()
  }, [])

  const seekTo = useCallback((clientX: number) => {
    const v   = videoRef.current
    const bar = progressRef.current
    if (!v || !bar || !isFinite(v.duration)) return
    const rect  = bar.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    v.currentTime = ratio * v.duration
    setProgress(ratio * 100)
  }, [])

  // Drag-to-scrub
  useEffect(() => {
    if (!isDragging) return
    const onMove = (e: MouseEvent) => seekTo(e.clientX)
    const onUp   = () => setIsDragging(false)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup',   onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup',   onUp)
    }
  }, [isDragging, seekTo])

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value)
    setVolume(val)
    if (videoRef.current) {
      videoRef.current.volume = val
      videoRef.current.muted  = val === 0
      setMuted(val === 0)
    }
  }, [])

  const toggleMute = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    const next = !v.muted
    v.muted = next
    setMuted(next)
  }, [])

  const toggleFS = useCallback(async () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  }, [])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onPlay    = () => { setPlaying(true);  scheduleHide() }
    const onPause   = () => { setPlaying(false); setShowControls(true); clearTimeout(hideTimer.current) }
    const onEnded   = () => { setPlaying(false); setShowControls(true); setProgress(0) }
    const onTimeTick = () => {
      if (!isFinite(v.duration)) return
      setCurrentTime(v.currentTime)
      setProgress((v.currentTime / v.duration) * 100)
    }
    const onMeta = () => setDuration(v.duration)
    const onFS   = () => setIsFullscreen(!!document.fullscreenElement)
    v.addEventListener('play',          onPlay)
    v.addEventListener('pause',         onPause)
    v.addEventListener('ended',         onEnded)
    v.addEventListener('timeupdate',    onTimeTick)
    v.addEventListener('loadedmetadata', onMeta)
    document.addEventListener('fullscreenchange', onFS)
    return () => {
      v.removeEventListener('play',          onPlay)
      v.removeEventListener('pause',         onPause)
      v.removeEventListener('ended',         onEnded)
      v.removeEventListener('timeupdate',    onTimeTick)
      v.removeEventListener('loadedmetadata', onMeta)
      document.removeEventListener('fullscreenchange', onFS)
      clearTimeout(hideTimer.current)
    }
  }, [scheduleHide])

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video bg-black overflow-hidden select-none"
      style={{ cursor: showControls ? 'default' : 'none' }}
      onMouseMove={revealControls}
      onMouseLeave={() => playing && !isDragging && setShowControls(false)}
    >
      {/* Video */}
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-contain"
        preload="metadata"
        onClick={togglePlay}
        style={{ cursor: 'pointer' }}
      />

      {/* Centre play icon (shows when paused) */}
      {!playing && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ background: 'rgba(0,0,0,0.08)' }}
        >
          <div className="w-[72px] h-[72px] rounded-full border border-white/25 bg-black/30 backdrop-blur-md flex items-center justify-center">
            <svg className="w-7 h-7 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z"/>
            </svg>
          </div>
        </div>
      )}

      {/* Controls overlay */}
      <div
        className={`absolute bottom-0 inset-x-0 transition-opacity duration-300 pointer-events-none ${showControls ? 'opacity-100' : 'opacity-0'}`}
      >
        {/* Gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        <div className="relative px-5 md:px-8 pb-5 pt-10 pointer-events-auto">

          {/* ── Progress bar ── */}
          <div
            ref={progressRef}
            className="w-full h-[2px] bg-white/15 cursor-pointer mb-[18px] relative group/bar"
            style={{ transition: 'height 0.15s' }}
            onMouseDown={e => { e.preventDefault(); setIsDragging(true); seekTo(e.clientX) }}
            onMouseEnter={e => {
              if (progressRef.current) progressRef.current.style.height = '3px'
            }}
            onMouseLeave={e => {
              if (progressRef.current && !isDragging) progressRef.current.style.height = '2px'
            }}
          >
            {/* Buffered / elapsed */}
            <div
              className="absolute inset-y-0 left-0 bg-white/75 transition-none"
              style={{ width: `${progress}%` }}
            />
            {/* Scrub knob */}
            <div
              className="absolute top-1/2 w-[13px] h-[13px] rounded-full bg-white shadow pointer-events-none opacity-0 group-hover/bar:opacity-100 transition-opacity"
              style={{ left: `${progress}%`, transform: 'translate(-50%, -50%)' }}
            />
          </div>

          {/* ── Bottom row ── */}
          <div className="flex items-center justify-between gap-4">

            {/* Left cluster */}
            <div className="flex items-center gap-5 min-w-0">

              {/* Play / Pause */}
              <button
                onClick={togglePlay}
                className="text-white/80 hover:text-white transition-colors shrink-0"
                aria-label={playing ? 'Pause' : 'Play'}
              >
                {playing ? (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z"/>
                  </svg>
                )}
              </button>

              {/* Volume icon + slider */}
              <div className="flex items-center gap-2.5">
                <button
                  onClick={toggleMute}
                  className="text-white/60 hover:text-white transition-colors shrink-0"
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted || volume === 0 ? (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>
                    </svg>
                  ) : volume < 0.5 ? (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/>
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                    </svg>
                  )}
                </button>
                <input
                  type="range"
                  min={0} max={1} step={0.05}
                  value={muted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="video-range w-16 hidden sm:block"
                  aria-label="Volume"
                />
              </div>

              {/* Time */}
              <span className="text-white/40 text-[10px] tracking-[0.08em] font-light tabular-nums whitespace-nowrap hidden sm:block">
                {fmt(currentTime)}&nbsp;<span className="text-white/20">/</span>&nbsp;{fmt(duration)}
              </span>
            </div>

            {/* Right cluster */}
            <div className="flex items-center gap-4 shrink-0">
              {fileName && (
                <span className="text-white/20 text-[9px] uppercase tracking-[0.2em] hidden lg:block truncate max-w-[180px]">
                  {fileName}
                </span>
              )}

              {/* Fullscreen */}
              <button
                onClick={toggleFS}
                className="text-white/60 hover:text-white transition-colors"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"/>
                  </svg>
                )}
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
