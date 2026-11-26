import { geoMercator, geoPath, type GeoProjection } from 'd3-geo'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery'
import { AIRPORTS, FLIGHTS, progressAt, segment, type LonLat } from './flights'
import { loadWorld, type World } from './world'

const PLANE = new Path2D('M11 0L8.5 1.6L3 2L-2.5 10L-5 10L-2.5 2L-7 1.8L-9 4.5L-10.8 4.5L-9.6 0L-10.8 -4.5L-9 -4.5L-7 -1.8L-2.5 -2L-5 -10L-2.5 -10L3 -2L8.5 -1.6Z')
const CENTRE: LonLat = [74, 22]

/** The landing backdrop: a pastel world with simulated flights drifting across it. */
export function SkyMap() {
  const ref = useRef<HTMLCanvasElement>(null)
  const clock = useRef(0)
  const reduced = usePrefersReducedMotion()
  const [playing, setPlaying] = useState(!reduced)
  const [world, setWorld] = useState<World | null>(null)

  useEffect(() => setPlaying(!reduced), [reduced])
  useEffect(() => {
    let cancelled = false
    // The page reads fine without outlines, so a failed load is only logged.
    loadWorld().then(
      (loaded) => { if (!cancelled) setWorld(loaded) },
      (error: unknown) => console.error('Could not load the map', error),
    )
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const base = document.createElement('canvas')
    const baseContext = base.getContext('2d')!
    const css = getComputedStyle(canvas)
    const color = (name: string) => css.getPropertyValue(name).trim()
    const projection: GeoProjection = geoMercator().precision(0.4)
    let width = 0
    let height = 0
    let ratio = 1
    let frame = 0
    let last = performance.now()

    const paintBase = () => {
      const path = geoPath(projection)
      baseContext.setTransform(ratio, 0, 0, ratio, 0, 0)
      baseContext.fillStyle = color('--map-sea')
      baseContext.fillRect(0, 0, width, height)
      if (!world) return
      const land = new Path2D(path(world.land) ?? '')
      baseContext.save()
      baseContext.translate(4, 6)
      baseContext.fillStyle = color('--map-shadow')
      baseContext.fill(land)
      baseContext.restore()
      baseContext.fillStyle = color('--map-land')
      baseContext.fill(land)
      baseContext.strokeStyle = color('--map-border')
      baseContext.lineWidth = 0.8
      baseContext.stroke(land)
      baseContext.stroke(new Path2D(path(world.borders) ?? ''))
      canvas.dataset.ready = 'true'
    }

    const draw = () => {
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.drawImage(base, 0, 0)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const path = geoPath(projection, context)
      const line = (coordinates: LonLat[]) => {
        context.beginPath()
        path({ type: 'LineString', coordinates })
        context.stroke()
      }
      context.lineCap = 'round'
      for (const airport of Object.values(AIRPORTS)) {
        const point = projection(airport.at)!
        context.beginPath()
        context.arc(point[0], point[1], 2.5, 0, Math.PI * 2)
        context.fillStyle = color('--map-route')
        context.fill()
      }
      for (const flight of FLIGHTS) {
        const t = progressAt(flight, clock.current)
        context.setLineDash([2, 7])
        context.strokeStyle = color('--map-route')
        context.lineWidth = 1.3
        line(segment(flight, 0, 1))
        context.setLineDash([])
        context.strokeStyle = color('--trail')
        const tail = Math.min(t, 0.28)
        for (let i = 0; i < 5; i++) {
          context.globalAlpha = (i + 1) / 5
          context.lineWidth = 1.4 + i * 0.35
          line(segment(flight, t - tail + (tail * i) / 5, t - tail + (tail * (i + 1)) / 5, 10))
        }
        context.globalAlpha = 1

        const here = projection(flight.at(t))!
        const ahead = projection(flight.at(Math.min(1, t + 0.004)))!
        const behind = projection(flight.at(Math.max(0, t - 0.004)))!
        context.save()
        context.translate(here[0], here[1])
        context.rotate(Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]))
        const size = width < 600 ? 1 : 1.25
        context.scale(size, size)
        context.fillStyle = color('--plane')
        context.fill(PLANE)
        context.strokeStyle = color('--ink')
        context.lineWidth = 0.9
        context.stroke(PLANE)
        context.restore()
      }
    }

    const resize = () => {
      ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      for (const target of [canvas, base]) {
        target.width = Math.round(width * ratio)
        target.height = Math.round(height * ratio)
      }
      projection.rotate([-CENTRE[0], 0]).center([0, CENTRE[1]]).scale(Math.max(width, height) / 2.5).translate([width / 2, height / 2])
      paintBase()
      draw()
    }

    // Aircraft move slowly: thirty frames a second is plenty.
    const loop = (now: number) => {
      if (now - last >= 32) {
        clock.current += Math.min(0.1, (now - last) / 1000)
        last = now
        draw()
      }
      frame = requestAnimationFrame(loop)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    if (playing) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [world, playing])

  return (
    <div className="sky">
      <canvas ref={ref} aria-hidden="true" />
      <button type="button" className="sky__toggle" onClick={() => setPlaying((p) => !p)}>
        {playing ? <Pause aria-hidden size={16} /> : <Play aria-hidden size={16} />}
        <span>{playing ? 'Pause flights' : 'Play flights'}</span>
      </button>
    </div>
  )
}
