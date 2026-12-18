import assert from 'node:assert/strict'
import test from 'node:test'
import { destination, preview, projects, roads, start, type Project } from '../src/city.ts'
import { shortest, violations } from '../src/engine.ts'
import { residents } from '../src/residents.ts'
import { candidates, crossCheck, expectedTime, pathOf, reachableCount, sentence, simulate, trialRoutes } from '../src/trial.ts'
import { coachTurn, contextFor, trialChain, trialIntro } from '../src/agent.ts'
import { screen } from '../src/llmAgent.ts'
import { initial, loadSession, TRIAL, type Session } from '../src/session.ts'
import { arrivals, padlet } from '../src/trial.ts'

test('wheelchair and stroller residents stop exactly where violations() reports a problem', () => {
  const variants = roads.flatMap(r => [r, ...(Object.keys(projects) as Project[]).flatMap(k => preview(r, k)?.road ?? [])])
  for (const r of variants) {
    for (const card of ['chair', 'stroller'] as const) {
      assert.equal(residents[card].check(r).block, violations(r, card).join(', ') || undefined, `${r.name} ${card}`)
    }
  }
  assert.deepEqual(residents.elder.conditions, ['경사 8% 초과 통행 불가', '계단 구간마다 +60초', '경사 구간에서 높이 1m 오를 때마다 +2초'])
  assert.deepEqual(residents.walker.conditions, ['통행 제약 없음'])
})

test('on the shortest route the walker arrives, wheels stop at the stairs and others arrive later', () => {
  const edges = shortest(roads, start, destination)!.edges
  const runs = crossCheck(edges)
  assert.equal(runs.walker.arrived, true)
  assert.equal(runs.walker.time, expectedTime(edges))
  assert.ok(Math.abs(runs.walker.time - (300 / 1.3 + 35 + 25)) < 1e-9)
  for (const id of ['chair', 'stroller'] as const) {
    assert.equal(runs[id].arrived, false)
    assert.deepEqual(runs[id].stopAt, { roadId: '6-7', roadName: '공원 계단길', reason: '계단 있음', distanceSoFar: 125 })
  }
  for (const id of ['elder', 'luggage', 'crutch'] as const) {
    assert.equal(runs[id].arrived, true)
    assert.ok(runs[id].time > runs.walker.time)
    assert.ok(runs[id].delays.some(d => d.reason === '계단'))
  }
  const elder = simulate(edges, residents.elder)
  assert.equal(elder.delays.find(d => d.reason === '계단')?.seconds, 60)
})

test('candidates come from different searches without duplicates', () => {
  const list = candidates(roads)
  assert.ok(list.length >= 3 && list.length <= 4)
  assert.deepEqual(list.map(c => c.letter), 'ABCD'.slice(0, list.length).split(''))
  assert.equal(new Set(list.map(c => c.ids.join())).size, list.length)
  assert.equal(list[0].distance, 300)
  for (const c of list) assert.equal(c.time, expectedTime(pathOf(roads, c.ids)))
  // No candidate works for everyone, so the class comparison always has something to discuss.
  assert.ok(list.every(c => Object.values(crossCheck(pathOf(roads, c.ids))).some(run => !run.arrived)))
  assert.equal(reachableCount(roads, start, destination), 6)
  assert.equal(reachableCount(roads.filter(r => r.id === '6-7'), 6, 7), 4)
})

test('trial result sentences follow the test card format', () => {
  const a = trialRoutes[0]
  const path = pathOf(roads, a.ids)
  assert.equal(sentence(residents.chair, simulate(path, residents.chair), a.time), "휠체어 이용자는 '공원 계단길'에서 멈췄습니다 (계단 있음, 출발 후 125m)")
  assert.match(sentence(residents.elder, simulate(path, residents.elder), a.time), /^무릎이 불편한 고령자는 7분 46초 만에 도착했습니다 \(예상보다 \+2분 55초: 이동 속도 \+103초, 경사 \+12초, 계단 \+60초\)$/)
  assert.match(sentence(residents.luggage, simulate(path, residents.luggage), a.time), /^무거운 짐을 든 여행객은 /)
  assert.match(sentence(residents.walker, simulate(path, residents.walker), a.time), /예상과 같음/)
})

const trialSession = (patch: Partial<Session['trial']>, messages: Session['messages'] = []): Session =>
  ({ ...initial(), messages, trial: { ...initial().trial, ...patch } })
const filled = { prediction: ['빠른 길', 'A', '가장 짧다', '5분 안에 도착'], group: 'chair' as const }

test('trial coach asks one question per moment and walks the comparison chain', () => {
  assert.equal(initial().stage, TRIAL)
  assert.equal(coachTurn(contextFor(initial())).question, trialIntro)
  assert.equal(coachTurn(contextFor(trialSession(filled))).key, 'trial-ready')
  assert.equal(coachTurn(contextFor(trialSession({ ...filled, tested: true }))).question, '예상과 결과가 다른 이유는 무엇일까요?')
  assert.equal(coachTurn(contextFor(trialSession({ ...filled, group: 'walker', tested: true }))).key, 'trial-same')
  const asked: Session['messages'] = []
  for (const question of [...trialChain, trialChain[3]]) {
    const turn = coachTurn(contextFor(trialSession({ ...filled, tested: true, compare: 'A' }, asked)))
    assert.equal(turn.question, question)
    asked.push({ role: 'coach', text: turn.question, key: turn.key, level: turn.level }, { role: 'student', text: '음' })
  }
  assert.equal(screen('이 결과는 접근성과 관련이 있을까요?', true), null)
  assert.ok(screen('이 결과는 접근성과 관련이 있을까요?'))
})

test('trial copy text and old sessions', () => {
  const text = padlet({ ...trialSession({ ...filled, tested: true }).trial }, trialRoutes)
  assert.match(text, /2모둠 · 휠체어 이용자/)
  assert.match(text, /추천 경로: A \(300m, 예상 4분 51초\)/)
  assert.match(text, /예상: 5분 안에 도착/)
  assert.match(text, /사유: 공원 계단길 · 계단 있음/)
  const old: Record<string, unknown> = { ...initial(), stage: 3 }
  delete old.trial
  const store = new Map([['move-ai.v1', JSON.stringify(old)]])
  Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => store.get(k) ?? null } })
  const { session, error } = loadSession()
  assert.equal(error, '')
  assert.equal(session.stage, 3)
  assert.deepEqual(session.trial, initial().trial)
  store.set('move-ai.v1', JSON.stringify({ ...initial(), trial: { prediction: ['a'], group: 'nobody', tested: true, compare: 'Z' } }))
  const broken = loadSession().session
  assert.equal(broken.stage, TRIAL)
  assert.deepEqual(broken.trial, { ...initial().trial, prediction: ['a', '', '', ''] })
})

test('who table counts residents who arrive on each route', () => {
  const base = shortest(roads, start, destination)!
  assert.equal(arrivals(roads, base.edges.map(r => r.id)), 4)
  assert.equal(arrivals(roads, null), null)
  for (const c of trialRoutes) assert.equal(arrivals(roads, c.ids), Object.values(crossCheck(pathOf(roads, c.ids))).filter(r => r.arrived).length)
})

test('the moving resident follows the route and halts at the entrance of the blocked road', async () => {
  const { along, routePoints } = await import('../src/motion.ts')
  const { places } = await import('../src/city.ts')
  const route = trialRoutes[0], edges = pathOf(roads, route.ids)
  const full = routePoints(edges, start)
  const xy = (n: number) => ({ x: places[n].x, y: places[n].y })
  assert.deepEqual(along(full, 0), xy(start))
  assert.deepEqual(along(full, 1), xy(destination))
  const stop = simulate(edges, residents.chair).stopAt!
  const stairs = edges.find(r => r.id === stop.roadId)!
  const end = along(routePoints(edges, start, stop.roadId), 1)
  assert.ok([stairs.from, stairs.to].some(n => places[n].x === end.x && places[n].y === end.y))
})
