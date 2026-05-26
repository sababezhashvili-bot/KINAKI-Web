'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Search } from 'lucide-react'

interface Suggestion {
  id: string
  place_name: string
  center: [number, number] // [lng, lat]
}

interface AddressSearchProps {
  mapboxToken: string
  onSelect: (lat: number, lng: number, placeName: string) => void
  placeholder?: string
}

export default function AddressSearch({ mapboxToken, onSelect, placeholder = 'Search address or place...' }: AddressSearchProps) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const search = async (text: string) => {
    if (!text.trim() || text.length < 2) {
      setSuggestions([])
      setIsOpen(false)
      return
    }
    setLoading(true)
    try {
      const encoded = encodeURIComponent(text)
      const res = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?access_token=${mapboxToken}&limit=5&language=en,ka`
      )
      const data = await res.json()
      const features: Suggestion[] = (data.features || []).map((f: any) => ({
        id: f.id,
        place_name: f.place_name,
        center: f.center,
      }))
      setSuggestions(features)
      setIsOpen(features.length > 0)
    } catch {
      setSuggestions([])
    } finally {
      setLoading(false)
    }
  }

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 350)
  }

  const handleSelect = (s: Suggestion) => {
    setQuery(s.place_name)
    setIsOpen(false)
    setSuggestions([])
    onSelect(s.center[1], s.center[0], s.place_name)
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search size={13} className="absolute left-3 text-stone-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => suggestions.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          className="w-full pl-8 pr-4 py-2 text-[12px] bg-white border border-stone-200 outline-none focus:ring-1 focus:ring-stone-900 text-stone-900 placeholder:text-stone-300"
        />
        {loading && (
          <div className="absolute right-3 w-3 h-3 border border-stone-400 border-t-transparent rounded-full animate-spin" />
        )}
      </div>
      {isOpen && suggestions.length > 0 && (
        <ul className="absolute top-full left-0 right-0 z-50 bg-white border border-stone-200 border-t-0 shadow-lg max-h-48 overflow-y-auto">
          {suggestions.map((s) => (
            <li
              key={s.id}
              onClick={() => handleSelect(s)}
              className="px-4 py-2.5 text-[11px] text-stone-700 hover:bg-stone-50 cursor-pointer border-b border-stone-50 last:border-0 leading-relaxed"
            >
              {s.place_name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
