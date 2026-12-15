import area from '@turf/area'
import booleanPointInPolygon from '@turf/boolean-point-in-polygon'
import { point, polygon } from '@turf/helpers'
import { useEffect, useState } from 'react'
import { db } from './supabase'

export interface District {
  city: string
  district: string
  listings: number
}

let cached: Promise<District[]> | null = null

function loadDistricts(): Promise<District[]> {
  cached ??= Promise.resolve(
    db.from('residential_district_centres').select('city,district,listings').order('district'),
  ).then(({ data, error }) => {
    if (error) {
      cached = null
      throw new Error(error.message)
    }
    return data as District[]
  })
  return cached
}

export function useDistricts(): { districts: District[]; error: string | null } {
  const [districts, setDistricts] = useState<District[]>([])
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    loadDistricts().then(setDistricts, (e: Error) => setError(e.message))
  }, [])
  return { districts, error }
}

export interface DistrictOutline {
  city: string
  district: string
  outline: [number, number][][]
  outline_source: 'osm' | 'listings'
}

export function useDistrictOutlines(names: string[]): DistrictOutline[] {
  const [outlines, setOutlines] = useState<DistrictOutline[]>([])
  const key = [...names].sort().join('|')
  useEffect(() => {
    if (key === '') {
      setOutlines([])
      return
    }
    let current = true
    db.from('residential_district_centres')
      .select('city,district,outline,outline_source')
      .in('district', key.split('|'))
      .not('outline', 'is', null)
      .then(({ data }) => {
        if (current) setOutlines((data ?? []) as DistrictOutline[])
      })
    return () => {
      current = false
    }
  }, [key])
  return outlines
}

const outlinesByCity = new Map<string, Promise<DistrictOutline[]>>()

function loadCityOutlines(city: string): Promise<DistrictOutline[]> {
  let loading = outlinesByCity.get(city)
  if (!loading) {
    loading = Promise.resolve(
      db.from('residential_district_centres')
        .select('city,district,outline,outline_source')
        .eq('city', city)
        .not('outline', 'is', null),
    ).then(({ data, error }) => {
      if (error) {
        outlinesByCity.delete(city)
        throw new Error(error.message)
      }
      return data as DistrictOutline[]
    })
    outlinesByCity.set(city, loading)
  }
  return loading
}

const outlinePolygons = (d: DistrictOutline) =>
  d.outline.map((ring) => {
    const lngLat = ring.map(([lat, lng]) => [lng, lat])
    return polygon([[...lngLat, lngLat[0]!]])
  })

export async function districtAt(lat: number, lng: number, cities: string[]): Promise<DistrictOutline | null> {
  const outlines = (await Promise.all(cities.map(loadCityOutlines))).flat()
  const at = point([lng, lat])
  let best: { district: DistrictOutline; exact: boolean; size: number } | null = null
  for (const d of outlines) {
    const hit = outlinePolygons(d).find((p) => booleanPointInPolygon(at, p))
    if (!hit) continue
    const exact = d.outline_source === 'osm'
    const size = area(hit)
    const better = !best || (exact && !best.exact) || (exact === best.exact && size < best.size)
    if (better) best = { district: d, exact, size }
  }
  return best?.district ?? null
}

export const shortDistrict = (city: string, district: string) => district.replace(new RegExp(`^${city} - `), '')
