import type { MultiLineString } from 'geojson'
import { feature, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'

type Countries = Topology<{ countries: GeometryCollection<{ name: string }>; land: GeometryCollection }>

// Boundaries in this region are disputed and mapped differently by each country,
// so the lines between these neighbours are not drawn.
const UNDRAWN = new Set(['India', 'Pakistan', 'China', 'Siachen Glacier'])

/** Natural Earth outlines (public domain), loaded after the page is usable. */
export async function loadWorld() {
  const { default: data } = await import('world-atlas/countries-50m.json')
  const world = data as unknown as Countries
  const name = (g: unknown) => (g as { properties?: { name?: string } }).properties?.name ?? ''
  return {
    land: feature(world, world.objects.land),
    borders: mesh(world, world.objects.countries, (a, b) => a !== b && !(UNDRAWN.has(name(a)) && UNDRAWN.has(name(b)))) as MultiLineString,
  }
}

export type World = Awaited<ReturnType<typeof loadWorld>>
