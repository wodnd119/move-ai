import assert from 'node:assert/strict'
import test from 'node:test'
import { coachTurn, contextFor, demoAgent, introductions } from '../src/agent.ts'
import { brief, remoteAgent, screen } from '../src/llmAgent.ts'
import { experiment, initial, loadSession, type Session } from '../src/session.ts'
import worker, { OFF_TOPIC, SYSTEM_PROMPT } from '../worker/coach-worker.js'

// New sessions open on the 00 trial; most coach tests are about the 01~06 inquiry stages.
const study = (): Session => ({ ...initial(), stage: 0 })

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

test('screen keeps short Korean questions and rejects answers or value judgements', () => {
  assert.equal(screen('**경사도**가 다르면 누구의 부담이 달라질까요?'), '경사도가 다르면 누구의 부담이 달라질까요?')
  assert.equal(screen('경사도를 생각해 보세요.'), null)
  assert.equal(screen('정답은 경로 D예요. 왜일까요?'), null)
  assert.equal(screen('이 알고리즘은 편향됐어요. 그렇지 않나요?'), null)
  assert.equal(screen('엘리베이터를 설치하면 어떨까요?'), null)
  assert.equal(screen('Which route is better for the wheelchair user?'), null)
  assert.equal(screen(42), null)
})

test('remote agent sends a compact brief and falls back to fixed help without calling the AI', async () => {
  const sent: { url: string; body: { situation: string; brief: ReturnType<typeof brief> } }[] = []
  const agent = remoteAgent('https://relay.test', async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) })
    return ok({ text: '이 결과가 누구에게 어떤 의미일까요?' })
  })
  const s = { ...study(), inquiry: ['계단이 많다', '', '', ''] }
  assert.deepEqual(await agent.prompt(contextFor(s)), { text: '이 결과가 누구에게 어떤 의미일까요?', source: 'ai' })
  assert.equal(sent[0].url, 'https://relay.test')
  assert.equal(sent[0].body.situation, demoAgent.prompt(contextFor(s)))
  assert.deepEqual(sent[0].body.brief.탐구문제, ['계단이 많다'])
  const help = await agent.prompt(contextFor(s, '그래프란?'))
  assert.equal(typeof help === 'object' && help.source, 'rule')
  assert.equal(sent.length, 1)
})

test('remote agent throws on failures and filtered replies so the app can fall back', async () => {
  const ctx = contextFor(study())
  await assert.rejects(remoteAgent('u', async () => new Response('', { status: 502 })).prompt(ctx))
  await assert.rejects(remoteAgent('u', async () => ok({ text: '정답은 경로 B입니다.' })).prompt(ctx))
  await assert.rejects(remoteAgent('u', async () => { throw new TypeError('offline') }).prompt(ctx))
  const slow = remoteAgent('u', (_url, init) => new Promise((_, reject) =>
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))), 20)
  await assert.rejects(slow.prompt(ctx))
})

test('old sessions load with the AI coach switched off', () => {
  const old = { ...initial() } as Partial<ReturnType<typeof initial>>
  delete old.aiCoach
  const real = globalThis.sessionStorage
  Object.assign(globalThis, { sessionStorage: { getItem: () => JSON.stringify(old) } })
  try {
    assert.equal(loadSession().session?.aiCoach, false)
  } finally {
    Object.assign(globalThis, { sessionStorage: real })
  }
})

test('relay worker checks origin, input and key, then calls Groq with the key on the server only', async () => {
  const env = { GROQ_API_KEY: 'test-key' }
  const origin = 'https://wodnd119.github.io'
  const call = (init: RequestInit & { origin?: string; ip?: string }, e: Record<string, string> = env) =>
    worker.fetch(new Request('https://relay.test', {
      ...init, headers: { Origin: init.origin ?? origin, 'CF-Connecting-IP': init.ip ?? '1.1.1.1', 'Content-Type': 'application/json' },
    }), e)
  const body = JSON.stringify({ situation: '기본 질문?', brief: { 단계: '결과 검증' } })
  const real = globalThis.fetch
  let upstream: { url: string; init: RequestInit } | undefined
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    upstream = { url, init }
    return ok({ choices: [{ message: { content: ' 누구의 이동을 기준으로 삼았나요? ' } }] })
  }) as typeof fetch
  try {
    assert.equal((await call({ method: 'POST', body, origin: 'https://evil.test' })).status, 403)
    const pre = await call({ method: 'OPTIONS' })
    assert.equal(pre.status, 204)
    assert.equal(pre.headers.get('Access-Control-Allow-Origin'), origin)
    assert.equal((await call({ method: 'POST', body }, {})).status, 500)
    assert.equal((await call({ method: 'POST', body: '{"situation":1}' })).status, 400)
    assert.equal((await call({ method: 'POST', body: 'x'.repeat(9000) })).status, 413)
    const res = await call({ method: 'POST', body })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { text: '누구의 이동을 기준으로 삼았나요?' })
    assert.equal(upstream?.url, 'https://api.groq.com/openai/v1/chat/completions')
    assert.equal((upstream?.init.headers as Record<string, string>).Authorization, 'Bearer test-key')
    const sentBody = JSON.parse(String(upstream?.init.body))
    assert.equal(sentBody.messages[0].content, SYSTEM_PROMPT)
    assert.equal(sentBody.reasoning_effort, 'low')
    assert.match(sentBody.messages[1].content, /학생의 방금 메시지: \(없음/)
    assert.ok(screen(`${OFF_TOPIC} 지금 떠올린 생각을 확인하려면 어떤 자료나 실험이 필요할까요?`))
    const asked = JSON.stringify({ situation: '기본 질문?', brief: { 단계: '결과 검증', 학생메시지: '이상기체방정식 설명해 줘' } })
    await call({ method: 'POST', body: asked, ip: '3.3.3.3' })
    const user = JSON.parse(String(upstream?.init.body)).messages[1].content
    assert.match(user, /학생의 방금 메시지: 이상기체방정식 설명해 줘/)
    assert.doesNotMatch(user.split('학생 활동 기록')[1], /이상기체/)
    assert.doesNotMatch(await (await call({ method: 'POST', body })).text(), /test-key/)
    const statuses = []
    for (let i = 0; i < 22; i++) statuses.push((await call({ method: 'POST', body, ip: '9.9.9.9' })).status)
    assert.equal(statuses.at(-1), 429)
    globalThis.fetch = (async () => new Response('', { status: 401 })) as typeof fetch
    assert.equal((await call({ method: 'POST', body, ip: '2.2.2.2' })).status, 502)
  } finally {
    globalThis.fetch = real
  }
})

test('scaffold rises when the same situation repeats, the student is stuck, or the same violation recurs', () => {
  const s = study()
  assert.deepEqual(coachTurn(contextFor(s)), { key: 'intro-0', level: 1, question: introductions[0] })
  const asked = (key: string, level?: 1 | 2 | 3): Session => ({ ...s, messages: [{ role: 'coach', text: '', key, level }, { role: 'student', text: '음' }] })
  assert.equal(coachTurn(contextFor(asked('intro-0'))).level, 2)
  assert.match(demoAgent.prompt(contextFor(asked('intro-0'))), /도로를 하나 눌러/)
  assert.equal(coachTurn(contextFor(asked('intro-0', 3))).level, 3)
  assert.equal(coachTurn(contextFor(asked('think'))).level, 1)
  assert.deepEqual(coachTurn(contextFor(s, '잘 모르겠어요')), { key: 'think', level: 2, question: coachTurn(contextFor(s, '잘 모르겠어요')).question })
  // Being stuck in a repeated situation still moves up only one level.
  assert.equal(coachTurn(contextFor(asked('think', 1), '모르겠어요')).level, 2)
  assert.equal(coachTurn(contextFor(asked('think', 2), '모르겠어요')).level, 3)
  assert.equal(coachTurn(contextFor(s, '그래프란?')).level, 1)

  const first = { ...s, history: [experiment(s, [])], current: 0 }
  assert.equal(coachTurn(contextFor(first)).level, 1)
  const again = { ...first, history: [...first.history, experiment(first, [])], current: 1 }
  assert.deepEqual([coachTurn(contextFor(again)).key, coachTurn(contextFor(again)).level], ['distance-only', 2])
  assert.equal(brief(contextFor(again)).스캐폴드단계, 2)
})
