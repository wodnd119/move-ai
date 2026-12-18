import { memo } from 'react'
import { BookOpen, BusFront, GraduationCap, Hospital, House, ShoppingBag, TrainFront, Trees, type LucideIcon } from 'lucide-react'
import { places, roads } from './city.ts'

// Only non-traversable scenery lives here. Road geometry always comes from the graph.
function Grove({ x, y, count, spread = 32 }: { x: number; y: number; count: number; spread?: number }) {
  return Array.from({ length: count }, (_, i) => {
    const radius = 4 + i * 7 % 6
    return <circle key={i} cx={x + Math.sin(i * 14) * spread} cy={y + Math.cos(i * 23) * spread * .52}
      r={radius} fill={['#a4d8aa', '#92cda0', '#b1dfac', '#9ad4a0'][i % 4]} />
  })
}

function Buildings({ variant }: { variant: number }) {
  return <pattern id={`blocks${variant}`} width="183" height="151" patternUnits="userSpaceOnUse"
    patternTransform={`rotate(${variant})`}>
    <rect width="183" height="151" fill="#eef0f3" />
    <g stroke="#d5dbe2" strokeWidth=".9" strokeLinejoin="round">
      <path fill="#dfe4e9" d="M4 5h52v16H23v15H4z M112 5h26v33h-26z M63 5h41v16H63z M64 28h40v12H64z"/>
      <path fill="#e0e4ea" d="M4 43h33v14H4z M43 43h14v20h27v17H43z M93 49h22v31H93z M123 49h17v31h-17z"/>
      <rect x="147" y="4" width="30" height="55" rx="3" fill="#dce1e7"/>
      <path fill="#dce1e7" d="M5 67h28v26H5z M5 100h28v16H5z M5 123h28v22H5z M42 115h16v14h32v16H42z"/>
      <path fill="#e2e6eb" d="M43 90h41v17H43z M94 90h34v22H94z M135 90h42v22h-42z M98 119h30v26H98z M135 119h42v26h-42z"/>
    </g>
    <g fill="#c6e3c7"><rect x="148" y="66" width="29" height="15" rx="4"/><circle cx="44" cy="31" r="5"/></g>
    <g fill="#afd8b6"><circle cx="155" cy="74" r="5"/><circle cx="164" cy="72" r="4"/></g>
  </pattern>
}

const river = 'M545 -350 C500 -80 568 10 528 142 S494 293 492 340 S463 436 454 511 S455 695 365 875'
export const CityArt = memo(function CityArt() {
  return <>
    <defs>
      <Buildings variant={0}/><Buildings variant={-15}/><Buildings variant={16}/>
      <clipPath id="east"><path d="M526 -400H1400V1000H410L510 286Z"/></clipPath>
      <clipPath id="west"><path d="M-500 -500H-90L126 330L-90 950H-500Z"/></clipPath>
      <pattern id="ripples" width="58" height="89" patternUnits="userSpaceOnUse" patternTransform="rotate(14)">
        <path d="M12 8v13m3-8v12m29 20v17m-3-10v6M23 80v4" stroke="#d1efff" strokeWidth="1.8" strokeLinecap="round" />
      </pattern>
    </defs>
    <rect x="-500" y="-500" width="2000" height="1500" fill="url(#blocks0)"/>
    <rect x="-500" y="-500" width="2000" height="1500" fill="url(#blocks-15)" clipPath="url(#east)"/>
    <rect x="-500" y="-500" width="2000" height="1500" fill="url(#blocks16)" clipPath="url(#west)"/>
    <path fill="#e6ebf0" d="M-100 76L64 73L118 330L81 423H-100Z"/>
    <path fill="#e1eee6" d="M-127 408L-67 259L83 224L113 330L82 432L-42 429Z"/>
    <g transform="rotate(-12 38 310)">
      {[-65, -17, 31, 79].map(x => <g key={x}>
        {[112, 168, 253, 310, 363].map(y => <g key={y}>
          <rect x={x} y={y} width="29" height="44" rx="2" fill="#d1d7dd" stroke="#c8cfd8"/>
          <rect x={x + 4} y={y + 3} width="21" height="36" rx="2" fill="#dce1e6"/>
          <circle cx={x - 6} cy={y + 15} r="4" fill="#b1dbb5"/>
        </g>)}
      </g>)}
    </g>
    <path d="M80 92L275 99V206H116Z" fill="#f6efdc"/>
    <path d="M107 106h112v16h-89v36h-12z M133 179h44v18h-44z M182 179h32v18h-32z" fill="#e5d7b9" stroke="#dbcba9"/>
    <rect x="222" y="111" width="43" height="85" rx="20" fill="#eccbac"/>
    <rect x="229" y="118" width="29" height="71" rx="14" fill="#c5dfab" stroke="white"/>
    <path d="M229 154h29" stroke="white"/>
    <circle cx="244" cy="154" r="7" fill="none" stroke="white"/>
    <path d="M305 100H504L491 205H307Q298 205 298 196V109Q298 100 305 100" fill="#c5e9bd"/>
    <path d="M327 135Q344 103 386 114T454 140Q469 192 423 189T343 186Q307 171 327 135Z" fill="none" stroke="#f4f5df" strokeWidth="5"/>
    <path d="M405 164Q394 148 424 143T451 166T423 181Z" fill="#9ed9ef"/>
    <path d="M358 91L331 132M457 203L489 154M327 180L309 194" fill="none" stroke="#f4f5df" strokeWidth="4"/>
    <Grove x={329} y={124} count={9} spread={22}/><Grove x={445} y={118} count={8}/>
    <Grove x={333} y={187} count={6} spread={21}/><Grove x={468} y={174} count={4} spread={17}/>
    <Grove x={217} y={302} count={6} spread={20}/>
    <Grove x={47} y={397} count={7} spread={22}/>
    <Grove x={35} y={308} count={6} spread={19}/>
    <Grove x={121} y={181} count={4} spread={7}/>
    <Grove x={233} y={518} count={4} spread={9}/>
    <Grove x={603} y={245} count={5} spread={15}/>
    <path fill="#dcebe2" d="M300 343H411L386 432H277Z"/>
    <path d="M308 354H384V412H366V381H324V405H308Z" fill="#cad4de" stroke="#becad3"/>
    <path d="M557 343H664L641 433H536Z" fill="#fae8e6"/>
    <path d="M582 352H634V371H648V400H621V421H571V403H555V377H582Z" fill="#eacfcf" stroke="#e2c3c3"/>
    <path d="M616 134L637 204H572L565 163Z M548 452H641L614 537H524Z" fill="#ceedc8"/>
    <Grove x={582} y={482} count={8}/>
    <Grove x={725} y={256} count={6} spread={20}/>
    <path d="M99 456H240L224 528H76Z" fill="#e3e8ec"/>
    <path d="M109 465h98v15h-98zM98 491h98v15H98Z" fill="#d2d9e1" stroke="#c8d1da"/>
    <g fill="none">
      <path d={river} stroke="#c8eac7" strokeWidth="113"/>
      <path d={river} stroke="#e9f4da" strokeWidth="90"/>
      <path d={river} stroke="#b5e0c2" strokeWidth="83"/>
      <path d={river} stroke="#a5dafa" strokeWidth="69"/>
      <path d={river} stroke="url(#ripples)" strokeWidth="62"/>
    </g>
    {[[478, 48], [586, 109], [460, 185], [557, 174], [452, 276], [545, 271], [429, 384],
      [535, 373], [410, 465], [512, 489], [400, 528]].map(([x, y]) =>
        <Grove x={x} y={y} key={y} count={5} spread={12}/>)}
    {[32, 25, 22].map((width, pass) => <g key={width} stroke={['#edf0f2', '#d6dde5', '#fff'][pass]}
      strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
      {roads.map(r => {
        const a = places[r.from], b = places[r.to]
        return <line key={r.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
      })}
    </g>)}
    {[[545, 91], [509, 218], [492, 330], [469, 444]].map(([x, y]) =>
      <g key={y} transform={`translate(${x} ${y})`}>
        <path d="M-56 -13h112M-56 13h112" stroke="#9bbace" strokeWidth="3" strokeLinecap="round"/>
        <path d="M-54 -13h108M-54 13h108" stroke="#f0f7fb" strokeWidth="1.5" strokeDasharray="9 4"/>
      </g>)}
    <text x="506" y="283" transform="rotate(-82 506 283)" textAnchor="middle" fontWeight="600" fontSize="13" fill="#3684b4" letterSpacing="4">한빛천</text>
  </>
})

function Landmark({ x, y, icon: Icon, label, fill }: { x: number; y: number; icon: LucideIcon; label: string; fill: string }) {
  return <g transform={`translate(${x} ${y})`}>
    <circle r="15" fill={fill} stroke="white" strokeWidth="2"/>
    <Icon x={-9} y={-9} size={18} strokeWidth={2.2} color="white"/>
    <text y="31" className="place-text" textAnchor="middle">{label}</text>
  </g>
}

export function Landmarks({ from, to }: { from: number; to: number }) {
  const visible = (id: number) => from !== id && to !== id
  return <>
    {visible(5) && <Landmark x={177} y={143} label={places[5].name} icon={GraduationCap} fill="#5275c5"/>}
    {visible(6) && <Landmark x={384} y={143} label={places[6].name} icon={Trees} fill="#36a568"/>}
    {visible(15) && <Landmark x={184} y={387} label={places[15].name} icon={ShoppingBag} fill="#e19043"/>}
    {visible(16) && <Landmark x={341} y={376} label={places[16].name} icon={BookOpen} fill="#8671c3"/>}
    {visible(13) && <Landmark x={599} y={376} label={places[13].name} icon={Hospital} fill="#ea6868"/>}
    {visible(10) && <Landmark x={58} y={289} label={places[10].name} icon={House} fill="#64748b"/>}
    {visible(8) && <Landmark x={600} y={153} label={places[8].name} icon={TrainFront} fill="#3873bb"/>}
    {[[191, 239], [693, 193], [127, 466]].map(([x, y]) =>
      <g key={x} transform={`translate(${x} ${y})`}>
        <rect x="-10" y="-10" width="20" height="20" rx="5" stroke="white" strokeWidth="1.5" fill="#5086cf"/>
        <BusFront size={14} x={-7} y={-7} color="white"/>
        <title>버스정류장</title>
      </g>)}
  </>
}
