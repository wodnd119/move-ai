import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight, Bot, Building2, Check, ChevronRight, CircleHelp, Coins, CornerDownLeft,
  GitFork, History, Lightbulb, LoaderCircle, LockKeyhole, MessageCircleQuestion, PanelRightClose,
  RotateCcw, Route, SendHorizontal, ShieldCheck, TrendingUp, TriangleAlert, X,
} from 'lucide-react'
import { Activity, Written, type DialogName } from './Activity.tsx'
import { CityMap } from './CityMap.tsx'
import { Preview } from './Designer.tsx'
import { Comparison, HistoryView, Status } from './Results.tsx'
import { coachTurn, contextFor, demoAgent, introductions, surveyPrompt, type Agent } from './agent.ts'
import { budget, buildCity, type Change } from './city.ts'
import { format, shortest } from './engine.ts'
import {
  configure, experiment, initial, inquiryFields, loadSession, reflectionFields,
  saveSession, steps, type Message, type Session,
} from './session.ts'

function Header({ stage, go, open }: { stage: number; go: (step: number) => void; open: (d: DialogName) => void }) {
  return <header>
    <div className="topbar">
      <div className="brand">
        <svg viewBox="0 0 40 36" width="38" height="35" aria-hidden="true">
          <path d="M5 28L12 8L21 24L32 6" stroke="#2563eb" fill="none" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="5" cy="28" r="5" fill="#2563eb"/><circle cx="5" cy="28" r="1.8" fill="white"/>
          <circle cx="32" cy="6" r="5.8" fill="#2563eb"/><circle cx="32" cy="6" r="2.1" fill="white"/>
        </svg>
        <h1>MOVE<span>:AI</span></h1>
      </div>
      <span className="subtitle">모두에게 최단거리는 같은가?</span>
      <span className="sdg"><Building2 size={15}/>SDG 11.2</span>
      <div className="actions">
        <button aria-label="탐구 기록" onClick={() => open('history')}><History/><span>탐구 기록</span></button>
        <button aria-label="도움말" onClick={() => open('help')}><CircleHelp/><span>도움말</span></button>
        <button aria-label="초기화" onClick={() => open('reset')}><RotateCcw/><span>초기화</span></button>
      </div>
    </div>
    <nav aria-label="탐구 단계">
      {steps.map((step, i) => <div className="step" key={step}>
        <button onClick={() => go(i)} aria-current={stage === i ? 'step' : undefined}>
          <span>{String(i + 1).padStart(2, '0')}</span>{step}
        </button>
        {i < steps.length - 1 && <ChevronRight size={18}/>}
      </div>)}
    </nav>
  </header>
}

type AiSwitch = { available: boolean; on: boolean; toggle: (on: boolean) => void }
const tags = { ai: 'AI 생성', rule: '', fallback: 'AI 응답을 받지 못해 규칙 기반 질문으로 대신했어요' }

function Coach({ session, label, post, close, history, ai, thinking }: {
  session: Session; label: string; post: (text: string) => void; close: () => void; history: () => void
  ai: AiSwitch; thinking: boolean
}) {
  const [draft, setDraft] = useState('')
  const chat = useRef<HTMLDivElement>(null)
  const { messages, stage } = session
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [messages, stage])
  function send(value: string) {
    const text = value.trim()
    if (!text) return
    post(text)
    if (draft.trim() === text) setDraft('')
  }
  return <aside className="card panel coach" aria-label="탐구 코치">
    <div className="row coach-heading">
      <div className="bot"><Bot size={25}/></div>
      <div><h2>탐구 코치</h2><span className="mode"><i/>{label}</span></div>
      {ai.available && <label className="ai-switch ml-auto" title="AI 코치 사용">
        <input type="checkbox" role="switch" checked={ai.on} aria-describedby="coach-privacy" onChange={e => ai.toggle(e.target.checked)}/>
        <span aria-hidden="true"/>AI
      </label>}
      <button aria-label="코치 접기" className={`icon-btn${ai.available ? '' : ' ml-auto'}`} onClick={close}><PanelRightClose/></button>
    </div>
    <div className="chat" ref={chat} aria-live="polite">
      <div className="bubble">
        <strong>한빛시에 오신 것을 환영해요!</strong>
        <p>{introductions[0]}</p>
      </div>
      <div className="tip"><Lightbulb size={18}/><div><b>탐색 팁</b>
        <p>지금 지도는 길찾기 앱처럼 도로 이름과 거리만 보여 줘요. 02 단계에서 현장 조사를 하면 경사도, 계단 같은 정보가 나타나요.</p>
      </div></div>
      {messages.map((m, i) => <p className={`bubble ${m.role}`} key={i}>{m.text}
        {m.source && tags[m.source] && <small className={`tag ${m.source}`}>{tags[m.source]}</small>}</p>)}
      {thinking && <p className="bubble thinking" role="status"><LoaderCircle className="spin"/>코치가 질문을 생각하고 있어요…</p>}
    </div>
    <div className="composer">
      <div className="suggestions">
        {['도로 정보 보는 법', '그래프란?'].map(t => <button key={t} onClick={() => send(t)}><MessageCircleQuestion/>{t}</button>)}
      </div>
      <div className="compose-field">
        <textarea rows={2} aria-label="코치에게 답변" placeholder="생각이나 질문을 입력하세요." value={draft}
          onChange={e => setDraft(e.target.value)} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft) }
          }}/>
        <button className="send" disabled={!draft.trim()} aria-label="보내기" onClick={() => send(draft)}><SendHorizontal size={17}/></button>
      </div>
      <div className="privacy" id="coach-privacy"><LockKeyhole size={13}/>{!ai.available ? '개인정보를 입력하지 마세요.' : ai.on
        ? '사람이 아닌 AI가 질문합니다. 입력한 글과 실험 요약이 Groq로 전송되니 개인정보를 쓰지 마세요.'
        : 'AI를 켜면 입력한 글과 실험 요약이 Groq로 전송됩니다. 개인정보를 쓰지 마세요.'}</div>
    </div>
    <button className="history-button" onClick={history}><History size={18}/>탐구 이력
      <span className="ml-auto">실험 {session.history.length}회</span><ChevronRight size={16}/></button>
  </aside>
}

function Metrics({ session: s, distance }: { session: Session; distance?: number }) {
  const result = s.current === null ? null : s.history[s.current].result
  const summary = result?.student
  const unit = (n: number | null | undefined, suffix: string) => n == null ? '—' : <>{format(n)} <span>{suffix}</span></>
  const cells = [
    { label: '길찾기 앱 경로', icon: Route, value: unit(distance, 'm'), color: 'blue' },
    { label: s.changes.length ? '개선 후 설계 경로' : '학생 설계 경로', icon: GitFork, value: unit(summary?.distance, 'm'), color: 'purple' },
    { label: '추가 이동거리', icon: ArrowLeftRight, value: unit(summary?.extra, 'm'), color: 'teal' },
    { label: '거리 증가율', icon: TrendingUp, value: unit(summary?.rate, '%'), color: 'orange' },
    { label: '통행 조건 충족', icon: ShieldCheck, value: result ? <Status summary={result.student}/> : '—', color: 'green' },
    { label: '남은 개선 예산', icon: Coins, value: unit(budget(s.changes), 'P'), color: 'gold' },
  ]
  return <section className="card metrics" aria-label="경로 지표" aria-live="polite">
    {cells.map(({ label, icon: Icon, value, color }) => <div className={`metric ${color}`} key={label}>
      <div className="square"><Icon/></div>
      <div><div>{label}</div><strong>{value}</strong></div>
    </div>)}
  </section>
}

const titles = {
  help: 'MOVE:AI 사용 안내', reset: '탐구 전체 초기화', history: '탐구 기록',
  comparison: '경로 비교', preview: '알고리즘 미리보기', summary: '내 탐구 정리',
}

function Modal({ name, children, close }: { name: DialogName; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={close} className={name}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div>
      <div className="row modal-heading"><h2 id="modal-title">{titles[name]}</h2>
        <button className="icon-btn ml-auto" aria-label="닫기" onClick={close}><X/></button>
      </div>
      <div className="modal-body">{children}</div>
    </div>
  </dialog>
}

function Help({ ai }: { ai: boolean }) {
  return <div className="help-text">
    <h3>모두에게 최단거리는 같은가?</h3>
    <p>SDG 11.2 대중교통 접근성을 주제로 가상 도시 한빛시의 이동 환경을 탐구합니다.</p>
    <ol>{steps.map((name, i) => <li key={name}><b>0{i + 1} {name}</b> · {introductions[i]}</li>)}</ol>
    <h3>지도와 그래프</h3>
    <p>도로를 클릭하거나 Tab으로 이동해 Enter로 선택합니다. 확대 후 드래그해 지도를 이동하세요. 처음 지도는 길찾기 앱처럼 거리 정보만 보여 줍니다. 02 단계의 ‘현장 조사하기’ 후에 시설과 도로 속성이 표시되며, 경로 계산에 쓰는 데이터는 조사 전후가 같습니다. 그래프의 알파벳은 장소 ID, m는 실제 거리, 점은 설정한 구간 비용입니다. ‘제외’는 통행 불가 규칙이 적용된 구간입니다. 아래 범례로 겹친 경로를 개별 표시할 수 있습니다.</p>
    <h3>실험과 기록</h3>
    <p>학생 설계 규칙과 이동자 카드 검증은 별개입니다. 규칙이나 이동 구간을 변경하면 현재 결과가 해제됩니다. 시설 개선은 실행·취소할 때마다 같은 알고리즘으로 다시 계산해 기록합니다. 개선 상태는 다른 단계에서도 유지됩니다.</p>
    <p>기본 코치는 규칙에 따라 질문하며 자유 입력의 의미를 분석하지 않습니다.{ai && ' 코치 패널에서 AI 코치를 켜면 입력한 글과 실험 요약이 외부 AI 서비스(Groq)로 전송되고 AI가 질문을 만듭니다. AI는 정답과 경로를 알려 주지 않도록 제한되며, 규칙에 맞지 않거나 연결에 실패한 응답은 규칙 기반 질문으로 대신합니다.'} 대화는 현재 탭에만 저장됩니다. 개인정보를 입력하지 마세요. 탭을 닫거나 전체 초기화하면 기록이 삭제됩니다.</p>
    <h3>알고리즘과 편향</h3>
    <p>알고리즘은 설계자가 고른 데이터와 기준을 따릅니다. 누구를 기준으로 했는지, 어떤 정보가 빠졌는지 확인해 보세요.</p>
    <h3>교과 성취기준</h3>
    <p>정보 [12정03-01] 문제 분해와 모델링<br/>통합사회 [10통사1-05-03] 지역의 공간 변화와 지역사회 개선</p>
  </div>
}

export default function App({ agent = demoAgent, remote }: { agent?: Agent; remote?: Agent }) {
  const [loaded] = useState(loadSession)
  const [s, setSession] = useState(loaded.session)
  const latest = useRef(s)
  const request = useRef(0)
  const [error, setError] = useState(loaded.error)
  const [modal, open] = useState<DialogName | null>(null)
  const [road, selectRoad] = useState<string | null>(null)
  const [left, setLeft] = useState(true)
  const [right, setRight] = useState(() => window.innerWidth >= 1100)
  const [epoch, setEpoch] = useState(0)
  const [thinking, setThinking] = useState(false)
  const active = remote && s.aiCoach ? remote : agent
  const city = buildCity(s.changes)
  const distance = shortest(city, s.setup.from, s.setup.to)?.distance
  const selected = city.find(r => r.id === road)
  const current = s.current === null ? undefined : s.history[s.current]

  function update(patch: Partial<Session>) {
    const next = { ...latest.current, ...patch }
    latest.current = next
    setSession(next)
    try { saveSession(next) }
    catch { setError('이 탭에 기록을 저장하지 못했습니다. 브라우저 저장 권한과 남은 공간을 확인하세요.') }
  }
  async function askCoach(message?: string) {
    const id = ++request.current
    if (message) update({ messages: [...s.messages, { role: 'student', text: message }] })
    const context = contextFor(latest.current, message)
    const ask = async (from: Agent): Promise<Message> => {
      const answer = await from.prompt(context)
      const { key, level } = coachTurn(context)
      return { role: 'coach', key, level, ...typeof answer === 'string' ? { text: answer } : answer }
    }
    setThinking(true)
    try {
      let reply: Message
      try { reply = await ask(active) }
      catch (e) {
        if (active === agent) throw e
        reply = { ...await ask(agent), source: 'fallback' }
      }
      if (request.current === id) update({ messages: [...latest.current.messages, reply] })
    } catch {
      if (request.current === id) setError('코치의 질문을 불러오지 못했습니다. 탐구 활동은 계속할 수 있습니다.')
    } finally {
      if (request.current === id) setThinking(false)
    }
  }
  function openLeft() {
    setLeft(true)
    if (window.innerWidth < 1100) setRight(false)
  }
  function go(stage: number) {
    openLeft()
    if (stage === s.stage) return
    request.current++
    setThinking(false)
    if (stage !== 4) selectRoad(null)
    update({ stage, messages: [...s.messages, { role: 'coach', text: introductions[stage], key: `intro-${stage}` }] })
  }
  function run(changes?: Change[]) {
    try {
      const item = experiment(s, changes ?? s.changes)
      const next = { ...s, changes: item.changes, stage: changes ? 4 : 3, current: s.history.length, history: [...s.history, item] }
      update(next)
      void askCoach()
      if (!changes) selectRoad(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '실행에 실패했습니다. 설정을 확인하세요.')
    }
  }
  function reset() {
    try { saveSession(null) }
    catch { setError('저장 기록을 삭제하지 못했습니다. 브라우저 설정을 확인하세요.'); open(null); return }
    request.current++
    setThinking(false)
    latest.current = initial()
    setSession(latest.current)
    setEpoch(epoch + 1)
    setLeft(true)
    setRight(window.innerWidth >= 1100)
    selectRoad(null)
    setError('')
    open(null)
  }
  return <>
    <Header stage={s.stage} go={go} open={open}/>
    <main key={epoch}>
      <div className="workspace">
        {left && <Activity session={s} city={city} selected={selected} distance={distance} update={update}
          survey={() => update({ surveyed: true, messages: [...s.messages, { role: 'coach', text: surveyPrompt }] })}
          edit={p => { selectRoad(null); update(configure(s, p)) }} open={open} go={go} run={run} close={() => setLeft(false)}/>}
        <CityMap city={city} changes={s.changes} setup={s.setup} current={current} selected={selected} improving={s.stage === 4} surveyed={s.surveyed}
          select={id => { selectRoad(id); if (s.stage === 4 && id) openLeft() }}
          openLeft={!left ? openLeft : undefined}
          openRight={!right ? () => { setRight(true); if (window.innerWidth < 1100) setLeft(false) } : undefined}/>
        {right && <Coach session={s} label={remote && !s.aiCoach ? '규칙 기반 코치' : active.label} thinking={thinking}
          ai={{ available: !!remote, on: s.aiCoach, toggle: on => update({ aiCoach: on }) }} close={() => setRight(false)} history={() => open('history')} post={askCoach}/>}
      </div>
      <Metrics session={s} distance={distance}/>
    </main>
    {error && <div className="error" role="alert"><TriangleAlert/>{error}<button onClick={() => setError('')} aria-label="알림 닫기"><X/></button></div>}
    {modal && <Modal name={modal} close={() => open(null)}>
      {modal === 'help' && <Help ai={!!remote}/>}
      {modal === 'preview' && <Preview design={s.setup}/>}
      {modal === 'comparison' && current && <Comparison item={current}/>}
      {modal === 'history' && <HistoryView history={s.history}/>}
      {modal === 'summary' && <>
        <h3>문제 정의와 초기 가설</h3><Written fields={inquiryFields} values={s.inquiry}/>
        <hr/><h3>탐구 성찰</h3><Written fields={reflectionFields} values={s.reflection}/>
      </>}
      {modal === 'reset' && <>
        <p>현재 설정과 실험 기록, 대화, 작성한 글을 모두 삭제합니다. 이 작업은 되돌릴 수 없습니다.</p>
        <div className="row mt-6">
          <button className="secondary" onClick={() => open(null)}><CornerDownLeft/>취소</button>
          <button className="primary danger" onClick={reset}><Check/>전체 초기화</button>
        </div>
      </>}
    </Modal>}
  </>
}
