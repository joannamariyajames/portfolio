export type ArtKind = 'radar' | 'graph' | 'ride' | 'ledger' | 'calc' | 'snake' | 'flight' | 'strings' | 'pages' | 'portrait' | 'terrain'

export function artFor(text: string): ArtKind {
  const t = text.toLowerCase()
  const rules: [RegExp, ArtKind][] = [
    [/radar|track(ing)? target/, 'radar'],
    [/graph|network/, 'graph'],
    [/iron|endurance|cycl|run|train|fitness/, 'ride'],
    [/expense|ledger|budget|finance/, 'ledger'],
    [/calc/, 'calc'],
    [/snake|game/, 'snake'],
    [/aviation|aircraft|flight|flying|aero/, 'flight'],
    [/music|guitar/, 'strings'],
    [/read|book|academic|engineering/, 'pages'],
  ]
  return rules.find(([re]) => re.test(t))?.[1] ?? 'terrain'
}

function Art({ kind }: { kind: ArtKind }) {
  const range = (n: number) => Array.from({ length: n }, (_, i) => i)
  switch (kind) {
    case 'radar':
      return (
        <g>
          {[40, 80, 120, 160].map((r) => <circle key={r} cx="200" cy="150" r={r} />)}
          <path d="M20 150H380M200 0V300M87 37l226 226M313 37L87 263" opacity=".4" />
          <path className="art-sweep" d="M200 150L313 37" stroke="var(--accent)" strokeWidth="2.5" />
          <path d="M96 214C130 190 150 184 182 160S246 110 288 98" strokeDasharray="3 6" />
          {[[96, 214], [182, 160], [288, 98]].map(([x, y]) => <rect key={x} x={x - 5} y={y - 5} width="10" height="10" fill="var(--accent)" stroke="none" />)}
        </g>
      )
    case 'graph': {
      const nodes = [[70, 80], [150, 50], [205, 140], [110, 190], [300, 80], [330, 200], [230, 240], [45, 245]]
      const edges = [[0, 1], [0, 2], [1, 2], [2, 3], [0, 3], [2, 4], [4, 5], [2, 6], [5, 6], [3, 7], [1, 4]]
      return (
        <g>
          {edges.map(([a, b]) => <path key={`${a}-${b}`} d={`M${nodes[a][0]} ${nodes[a][1]}L${nodes[b][0]} ${nodes[b][1]}`} />)}
          {nodes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 2 ? 17 : 8} fill={i === 2 ? 'var(--accent)' : 'var(--art-bg)'} />)}
        </g>
      )
    }
    case 'ride':
      return (
        <g>
          <path d="M0 230C40 225 60 150 105 165S160 240 205 190S260 80 300 105S355 190 400 150" stroke="var(--accent)" strokeWidth="3" />
          {range(6).map((i) => <path key={i} d={`M0 ${248 + i * 9}C60 ${225 + i * 9} 130 ${275 + i * 7} 210 ${240 + i * 8}S340 ${215 + i * 9} 400 ${235 + i * 9}`} opacity={0.65 - i * 0.08} />)}
          <circle cx="110" cy="85" r="38" /><circle cx="200" cy="85" r="38" />
          <path d="M110 85l32-42h46l12 42M142 43l18 42h-50M160 85l28-42M134 32h18M188 43l-4-14h14" />
        </g>
      )
    case 'ledger':
      return (
        <g>
          {range(8).map((i) => <path key={i} d={`M40 ${45 + i * 30}H360`} opacity=".45" />)}
          <path d="M120 25V275M285 25V275" opacity=".45" />
          {[[170, 0], [110, 1], [140, 2], [65, 3], [130, 4], [95, 5]].map(([w, i]) => <rect key={i} x="130" y={52 + i * 30} width={w * 0.85} height="14" fill={i === 3 ? 'var(--accent)' : 'currentColor'} stroke="none" opacity={i === 3 ? 1 : 0.35} />)}
        </g>
      )
    case 'calc':
      return (
        <g>
          <path d="M20 150H380M200 20V280" opacity=".45" />
          <path d="M20 150C50 60 80 60 110 150S170 240 200 150S260 60 290 150S350 240 380 150" stroke="var(--accent)" strokeWidth="3" />
          <path d="M40 270C140 260 190 200 220 150S290 40 370 30" strokeDasharray="4 6" />
          {range(13).map((i) => <path key={i} d={`M${20 + i * 30} 145v10`} />)}
        </g>
      )
    case 'snake':
      return (
        <g>
          {range(11).map((i) => <path key={`v${i}`} d={`M${50 + i * 30} 30V270`} opacity=".25" />)}
          {range(9).map((i) => <path key={`h${i}`} d={`M50 ${30 + i * 30}H350`} opacity=".25" />)}
          <path d="M65 225H155V135H245V75H305" strokeWidth="22" strokeLinejoin="miter" />
          <rect x="294" y="64" width="22" height="22" fill="var(--accent)" stroke="none" />
          <circle cx="125" cy="75" r="9" fill="var(--accent)" stroke="none" />
        </g>
      )
    case 'flight':
      return (
        <g>
          <path d="M30 175C90 125 185 112 275 128C330 138 362 158 380 170C320 180 160 196 30 175Z" />
          {range(5).map((i) => <path key={i} d={`M0 ${70 + i * 14}C90 ${62 + i * 12} 150 ${20 + i * 24} 240 ${48 + i * 18}S350 ${100 + i * 11} 400 ${105 + i * 11}`} opacity={0.3 + i * 0.1} />)}
          <path d="M0 225C100 222 200 245 400 215M0 250C100 248 220 262 400 245" opacity=".45" />
          <path d="M165 155V55" stroke="var(--accent)" strokeWidth="3" /><path d="M156 68l9-15 9 15" stroke="var(--accent)" strokeWidth="3" />
          <path d="M30 175L380 170" strokeDasharray="3 6" />
        </g>
      )
    case 'strings':
      return (
        <g>
          {range(6).map((i) => <path key={i} className="art-string" style={{ animationDelay: `${i * -0.4}s` }} d={`M0 ${85 + i * 26}Q200 ${85 + i * 26 + (i % 2 ? 14 : -14)} 400 ${85 + i * 26}`} strokeWidth={2.6 - i * 0.35} />)}
          {[55, 125, 188, 245, 297, 345].map((x) => <path key={x} d={`M${x} 68V232`} opacity=".4" />)}
          <circle cx="156" cy="163" r="8" fill="var(--accent)" stroke="none" /><circle cx="216" cy="111" r="8" fill="var(--accent)" stroke="none" />
        </g>
      )
    case 'pages':
      return (
        <g>
          <path d="M200 80C160 55 100 55 50 70V240C100 225 160 225 200 250C240 225 300 225 350 240V70C300 55 240 55 200 80ZM200 80V250" />
          {range(6).map((i) => <path key={i} d={`M75 ${105 + i * 20}C110 ${96 + i * 20} 145 ${98 + i * 20} 175 ${110 + i * 20}M225 ${110 + i * 20}C255 ${98 + i * 20} 290 ${96 + i * 20} 325 ${105 + i * 20}`} opacity=".45" />)}
          <path d="M290 62V150l12-12 12 12V65" fill="var(--accent)" stroke="none" />
        </g>
      )
    case 'portrait':
      return (
        <g>
          <circle cx="200" cy="120" r="55" /><path d="M95 300C95 230 140 195 200 195S305 230 305 300" />
          <path d="M200 20V50M200 190V215M100 120H130M270 120H300" stroke="var(--accent)" />
        </g>
      )
    default:
      return (
        <g>
          {range(9).map((i) => <path key={i} d={`M0 ${60 + i * 28}C70 ${20 + i * 30} 130 ${130 + i * 20} 220 ${70 + i * 26}S350 ${40 + i * 30} 400 ${80 + i * 27}`} opacity={0.3 + (i % 3) * 0.22} />)}
          <circle cx="265" cy="118" r="7" fill="var(--accent)" stroke="none" />
        </g>
      )
  }
}

/** Drawn stand-in for a photo that has not been uploaded. Always says so. */
export function Placeholder({ kind, note }: { kind: ArtKind; note: string }) {
  return (
    <div className={`placeholder placeholder--${kind}`}>
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <Art kind={kind} />
      </svg>
      <span className="placeholder__note">{note}</span>
    </div>
  )
}
