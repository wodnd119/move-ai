import { buildCity, roads, type Road } from './city.ts'
import type { Design, Result, Traveler, Variable } from './engine.ts'
import { crossCheck, pathOf, trialRoutes, trialTest } from './trial.ts'
import { TRIAL, type Experiment, type Message, type Session, type TrialRecord } from './session.ts'

export type AgentContext = Design & {
  stage: number
  traveler: Traveler
  inquiry: string[]
  variables: Variable[]
  result: Result | null
  previous: Experiment[]
  rationale: string
  improved: boolean
  city: Road[]
  trial?: TrialRecord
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
    city: current ? buildCity(current.changes) : roads, trial: s.trial,
  }
}

export const surveyPrompt = '앱이 이 정보를 몰랐다면 누가 영향을 받을까요?'
export const scorePrompt = '이 점수 구성은 누구의 부담을 더 중요하게 보나요?'
export const indicatorPrompt = '어떤 지표를 기준으로 예산을 썼나요? 다른 지표였다면 선택이 달라졌을까요?'

export const trialIntro = '좋은 경로를 고르는 기준은 무엇인가요?'
export const trialChain = [
  '같은 경로인데 왜 결과가 다르게 나타났을까요?',
  '처음 추천한 경로를 여전히 추천할 수 있나요?',
  '처음에 고려하지 못한 정보는 무엇인가요?',
  '이대로 서비스를 출시하면 어떤 일이 생길까요? 직접 해결하고 싶은 문제는 무엇인가요?',
]
// 00 trial: one question per moment (predict → test → class comparison chain). Never names a cause or a route.
function trialSituation({ trial, messages }: AgentContext): { key: string; steps: Steps } {
  const t = trial
  if (!t || t.prediction.some(v => !v.trim()) || !t.group) {
    return { key: 'trial-predict', steps: [trialIntro, '후보 A~D의 거리와 예상 시간 중 무엇을 더 중요하게 보았나요? 그 이유는 무엇인가요?', '내 모둠 주민이 이 길을 직접 걷는다면, 거리와 시간 말고 무엇을 더 알고 싶을까요?'] }
  }
  if (!t.tested) return { key: 'trial-ready', steps: ['테스트를 실행하면 내 모둠 주민은 예상한 시간 안에 도착할까요?', '예상이 맞았는지 확인하려면 결과 카드에서 어떤 숫자를 보면 될까요?', '도착 여부와 소요 시간 중 무엇을 먼저 비교해 볼까요?'] }
  if (!t.compare) {
    return trialTest(trialRoutes, t.prediction[1], t.group, roads)?.differs
      ? { key: 'trial-differ', steps: ['예상과 결과가 다른 이유는 무엇일까요?', '결과 카드에 나온 사유나 늘어난 시간 항목은 무엇인가요?', '후보 경로에 표시된 거리와 예상 시간에는 그 정보가 들어 있었나요?'] }
      : { key: 'trial-same', steps: ['다른 모둠의 주민에게도 같은 결과가 나올까요?', '반 전체 비교를 열기 전에, 결과가 달라질 것 같은 주민이 있나요?', '주민마다 다른 점은 무엇이고, 그것이 결과에 영향을 줄까요?'] }
  }
  const asked = (messages ?? []).filter(m => m.role === 'coach' && m.key?.startsWith('trial-compare-')).length
  const i = Math.min(asked, trialChain.length - 1)
  return { key: `trial-compare-${i}`, steps: [trialChain[i], trialChain[i], trialChain[i]] }
}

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

type Steps = [string, string, string]
// Each situation has three scaffold levels: open question → where to look → concrete comparison. None gives the answer.
const stageSteps: Steps[] = [
  [introductions[0], '도로를 하나 눌러 보세요. 길찾기 앱은 어떤 정보만 보여 주나요?', '앱이 거리만 안다면, 이동 조건이 다른 사람은 어떤 어려움을 겪을까요?'],
  [introductions[1], '이동자 카드의 필수 조건 중 하나를 고르면, 지도에서 그 조건과 관련된 곳은 어디인가요?', '카드의 조건 하나는 도로 상세 정보의 어떤 항목과 연결될까요?'],
  [introductions[2], '카드의 조건 중 \'아예 지나갈 수 없는 것\'과 \'힘들지만 지나갈 수 있는 것\'을 나누면 어떻게 될까요?', '카드의 필수 조건 하나를 IF [변수] [비교] [값] 형식으로 쓰면 어떤 모양일까요?'],
  [introductions[3], '실행하기 전에, 어떤 결과가 나올지 한 문장으로 예상해 볼 수 있나요?', '실행 후 어떤 숫자를 보면 예상이 맞았는지 알 수 있을까요?'],
  [introductions[4], '지금 경로에서 이동자가 통과하지 못하는 구간은 어디였나요?', '그 구간을 바꿀 수 있는 개선 방법은 무엇이 있고, 각각 몇 포인트가 드나요?'],
  [introductions[5], '처음 세운 가설과 마지막 실험 결과 중 달라진 점 하나는 무엇인가요?', '탐구 기록에서 첫 실험과 마지막 실험의 규칙을 비교하면 무엇을 바꿨나요?'],
]
const help: Record<string, string> = {
  '도로 정보 보는 법': '지도에서 흰색 도로를 누르세요. 처음에는 길찾기 앱처럼 이름과 거리만 보여요. 02 단계에서 현장 조사를 하면 경사와 시설 정보도 확인할 수 있어요.',
  '그래프란?': '장소를 점(노드), 길을 선(간선)으로 나타낸 모델이에요. 지도 위의 그래프 탭에서 같은 도시를 비교해 보세요.',
}
export const isHelp = (message?: string) => !!message && message in help

export function situation(ctx: AgentContext): { key: string; steps: Steps } {
  const { stage, rules, terms, variables, result, previous, improved, message, city } = ctx
  if (message && message in help) return { key: 'help', steps: [help[message], help[message], help[message]] }
  if (stage === TRIAL) return trialSituation(ctx)
  if (stage === 5) return { key: 'intro-5', steps: stageSteps[5] }
  if (!result) return message
    ? { key: 'think', steps: ['지금 떠올린 생각을 확인하려면 어떤 자료나 실험이 필요할까요?', '그 생각과 관련된 값은 도로 상세 정보의 어느 항목에서 볼 수 있을까요?', '그 생각을 확인하려면 어떤 두 경로를 비교하면 될까요?'] }
    : { key: `intro-${stage}`, steps: stageSteps[stage] }
  if (improved) return { key: 'improved', steps: ['같은 예산을 다른 시설에 투자했다면 어떤 결과가 나타났을까요?', '개선 전후 지표에서 가장 크게 달라진 값은 무엇인가요?', '다른 시설을 골랐다면 개선 전후 지표 중 무엇이 달라졌을지 어떻게 확인할 수 있을까요?'] }
  if (!result.student) return { key: 'no-path', steps: ['통행 자체가 불가능한 조건과 이동에 부담을 주는 조건을 어떻게 구분할 수 있을까요?', '지금 켜 둔 통행 불가 규칙 중 이동자 카드에 없는 조건이 있나요?', '통행 불가 규칙과 추가 비용 규칙은 경로 탐색에서 각각 어떻게 다르게 작동하나요?'] }
  const stopped = Object.values(crossCheck(pathOf(city, result.student.ids))).some(run => !run.arrived)
  if (!result.student.blocked && stopped) {
    return { key: 'cross', steps: ['다른 주민에게도 이 경로가 적합할까요? \'누구에게 최적인가\' 표를 비교해 보세요.', '표에서 \'멈춤\'이 나온 주민은 누구이고, 사유는 무엇인가요?', '그 사유는 선택한 이동자 카드의 조건에는 없었나요?'] }
  }
  if (distanceOnly(rules, terms)) return { key: 'distance-only', steps: ['거리만 고려하는 기준은 어떤 이동자를 가정하고 있을까요?', '지금 비용함수에 들어간 항목은 무엇이고, 빠진 정보는 무엇인가요?', '이동자 카드의 필수 조건 중 지금 규칙에 반영된 것은 몇 개인가요?'] }
  const last = previous.at(-1)?.result.student
  const changed = previous.length && (last?.ids.join() !== result.student.ids.join() ||
    last?.score !== result.student.score || last?.blocked !== result.student.blocked)
  if (changed && (message || !result.student.blocked)) return { key: 'changed', steps: ['이전 실험과 비교해 어떤 규칙의 변화가 현재 결과에 영향을 미쳤나요?', '탐구 기록에서 이전 실험과 이번 실험의 규칙을 나란히 보면 무엇이 다른가요?', '바뀐 규칙 하나 때문에 제외되거나 비용이 달라진 도로는 어디인가요?'] }
  if (!variables.includes('slope') && (message || !result.student.blocked)) return { key: 'slope', steps: ['거리만 같은 두 경로라도 경사도에 따라 이동 부담이 달라질 수 있을까요?', '지금 경로의 도로 중 경사도가 가장 큰 곳은 몇 %인가요?', '같은 100m라도 경사도가 다르면 이동자의 부담은 어떻게 달라질까요?'] }
  if (result.student.blocked) return { key: 'blocked', steps: ['현재 경로에 포함된 시설 중 선택한 이동자가 이용하기 어려운 곳은 어디일까요?', '결과 검증에서 위반 구간에 표시된 사유는 무엇인가요?', '그 사유를 이동자 카드의 필수 조건과 비교하면, 내 규칙에 빠진 조건은 무엇인가요?'] }
  return { key: 'optimal', steps: ['이 경로는 누구를 기준으로 \'최적\'인가요?', '내 비용함수에서 가장 큰 점수를 차지하는 항목은 무엇인가요?', '가중치를 바꾸면 \'최적\' 경로가 달라질까요? 그렇다면 최적은 누가 정하나요?'] }
}

export const stuckWords = /모르겠|모름|몰라|어려워|어렵|헷갈|힌트|막혔|막혀|도와/
// Scaffold level 1-3, computed from observable signals instead of interpreting the student's text.
// A repeated situation moves up exactly one level; a fresh one starts at 1, or 2 if the student is stuck.
export function scaffold(ctx: AgentContext, key: string): 1 | 2 | 3 {
  if (key === 'help') return 1
  const prev = [...ctx.messages ?? []].reverse().find(m => m.role === 'coach')
  if (prev?.key === key) return Math.min(3, (prev.level ?? 1) + 1) as 1 | 2 | 3
  const stuck = !!ctx.message && stuckWords.test(ctx.message)
  const last = ctx.previous.at(-1)?.result.student
  const now = ctx.result?.student
  const reasons = (s: typeof now) => [...new Set(s?.conflicts.flatMap(c => c.reasons))].sort().join()
  const sameViolation = !!last?.blocked && !!now?.blocked && reasons(last) === reasons(now)
  return stuck || sameViolation ? 2 : 1
}

export function coachTurn(ctx: AgentContext) {
  const { key, steps } = situation(ctx)
  const level = scaffold(ctx, key)
  return { key, level, question: steps[level - 1] }
}

export const demoAgent = {
  label: '규칙 기반 코치 · 데모 모드',
  prompt: (ctx: AgentContext) => coachTurn(ctx).question,
} satisfies Agent
