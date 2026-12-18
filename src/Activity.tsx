import { useEffect, useRef, useState } from 'react'
import {
  Accessibility, ArrowDownUp, ArrowRight, Baby, BookOpenCheck, Check, ClipboardCheck, CodeXml,
  Coins, FileText, History, House, Info, MapPin, MapPinned, PanelLeftClose, Play, RotateCcw,
  Route, TrainFront, Undo2, Users, Wrench,
} from 'lucide-react'
import { budget, changeName, places, preview, projects, type Change, type Project, type Road } from './city.ts'
import { travelers, validate, type Setup, type Traveler } from './engine.ts'
import { inquiryFields, reflectionFields, steps, type Session } from './session.ts'
import { Designer } from './Designer.tsx'
import { RoadDetails } from './CityMap.tsx'
import { Verification } from './Results.tsx'

const icons = [MapPinned, Users, CodeXml, ClipboardCheck, Wrench, BookOpenCheck]
const descriptions = [
  '출발지와 목적지를 설정하고 일반 최단거리를 확인해 보세요.',
  '가상 이동자를 선택하고 나만의 탐구 문제와 가설을 작성해 보세요.',
  '이동 조건을 판단하는 규칙과 비용을 직접 설계해 보세요.',
  '설계한 경로와 이동자의 필수 조건을 비교해 보세요.',
  '지도에서 도로를 선택하고 100포인트 안에서 도시를 개선해 보세요.',
  '탐구 과정을 돌아보고 자신의 생각을 정리해 보세요.',
]

function Locations({ setup, edit, distance }: { setup: Setup; edit: (p: Partial<Setup>) => void; distance?: number }) {
  return <>
    <h3>경로 설정</h3>
    <div className="locations">
      {(['from', 'to'] as const).map(key => {
        const origin = key === 'from'
        const id = setup[key]
        const Icon = id === 10 ? House : id === 8 ? TrainFront : MapPin
        return <label key={key}>
          <span><i className={origin ? 'start' : 'end'}/>{origin ? '출발지' : '목적지'}</span>
          <div className="relative">
            <Icon size={19}/>
            <select aria-label={origin ? '출발지' : '목적지'} value={id} onChange={e => edit({ [key]: Number(e.target.value) })}>
              {places.map((p, i) => <option key={i} disabled={i === (origin ? setup.to : setup.from)} value={i}>{p.name}</option>)}
            </select>
          </div>
        </label>
      })}
      <button className="icon-btn swap" aria-label="출발지와 목적지 바꾸기" title="출발지와 목적지 바꾸기" onClick={() => edit({ from: setup.to, to: setup.from })}><ArrowDownUp/></button>
    </div>
    <div className="distance-box">
      <div className="row"><Route size={18}/>일반 최단거리</div>
      <strong>{distance == null ? '경로 없음' : <>{distance}<span> m</span></>}</strong>
      <p>이동 조건 없이 거리만 고려한 경로입니다.</p>
    </div>
  </>
}

export function Written({ fields, values, update }: {
  fields: string[]; values: string[]; update?: (values: string[]) => void
}) {
  return <div className="written">
    {fields.map((f, i) => <label key={f}>
      {i + 1}. {f}
      {update ? <textarea rows={3} value={values[i]} placeholder="내 생각을 적어 보세요." onChange={e =>
        update(values.map((v, j) => i === j ? e.target.value : v))}/> : <p>{values[i] || '미작성'}</p>}
    </label>)}
  </div>
}

function Travelers({ value, select }: { value: Traveler; select: (id: Traveler) => void }) {
  return <>
    <h3>이동자 선택</h3>
    {(['chair', 'stroller'] as const).map(id => {
      const t = travelers[id], active = id === value
      const Icon = id === 'chair' ? Accessibility : Baby
      return <button key={id} className="traveler subcard" aria-pressed={active} onClick={() => select(id)}>
        <span className="row"><Icon size={20}/><strong>{t.name}</strong>{active && <Check className="ml-auto" size={17}/>}</span>
        {active && <span className="profile">
          <b>필수 조건</b>{t.required.map(s => <span key={s}>· {s}</span>)}
          <b>선호 조건</b>{t.preferred.join(' · ')}
        </span>}
      </button>
    })}
    <p className="hint mt-3">교육용 가상 인물의 개별 조건이며 모든 교통약자의 특성이나 공식 안전 기준이 아닙니다. 규칙은 자동으로 적용되지 않습니다.</p>
  </>
}

function Improvements({ road, changes, apply, city, setup }: {
  road?: Road; changes: Change[]; apply: (next: Change[]) => void; city: Road[]; setup: Setup
}) {
  const [choice, choose] = useState<Project | ''>('')
  const details = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (road) details.current?.scrollIntoView({ block: 'nearest' })
  }, [road?.id, choice])
  const plan = road && choice ? preview(road, choice) : null
  const installed = (kind: Project) => changes.some(c => c.kind === kind && c.roadId === road?.id)
  const remaining = budget(changes)
  const tooMuch = choice && projects[choice].price > remaining
  return <>
    <div className="row budget"><Coins size={19}/>남은 예산<b className="ml-auto">{remaining} P</b></div>
    <div className="row justify-between my-3">
      <button className="text-button" disabled={!changes.length} onClick={() => apply(changes.slice(0, -1))}><Undo2/>실행 취소</button>
      <button className="text-button" disabled={!changes.length} onClick={() => apply([])}><RotateCcw/>개선 초기화</button>
    </div>
    {road ? <div ref={details}>
      <RoadDetails road={road} setup={setup}/>
      <select className="mt-3" aria-label="시설 개선 선택" value={choice} onChange={e => choose(e.target.value as Project | '')}>
        <option value="">개선 활동을 선택하세요</option>
        {(Object.keys(projects) as Project[]).map(k =>
          <option key={k} value={k} disabled={installed(k) || !preview(road, k)}>
            {projects[k].name} · {projects[k].price}P {installed(k) ? '(완료)' : !preview(road, k) ? '(해당 없음)' : ''}
          </option>)}
      </select>
      {choice && plan && !installed(choice) && <>
        <p className="notice mt-2">{plan.description}</p>
        {tooMuch && <p className="bad mt-2">남은 예산이 부족합니다.</p>}
        <button className="primary mt-2" disabled={!!tooMuch}
          onClick={() => apply([...changes, { roadId: road.id, kind: choice }])}>개선 후 재탐색 · {projects[choice].price}P</button>
      </>}
    </div> : <p className="notice"><MapPin/>지도에서 개선할 도로를 선택하세요.</p>}
    {changes.length > 0 && <details className="mt-3"><summary>적용한 개선 {changes.length}건</summary>
      {changes.map(c => <p className="hint mt-2" key={c.roadId + c.kind}>{changeName(c, city)}</p>)}</details>}
  </>
}

export type DialogName = 'history' | 'comparison' | 'summary' | 'preview' | 'help' | 'reset'
type ActivityProps = {
  session: Session; update: (p: Partial<Session>) => void; edit: (p: Partial<Setup>) => void
  go: (stage: number) => void; run: (changes?: Change[]) => void; close: () => void
  open: (dialog: DialogName) => void; city: Road[]; selected?: Road; distance?: number
}
export function Activity({ session: s, update, edit, go, run, close, open, city, selected, distance }: ActivityProps) {
  const { stage, setup, changes } = s
  const Icon = icons[stage]
  const item = s.current === null ? undefined : s.history[s.current]
  const inquiry = useRef<HTMLDivElement>(null)
  const error = validate(setup)
  const next = ['이동 조건 살펴보기', '알고리즘 설계하기', '알고리즘 실행', '도시 개선하기', '탐구 성찰하기', '내 탐구 정리 보기'][stage]
  return <aside className="card panel activity" aria-label="단계별 활동">
    <div className="scroll" key={stage}>
      <div className="row panel-heading"><Icon/><h2>{steps[stage]}</h2>
        <button className="icon-btn ml-auto" aria-label="활동 접기" onClick={close}><PanelLeftClose/></button>
      </div>
      <p className="description">{descriptions[stage]}</p>
      <hr/>
      {stage === 0 && <Locations setup={setup} edit={edit} distance={distance}/>}
      {stage === 1 && <>
        <button className="text-button mb-3" onClick={() => inquiry.current?.querySelector('textarea')?.focus()}>
          <FileText/>문제 정의와 초기 가설 작성
        </button>
        <Travelers value={setup.traveler} select={traveler => { if (traveler !== setup.traveler) edit({ traveler }) }}/>
        <hr/><div ref={inquiry}><h3>문제 정의와 초기 가설</h3>
          <Written fields={inquiryFields} values={s.inquiry} update={inquiry => update({ inquiry })}/>
        </div>
      </>}
      {stage === 2 && <>
        <details className="mb-4"><summary>{travelers[setup.traveler].name} · 조건 확인</summary>
          <p className="hint mt-2">{travelers[setup.traveler].required.join(' · ')}</p></details>
        <Designer design={setup} edit={edit} preview={() => open('preview')}/>
      </>}
      {(stage === 2 || stage === 4) && <details className="rationale" open={stage === 2}>
        <summary>판단 근거{stage === 4 && s.rationale && ' · 작성됨'}</summary>
        <textarea aria-label="판단 근거" rows={2} placeholder="이 기준을 선택한 이유는 무엇인가요?" value={s.rationale} onChange={e => update({ rationale: e.target.value })}/>
      </details>}
      {stage === 4 && <Improvements key={`${selected?.id}-${changes.length}`} road={selected} changes={changes} city={city} setup={setup} apply={run}/>}
      {(stage === 3 || stage === 4) && <>
        {stage === 4 && <hr/>}
        {item ? <Verification item={item} compare={() => open('comparison')}/> :
          <p className="notice"><Info/>현재 설정으로 실행한 결과가 없습니다.</p>}
        <button className="secondary mt-3" onClick={() => go(2)}><CodeXml/>알고리즘 {item ? '수정' : '설계'}하기</button>
      </>}
      {stage === 5 && <>
        <button className="secondary" onClick={() => open('history')}><History/>실험 기록 비교</button>
        <Written fields={reflectionFields} values={s.reflection} update={reflection => update({ reflection })}/>
      </>}
    </div>
    <div className="panel-footer">
      {stage === 2 && error && <p className="bad mb-2 text-sm">{error}</p>}
      <button className="primary" disabled={stage === 2 && !!error}
        onClick={() => stage === 2 ? run() : stage === 5 ? open('summary') : go(stage + 1)}>
        {stage === 2 ? <Play/> : stage === 5 && <FileText/>}{next}{![2, 5].includes(stage) && <ArrowRight/>}
      </button>
    </div>
  </aside>
}
