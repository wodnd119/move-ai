import { destination, roads, start, type Road } from './city.ts'
import { dijkstra } from './engine.ts'
import { residentIds, residents, type Delay, type Resident, type ResidentId } from './residents.ts'
import type { TrialRecord } from './session.ts'

export type Stop = { roadId: string; roadName: string; reason: string; distanceSoFar: number }
export type Run = { arrived: boolean; stopAt?: Stop; time: number; delays: Delay[] }

// Walks the path in order; time = distance/speed + signal wait + delay per segment, stopping at the first block.
export function simulate(edges: Road[], resident: Resident): Run {
  let time = 0
  let distance = 0
  const delays = new Map<string, number>()
  const list = () => [...delays].map(([reason, seconds]) => ({ reason, seconds }))
  for (const r of edges) {
    const check = resident.check(r)
    if (check.block) {
      return { arrived: false, stopAt: { roadId: r.id, roadName: r.name, reason: check.block, distanceSoFar: distance }, time, delays: list() }
    }
    time += r.distance / resident.speed + r.wait + (check.delay ?? 0)
    for (const d of check.delays ?? []) delays.set(d.reason, (delays.get(d.reason) ?? 0) + d.seconds)
    distance += r.distance
  }
  return { arrived: true, time, delays: list() }
}

export type Runs = Record<ResidentId, Run>
export function crossCheck(edges: Road[]): Runs {
  return Object.fromEntries(residentIds.map(id => [id, simulate(edges, residents[id])])) as Runs
}
export const expectedTime = (edges: Road[]) => simulate(edges, residents.walker).time
export const pathOf = (city: Road[], ids: string[]) => ids.flatMap(id => city.filter(r => r.id === id))

// Number of residents who reach the destination on a route; null when there is no route.
export const arrivals = (city: Road[], ids?: string[] | null) =>
  ids ? Object.values(crossCheck(pathOf(city, ids))).filter(r => r.arrived).length : null

export type Candidate = { letter: string; ids: string[]; distance: number; time: number }
const searches: ((r: Road) => number | null)[] = [
  r => r.distance,
  r => r.stairs ? null : r.distance,
  r => r.slope > 8 ? null : r.distance,
  r => residents.chair.check(r).block ? null : r.distance,
  r => r.wait,
]
// Candidate routes come from searches with different criteria, de-duplicated and lettered in search order.
export function candidates(city: Road[], from = start, to = destination): Candidate[] {
  const found: Candidate[] = []
  for (const cost of searches) {
    const path = dijkstra(city, from, to, cost)
    const ids = path?.edges.map(r => r.id)
    if (!path || !ids || found.some(c => c.ids.join() === ids.join())) continue
    found.push({ letter: 'ABCD'[found.length], ids, distance: path.distance, time: expectedTime(path.edges) })
    if (found.length === 4) break
  }
  return found
}

// The 00 trial always compares routes from the residential area to the subway station on the original map.
export const trialRoutes = candidates(roads)

// Number of residents (max 6) who have at least one path they can complete.
export function reachableCount(city: Road[], from: number, to: number) {
  return residentIds.filter(id => !!dijkstra(city, from, to, r => residents[id].check(r).block ? null : r.distance)).length
}

export function clock(seconds: number) {
  const total = Math.round(seconds)
  const m = Math.floor(total / 60), s = total % 60
  return m ? `${m}분 ${s}초` : `${s}초`
}
export const plus = (seconds: number) => `+${clock(seconds)}`

export const routeColors: Record<string, string> = { A: '#2563eb', B: '#d97706', C: '#0d9488', D: '#9333ea' }

// Picks 은/는 by whether the last syllable has a final consonant.
export const topic = (word: string) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? '은' : '는')

// Splits "time over the walker's expected time" into slower speed, stairs and slope, in whole seconds.
export function overExpected(run: Run, expected: number) {
  const diff = Math.round(run.time) - Math.round(expected)
  const delays = run.delays.map(d => ({ reason: d.reason, seconds: Math.round(d.seconds) })).filter(d => d.seconds > 0)
  const speed = diff - delays.reduce((s, d) => s + d.seconds, 0)
  const parts = [...speed > 0 ? [{ reason: '이동 속도', seconds: speed }] : [], ...delays]
  return { diff, parts: parts.map(p => `${p.reason} +${p.seconds}초`) }
}

export function sentence(resident: Resident, run: Run, expected: number) {
  if (run.stopAt) {
    const { roadName, reason, distanceSoFar } = run.stopAt
    return `${topic(resident.name)} '${roadName}'에서 멈췄습니다 (${reason}, 출발 후 ${distanceSoFar}m)`
  }
  const { diff, parts } = overExpected(run, expected)
  return `${topic(resident.name)} ${clock(run.time)} 만에 도착했습니다 (${diff > 0 ? `예상보다 ${plus(diff)}: ${parts.join(', ')}` : '예상과 같음'})`
}

// Result of testing a candidate route with one resident; null until both are chosen.
export function trialTest(list: Candidate[], letter: string, group: ResidentId | '', city: Road[]) {
  const route = list.find(c => c.letter === letter)
  if (!route || !group) return null
  const resident = residents[group]
  const run = simulate(pathOf(city, route.ids), resident)
  // Differs from the app's promise when the resident stops or needs more than the shown time.
  return { route, resident, run, differs: !run.arrived || run.time > route.time + 1 }
}

// Text for the class Padlet: group, recommended route, prediction, actual result and reason.
export function padlet(t: TrialRecord, list: Candidate[]) {
  const test = trialTest(list, t.prediction[1], t.group, roads)
  if (!test) return ''
  const { route, resident, run } = test
  const reason = run.stopAt ? `${run.stopAt.roadName} · ${run.stopAt.reason}` : overExpected(run, route.time).parts.join(', ') || '없음'
  return [
    `[MOVE:AI 1차시] ${resident.group}모둠 · ${resident.name}`,
    `추천 경로: ${route.letter} (${route.distance}m, 예상 ${clock(route.time)})`,
    `예상: ${t.prediction[3].trim()}`,
    `실제 결과: ${sentence(resident, run, route.time)}`,
    `사유: ${reason}`,
  ].join('\n')
}

