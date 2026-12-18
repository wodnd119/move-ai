import { useState, type ReactNode } from 'react'
import { BarChart3, Bot, CheckCircle2, Clock, History, Maximize2, TriangleAlert } from 'lucide-react'
import { buildCity, changeName, destination, places, roads, start, type Road } from './city.ts'
import { scorePrompt } from './agent.ts'
import { breakdown, describe, format, formula, travelers, type Summary, type Traveler } from './engine.ts'
import { residentIds, residents } from './residents.ts'
import type { Experiment } from './session.ts'
import { arrivals, clock, crossCheck, pathOf, type Candidate, type Run } from './trial.ts'

export function Status({ summary }: { summary: Summary }) {
  const bad = !summary || summary.blocked > 0
  return <span className={bad ? 'status bad' : 'status good'}>
    {bad ? <TriangleAlert/> : <CheckCircle2/>}
    {!summary ? '경로 없음' : bad ? `통행 불가 · ${summary.blocked}구간` : '통행 가능'}
  </span>
}

export function CoachQuestion({ text }: { text: string }) {
  return <p className="coach-question"><Bot/><span><small>코치 질문</small>{text}</span></p>
}

function Breakdown({ item }: { item: Experiment }) {
  const city = buildCity(item.changes)
  const ids = item.result.student?.ids ?? []
  const parts = breakdown(ids.flatMap(id => city.filter(r => r.id === id)), item.setup)
  const total = parts.reduce((sum, p) => sum + p.points, 0)
  return <section className="breakdown" aria-label="부담 점수 구성">
    <h3>부담 점수 구성</h3>
    {parts.map(p => <div key={p.label} className="part">
      <span>{p.label}</span><b>{format(p.points)}점</b>
      <div className="track"><div style={{ width: `${total ? p.points / total * 100 : 0}%` }}/></div>
    </div>)}
    <div className="part total"><span>합계</span><b>{format(total)}점</b></div>
    <p className="formula-line">{parts.map(p => `${p.label} ${format(p.points)}점`).join(' + ')} = {format(total)}점</p>
    <p className="hint mt-1">각 항목이 경로 전체에서 더한 점수입니다. 가중치 숫자는 단위가 서로 달라 직접 비교하지 않습니다.</p>
    <CoachQuestion text={scorePrompt}/>
  </section>
}

// Delay from stairs and slopes only; signal waits apply to everyone.
const extra = (run: Run) => Math.round(run.delays.reduce((s, d) => s + d.seconds, 0))
function Cell({ run }: { run?: Run }) {
  if (!run) return <span className="hint">경로 없음</span>
  if (run.stopAt) return <span className="bad"><span className="verdict"><TriangleAlert/>멈춤:</span><span className="reason">{run.stopAt.reason}</span></span>
  if (extra(run)) return <span className="warn"><span className="verdict"><Clock/>지연 +{extra(run)}초</span><span className="reason">도착 {clock(run.time)}</span></span>
  return <span className="verdict good"><CheckCircle2/>도착 {clock(run.time)}</span>
}

type Row = { label: string; ids: string[] | null }
export function WhoTable({ rows, city, traveler }: { rows: Row[]; city: Road[]; traveler: Traveler }) {
  return <div className="chart-wrap">
    <table className="who wide">
      <thead><tr><th>경로</th>{residentIds.map(id => <th key={id} className={id === traveler ? 'chosen' : undefined}
        aria-current={id === traveler ? 'true' : undefined}>{residents[id].name}{id === traveler && <small>선택한 카드</small>}</th>)}</tr></thead>
      <tbody>{rows.map(({ label, ids }) => {
        const runs = ids && crossCheck(pathOf(city, ids))
        return <tr key={label}>
          <th>{label}</th>
          {residentIds.map(id => <td key={id} className={id === traveler ? 'chosen' : undefined}><Cell run={runs?.[id]}/></td>)}
        </tr>
      })}</tbody>
    </table>
  </div>
}

// The 1st-lesson row only applies when the experiment uses the same trip as the trial.
export function Who({ item, recommended }: { item: Experiment; recommended?: Candidate }) {
  const { result, before, setup } = item
  const sameTrip = setup.from === start && setup.to === destination
  return <>
    <WhoTable traveler={setup.traveler} city={buildCity(item.changes)} rows={[
      { label: '길찾기 앱 경로', ids: result.base?.ids ?? null },
      ...recommended && sameTrip ? [{ label: `1차시 추천 경로 (${recommended.letter})`, ids: recommended.ids }] : [],
      { label: before ? '개선 후 설계 경로' : '내 설계 경로', ids: result.student?.ids ?? null },
    ]}/>
    <p className="hint mt-2">다른 주민으로 검증해도 내 규칙은 바뀌지 않습니다. 같은 경로가 누구에게는 가능하고 누구에게는 불가능한 이유를 생각해 보세요.</p>
  </>
}

const metrics = [
  ['distance', '총 이동거리', 'm'], ['score', '이동 부담 점수', '점'], ['extra', '추가 이동거리', 'm'],
  ['rate', '거리 증가율', '%'], ['blocked', '통행 불가 구간', '곳'], ['slope', '최대 경사도', '%'],
  ['crossings', '횡단보도', '곳'], ['wait', '신호 대기시간', '초'],
] as const
type Column = { label: string; summary: Summary; color: string; city: Road[] }

function Chart({ columns }: { columns: Column[] }) {
  return <div className="chart-wrap">
    <table className="chart">
      <thead><tr><th>비교 항목</th>{columns.map(c => <th key={c.label} style={{ color: c.color }}>{c.label}</th>)}</tr></thead>
      <tbody>
        <tr><th>필수 조건</th>{columns.map(c => <td key={c.label}><Status summary={c.summary}/></td>)}</tr>
        <tr><th>도착 가능 주민</th>{columns.map(c => {
          const n = arrivals(c.city, c.summary?.ids)
          return <td key={c.label}>{n === null ? '경로 없음' : <span className={n === residentIds.length ? 'good' : 'bad'}>{n}/{residentIds.length}</span>}</td>
        })}</tr>
        {metrics.map(([key, name, unit]) => {
          const max = Math.max(...columns.map(c => c.summary?.[key] ?? 0))
          return <tr key={key}><th>{name}</th>{columns.map(c => {
            const value = c.summary?.[key]
            return <td key={c.label}>{value == null ? '—' : `${format(value)} ${unit}`}
              {value != null && <div className="track"><div style={{ width: `${max ? value / max * 100 : 0}%`, background: c.color }}/></div>}
            </td>
          })}</tr>
        })}
      </tbody>
    </table>
  </div>
}

export function Comparison({ item }: { item: Experiment }) {
  const { before, result } = item
  const city = buildCity(item.changes)
  const columns: Column[] = [{ label: '길찾기 앱 경로', summary: result.base, color: '#2563eb', city }]
  if (before) columns.push({ label: '개선 전', summary: before.student, color: '#7e3acb', city: roads })
  columns.push({ label: before ? '개선 후' : '학생 설계 경로', summary: result.student, color: before ? '#15803d' : '#7e3acb', city })
  return <>
    <p className="hint mb-3">{places[item.setup.from].name} → {places[item.setup.to].name} · {travelers[item.setup.traveler].name}</p>
    <Chart columns={columns}/>
    <p className="hint mt-3">‘도착 가능 주민’은 가상 주민 6명 중 이 경로로 목적지에 도착하는 주민 수입니다. 주민별 결과는 결과 검증의 ‘누구에게 최적인가’ 표에서 볼 수 있어요.</p>
    <p className="hint mt-4">점수는 같은 비용함수와 추가 비용으로 계산합니다. 통행 불가인 경로의 수치는 비교용입니다.<br/>
      거리 증가율 = (경로 거리 − 해당 도시의 길찾기 앱 경로 거리) ÷ 길찾기 앱 경로 거리 × 100</p>
  </>
}

export function Verification({ item, compare, expand, recommended }: { item: Experiment; compare: () => void; expand: () => void; recommended?: Candidate }) {
  const { result, before } = item
  const s = result.student
  return <div className="verification">
    <div className="row justify-between"><h3>실험 {item.number}회차</h3><Status summary={s}/></div>
    {s ? <>
      <div className="result-numbers">
        <div><small>{before ? '개선 후' : '학생 설계 경로'}</small><b>{s.distance} m</b></div>
        <div><small>이동 부담</small><b>{format(s.score)} 점</b></div>
      </div>
      <Breakdown item={item}/>
      {!!s.blocked && <div className="notice bad">
        <TriangleAlert/><div><strong>필수 통행 조건 위반</strong>
          {s.conflicts.map(c => <p key={c.id}>{c.name} · {c.reasons.join(', ')}</p>)}
        </div>
      </div>}
      {!s.blocked && <p className="notice good"><CheckCircle2/>{result.optimal ? '선택한 비용 기준에서 최적' : '통행 가능하지만 더 낮은 비용의 경로가 있습니다.'}</p>}
    </> : <p className="notice bad mt-3">{result.reason}</p>}
    {before && <p className="hint mt-2">개선 전: {before.student ? `${before.student.distance}m` : '경로 없음'} · <Status summary={before.student}/></p>}
    <div className="row justify-between mt-4"><h3>누구에게 최적인가</h3>
      <button className="text-button" onClick={expand}><Maximize2/>크게 보기</button></div>
    <Who item={item} recommended={recommended}/>
    <button className="secondary mt-3" onClick={compare}><BarChart3/>수치와 그래프 비교</button>
    <details className="mt-3">
      <summary>필수 조건 기준 검증</summary>
      <p className="hint mt-2">카드의 필수 조건을 모두 만족하는 최소 거리: <b>{result.shortestValid === null ? '경로 없음' : `${result.shortestValid}m`}</b></p>
      {s && !s.blocked && <p>{s.distance === result.shortestValid ? '최소 거리와 일치합니다.' : '최소 거리보다 더 이동합니다.'}</p>}
      <p className="hint mt-2">최적성은 학생의 통행 제외 규칙과 독립적으로, 필수 조건을 만족하는 모든 경로에 같은 가중치와 추가 비용을 적용해 판단합니다.</p>
    </details>
  </div>
}

function Log({ item }: { item: Experiment }) {
  const { setup, result, changes } = item
  const city = buildCity(changes)
  return <details>
    <summary>규칙 · 비용 · 개선 내역</summary>
    <div className="log">
      {setup.rules.length ? setup.rules.map((r, i) => <p key={i}>{i + 1}. {describe(r)}</p>) : <p>통행 규칙 없음</p>}
      <p>비용함수: {formula(setup.terms)}</p>
      {result.student?.conflicts.map(c => <p key={c.id}>{c.name}: {c.reasons.join(', ')}</p>)}
      {result.reason && <p>{result.reason}</p>}
      <p>시설 개선: {changes.length ? changes.map(c => changeName(c, city)).join(', ') : '없음'} · 잔여 {item.remaining}P</p>
      <p>판단 근거: {item.rationale || '미작성'}</p>
    </div>
  </details>
}

export function HistoryView({ history, trial }: { history: Experiment[]; trial?: ReactNode }) {
  const [selected, setSelected] = useState<number[]>([])
  const items = history.filter(e => selected.includes(e.number))
  const record = trial && <details className="subcard record trial-record">
    <summary><strong>00 체험 기록 (1차시)</strong></summary>{trial}</details>
  if (!history.length) return <>{record}
    <div className="empty"><History/><h3>아직 실험 기록이 없습니다.</h3>알고리즘을 실행하면 이곳에 결과가 저장됩니다.</div></>
  return <>
    {record}
    <p className="hint mb-3">비교할 실험을 2개 이상 선택하세요. 서로 다른 이동자, 비용함수와 도시 조건에 유의하세요.</p>
    {items.length > 1 && <Chart columns={items.map((e, i) => ({
      label: `${e.number}회차`, summary: e.result.student, color: ['#2563eb', '#7e3acb', '#15803d', '#b45309'][i % 4], city: buildCity(e.changes),
    }))}/>}
    {[...history].reverse().map(e => <section key={e.number} className="subcard record">
      <label className="row flex-wrap">
        <input type="checkbox" checked={selected.includes(e.number)} onChange={ev => setSelected(ev.target.checked ?
          [...selected, e.number] : selected.filter(n => n !== e.number))}/>
        <strong>{e.number}회차</strong> {travelers[e.setup.traveler].name}
        <b className="ml-auto">{e.result.student && `${e.result.student.distance}m`}</b><Status summary={e.result.student}/>
      </label>
      <p className="hint my-2">{places[e.setup.from].name} → {places[e.setup.to].name}
        {e.result.student && ` · 도착 가능 주민 ${arrivals(buildCity(e.changes), e.result.student.ids)}/${residentIds.length}`}</p>
      <Log item={e}/>
    </section>)}
  </>
}
