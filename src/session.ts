import { budget, buildCity, destination, roads, start, type Change, type Road } from './city.ts'
import { analyze, crossCheck, type Result, type Setup } from './engine.ts'
import { residentIds, type ResidentId } from './residents.ts'

export const steps = ['도시 탐색', '이동 조건', '알고리즘 설계', '결과 검증', '도시 개선', '탐구 성찰']
// The 1st-lesson trial sits before 01 as stage -1, so the stage numbers of 01~06 stay unchanged.
export const TRIAL = -1
export const lessons = ['2차시', '2차시', '3차시', '4차시', '5차시', '5차시']
export const predictionFields = ['좋은 경로란 어떤 경로일까?', '추천할 경로(A~D)', '추천 이유', '예상 결과']
export const wrapFields = ['확인한 사실', '발견한 문제', '해결하고 싶은 문제', '필요한 정보']
// tested: the prediction is locked and the route was tested; compare: route letter shown in the class comparison ('' before it).
export type TrialRecord = { prediction: string[]; group: ResidentId | ''; tested: boolean; compare: string; wrap: string[] }
export const inquiryFields = [
  '지도에서 발견한 문제', '내가 해결하고 싶은 문제', '어떤 이동 조건을 중요하게 생각하는가?', '예상되는 결과와 그 이유',
]
export const reflectionFields = [
  '처음 발견한 문제는 무엇인가?', '어떤 판단 기준을 사용했는가?', '실험을 통해 무엇을 수정했는가?',
  '이동거리 격차의 원인은 무엇인가?', '실제 우리 지역에 적용한다면 어떤 개선이 필요한가?',
  '중립적인 알고리즘은 존재할까? 내 알고리즘은 누구를 기준으로 만들었나?',
]

export type Experiment = {
  number: number
  setup: Setup
  rationale: string
  changes: Change[]
  remaining: number
  result: Result
  before: Result | null
}
// source: who wrote a coach message; 'fallback' means the AI failed and a rule-based question was used.
// key/level: the coach situation and scaffold level, used to step up one level when the same situation repeats.
export type Message = { role: 'coach' | 'student'; text: string; source?: 'ai' | 'rule' | 'fallback'; key?: string; level?: 1 | 2 | 3 }
export type Session = {
  stage: number
  setup: Setup
  inquiry: string[]
  rationale: string
  reflection: string[]
  changes: Change[]
  history: Experiment[]
  current: number | null
  messages: Message[]
  surveyed: boolean
  aiCoach: boolean
  trial: TrialRecord
}

export function initial(): Session {
  return {
    stage: TRIAL,
    setup: { from: start, to: destination, traveler: 'chair', rules: [], terms: [{ factor: 'distance', weight: '1' }] },
    inquiry: inquiryFields.map(() => ''), rationale: '', reflection: reflectionFields.map(() => ''),
    changes: [], history: [], current: null, messages: [], surveyed: false, aiCoach: false,
    trial: { prediction: predictionFields.map(() => ''), group: '', tested: false, compare: '', wrap: wrapFields.map(() => '') },
  }
}
export function configure(s: Session, setup: Partial<Setup>): Session {
  return { ...s, setup: { ...s.setup, ...setup }, current: null }
}
export function experiment(s: Session, changes: Change[]): Experiment {
  const result = analyze(buildCity(changes), s.setup)
  return structuredClone({
    number: s.history.length + 1, setup: s.setup, rationale: s.rationale, changes,
    remaining: budget(changes), result, before: changes.length ? analyze(roads, s.setup) : null,
  })
}

// Older saves may predate newer fields; fill them with defaults instead of failing.
const fit = (values: unknown, fields: string[]) =>
  fields.map((_, i) => Array.isArray(values) && typeof values[i] === 'string' ? values[i] : '')
function backfill(result: Result | null, city: Road[]) {
  for (const summary of [result?.base, result?.student]) {
    if (summary && !summary.cross) {
      summary.cross = crossCheck(summary.ids.flatMap(id => city.filter(r => r.id === id)))
    }
  }
}
function normalize(s: Session): Session {
  const history = Array.isArray(s.history) ? s.history : []
  for (const e of history) {
    backfill(e.result, buildCity(e.changes))
    backfill(e.before, roads)
  }
  const surveyed = typeof s.surveyed === 'boolean' ? s.surveyed : history.length > 0
  const t: Partial<TrialRecord> = s.trial && typeof s.trial === 'object' ? s.trial : {}
  const trial: TrialRecord = {
    prediction: fit(t.prediction, predictionFields), wrap: fit(t.wrap, wrapFields),
    group: residentIds.includes(t.group as ResidentId) ? t.group as ResidentId : '',
    tested: t.tested === true, compare: typeof t.compare === 'string' && /^[A-D]$/.test(t.compare) ? t.compare : '',
  }
  if (!trial.group || !trial.prediction[1]) Object.assign(trial, { tested: false, compare: '' })
  return {
    ...s, history, surveyed, trial, aiCoach: s.aiCoach === true,
    inquiry: fit(s.inquiry, inquiryFields), reflection: fit(s.reflection, reflectionFields),
  }
}

const key = 'move-ai.v1'
export function loadSession() {
  try {
    const raw = sessionStorage.getItem(key)
    if (raw) {
      const s = normalize(JSON.parse(raw))
      buildCity(s.changes)
      if ((!steps[s.stage] && s.stage !== TRIAL) || !Array.isArray(s.history) || !Array.isArray(s.setup.rules)) throw new Error('저장 형식 오류')
      return { session: s, error: '' }
    }
  } catch {
    return { session: initial(), error: '저장된 탐구를 읽을 수 없습니다. 브라우저 저장 권한을 확인하거나 초기화하세요.' }
  }
  return { session: initial(), error: '' }
}
export function saveSession(session: Session | null) {
  if (session) sessionStorage.setItem(key, JSON.stringify(session))
  else sessionStorage.removeItem(key)
}
