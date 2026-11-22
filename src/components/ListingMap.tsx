import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { eur, type Listing } from '@/lib/listings'

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export function ListingMap({ listings }: { listings: Listing[] }) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<{ map: L.Map; markers: L.LayerGroup } | null>(null)

  useEffect(() => {
    const m = L.map(container.current!).setView([34.85, 33.2], 9)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(m)
    map.current = { map: m, markers: L.layerGroup().addTo(m) }
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    if (!map.current) return
    const { map: m, markers } = map.current
    markers.clearLayers()
    const points: [number, number][] = []
    for (const l of listings) {
      if (l.lat === null || l.lng === null) continue
      points.push([l.lat, l.lng])
      L.circleMarker([l.lat, l.lng], { radius: 6, weight: 1, color: l.is_new_build ? '#1d7a3b' : '#0d6b66', fillOpacity: 0.7 })
        .bindPopup(`<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.title)}</a><br>${eur.format(l.price)}`)
        .addTo(markers)
    }
    if (points.length) m.fitBounds(points, { padding: [20, 20], maxZoom: 14 })
  }, [listings])

  return <div ref={container} className="z-0 h-[420px] rounded-xl border" />
}
