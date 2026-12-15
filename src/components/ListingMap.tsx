import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { shortDistrict, useDistrictOutlines } from '@/lib/districts'
import { eur, type Listing } from '@/lib/listings'

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const OSM_OUTLINE: L.PathOptions = { color: '#d97706', weight: 2, fillColor: '#f59e0b', fillOpacity: 0.12 }
const LISTINGS_OUTLINE: L.PathOptions = { ...OSM_OUTLINE, dashArray: '6 6' }

const markerStyle = (l: Listing, selected: boolean): L.CircleMarkerOptions => ({
  radius: selected ? 9 : 6,
  weight: selected ? 3 : 1,
  color: selected ? '#dc2626' : l.is_new_build ? '#1d7a3b' : '#0d6b66',
  fillOpacity: selected ? 0.9 : 0.7,
})

interface ListingMapProps {
  listings: Listing[]
  districts: string[]
  selectedId: number | null
  onSelect: (id: number) => void
}

export function ListingMap({ listings, districts, selectedId, onSelect }: ListingMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<{ map: L.Map; markers: L.LayerGroup; outlines: L.LayerGroup } | null>(null)
  const outlines = useDistrictOutlines(districts)
  const markers = useRef(new Map<number, { marker: L.CircleMarker; listing: Listing }>())
  const select = useRef(onSelect)
  select.current = onSelect

  useEffect(() => {
    const m = L.map(container.current!).setView([34.85, 33.2], 9)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(m)
    map.current = { map: m, outlines: L.layerGroup().addTo(m), markers: L.layerGroup().addTo(m) }
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    if (!map.current) return
    const { map: m, markers: layer } = map.current
    layer.clearLayers()
    markers.current.clear()
    const points: [number, number][] = []
    for (const l of listings) {
      if (l.lat === null || l.lng === null) continue
      points.push([l.lat, l.lng])
      const marker = L.circleMarker([l.lat, l.lng], markerStyle(l, false))
        .bindPopup(`<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.title)}</a><br>${eur.format(l.price)}`)
        .on('click', () => select.current(l.id))
        .addTo(layer)
      markers.current.set(l.id, { marker, listing: l })
    }
    if (points.length) m.fitBounds(points, { padding: [20, 20], maxZoom: 14 })
  }, [listings])

  useEffect(() => {
    if (!map.current) return
    const { map: m, outlines: layer } = map.current
    layer.clearLayers()
    if (outlines.length === 0) return
    const bounds = L.latLngBounds([])
    for (const d of outlines) {
      const exact = d.outline_source === 'osm'
      const polygon = L.polygon(d.outline, exact ? OSM_OUTLINE : LISTINGS_OUTLINE)
        .bindTooltip(`${escapeHtml(shortDistrict(d.city, d.district))}${exact ? '' : ' (контур по объявлениям)'}`, { sticky: true })
        .addTo(layer)
      bounds.extend(polygon.getBounds())
    }
    m.fitBounds(bounds, { padding: [20, 20], maxZoom: 15 })
  }, [outlines])

  useEffect(() => {
    for (const [id, { marker, listing }] of markers.current) marker.setStyle(markerStyle(listing, id === selectedId))
    markers.current.get(selectedId ?? -1)?.marker.bringToFront()
  }, [listings, selectedId])

  return <div ref={container} className="z-0 h-[420px] rounded-xl border" />
}
