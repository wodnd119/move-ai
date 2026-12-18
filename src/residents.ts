import type { Road } from './city.ts'

export type ResidentId = 'walker' | 'chair' | 'stroller' | 'elder' | 'luggage' | 'crutch'
export type Delay = { reason: string; seconds: number }
export type Check = { block?: string; delay?: number; delays?: Delay[] }

// Declarative limits; both the pass/stop check and the condition text are generated from them.
type Limits = {
  stairs?: 'block' | number
  brokenLift?: boolean
  slopeMax?: number
  curbMax?: number
  widthMin?: number
  climb?: number
}

function checker(limits: Limits) {
  return (r: Road): Check => {
    const reasons: string[] = []
    if (r.stairs && limits.stairs === 'block') reasons.push('계단 있음')
    if (r.lift === 'broken' && limits.brokenLift) reasons.push('엘리베이터 고장')
    if (limits.slopeMax !== undefined && r.slope > limits.slopeMax) reasons.push(`경사도 ${r.slope}% (${limits.slopeMax}% 초과)`)
    if (limits.curbMax !== undefined && r.curb > limits.curbMax) reasons.push(`보도 턱 ${r.curb}cm (${limits.curbMax}cm 초과)`)
    if (limits.widthMin !== undefined && r.width < limits.widthMin) reasons.push(`보행로 폭 ${r.width}cm (${limits.widthMin}cm 미만)`)
    if (reasons.length) return { block: reasons.join(', ') }
    const delays: Delay[] = []
    if (r.stairs && typeof limits.stairs === 'number') delays.push({ reason: '계단', seconds: limits.stairs })
    // distance × slope% ÷ 100 is the height climbed on the segment.
    if (limits.climb && r.slope > 0) delays.push({ reason: '경사', seconds: r.distance * r.slope / 100 * limits.climb })
    return delays.length ? { delay: delays.reduce((s, d) => s + d.seconds, 0), delays } : {}
  }
}

function describeLimits(limits: Limits) {
  const text: string[] = []
  if (limits.stairs === 'block') text.push('계단 통행 불가')
  if (limits.slopeMax !== undefined) text.push(`경사 ${limits.slopeMax}% 초과 통행 불가`)
  if (limits.curbMax !== undefined) text.push(`보도 턱 ${limits.curbMax}cm 초과 통행 불가`)
  if (limits.widthMin !== undefined) text.push(`보행로 폭 ${limits.widthMin}cm 미만 통행 불가`)
  if (limits.brokenLift) text.push('고장 난 엘리베이터 통행 불가')
  if (typeof limits.stairs === 'number') text.push(`계단 구간마다 +${limits.stairs}초`)
  if (limits.climb) text.push(`경사 구간에서 높이 1m 오를 때마다 +${limits.climb}초`)
  return text.length ? text : ['통행 제약 없음']
}

function resident(id: ResidentId, group: number, name: string, speed: number, limits: Limits = {}) {
  return { id, group, name, speed, check: checker(limits), conditions: describeLimits(limits) }
}
export type Resident = ReturnType<typeof resident>

export const residents: Record<ResidentId, Resident> = {
  walker: resident('walker', 1, '일반 성인 보행자', 1.3),
  chair: resident('chair', 2, '휠체어 이용자', 1.0, { stairs: 'block', brokenLift: true, slopeMax: 8, curbMax: 2 }),
  stroller: resident('stroller', 3, '유아차 동반 보호자', 1.1, { stairs: 'block', brokenLift: true, widthMin: 90 }),
  elder: resident('elder', 4, '무릎이 불편한 고령자', 0.9, { slopeMax: 8, stairs: 60, climb: 2 }),
  luggage: resident('luggage', 5, '무거운 짐을 든 여행객', 1.1, { stairs: 45, climb: 1 }),
  crutch: resident('crutch', 6, '목발 사용 학생', 0.8, { stairs: 90, brokenLift: true }),
}
export const residentIds = Object.keys(residents) as ResidentId[]
