import { places, type Road } from './city.ts'

export const travelers = {
  chair: {
    name: '휠체어 이용자',
    required: ['계단 없음', '경사도 8% 이하', '엘리베이터 이용 시 정상 작동', '보도 턱 2cm 이하'],
    preferred: ['완만한 경사', '짧은 이동거리'],
  },
  stroller: {
    name: '유아차를 동반한 보호자',
    required: ['계단 없음', '보행로 폭 90cm 이상', '엘리베이터 이용 시 정상 작동'],
    preferred: ['짧은 신호 대기시간', '보도 턱이 적은 경로'],
  },
}
export type Traveler = keyof typeof travelers

export function violations(r: Road, traveler: Traveler) {
  const reasons: string[] = []
  if (r.stairs) reasons.push('계단 있음')
  if (r.lift === 'broken') reasons.push('엘리베이터 고장')
  if (traveler === 'chair') {
    if (r.slope > 8) reasons.push(`경사도 ${r.slope}% (8% 초과)`)
    if (r.curb > 2) reasons.push(`보도 턱 ${r.curb}cm (2cm 초과)`)
  } else if (r.width < 90) reasons.push(`보행로 폭 ${r.width}cm (90cm 미만)`)
  return reasons
}

export const walkers = ['walker', 'chair', 'stroller'] as const
export const walkerNames = { walker: '일반 보행자', chair: '휠체어 이용자', stroller: '유아차 동반 보호자' }
export type Check = { ok: boolean; reasons: string[] }
export type Cross = Record<typeof walkers[number], Check>
// Checks one path against every traveler card; the walker has no required conditions.
export function crossCheck(edges: Road[]): Cross {
  const check = (traveler: Traveler) => {
    const reasons = [...new Set(edges.flatMap(r => violations(r, traveler)))]
    return { ok: !reasons.length, reasons }
  }
  return { walker: { ok: true, reasons: [] }, chair: check('chair'), stroller: check('stroller') }
}

export const variables = {
  distance: '이동거리(m)', slope: '경사도(%)', stairs: '계단 여부',
  lift: '엘리베이터 작동', width: '보행로 폭(cm)', curb: '보도 턱(cm)',
  wait: '신호 대기시간(초)', crossings: '횡단보도 수',
}
export const factors = {
  distance: '이동거리', slope: '경사 부담', crossings: '횡단보도 수', wait: '신호 대기시간',
}
export const operators = ['=', '!=', '>', '>=', '<', '<='] as const
export type Variable = keyof typeof variables
export type Condition = {
  field: Variable; op: typeof operators[number]; value: string; join: 'AND' | 'OR'
}
export type Rule = {
  enabled: boolean; conditions: Condition[]; action: 'block' | 'charge'; extra: string
}
export type Term = { factor: keyof typeof factors; weight: string }
export type Design = { rules: Rule[]; terms: Term[] }
export const isFlag = (key: Variable) => key === 'stairs' || key === 'lift'
export const flagText = (key: Variable, value: string) =>
  key === 'stairs' ? (value === '1' ? '있음' : '없음') : (value === '1' ? '작동' : '고장')

export function describe(rule: Rule, pseudo = false) {
  const expression = rule.conditions.reduce((left, c, index) => {
    const value = isFlag(c.field) ? flagText(c.field, c.value) : c.value || '?'
    const right = `${variables[c.field]} ${c.op} ${value}`
    const join = pseudo ? c.join : c.join === 'AND' ? '그리고' : '또는'
    return index ? `(${left} ${join} ${right})` : right
  }, '')
  const action = rule.action === 'block' ? '통행 불가' : `비용 +${rule.extra || '?'}점`
  const prefix = rule.enabled ? '' : '[비활성] '
  return prefix + (pseudo ? `IF ${expression} THEN ${action}` : `${expression}이면 ${action}`)
}
export const formula = (terms: Term[]) =>
  terms.map(t => `${factors[t.factor]} × ${t.weight || '?'}`).join(' + ') || '항목 없음'

function validNumber(input: string) {
  return input.trim() !== '' && Number.isFinite(Number(input)) && Number(input) >= 0
}
export function validate({ rules, terms }: Design) {
  for (const [i, rule] of rules.entries()) {
    if (!rule.enabled) continue
    for (const c of rule.conditions) {
      if (!validNumber(c.value) || (isFlag(c.field) && (!['=', '!='].includes(c.op) || !['1', '0'].includes(c.value)))) {
        return `규칙 ${i + 1}의 조건값을 확인하세요. 숫자는 0 이상이어야 합니다.`
      }
    }
    if (rule.action === 'charge' && !validNumber(rule.extra)) return `규칙 ${i + 1}의 추가 비용에 0 이상의 수를 입력하세요.`
  }
  if (terms.some(t => !validNumber(t.weight))) return '가중치에 0 이상의 수를 입력하세요.'
  if (!terms.some(t => Number(t.weight) > 0)) return '모든 비용이 0이 됩니다. 양수인 가중치가 하나 이상 필요합니다.'
  return ''
}

function matches(r: Road, c: Condition) {
  if (c.field === 'lift' && r.lift === 'none') return false
  const x = c.field === 'lift' ? Number(r.lift === 'working') : Number(r[c.field])
  const y = Number(c.value)
  switch (c.op) {
    case '=': return x === y
    case '!=': return x !== y
    case '>': return x > y
    case '>=': return x >= y
    case '<': return x < y
    case '<=': return x <= y
  }
}

const termScore = (r: Road, t: Term) => (t.factor === 'slope' ? r.distance * r.slope / 100 : r[t.factor]) * Number(t.weight)
const hits = (r: Road, rule: Rule) => rule.conditions.reduce((left, c, index) => {
  if (!index) return matches(r, c)
  return c.join === 'AND' ? left && matches(r, c) : left || matches(r, c)
}, false)

export function evaluate(r: Road, design: Design) {
  let score = design.terms.reduce((sum, t) => sum + termScore(r, t), 0)
  const blockedBy: number[] = []
  design.rules.forEach((rule, i) => {
    if (!rule.enabled || !hits(r, rule)) return
    if (rule.action === 'block') blockedBy.push(i + 1)
    else score += Number(rule.extra)
  })
  if (!Number.isFinite(score) || score < 0 || score > Number.MAX_SAFE_INTEGER / places.length) {
    throw new Error('비용 계산 범위를 벗어났습니다. 가중치와 추가 비용을 확인하세요.')
  }
  return { score, blockedBy }
}

// Splits a path's burden score into the points each cost term and charge rule contributed.
export function breakdown(edges: Road[], design: Design) {
  const parts = new Map<string, number>()
  const add = (label: string, value: number) => parts.set(label, (parts.get(label) ?? 0) + value)
  for (const t of design.terms) add(factors[t.factor], edges.reduce((sum, r) => sum + termScore(r, t), 0))
  const charges = design.rules.filter(rule => rule.enabled && rule.action === 'charge')
  if (charges.length) add('추가 규칙', edges.reduce((sum, r) =>
    sum + charges.reduce((s, rule) => s + (hits(r, rule) ? Number(rule.extra) : 0), 0), 0))
  return [...parts].map(([label, points]) => ({ label, points }))
}

type Path = { edges: Road[]; distance: number; cost: number }
// For equal costs, prefer the shorter physical path. A null cost removes the edge.
export function dijkstra(city: Road[], from: number, to: number, cost: (r: Road) => number | null): Path | null {
  const best = new Map<number, Path>([[from, { edges: [], distance: 0, cost: 0 }]])
  const visited = new Set<number>()
  const better = (a: Path, b: Path) => a.cost < b.cost || (a.cost === b.cost && a.distance < b.distance)
  while (true) {
    let current: number | undefined
    for (const [id, path] of best) {
      if (!visited.has(id) && (current === undefined || better(path, best.get(current)!))) current = id
    }
    if (current === undefined) return null
    const path = best.get(current)!
    if (current === to) return path
    visited.add(current)
    for (const r of city) {
      if (r.from !== current && r.to !== current) continue
      const next = r.from === current ? r.to : r.from
      if (visited.has(next)) continue
      const weight = cost(r)
      if (weight === null) continue
      if (!Number.isFinite(weight) || weight < 0) throw new Error('도로 비용은 0 이상의 유한한 수여야 합니다.')
      const candidate = { edges: [...path.edges, r], distance: path.distance + r.distance, cost: path.cost + weight }
      const prior = best.get(next)
      if (!prior || better(candidate, prior)) best.set(next, candidate)
    }
  }
}
export const shortest = (city: Road[], from: number, to: number) => dijkstra(city, from, to, r => r.distance)
// Number of traveler cards (max 2) that have at least one path meeting all of their required conditions.
export function passableCards(city: Road[], from: number, to: number) {
  return (['chair', 'stroller'] as const).filter(card => {
    const path = dijkstra(city, from, to, r => crossCheck([r])[card].ok ? r.distance : null)
    return !!path && crossCheck(path.edges)[card].ok
  }).length
}
export type Setup = Design & { from: number; to: number; traveler: Traveler }

export function analyze(city: Road[], setup: Setup) {
  const { from, to, traveler } = setup
  const error = validate(setup)
  if (error) throw new Error(error)
  const costs = new Map(city.map(r => [r, evaluate(r, setup)]))
  const allowed = (r: Road) => !violations(r, traveler).length
  const base = shortest(city, from, to)
  const chosen = dijkstra(city, from, to, r => {
    const c = costs.get(r)!
    return c.blockedBy.length ? null : c.score
  })
  const feasible = dijkstra(city, from, to, r => allowed(r) ? r.distance : null)
  const optimum = dijkstra(city, from, to, r => allowed(r) ? costs.get(r)!.score : null)
  function summarize(path: Path | null) {
    if (!path) return null
    const { distance, edges } = path
    const conflicts = edges.filter(r => !allowed(r)).map(r => ({
      id: r.id, name: r.name, reasons: violations(r, traveler),
    }))
    return {
      ids: edges.map(r => r.id), distance,
      score: edges.reduce((s, r) => s + costs.get(r)!.score, 0),
      extra: base ? distance - base.distance : null,
      rate: base?.distance ? (distance - base.distance) / base.distance * 100 : null,
      conflicts, blocked: conflicts.length,
      slope: Math.max(0, ...edges.map(r => r.slope)),
      crossings: edges.reduce((s, r) => s + r.crossings, 0),
      wait: edges.reduce((s, r) => s + r.wait, 0),
      cross: crossCheck(edges),
    }
  }
  const student = summarize(chosen)
  const excluded = setup.rules.flatMap((_, i) => {
    const count = city.filter(r => costs.get(r)!.blockedBy.includes(i + 1)).length
    return count ? [`규칙 ${i + 1}: ${count}개 구간 제외`] : []
  })
  return {
    base: summarize(base), student,
    shortestValid: feasible?.distance ?? null,
    optimal: !!student && !student.blocked && !!optimum && student.score <= optimum.cost + 1e-9,
    reason: chosen ? '' : `출발지와 목적지가 연결되지 않습니다. ${excluded.join(' · ')}`,
  }
}
export type Result = ReturnType<typeof analyze>
export type Summary = Result['student']
export const format = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? '—' :
  n.toLocaleString('ko-KR', { maximumFractionDigits: 2 })
