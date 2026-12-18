export type Point = { x: number; y: number }
function place(name: string, x: number, y: number) {
  return { name, x, y }
}

export const places = [
  place('학교 후문', 66, 83), place('공원 북문', 286, 91), place('하늘교 서단', 449, 91),
  place('하늘교 동단', 619, 91), place('해솔마을', 747, 78),
  place('한빛고등학교', 106, 218), place('중앙공원', 286, 218), place('한빛교 서단', 425, 218),
  place('지하철역', 653, 218), place('역전광장', 779, 196),
  place('주거지역', 126, 330), place('중앙사거리', 286, 330), place('강변 산책로', 425, 330),
  place('한빛병원', 677, 330), place('보건소', 795, 310),
  place('한빛시장', 94, 444), place('시민도서관', 262, 444), place('누리교 서단', 395, 444),
  place('누리교 동단', 652, 444), place('문화센터', 723, 444),
  place('햇살마을', 59, 541), place('시청', 240, 541), place('강변공원', 365, 541),
  place('체육관', 628, 541), place('구민회관', 702, 541),
]

export const start = 10
export const destination = 8

type Features = {
  slope: number
  stairs: boolean
  lift: 'none' | 'broken' | 'working'
  curb: number
  width: number
  wait: number
  crossings: number
  ramp: boolean
}

function road(from: number, to: number, name: string, distance: number, features: Partial<Features> = {}) {
  return {
    id: `${from}-${to}`, from, to, name, distance, slope: 2, stairs: false,
    lift: 'none' as Features['lift'], curb: 1, width: 160, wait: 0, crossings: 0,
    ramp: false, ...features,
  }
}
export type Road = ReturnType<typeof road>

export const roads: Road[] = [
  road(0, 1, '배움로', 120, { crossings: 1, wait: 25 }),
  road(1, 2, '공원북로', 90, { slope: 3 }),
  road(2, 3, '하늘교', 115, { slope: 4 }),
  road(3, 4, '해솔로', 85, { width: 115 }),
  road(5, 6, '학교앞길', 95, { crossings: 1, wait: 20 }),
  road(6, 7, '공원 계단길', 65, { stairs: true, slope: 5, width: 125 }),
  road(7, 8, '한빛교', 110, { slope: 1 }),
  road(8, 9, '역전로', 70, { crossings: 1, wait: 30 }),
  road(10, 11, '한빛마을길', 75, { slope: 1, crossings: 1, wait: 35 }),
  road(11, 12, '도서관길', 75, { slope: 3 }),
  road(12, 13, '강변 보행교', 195, { width: 80, slope: 1 }),
  road(13, 14, '건강로', 70, { curb: 5 }),
  road(15, 16, '시장로', 85, { width: 140, slope: 1 }),
  road(16, 17, '누리로', 70, { slope: 1 }),
  road(17, 18, '누리교', 140, { slope: 1 }),
  road(18, 19, '문화로', 70, { crossings: 1, wait: 10 }),
  road(20, 21, '햇살길', 100, { slope: 4 }),
  road(21, 22, '시청로', 75, { crossings: 1, wait: 15 }),
  road(23, 24, '체육관길', 70, { slope: 3 }),
  road(0, 5, '등굣길', 80, { slope: 3 }),
  road(5, 10, '한빛서로', 65, { slope: 5 }),
  road(10, 15, '시장입구길', 65, { slope: 1 }),
  road(15, 20, '햇살언덕길', 60, { curb: 4 }),
  road(1, 6, '공원 승강기길', 110, { lift: 'broken' }),
  road(6, 11, '중앙로', 50, { crossings: 1, wait: 25 }),
  road(11, 16, '도서관서로', 85, { slope: 6 }),
  road(16, 21, '시청앞길', 60, { curb: 3 }),
  road(7, 12, '강변 경사로', 100, { slope: 12, ramp: true }),
  road(12, 17, '강변서로', 80, { slope: 2 }),
  road(17, 22, '산책길', 60, { slope: 3 }),
  road(3, 8, '역북로', 70, { slope: 5 }),
  road(8, 13, '병원앞길', 75, { crossings: 1, wait: 15 }),
  road(13, 18, '누리동로', 65, { slope: 1 }),
  road(18, 23, '체육공원길', 65, { lift: 'working' }),
  road(4, 9, '해솔동로', 80, { slope: 7 }),
  road(9, 14, '보건소길', 75, { width: 85 }),
  road(14, 19, '문화센터길', 80, { slope: 3 }),
  road(19, 24, '구민회관길', 55, { slope: 1 }),
]

export const projects = {
  ramp: { name: '경사로 설치', price: 20 },
  lift: { name: '엘리베이터 설치', price: 50 },
  crossing: { name: '횡단보도 설치', price: 30 },
  curb: { name: '보도 턱 제거', price: 10 },
  width: { name: '보행로 확장', price: 25 },
  repair: { name: '엘리베이터 수리', price: 15 },
}
export type Project = keyof typeof projects
export type Change = { roadId: string; kind: Project }
export const budget = (changes: Change[]) => 100 - changes.reduce((sum, c) => sum + projects[c.kind].price, 0)

// Preview and construction share the exact same transformation.
export function preview(r: Road, kind: Project) {
  switch (kind) {
    case 'ramp':
      if (!r.stairs && r.slope <= 8) return null
      return {
        description: `기존 길 유지 · ${r.distance + 20}m, 경사 4%, 폭 150cm, 턱 0cm의 계단 없는 우회로 추가`,
        road: { ...r, id: r.id + '-ramp', name: r.name + ' 옆 경사로', stairs: false, ramp: true,
          slope: 4, distance: r.distance + 20, width: 150, curb: 0 },
      }
    case 'lift':
      if (r.lift !== 'none' || (!r.stairs && r.slope <= 0)) return null
      return {
        description: `${r.stairs ? '계단' : `경사 ${r.slope}%`} → 작동하는 승강기 이용 · 경사 0%`,
        road: { ...r, lift: 'working' as const, slope: 0, stairs: false, ramp: false },
      }
    case 'crossing':
      if (r.crossings || r.stairs || r.lift !== 'none' || r.name.endsWith('교')) return null
      return {
        description: `직접 횡단 0 → 1곳 · ${r.distance} → ${r.distance - 10}m · 대기 0 → 20초`,
        road: { ...r, crossings: 1, distance: r.distance - 10, wait: 20 },
      }
    case 'curb':
      if (!r.curb) return null
      return { description: `턱 높이 ${r.curb} → 0cm`, road: { ...r, curb: 0 } }
    case 'width':
      return { description: `폭 ${r.width} → ${r.width + 80}cm`, road: { ...r, width: r.width + 80 } }
    case 'repair':
      if (r.lift !== 'broken') return null
      return { description: '엘리베이터 고장 → 정상 작동', road: { ...r, lift: 'working' as const } }
  }
}

export function buildCity(changes: Change[]) {
  if (budget(changes) < 0) throw new Error('남은 예산이 부족합니다.')
  const city = [...roads]
  const installed = new Set<string>()
  for (const { roadId, kind } of changes) {
    const key = `${roadId}:${kind}`
    if (installed.has(key)) throw new Error('이미 적용한 개선입니다.')
    const index = city.findIndex(r => r.id === roadId)
    const plan = index >= 0 && preview(city[index], kind)
    if (!plan) throw new Error('선택한 도로에 적용할 수 없는 개선입니다.')
    if (plan.road.id === roadId) city[index] = plan.road
    else city.push(plan.road)
    installed.add(key)
  }
  return city
}

export function changeName(change: Change, city: Road[]) {
  return `${city.find(r => r.id === change.roadId)?.name} · ${projects[change.kind].name}`
}
