import type { Design, Result, Traveler, Variable } from './engine.ts'
import type { Experiment, Message, Session } from './session.ts'

export type AgentContext = Design & {
  stage: number
  traveler: Traveler
  inquiry: string[]
  variables: Variable[]
  result: Result | null
  previous: Experiment[]
  rationale: string
  improved: boolean
  messages?: Message[]
  message?: string
}
export type Reply = { text: string; source: 'ai' | 'rule' }
export interface Agent {
  label: string
  prompt(context: AgentContext): string | Reply | Promise<string | Reply>
}

export function contextFor(s: Session, message?: string): AgentContext {
  const { traveler, rules, terms } = s.setup
  const current = s.current === null ? null : s.history[s.current]
  return {
    stage: s.stage, traveler, inquiry: s.inquiry, rules, terms,
    variables: [...new Set([
      ...rules.filter(r => r.enabled).flatMap(r => r.conditions.map(c => c.field)),
      ...terms.filter(t => Number(t.weight) > 0).map(t => t.factor),
    ])],
    result: current?.result ?? null, previous: s.history.filter(item => item !== current),
    improved: !!current?.changes.length, rationale: s.rationale, messages: s.messages, message,
  }
}

export const surveyPrompt = '앱이 이 정보를 몰랐다면 누가 영향을 받을까요?'
export const scorePrompt = '이 점수 구성은 누구의 부담을 더 중요하게 보나요?'
export const indicatorPrompt = '어떤 지표를 기준으로 예산을 썼나요? 다른 지표였다면 선택이 달라졌을까요?'

export const introductions = [
  '이 지도와 길찾기 앱에 빠진 정보는 무엇일까요?',
  '선택한 이동자의 입장에서 지도를 다시 보면 어떤 차이가 보이나요?',
  '어떤 경우에 길을 제외하고, 어떤 경우에 비용을 더할지 생각해 보세요.',
  '실험을 실행한 뒤 가설과 실제 결과를 비교해 보세요.',
  '같은 예산으로 어떤 변화를 만들고 싶나요? 도로를 선택해 전후를 살펴보세요.',
  '실험에서 생각이 바뀐 순간이 있었나요? 그 이유를 자신의 말로 적어 보세요.',
]
// No active rule and no positively weighted factor other than distance.
export const distanceOnly = (rules: Design['rules'], terms: Design['terms']) =>
  !rules.some(r => r.enabled) && terms.every(t => t.factor === 'distance' || !(Number(t.weight) > 0))

export const demoAgent = {
  label: '규칙 기반 코치 · 데모 모드',
  prompt({ stage, rules, terms, variables, result, previous, improved, message }) {
    if (message === '도로 정보 보는 법') return '지도에서 흰색 도로를 누르세요. 처음에는 길찾기 앱처럼 이름과 거리만 보여요. 02 단계에서 현장 조사를 하면 경사와 시설 정보도 확인할 수 있어요.'
    if (message === '그래프란?') return '장소를 점(노드), 길을 선(간선)으로 나타낸 모델이에요. 지도 위의 그래프 탭에서 같은 도시를 비교해 보세요.'
    if (stage === 5) return introductions[5]
    if (!result) return message ? '지금 떠올린 생각을 확인하려면 어떤 자료나 실험이 필요할까요?' : introductions[stage]
    if (improved) return '같은 예산을 다른 시설에 투자했다면 어떤 결과가 나타났을까요?'
    if (!result.student) return '통행 자체가 불가능한 조건과 이동에 부담을 주는 조건을 어떻게 구분할 수 있을까요?'
    const cross = result.student.cross
    if (!result.student.blocked && cross && !(cross.chair.ok && cross.stroller.ok)) {
      return '다른 이동자에게도 이 경로가 적합할까요? \'누구에게 최적인가\' 표를 비교해 보세요.'
    }
    if (distanceOnly(rules, terms)) return '거리만 고려하는 기준은 어떤 이동자를 가정하고 있을까요?'
    const last = previous.at(-1)?.result.student
    const changed = previous.length && (last?.ids.join() !== result.student.ids.join() ||
      last?.score !== result.student.score || last?.blocked !== result.student.blocked)
    if (changed && (message || !result.student.blocked)) return '이전 실험과 비교해 어떤 규칙의 변화가 현재 결과에 영향을 미쳤나요?'
    if (!variables.includes('slope') && (message || !result.student.blocked)) return '거리만 같은 두 경로라도 경사도에 따라 이동 부담이 달라질 수 있을까요?'
    if (result.student.blocked) return '현재 경로에 포함된 시설 중 선택한 이동자가 이용하기 어려운 곳은 어디일까요?'
    return '이 경로는 누구를 기준으로 \'최적\'인가요?'
  },
} satisfies Agent
