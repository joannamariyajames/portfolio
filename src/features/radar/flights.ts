import { geoDistance, geoInterpolate } from 'd3-geo'

export type LonLat = [number, number]

/** Real airport positions. The traffic between them is simulated. */
export const AIRPORTS: Record<string, { city: string; at: LonLat }> = {
  DEL: { city: 'Delhi', at: [77.1, 28.57] },
  BOM: { city: 'Mumbai', at: [72.87, 19.09] },
  BLR: { city: 'Bengaluru', at: [77.71, 13.2] },
  MAA: { city: 'Chennai', at: [80.17, 12.99] },
  CCU: { city: 'Kolkata', at: [88.45, 22.65] },
  DXB: { city: 'Dubai', at: [55.36, 25.25] },
  DOH: { city: 'Doha', at: [51.61, 25.27] },
  SIN: { city: 'Singapore', at: [103.99, 1.36] },
  BKK: { city: 'Bangkok', at: [100.75, 13.69] },
  HKG: { city: 'Hong Kong', at: [113.92, 22.31] },
  HND: { city: 'Tokyo', at: [139.78, 35.55] },
  ICN: { city: 'Seoul', at: [126.45, 37.46] },
  SYD: { city: 'Sydney', at: [151.18, -33.94] },
  LHR: { city: 'London', at: [-0.45, 51.47] },
  CDG: { city: 'Paris', at: [2.55, 49.01] },
  FRA: { city: 'Frankfurt', at: [8.57, 50.03] },
  IST: { city: 'Istanbul', at: [28.75, 41.26] },
  SVO: { city: 'Moscow', at: [37.41, 55.97] },
  NBO: { city: 'Nairobi', at: [36.93, -1.32] },
  JNB: { city: 'Johannesburg', at: [28.24, -26.14] },
  CAI: { city: 'Cairo', at: [31.41, 30.12] },
  JFK: { city: 'New York', at: [-73.78, 40.64] },
  SFO: { city: 'San Francisco', at: [-122.38, 37.62] },
  GRU: { city: 'São Paulo', at: [-46.47, -23.43] },
}

const PAIRS = [
  'BLR-DEL', 'DEL-LHR', 'BOM-DXB', 'MAA-SIN', 'DEL-HND', 'BLR-FRA', 'CCU-BKK', 'DXB-JFK', 'SIN-SYD', 'DOH-CDG',
  'HKG-DEL', 'ICN-SIN', 'IST-BOM', 'NBO-BOM', 'JNB-DXB', 'LHR-JFK', 'HND-SFO', 'SVO-DEL', 'CAI-BLR', 'SIN-BLR',
  'DEL-CCU', 'BOM-MAA', 'FRA-HKG', 'SYD-HKG', 'GRU-LHR', 'DXB-BKK', 'CDG-GRU', 'IST-ICN', 'JNB-SIN', 'DEL-BOM',
]

export interface Flight {
  id: string
  from: string
  to: string
  km: number
  /** Starting point along the route, so aircraft are spread out. */
  offset: number
  at: (t: number) => LonLat
}

const EARTH_KM = 6371
/** Simulated ground speed, kilometres per second of screen time. */
const SPEED = 38

export const FLIGHTS: Flight[] = PAIRS.map((pair, i) => {
  const [from, to] = pair.split('-')
  const a = AIRPORTS[from].at
  const b = AIRPORTS[to].at
  return { id: pair, from, to, km: Math.round(geoDistance(a, b) * EARTH_KM), offset: (i * 0.381966) % 1, at: geoInterpolate(a, b) }
})

export const progressAt = (flight: Flight, seconds: number) => {
  // Short hops still take long enough to be followed and clicked.
  const duration = Math.max(45, flight.km / SPEED)
  return (flight.offset + seconds / duration) % 1
}

/** Points along the great circle between two fractions of a route. */
export function segment(flight: Flight, from: number, to: number, steps = 48): LonLat[] {
  return Array.from({ length: steps + 1 }, (_, i) => flight.at(from + ((to - from) * i) / steps))
}

