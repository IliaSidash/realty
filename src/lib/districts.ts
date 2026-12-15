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

export const shortDistrict = (city: string, district: string) => district.replace(new RegExp(`^${city} - `), '')
