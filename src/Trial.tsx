import { useState } from 'react'
import {
  ArrowRight, Check, ClipboardPen, Copy, FlaskConical, Info,
  Megaphone, PanelLeftClose, PencilLine, Play, Table2, TriangleAlert, Users,
} from 'lucide-react'
import { roads } from './city.ts'
import { residentIds, residents, type ResidentId } from './residents.ts'
import { predictionFields, wrapFields, type Session, type TrialRecord } from './session.ts'
import { clock, crossCheck, overExpected, padlet, pathOf, routeColors, sentence, trialRoutes, trialTest, type Candidate } from './trial.ts'
import { Written } from './Activity.tsx'
import { residentIcons } from './residentIcons.ts'

export { residentIcons }

export function ClassTable({ route, group }: { route: Candidate; group: ResidentId | '' }) {
  const runs = crossCheck(pathOf(roads, route.ids))
  return <table className="who class">
    <thead><tr><th>모둠</th><th>주민</th><th>결과</th><th>소요시간</th><th>예상 대비 차이</th><th>사유</th></tr></thead>
    <tbody>{residentIds.map(id => {
      const r = residents[id], run = runs[id]
      const over = overExpected(run, route.time)
      return <tr key={id} className={id === group ? 'chosen' : undefined}>
        <td>{r.group}모둠{id === group && <small>내 모둠</small>}</td>
        <td>{r.name}</td>
        <td><span className={`verdict ${run.arrived ? 'good' : 'bad'}`}>{run.arrived ? <Check/> : <TriangleAlert/>}{run.arrived ? '도착' : '멈춤'}</span></td>
        <td>{run.arrived ? clock(run.time) : '—'}</td>
        <td>{!run.arrived ? '—' : over.diff > 0 ? `+${clock(over.diff)}` : '차이 없음'}</td>
        <td>{run.stopAt ? `${run.stopAt.roadName}: ${run.stopAt.reason} (출발 후 ${run.stopAt.distanceSoFar}m)` : over.parts.join(', ') || '—'}</td>
      </tr>
    })}</tbody>
  </table>
}

type Props = {
  session: Session; list: Candidate[]; update: (t: Partial<TrialRecord>) => void
  test: () => void; compare: () => void; start: () => void; close: () => void; moving: boolean
}
export function Trial({ session, list, update, test, compare, start, close, moving }: Props) {
  const t = session.trial
  const [copy, setCopy] = useState<'' | 'done' | 'fail'>('')
  const ready = t.prediction.every(v => v.trim()) && !!t.group
  const result = t.tested ? trialTest(list, t.prediction[1], t.group, roads) : null
  const Icon = t.group ? residentIcons[t.group] : Users
  const field = (i: number, value: string) => update({ prediction: t.prediction.map((v, j) => i === j ? value : v) })
  async function copyText() {
    try {
      await navigator.clipboard.writeText(padlet(t, list))
      setCopy('done')
    } catch { setCopy('fail') }
  }
  return <aside className="card panel activity trial" aria-label="체험 활동">
    <div className="scroll">
      <div className="row panel-heading"><FlaskConical/><h2>체험 (1차시)</h2>
        <button className="icon-btn ml-auto" aria-label="활동 접기" onClick={close}><PanelLeftClose/></button>
      </div>
      <section className="mission subcard mt-3" aria-label="미션">
        <h3 className="row"><Megaphone size={17}/>한빛시 주민센터의 의뢰</h3>
        <p>주민들이 편리하게 이동할 수 있도록 길찾기 서비스를 개발하고 있습니다. 주거지역에서 지하철역까지 추천할 경로를 정하고, 출시 전에 테스트해 주세요. 개선이 필요한 점을 발견하면 정리해 주세요.</p>
      </section>
      <h3 className="mt-4">후보 경로 · 주거지역 → 지하철역</h3>
      <ul className="candidates">
        {list.map(c => <li key={c.letter} className={t.prediction[1] === c.letter ? 'picked' : undefined}>
          <i style={{ background: routeColors[c.letter] }}/><b>경로 {c.letter}</b>
          <span>{c.distance}m</span><span className="ml-auto">예상 {clock(c.time)}</span>
        </li>)}
      </ul>
      <p className="hint mt-1">예상 시간은 일반 보행 기준입니다.</p>
      <hr/>
      <h3 className="row gap-1"><PencilLine size={17}/>예측 기록</h3>
      <div className="written">
        {predictionFields.map((f, i) => <label key={f}>{i + 1}. {f}
          {i === 1 ? <select value={t.prediction[1]} disabled={t.tested || moving} onChange={e => field(1, e.target.value)}>
            <option value="">경로를 선택하세요</option>
            {list.map(c => <option key={c.letter} value={c.letter}>경로 {c.letter} · {c.distance}m · 예상 {clock(c.time)}</option>)}
          </select> : <textarea rows={2} value={t.prediction[i]} readOnly={t.tested || moving} placeholder="내 생각을 적어 보세요."
            onChange={e => field(i, e.target.value)}/>}
        </label>)}
      </div>
      <h3 className="mt-4">내 모둠</h3>
      <select className="mt-2" aria-label="내 모둠" value={t.group} disabled={t.tested || moving}
        onChange={e => update({ group: e.target.value as ResidentId | '' })}>
        <option value="">모둠을 선택하세요</option>
        {residentIds.map(id => <option key={id} value={id}>{residents[id].group}모둠 · {residents[id].name}</option>)}
      </select>
      {t.group && <div className="subcard resident mt-2">
        <span className="row"><Icon size={20}/><strong>{residents[t.group].name}</strong>
          <small className="ml-auto">평지 {residents[t.group].speed.toFixed(1)}m/s</small></span>
        <ul>{residents[t.group].conditions.map(c => <li key={c}>{c}</li>)}</ul>
      </div>}
      <p className="hint mt-2">수업을 위해 만든 가상 주민의 조건이며, 실제 사람들의 특성이나 공식 안전 기준이 아닙니다.</p>
      {t.tested ? <button className="text-button mt-3" disabled={moving} onClick={() => update({ tested: false, compare: '' })}><PencilLine/>예측 다시 쓰기</button> :
        <button className="primary mt-3" disabled={!ready || moving} onClick={test}><Play/>{moving ? '테스트 중…' : '테스트 실행'}</button>}
      {!ready && !t.tested && <p className="hint mt-2">예측 네 칸과 모둠을 모두 정하면 테스트할 수 있어요.</p>}
      {result && !moving && <section className={`notice mt-3 ${result.run.arrived ? 'good' : 'bad'}`} aria-live="polite">
        {result.run.arrived ? <Check/> : <TriangleAlert/>}
        <div><b>경로 {result.route.letter} 테스트 결과</b><p>{sentence(result.resident, result.run, result.route.time)}</p>
          <p className="hint">내 예상: {t.prediction[3]}</p></div>
      </section>}
      {result && !moving && <>
        <div className="row gap-2 mt-3">
          <button className="secondary" onClick={compare}><Table2/>반 전체 비교</button>
          <button className="secondary" onClick={copyText}><Copy/>결과 복사</button>
        </div>
        {copy === 'done' && <p className="hint good mt-2">패들릿에 붙여 넣을 수 있도록 복사했어요.</p>}
        {copy === 'fail' && <><p className="hint bad mt-2">자동 복사를 못 했어요. 아래 글을 직접 복사하세요.</p>
          <textarea className="mt-2" readOnly rows={5} value={padlet(t, list)} onFocus={e => e.target.select()}/></>}
        <hr/>
        <h3 className="row gap-1"><ClipboardPen size={17}/>마무리</h3>
        <Written fields={wrapFields} values={t.wrap} update={wrap => update({ wrap })}/>
      </>}
      {!t.tested && <p className="notice mt-4"><Info/>지도에는 후보 경로의 거리와 예상 시간만 표시돼요.</p>}
    </div>
    <div className="panel-footer">
      <button className="primary" onClick={start}>탐구 시작하기<ArrowRight/></button>
    </div>
  </aside>
}

export const hasTrial = (t: TrialRecord) => [...t.prediction, ...t.wrap].some(v => v.trim()) || !!t.group

export function TrialRecordView({ trial: t }: { trial: TrialRecord }) {
  const result = t.tested ? trialTest(trialRoutes, t.prediction[1], t.group, roads) : null
  const route = trialRoutes.find(c => c.letter === t.compare)
  return <>
    <h4>예측 기록</h4>
    <Written fields={predictionFields} values={t.prediction}/>
    <p className="mt-2 text-sm">내 모둠: {t.group ? `${residents[t.group].group}모둠 ${residents[t.group].name}` : '미선택'}</p>
    {result && <p className="mt-1 text-sm">테스트 결과: {sentence(result.resident, result.run, result.route.time)}</p>}
    {route && <><h4 className="mt-3">반 전체 비교 · 경로 {route.letter} ({route.distance}m)</h4>
      <div className="chart-wrap"><ClassTable route={route} group={t.group}/></div></>}
    <h4 className="mt-3">마무리</h4>
    <Written fields={wrapFields} values={t.wrap}/>
  </>
}
