import { CodeXml, Eye, Plus, Trash2, X } from 'lucide-react'
import {
  describe, factors, flagText, formula, isFlag, operators, validate, variables,
  type Condition, type Design, type Rule, type Term, type Variable,
} from './engine.ts'

function newCondition(field: Variable = 'distance'): Condition {
  return { field, value: isFlag(field) ? '1' : '', op: '=', join: 'AND' }
}

function RuleEditor({ rule, number, update, remove }: {
  rule: Rule; number: number; update: (rule: Rule) => void; remove: () => void
}) {
  const { conditions, enabled } = rule
  function change(i: number, patch: Partial<Condition>) {
    update({ ...rule, conditions: conditions.map((c, idx) => i === idx ? { ...c, ...patch } : c) })
  }
  return <section className="subcard rule">
    <div className="row">
      <strong>규칙 {number}</strong>
      <label className="ml-auto flex items-center gap-1.5"><input type="checkbox" checked={enabled} onChange={() => update({ ...rule, enabled: !enabled })}/>활성</label>
      <button aria-label={`규칙 ${number} 삭제`} className="icon-btn" onClick={remove}><Trash2/></button>
    </div>
    <fieldset disabled={!enabled}>
      {conditions.map((c, i) => <div className="condition" key={i}>
        <div className="row">
          {i === 0 ? <b>IF</b> : <select aria-label="논리 연산자" className="logic" value={c.join}
            onChange={e => change(i, { join: e.target.value as Condition['join'] })}>
            <option>AND</option><option>OR</option>
          </select>}
          <select aria-label="변수" value={c.field} onChange={e => change(i, { ...newCondition(e.target.value as Variable), join: c.join })}>
            {Object.entries(variables).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
          {conditions.length > 1 && <button aria-label="조건 삭제" className="icon-btn" onClick={() =>
            update({ ...rule, conditions: conditions.filter((_, j) => i !== j) })}><X/></button>}
        </div>
        <div className="row">
          <select aria-label="비교 연산자" className="logic" value={c.op} onChange={e => change(i, { op: e.target.value as Condition['op'] })}>
            {operators.slice(0, isFlag(c.field) ? 2 : undefined).map(op => <option key={op}>{op}</option>)}
          </select>
          {isFlag(c.field) ? <select aria-label="조건값" value={c.value} onChange={e => change(i, { value: e.target.value })}>
            {['1', '0'].map(value => <option key={value} value={value}>{flagText(c.field, value)}</option>)}
          </select> : <input type="number" aria-label="조건값" placeholder="값 입력" min="0" step="any" value={c.value}
            onChange={e => change(i, { value: e.target.value })}/>}
        </div>
        {c.field === 'lift' && <small>승강기가 없는 길은 이 조건에 해당하지 않습니다.</small>}
      </div>)}
      <button className="text-button" onClick={() => update({ ...rule, conditions: [...conditions, newCondition()] })}><Plus/>조건 추가</button>
      <div className="row">
        <b>THEN</b>
        <select aria-label="규칙 결과" value={rule.action} onChange={e => update({ ...rule, action: e.target.value as Rule['action'] })}>
          <option value="block">통행 불가</option><option value="charge">추가 비용 부여</option>
        </select>
      </div>
      {rule.action === 'charge' && <label className="row mt-2">추가 점수<input type="number" min="0" step="any" aria-label="추가 비용"
        value={rule.extra} onChange={e => update({ ...rule, extra: e.target.value })}/></label>}
    </fieldset>
    {conditions.length > 1 && <p className="hint mt-2">{describe(rule, true)}</p>}
  </section>
}

export function Preview({ design }: { design: Design }) {
  return <div className="preview">
    <h3>판단 규칙</h3>
    {!design.rules.length && <p>제외하거나 추가 비용을 부여하는 조건이 없습니다.</p>}
    {design.rules.map((r, i) => <p key={i}>{i + 1}. {describe(r)}</p>)}
    <h3>의사코드</h3>
    <pre>각 도로에 대해:{'\n'}  비용 = {formula(design.terms)}
      {design.rules.map((r, i) => <span key={i}>{'\n'}  {describe(r, true)}</span>)}
      {'\n'}통행 불가 도로 제외{'\n'}다익스트라(총비용 최소, 동점이면 최단거리)</pre>
    <p>경사 부담 = 구간 거리(m) × 경사도(%) ÷ 100. 경로 점수는 구간별 비용과 추가 점수의 합입니다.</p>
  </div>
}

export function Designer({ design, edit, preview }: { design: Design; edit: (patch: Partial<Design>) => void; preview: () => void }) {
  const { rules, terms } = design
  const available = (Object.keys(factors) as Term['factor'][]).filter(f => !terms.some(t => t.factor === f))
  const error = validate(design)
  function setTerm(i: number, patch: Partial<Term>) {
    edit({ terms: terms.map((t, idx) => idx === i ? { ...t, ...patch } : t) })
  }
  return <>
    <div className="row"><h3>통행 규칙</h3><button className="text-button ml-auto" onClick={preview}><Eye/>미리보기</button></div>
    <p className="hint">조건은 위에서부터 괄호 순서로 계산합니다. 한 규칙이라도 통행 불가이면 제외합니다.</p>
    {rules.map((r, i) => <RuleEditor key={i} rule={r} number={i + 1}
      remove={() => edit({ rules: rules.filter((_, j) => j !== i) })}
      update={rule => edit({ rules: rules.map((item, j) => j === i ? rule : item) })}/>)}
    <button className="add" onClick={() => edit({ rules: [...rules, { enabled: true, conditions: [newCondition()], action: 'block', extra: '' }] })}><Plus/>규칙 추가</button>
    <hr/>
    <h3>비용함수 <small>부담 점수</small></h3>
    <p className="hint">구간별 항목 × 가중치의 합 + 추가 비용<br/>경사 부담 = 거리(m) × 경사도(%) ÷ 100</p>
    {terms.map(({ factor, weight }, i) => <div key={i} className="row term">
      <select aria-label="비용 항목" value={factor} onChange={e => setTerm(i, { factor: e.target.value as Term['factor'] })}>
        {[factor, ...available].map(f => <option key={f} value={f}>{factors[f]}</option>)}
      </select>
      <span>×</span>
      <input aria-label={`${factors[factor]} 가중치`} type="number" min="0" step="any" value={weight} onChange={e => setTerm(i, { weight: e.target.value })}/>
      <button aria-label="비용 항목 삭제" className="icon-btn" onClick={() => edit({ terms: terms.filter((_, j) => i !== j) })}><Trash2/></button>
    </div>)}
    <button className="add" disabled={!available.length} onClick={() => edit({ terms: [...terms, { factor: available[0], weight: '1' }] })}><Plus/>항목 추가</button>
    <button className="text-button mt-3" onClick={preview}><CodeXml/>자연어와 의사코드 보기</button>
    {error && <p role="alert" className="notice bad mt-3">{error}</p>}
  </>
}
