import { places, roads } from './city.ts'
import { describe, formula, travelers, walkerNames, walkers, type Summary } from './engine.ts'
import { coachTurn, isHelp, stuckWords, type AgentContext, type Reply } from './agent.ts'
import { steps } from './session.ts'

const clip = (text: string, max = 300) => text.trim().slice(0, max)

function route(s: Summary) {
  if (!s) return null
  return {
    거리m: s.distance, 부담점수: s.score, 필수조건위반구간: s.blocked,
    위반사유: [...new Set(s.conflicts.flatMap(c => c.reasons))],
    이동자별: Object.fromEntries(walkers.map(w => [walkerNames[w], s.cross?.[w].ok ? '가능' : `불가(${s.cross?.[w].reasons.join(', ')})`])),
  }
}

// Only a compact, de-identified summary of the activity leaves the browser.
export function brief(ctx: AgentContext, level = coachTurn(ctx).level) {
  const { result } = ctx
  return {
    스캐폴드단계: level, 막힘표현: !!ctx.message && stuckWords.test(ctx.message),
    단계: steps[ctx.stage], 이동자: travelers[ctx.traveler].name, 필수조건: travelers[ctx.traveler].required,
    학생규칙: ctx.rules.map(r => describe(r)), 비용함수: formula(ctx.terms), 시설개선: ctx.improved,
    결과: result && {
      길찾기앱경로: route(result.base), 학생설계경로: route(result.student),
      경로없음사유: result.student ? undefined : result.reason,
      선택한비용기준최적: result.optimal,
    },
    이전실험수: ctx.previous.length,
    탐구문제: ctx.inquiry.map(t => clip(t, 200)).filter(Boolean),
    판단근거: clip(ctx.rationale, 200) || undefined,
    최근대화: ctx.messages?.slice(-4).map(m => `${m.role === 'coach' ? '코치' : '학생'}: ${clip(m.text, 200)}`),
    학생메시지: ctx.message ? clip(ctx.message, 500) : undefined,
  }
}

const banned = ['정답', '편향되', '편향됐', '잘못되', '잘못됐', '옳', '틀렸', '추천', '설치하', '최적 경로는', '→']
const roadNames = [...new Set(roads.map(r => r.name))]
// Returns the AI text only if it is a short Korean question without answers or value judgements.
export function screen(text: unknown) {
  if (typeof text !== 'string') return null
  const clean = text.replace(/\*\*|__|`|^#+\s*/gm, '').replace(/^["'“”]+|["'“”]+$/g, '').trim()
  if (clean.length < 5 || clean.length > 300 || !/[?？]/.test(clean)) return null
  if (banned.some(word => clean.includes(word))) return null
  const named = roadNames.filter(n => clean.includes(n)).length + places.filter(p => clean.includes(p.name)).length
  if (named >= 3) return null
  const letters = clean.replace(/[\s\d\p{P}\p{S}]/gu, '')
  if ((clean.match(/[가-힣]/g)?.length ?? 0) < letters.length * 0.6) return null
  return clean
}

export function remoteAgent(url: string, request: typeof fetch = (...args) => fetch(...args), timeout = 15000): { label: string; prompt(ctx: AgentContext): Promise<Reply> } {
  return {
    label: 'AI 탐구 코치 · Groq',
    async prompt(ctx): Promise<Reply> {
      const { question: situation, level } = coachTurn(ctx)
      if (isHelp(ctx.message)) return { text: situation, source: 'rule' }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeout)
      try {
        const response = await request(url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ situation, brief: brief(ctx, level) }),
        })
        if (!response.ok) throw new Error(`AI 코치 응답 오류 (${response.status})`)
        const text = screen((await response.json())?.text)
        if (!text) throw new Error('AI 코치 응답이 수업 규칙에 맞지 않습니다.')
        return { text, source: 'ai' }
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
