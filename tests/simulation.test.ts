import assert from 'node:assert/strict'
import test from 'node:test'
import { budget, buildCity, roads, type Change } from '../src/city.ts'
import {
  analyze, evaluate, shortest, validate, violations, type Condition, type Rule, type Setup,
} from '../src/engine.ts'
import { configure, experiment, initial } from '../src/session.ts'
import { contextFor, demoAgent } from '../src/agent.ts'

const condition = (field: Condition['field'], op: Condition['op'], value: string, join: Condition['join'] = 'AND'): Condition =>
  ({ field, op, value, join })
const block = (...conditions: Condition[]): Rule => ({ enabled: true, action: 'block', conditions, extra: '' })
const stairs = condition('stairs', '=', '1')
const slope = condition('slope', '>', '8')
const narrow = condition('width', '<', '90')
const broken = condition('lift', '=', '0')
const setup = (...rules: Rule[]): Setup => ({ ...initial().setup, rules })
const ramp: Change = { roadId: '6-7', kind: 'ramp' }

test('independent constraints produce the four physical paths, not shortcuts', () => {
  const base = analyze(roads, setup())
  assert.equal(base.base?.distance, 300)
  assert.deepEqual(base.student?.conflicts[0].reasons, ['계단 있음'])
  assert.equal(base.shortestValid, 420)
  assert.equal(base.optimal, false)
  const b = analyze(roads, setup(block(stairs)))
  assert.equal(b.student?.distance, 360)
  assert.equal(b.student?.slope, 12)
  assert.equal(b.student?.rate, 20)
  assert.equal(b.student?.blocked, 1)
  const c = analyze(roads, setup(block(stairs), block(slope)))
  assert.equal(c.student?.distance, 420)
  assert.equal(c.student?.extra, 120)
  assert.equal(c.optimal, true)
  const stroller = analyze(roads, { ...setup(block(stairs), block(slope)), traveler: 'stroller' })
  assert.match(stroller.student!.conflicts[0].reasons[0], /80cm/)
  assert.equal(stroller.shortestValid, 360)
  const d = analyze(roads, setup(block(stairs), block(slope), block(narrow), block(broken)))
  assert.equal(d.student?.distance, 500)
  assert.equal(d.student?.blocked, 0)
  assert.equal(d.optimal, false)
  for (const edge of roads.filter(r => d.student?.ids.includes(r.id))) {
    assert.deepEqual(violations(edge, 'stroller'), [])
  }
})

test('joins are left associative; independent blocks, penalties, disabled rules and missing lifts stay distinct', () => {
  const or = { ...slope, join: 'OR' as const }
  assert.equal(analyze(roads, setup(block(stairs, slope))).student?.distance, 300)
  assert.equal(analyze(roads, setup(block(stairs, or))).student?.distance, 420)
  assert.equal(analyze(roads, setup(block(stairs, or, narrow))).student?.distance, 300)
  const rule: Rule = { ...block(stairs), action: 'charge', extra: '80' }
  const paid = analyze(roads, setup(rule))
  assert.equal(paid.base?.score, 380)
  assert.equal(paid.student?.distance, 360)
  assert.equal(analyze(roads, setup({ ...rule, enabled: false })).student?.distance, 300)
  const lift = roads.find(r => r.lift === 'broken')!
  assert.deepEqual(evaluate(lift, setup(block(broken))).blockedBy, [1])
  assert.deepEqual(evaluate(roads[0], setup(block(broken))).blockedBy, [])
})

test('changing costs changes the selected physical path and scores account for segment lengths', () => {
  const design = setup()
  design.terms.push({ factor: 'wait', weight: '10' })
  const { base, student } = analyze(roads, design)
  assert.equal(base?.score, 900)
  assert.notEqual(student?.distance, base?.distance)
  assert.ok(student!.score < base!.score)
  const hill = roads.find(r => r.slope === 12)!
  assert.equal(evaluate(hill, { terms: [{ factor: 'slope', weight: '2' }], rules: [] }).score, 24)
  for (const weight of ['-1', '0', '', 'Infinity', 'NaN']) {
    assert.ok(validate({ terms: [{ factor: 'wait', weight }], rules: [] }))
  }
  assert.throws(() => analyze(roads, { ...setup(), terms: [{ factor: 'wait', weight: '1e300' }] }), /계산 범위/)
  assert.throws(() => analyze(roads, setup(block(condition('width', '<=', '')))), /조건값/)
})

test('no path has no fabricated metrics; zero-distance reference has no rate', () => {
  const noPath = analyze(roads, setup(block(condition('distance', '>=', '0'))))
  assert.equal(noPath.student, null)
  assert.match(noPath.reason, /규칙 1/)
  assert.equal(noPath.optimal, false)
  assert.equal(analyze(roads, { ...setup(), from: 1, to: 1 }).student?.rate, null)
  assert.equal(shortest([], 1, 2), null)
})

test('improvements change actual edges, maintain a parallel ramp, and respect the budget', () => {
  const original = setup(block(stairs), block(slope))
  const city = buildCity([ramp])
  assert.equal(analyze(city, original).student?.distance, 320)
  assert.equal(shortest(city, 6, 7)?.distance, 65)
  assert.equal(analyze(roads, original).student?.distance, 420)
  const changes: Change[] = [
    { roadId: '1-6', kind: 'repair' }, { roadId: '12-13', kind: 'width' },
    { roadId: '13-14', kind: 'curb' }, { roadId: '6-7', kind: 'lift' },
  ]
  const improved = buildCity(changes)
  assert.equal(budget(changes), 0)
  assert.equal(improved.find(r => r.id === '1-6')?.lift, 'working')
  assert.equal(improved.find(r => r.id === '12-13')?.width, 160)
  assert.equal(improved.find(r => r.id === '13-14')?.curb, 0)
  assert.equal(analyze(improved, original).student?.distance, 300)
  const crossing = buildCity([{ roadId: '11-12', kind: 'crossing' }])
  assert.equal(shortest(crossing, 11, 12)?.distance, 65)
  assert.equal(crossing.find(r => r.id === '11-12')?.wait, 20)
  assert.throws(() => buildCity([ramp, ramp]), /이미/)
  assert.throws(() => buildCity([...changes, ramp]), /예산/)
  assert.throws(() => buildCity([{ roadId: '6-7', kind: 'repair' }]), /적용/)
})

test('experiment snapshots survive edits, while active results are invalidated on endpoint changes', () => {
  const s = initial()
  s.setup = setup(block(stairs))
  s.rationale = '교차로 검토'
  const changes = [ramp]
  s.history = [experiment(s, changes)]
  s.current = 0
  s.setup.rules[0].enabled = false
  s.setup.terms[0].weight = '3'
  changes.pop()
  const next = configure(s, { from: 0, to: 5 })
  assert.equal(next.current, null)
  const saved = next.history[0]
  assert.equal(saved.setup.rules[0].enabled, true)
  assert.equal(saved.setup.terms[0].weight, '1')
  assert.equal(saved.changes.length, 1)
  assert.equal(saved.result.student?.distance, 320)
  assert.equal(saved.before?.student?.distance, 360)
  assert.equal(saved.remaining, 80)
  assert.equal(saved.rationale, '교차로 검토')
})

test('the coach uses structured outcomes, not an interpretation of student free text', () => {
  const s = initial()
  s.stage = 3
  s.history = [experiment(s, [])]
  s.current = 0
  const ctx = contextFor(s)
  assert.match(demoAgent.prompt(ctx), /시설 중/)
  assert.match(demoAgent.prompt({ ...ctx, message: '내 생각' }), /경사도/)
  const valid = analyze(roads, setup(block(stairs), block(slope)))
  assert.match(demoAgent.prompt({ ...ctx, variables: ['slope'], result: valid }), /추가로/)
  assert.match(demoAgent.prompt({ ...ctx, previous: s.history, result: valid }), /이전 실험/)
  assert.match(demoAgent.prompt({ ...ctx, improved: true }), /예산/)
  assert.match(demoAgent.prompt({ ...ctx, result: analyze(roads, setup(block(condition('width', '>', '0')))) }), /통행 자체/)
})
