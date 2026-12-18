import { places, type Point, type Road } from './city.ts'

export const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
export function geometry(r: Road) {
  const a = places[r.from], b = places[r.to]
  const m = midpoint(a, b)
  if (r.id.endsWith('-ramp')) {
    if (a.x === b.x) m.x += 17
    else m.y -= 17
  }
  return { a, b, m, line: `M${a.x} ${a.y} L${m.x} ${m.y} ${b.x} ${b.y}` }
}

// Map points walked along a route from `from`, ending at the entrance of the road where the resident stops.
export function routePoints(edges: Road[], from: number, stopId?: string): Point[] {
  const points: Point[] = [places[from]]
  let at = from
  for (const r of edges) {
    if (r.id === stopId) break
    const { a, b, m } = geometry(r)
    const forward = r.from === at
    points.push(m, forward ? b : a)
    at = forward ? r.to : r.from
  }
  return points
}

// Position at progress k (0~1) by length along the polyline.
export function along(points: Point[], k: number): Point {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y))
  let left = Math.max(0, Math.min(1, k)) * lengths.reduce((s, l) => s + l, 0)
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const t = left / lengths[i], a = points[i], b = points[i + 1]
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }
    left -= lengths[i]
  }
  return points[points.length - 1]
}
