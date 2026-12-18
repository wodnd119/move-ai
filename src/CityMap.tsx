import { useRef, useState, type PointerEvent } from 'react'
import {
  ArrowUpRight, Check, ChevronDown, Elevator, House, Info, Layers, LocateFixed, Map as MapIcon,
  Minus, Network, PanelLeftOpen, PanelRightOpen, Plus, StairsArrowUpRight, TrainFront,
  TriangleAlert, X,
} from 'lucide-react'
import { CityArt, Landmarks } from './CityArt.tsx'
import { destination, places, start, type Change, type Point, type Road } from './city.ts'
import { evaluate, format, shortest, travelers, validate, violations, type Setup } from './engine.ts'
import type { Experiment } from './session.ts'
import { clock, routeColors, type Candidate } from './trial.ts'
import { geometry } from './motion.ts'
import { residentIcons } from './residentIcons.ts'
import type { ResidentId } from './residents.ts'

const layers = [
  { title: '길찾기 앱 경로', color: '#2563eb' },
  { title: '학생 설계 경로', color: '#883ee8' },
  { title: '통행 불가', color: '#dc2626' },
  { title: '개선 후 경로', color: '#16a34a' },
]

function Markings({ road: r }: { road: Road }) {
  const { a, b, m, line } = geometry(r)
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
  return <>
    {r.id.endsWith('-ramp') && <path d={line} fill="none" stroke="#eefbf2" strokeWidth="11"/>}
    <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
      {!!r.crossings && <g transform="translate(24 0)">
        <rect x="-7" y="-10" width="14" height="20" fill="#b9c4d0"/>
        {[-8, -4, 0, 4, 8].map(y => <path key={y} d={`M-6 ${y}h12`} stroke="white" strokeWidth="2"/>)}
      </g>}
      {r.curb > 2 && <path d="M26 -10v20m4 0v-20" stroke="#d09045" strokeWidth="3"/>}
    </g>
    {r.stairs && <g transform={`translate(${m.x} ${m.y}) rotate(${angle})`}>
      {[-12, -8, -4, 0, 4, 8, 12].map(x => <path key={x} d={`M${x} -10v20`} stroke="#a1aab7" strokeWidth="2"/>)}
    </g>}
  </>
}

function Facility({ road: r, improved }: { road: Road; improved: boolean }) {
  const { a, b, m } = geometry(r)
  const icon = r.stairs ? StairsArrowUpRight : r.lift !== 'none' ? Elevator : r.ramp ? ArrowUpRight : null
  const Icon = improved ? Check : icon
  if (!Icon) return null
  const label = improved ? '개선' : r.stairs ? '계단' : r.ramp ? '경사로' : r.lift === 'broken' ? '고장' : '승강기'
  const vertical = Math.abs(a.y - b.y) > Math.abs(a.x - b.x)
  const alternative = r.id.endsWith('-ramp')
  const x = m.x + (vertical ? alternative ? 12 : -25 : alternative ? -30 : 0)
  const y = m.y + (vertical ? 0 : alternative ? -19 : 25)
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-11" y="-11" width="22" height="22" rx="6" fill={improved ? '#16a34a' : r.lift === 'working' ? '#64748b' : '#ed932f'} stroke="white" strokeWidth="1.6"/>
    <Icon x="-8" y="-8" size={16} strokeWidth={2.5} color="white"/>
    {!alternative && <text y="24" textAnchor="middle" className="place-text small">{label}</text>}
  </g>
}

function Pin({ id, origin }: { id: number; origin?: boolean }) {
  const { x, y, name } = places[id]
  const Icon = id === 10 ? House : id === 8 ? TrainFront : null
  const color = origin ? '#2563eb' : '#ef4444'
  const w = name.length * 14 + 18
  const top = y < 100
  return <g transform={`translate(${x} ${y})`} className="pin">
    <path d="M0 1C-4 -6 -20 -20 -20 -32A20 20 0 1 1 20 -32C20 -20 4 -6 0 1Z" transform={top ? 'scale(1 -1)' : undefined} fill={color} stroke="white" strokeWidth="2.6"/>
    {Icon ? <Icon size={22} x={-11} y={-43} color="white" strokeWidth={2.3}/> :
      <text y={top ? 37 : -27} textAnchor="middle" fontSize="14" fontWeight="750" fill="#fff">{origin ? '출발' : '도착'}</text>}
    <g transform={`translate(${Math.min(0, 792 - x - w / 2)},${top ? 55 : y > 500 ? -80 : 9})`}>
      <rect x={-w / 2} width={w} height="25" rx="7" fill="white"/>
      <text fontSize="15" fontWeight="750" y="18" textAnchor="middle" fill="#172b4d">{name}</text>
    </g>
  </g>
}

export function RoadDetails({ road: r, setup, surveyed = true, minimal = false }: { road: Road; setup: Setup; surveyed?: boolean; minimal?: boolean }) {
  const reasons = violations(r, setup.traveler)
  const endpoint = (id: number) => `${String.fromCharCode(65 + id)} ${places[id].name}`
  const data = [['거리', `${r.distance}m`], ['경사도', `${r.slope}%`], ['계단', r.stairs ? '있음' : '없음'],
    ['승강기', { none: '없음', broken: '고장', working: '작동' }[r.lift]], ['보도 턱', `${r.curb}cm`],
    ['보행로 폭', `${r.width}cm`], ['횡단보도', r.crossings ? `${r.crossings}곳` : '없음'], ['신호 대기', `${r.wait}초`]]
      .map(([key, value]) => [key, surveyed || key === '거리' ? value : '현장 조사 전']).filter(([key]) => !minimal || key === '거리')
  return <div className="road-info">
    <h3>{r.name}</h3>
    <p className="hint">{endpoint(r.from)} ↔ {endpoint(r.to)}</p>
    <dl>{data.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
    {minimal ? null : !surveyed ? <div className="notice"><Info/><span>통행 가능 여부 · 현장 조사 전</span></div> :
    <div className={reasons.length ? 'notice bad' : 'notice good'}>
      {reasons.length ? <TriangleAlert/> : <Check/>}
      <span>{travelers[setup.traveler].name} · {reasons.length ? `통행 불가: ${reasons.join(', ')}` : '필수 조건 충족 · 통행 가능'}</span>
    </div>}
  </div>
}

function Legend({ index, before }: { index: number; before: boolean }) {
  const { color, title } = layers[index]
  return <span className="legend-item">{index === 2 ? <TriangleAlert color={color} size={16}/> :
    <i style={{ borderColor: color, borderStyle: index === 0 ? 'dashed' : 'solid' }}/>}{before && index === 1 ? '개선 전 설계 경로' : title}</span>
}

// 00 trial view: candidate routes only, facilities hidden except on the segment where the test stopped.
export type TrialView = { routes: Candidate[]; focus: string; stop?: string; mover?: { point: Point; resident: ResidentId } }
type Props = {
  city: Road[]; changes: Change[]; setup: Setup; current?: Experiment; selected?: Road; improving: boolean; surveyed: boolean
  select: (id: string | null) => void; openLeft?: () => void; openRight?: () => void; trial?: TrialView
}

function edgeLabel(road: Road, setup: Setup, valid: boolean) {
  if (!valid) return '입력 확인'
  try {
    const { score, blockedBy } = evaluate(road, setup)
    return blockedBy.length ? '제외' : `${format(score)}점`
  } catch { return '비용 오류' }
}

const originView = { zoom: 1, x: 0, y: 0 }
export function CityMap({ city, changes, setup, current, selected, improving, surveyed, select, openLeft, openRight, trial }: Props) {
  const [graph, setGraph] = useState(false)
  const [show, setShow] = useState([true, true, true, true])
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState(originView)
  const drag = useRef<{ x: number; y: number; moved: boolean; initial: typeof view } | null>(null)
  const ends = trial ? { from: start, to: destination } : setup
  const base = shortest(city, ends.from, ends.to)
  const shown = (r: Road) => trial ? trial.stop === r.id : surveyed
  const original = current?.before ?? current?.result
  const improved = current?.before ? current.result : null
  const marked = [
    base?.edges.map(r => r.id), original?.student?.ids, current?.result.student?.conflicts.map(c => c.id), improved?.student?.ids,
  ]
  const valid = !validate(setup)
  function zoom(amount: number) {
    const next = Math.min(3.5, Math.max(1, view.zoom + amount))
    setView(next === 1 ? originView : { x: view.x * next / view.zoom, y: view.y * next / view.zoom, zoom: next })
  }
  function pan(e: PointerEvent<SVGSVGElement>) {
    const start = drag.current
    if (!start || !e.buttons || view.zoom === 1) return
    const dx = e.clientX - start.x, dy = e.clientY - start.y
    if (Math.hypot(dx, dy) < 4) return
    start.moved = true
    e.currentTarget.setPointerCapture(e.pointerId)
    const scale = e.currentTarget.getScreenCTM()?.a ?? 1
    const limit = (n: number, size: number) => Math.max(-size * (view.zoom - 1), Math.min(n, size * (view.zoom - 1)))
    setView({ ...view, x: limit(start.initial.x + dx / scale, 400), y: limit(start.initial.y + dy / scale, 280) })
  }
  function toggle(i: number) {
    setShow(show.map((v, idx) => i === idx ? !v : v))
  }
  const mainPath = base?.edges.reduce<Road | undefined>((best, r) => {
    const { a, b } = geometry(r)
    return !best || Math.abs(a.x - b.x) > Math.abs(places[best.from].x - places[best.to].x) ? r : best
  }, undefined)
  const callout = !trial && mainPath && geometry(mainPath).m
  const order = trial ? [...trial.routes.filter(c => c.letter !== trial.focus), ...trial.routes.filter(c => c.letter === trial.focus)] : []
  return <section className="map-card card" aria-label="한빛시 지도">
    <div className="canvas" onKeyDown={e => {
      if (e.key === 'Escape') { select(null); setMenu(false) }
    }}>
      <svg className="city" viewBox={graph ? '0 -22 818 598' : '0 0 808 568'} style={{ cursor: view.zoom > 1 ? 'grab' : 'default' }}
        aria-label={graph ? '한빛시 노드와 간선' : '한빛시 보행 지도'}
        onPointerDown={e => { setMenu(false); drag.current = { x: e.clientX, y: e.clientY, initial: view, moved: false } }}
        onPointerMove={pan}
        onClick={e => { if (e.target === e.currentTarget && !drag.current?.moved) select(null) }}>
        <g transform={`translate(${400 + view.x} ${284 + view.y}) scale(${view.zoom}) translate(-400 -284)`}>
          <g pointerEvents="none" opacity={graph ? .28 : 1}>
            <CityArt/>
            {!graph && city.filter(shown).map(r => <Markings key={r.id} road={r}/>)}
            {!graph && <Landmarks from={ends.from} to={ends.to}/>}
          </g>
          {city.map(r => {
            const { line } = geometry(r)
            return <g className="road" key={r.id} tabIndex={0} role="button" aria-label={`${r.name} ${r.distance}m`}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(r.id) } }}
              onClick={() => { if (!drag.current?.moved) select(r.id) }}>
              <title>{r.name} · {r.distance}m</title>
              <path d={line} stroke={selected?.id === r.id ? '#93c5fd' : 'transparent'} strokeWidth={r.id.endsWith('-ramp') ? 13 : 21} fill="none" strokeLinecap="round"/>
              {graph && <path d={line} stroke="#94a3b8" strokeWidth="3" fill="none"/>}
              {!graph && shown(r) && <Facility road={r} improved={r.id.endsWith('-ramp') || changes.some(c => c.roadId === r.id && c.kind !== 'ramp')}/>}
            </g>
          })}
          <g pointerEvents="none">
            {order.map(c => {
              const k = trial!.routes.indexOf(c), focus = c.letter === trial!.focus
              const o = (k - (trial!.routes.length - 1) / 2) * 3.5
              return <g key={c.letter} stroke={routeColors[c.letter]} fill="none" strokeLinecap="round" strokeLinejoin="round"
                strokeWidth={focus ? 8 : 4.5} opacity={focus || !trial!.focus ? 1 : .55} transform={focus ? undefined : `translate(${o} ${o})`}>
                {city.filter(r => c.ids.includes(r.id)).map(r => <path key={r.id} d={geometry(r).line}/>)}
              </g>
            })}
            {trial?.stop && city.filter(r => r.id === trial.stop).map(r => <path key={r.id} d={geometry(r).line} stroke="#dc2626" strokeWidth="9" fill="none" strokeLinecap="round"/>)}
            {!trial && [1, 3, 0, 2].map(i => show[i] && <g key={i} stroke={layers[i].color} fill="none" strokeLinecap="round" strokeLinejoin="round"
              strokeWidth={[5, improved && show[3] ? 13 : 9, 7, 9][i]} strokeDasharray={i === 0 ? '10 10' : undefined}>
              {city.filter(r => marked[i]?.includes(r.id)).map(r => <path key={r.id} d={geometry(r).line}/>)}
            </g>)}
            {!graph && !trial && show[0] && base?.edges.flatMap(r => [r.from, r.to]).filter((n, i, ids) => ids.indexOf(n) === i).map(n =>
              <circle cx={places[n].x} cy={places[n].y} key={n} r="5" fill="white" stroke="#2563eb" strokeWidth="3"/>)}
            {!graph && !current && show[0] && callout && <g className="pin" transform={`translate(${Math.min(callout.x, 758)} ${callout.y < 100 ? callout.y + 34 : callout.y - 30})`}>
              <path d="M-6 12L0 19L6 12" fill="#2563eb"/>
              <rect x="-35" y="-15" width="70" height="30" rx="8" fill="#2563eb"/>
              <text textAnchor="middle" y="5.5" fill="white" fontSize="16" fontWeight="750">{base?.distance} m</text>
            </g>}
            {graph ? <>
              {city.map(r => {
                const { m } = geometry(r)
                const offset = r.id.endsWith('-ramp')
                const vertical = places[r.from].x === places[r.to].x
                return <g key={r.id} transform={`translate(${m.x + (offset && vertical ? 44 : 0)} ${m.y - (offset && !vertical ? 23 : 0)})`} textAnchor="middle" fontSize="13" fontWeight="700">
                  {trial ? <>
                    <rect x="-24" y="-11" width="48" height="22" rx="6" fill="white" stroke="#cbd5e1"/>
                    <text y="5" fill="#172b4d">{r.distance}m</text>
                  </> : <>
                    <rect x="-28" y="-17" width="56" height="34" rx="6" fill="white" stroke="#cbd5e1"/>
                    <text y="-2" fill="#172b4d">{r.distance}m</text>
                    <text y="12" fill="#7430b8">{edgeLabel(r, setup, valid)}</text>
                  </>}
                </g>
              })}
              {places.map(({ x, y, name }, i) => <g key={i} transform={`translate(${x} ${y})`}>
                <circle r="14" fill={i === ends.from ? '#2563eb' : i === ends.to ? '#ef4444' : '#344561'} stroke="white" strokeWidth="2"/>
                <text textAnchor="middle" y="5" fontSize="14" fill="white" fontWeight="700">{String.fromCharCode(65 + i)}</text>
                <title>{name}</title>
              </g>)}
            </> : <><Pin id={ends.from} origin/><Pin id={ends.to}/></>}
            {(trial ? city.filter(r => r.id === trial.stop) : show[2] ? city.filter(r => marked[2]?.includes(r.id)) : []).map(r => {
              const { m } = geometry(r)
              return <TriangleAlert key={r.id} x={m.x - 14} y={m.y - (graph ? 44 : 14)} size={28} color="#dc2626" fill="white" strokeWidth={2.6}/>
            })}
            {trial?.mover && (() => {
              const { point: { x, y }, resident } = trial.mover, Icon = residentIcons[resident]
              return <g className="mover" transform={`translate(${x} ${y})`}>
                <circle r="17" fill="white" stroke={routeColors[trial.focus] ?? '#2563eb'} strokeWidth="3.5"/>
                <Icon x={-11} y={-11} size={22} color="#172b4d" strokeWidth={2.2}/>
              </g>
            })()}
          </g>
        </g>
      </svg>
      <div className="map-tools">
        {openLeft && <button className="floating icon-btn" aria-label="활동 열기" onClick={openLeft}><PanelLeftOpen/></button>}
        <div className="floating switch">
          <button aria-pressed={!graph} onClick={() => setGraph(false)}><MapIcon/>지도</button>
          <button aria-pressed={graph} onClick={() => setGraph(true)}><Network/>그래프</button>
        </div>
        {!trial && <div className="relative ml-auto">
          <button className="floating layers" onClick={() => setMenu(!menu)} aria-expanded={menu}><Layers/>경로 표시<ChevronDown size={15}/></button>
          {menu && <div className="floating layer-options">
            {layers.map((l, i) => <label key={l.title}><input type="checkbox" checked={show[i]} onChange={() => toggle(i)}/><Legend index={i} before={!!improved}/></label>)}
          </div>}
        </div>}
        {openRight && <button className={`floating icon-btn${trial ? ' ml-auto' : ''}`} aria-label="코치 열기" onClick={openRight}><PanelRightOpen/></button>}
      </div>
      {(trial || !surveyed) && <p className="floating survey-badge"><Info/>{trial ? '길찾기 앱 보기 · 거리와 시간만 표시' : '길찾기 앱 보기 · 거리 정보만 표시'}</p>}
      <div className="zoom">
        <div className="floating">
          <button aria-label="확대" onClick={() => zoom(.5)} disabled={view.zoom >= 3.5}><Plus/></button>
          <button aria-label="축소" onClick={() => zoom(-.5)} disabled={view.zoom === 1}><Minus/></button>
        </div>
        <button className="floating" aria-label="지도 화면 초기화" onClick={() => setView(originView)}><LocateFixed/></button>
      </div>
      {selected && !improving && <section className="floating road-popup">
        <button className="icon-btn" aria-label="상세 닫기" onClick={() => select(null)}><X/></button>
        <RoadDetails road={selected} setup={setup} surveyed={surveyed} minimal={!!trial}/>
      </section>}
    </div>
    <div className="legend">
      {trial ? trial.routes.map(c => <span className="legend-item" key={c.letter}>
        <i style={{ borderColor: routeColors[c.letter], borderTopWidth: c.letter === trial.focus ? 5 : 3 }}/>
        <b>경로 {c.letter}</b> {c.distance}m · {clock(c.time)}
      </span>) : layers.map((layer, i) => <button aria-pressed={show[i]} key={layer.title} onClick={() => toggle(i)}><Legend index={i} before={!!improved}/></button>)}
    </div>
  </section>
}
