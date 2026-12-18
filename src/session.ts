import { budget, buildCity, destination, roads, start, type Change } from './city.ts'
import { analyze, type Result, type Setup } from './engine.ts'

export const steps = ['도시 탐색', '이동 조건', '알고리즘 설계', '결과 검증', '도시 개선', '탐구 성찰']
export const inquiryFields = [
  '지도에서 발견한 문제', '내가 해결하고 싶은 문제', '어떤 이동 조건을 중요하게 생각하는가?', '예상되는 결과와 그 이유',
]
export const reflectionFields = [
  '처음 발견한 문제는 무엇인가?', '어떤 판단 기준을 사용했는가?', '실험을 통해 무엇을 수정했는가?',
  '이동거리 격차의 원인은 무엇인가?', '실제 우리 지역에 적용한다면 어떤 개선이 필요한가?',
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
export type Message = { role: 'coach' | 'student'; text: string }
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
}

export function initial(): Session {
  return {
    stage: 0,
    setup: { from: start, to: destination, traveler: 'chair', rules: [], terms: [{ factor: 'distance', weight: '1' }] },
    inquiry: inquiryFields.map(() => ''), rationale: '', reflection: reflectionFields.map(() => ''),
    changes: [], history: [], current: null, messages: [],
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

const key = 'move-ai.v1'
export function loadSession() {
  try {
    const raw = sessionStorage.getItem(key)
    if (raw) {
      const s: Session = JSON.parse(raw)
      buildCity(s.changes)
      if (!steps[s.stage] || !Array.isArray(s.history) || !Array.isArray(s.setup.rules)) throw new Error('저장 형식 오류')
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
