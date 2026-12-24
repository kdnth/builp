import type { ReactNode } from 'react'
import type { CoverArt as CoverArtName } from '../../types/cover'
import { coverLetter } from './cover'

// Each drawing is 200 x 200, in ink, white, and a little magenta. PAPER shows
// the cover through the drawing.
const INK = '#1c0b2b'
const WHITE = '#fff'
const PINK = '#ff00ff'
const PAPER = 'var(--cover)'

const range = (count: number) => Array.from({ length: count }, (_, i) => i)
const line = (stroke: string, strokeWidth: number) => ({
  fill: 'none',
  stroke,
  strokeWidth,
})

export const ART_NAMES: Record<CoverArtName, string> = {
  loop: 'Loop',
  grid: 'Grid',
  nested: 'Boxes in boxes',
  dots: 'Dots',
  lambda: 'Lambda',
  database: 'Database',
  network: 'Network',
  chip: 'Chip',
  browser: 'Web page',
  code: 'Code',
  graph: 'Graph',
  coin: 'Coin',
  bars: 'Bar chart',
  shapes: 'Shapes',
  atom: 'Atom',
  flask: 'Flask',
  virus: 'Virus',
  heart: 'Heart',
  leaf: 'Leaf',
  paw: 'Paw print',
  moon: 'Moon',
  globe: 'Globe',
  speech: 'Speech bubbles',
  music: 'Fretboard',
  palette: 'Paint palette',
  camera: 'Camera',
  food: 'Hot bowl',
  ball: 'Ball',
  column: 'Column',
  scales: 'Scales',
  quill: 'Quill',
  letter: 'First letter',
}

const DRAWINGS: Record<Exclude<CoverArtName, 'letter'>, ReactNode> = {
  loop: (
    <>
      <circle cx="38" cy="100" r="38" fill={INK} />
      <circle cx="162" cy="100" r="38" fill={WHITE} />
      <path
        d="M38 46C70-2 130-2 160 44M145 40l16 7 4-18M162 154c-32 48-92 48-122 2M55 160l-16-7-4 18"
        {...line(INK, 9)}
      />
    </>
  ),
  grid: range(25).map((i) => {
    const sum = (i % 5) + Math.floor(i / 5)
    return (
      <rect
        key={i}
        x={(i % 5) * 40 + 2}
        y={Math.floor(i / 5) * 40 + 2}
        width="36"
        height="36"
        fill={sum < 4 ? INK : sum === 4 ? WHITE : 'none'}
        stroke={INK}
        strokeWidth="3"
      />
    )
  }),
  nested: (
    <>
      <rect width="200" height="200" fill={INK} />
      <rect x="24" y="24" width="152" height="152" fill={PAPER} />
      <rect x="48" y="48" width="104" height="104" fill={PINK} />
      <rect x="72" y="72" width="56" height="56" fill={WHITE} />
      <circle cx="100" cy="100" r="14" fill={INK} />
    </>
  ),
  dots: range(20).map((i) => {
    const row = Math.floor(i / 5)
    return (
      <circle
        key={i}
        cx={20 + (i % 5) * 40}
        cy={22 + row * 52}
        r="16"
        fill={((i % 5) + row) % 2 === 0 || row === 0 ? INK : 'none'}
        stroke={INK}
        strokeWidth="3"
      />
    )
  }),
  lambda: (
    <>
      <path
        d="M28 26h38l108 174h-42L88 124 46 200H4L70 92 50 60H28z"
        fill={INK}
      />
      <circle cx="154" cy="50" r="30" fill={WHITE} />
    </>
  ),
  database: (
    <>
      <path d="M22 42v118c0 18 35 34 78 34s78-16 78-34V42z" fill={INK} />
      <ellipse
        cx="100"
        cy="40"
        rx="74"
        ry="30"
        fill={WHITE}
        stroke={INK}
        strokeWidth="8"
      />
      <path
        d="M22 88c0 18 35 32 78 32s78-14 78-32M22 128c0 18 35 32 78 32s78-14 78-32"
        {...line(PAPER, 7)}
      />
    </>
  ),
  network: (
    <>
      <path
        d="M100 100 34 36M100 100l70-58M100 100 28 158M100 100l66 66M34 36l136 6M28 158l138 8"
        {...line(INK, 7)}
      />
      {[
        [34, 36, 24],
        [170, 42, 20],
        [28, 158, 20],
        [166, 166, 26],
      ].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} fill={INK} />
      ))}
      <circle
        cx="100"
        cy="100"
        r="30"
        fill={WHITE}
        stroke={INK}
        strokeWidth="7"
      />
    </>
  ),
  chip: (
    <>
      <path
        d="M66 8v184M100 8v184M134 8v184M8 66h184M8 100h184M8 134h184"
        {...line(INK, 9)}
      />
      <rect x="38" y="38" width="124" height="124" fill={INK} />
      <rect x="66" y="66" width="68" height="68" fill={WHITE} />
      <rect x="86" y="86" width="28" height="28" fill={PINK} />
    </>
  ),
  browser: (
    <>
      <rect x="4" y="20" width="192" height="160" fill={INK} />
      <rect x="16" y="56" width="168" height="112" fill={WHITE} />
      {[24, 44, 64].map((cx) => (
        <circle key={cx} cx={cx} cy="38" r="6" fill={PAPER} />
      ))}
      <rect x="30" y="72" width="60" height="80" fill={PINK} />
      <path d="M106 80h62M106 104h62M106 128h36" {...line(INK, 9)} />
    </>
  ),
  code: (
    <>
      <path d="M62 36 14 100l48 64M138 36l48 64-48 64" {...line(INK, 19)} />
      <path d="M120 18 80 182" {...line(WHITE, 17)} />
    </>
  ),
  graph: (
    <>
      <path d="M14 12v174h174" {...line(INK, 9)} />
      <path d="M34 34C70 110 110 140 176 158" {...line(WHITE, 13)} />
      <path d="M34 162C100 146 146 104 174 36" {...line(INK, 13)} />
      <circle cx="107" cy="126" r="17" fill={PINK} />
    </>
  ),
  coin: (
    <>
      <circle cx="116" cy="106" r="84" {...line(INK, 7)} />
      <circle cx="94" cy="98" r="86" fill={INK} />
      <circle cx="94" cy="98" r="68" {...line(WHITE, 5)} />
      <path
        d="M122 76c-8-20-54-20-54 4 0 28 56 14 56 42 0 26-50 26-60 4M94 44v108"
        {...line(WHITE, 12)}
      />
    </>
  ),
  bars: (
    <>
      <rect x="8" y="118" width="38" height="74" fill={INK} />
      <rect x="57" y="76" width="38" height="116" fill={INK} />
      <rect x="106" y="98" width="38" height="94" fill={INK} />
      <rect x="155" y="22" width="38" height="170" fill={WHITE} />
      <circle cx="27" cy="92" r="9" fill={PINK} />
      <circle cx="76" cy="50" r="9" fill={PINK} />
      <circle cx="125" cy="72" r="9" fill={PINK} />
    </>
  ),
  shapes: (
    <>
      <circle cx="62" cy="62" r="56" fill={INK} />
      <path d="M144 78l54 112H90z" fill={WHITE} />
      <rect x="10" y="120" width="86" height="70" {...line(INK, 9)} />
      <path d="M144 14v46M121 37h46" {...line(INK, 9)} />
    </>
  ),
  atom: (
    <>
      {[0, 60, 120].map((turn) => (
        <ellipse
          key={turn}
          cx="100"
          cy="100"
          rx="94"
          ry="36"
          transform={`rotate(${turn} 100 100)`}
          {...line(INK, 7)}
        />
      ))}
      <circle cx="100" cy="100" r="19" fill={WHITE} />
      <circle cx="194" cy="100" r="11" fill={INK} />
      <circle cx="53" cy="19" r="11" fill={INK} />
      <circle cx="53" cy="181" r="11" fill={PINK} />
    </>
  ),
  flask: (
    <>
      <path
        d="M72 14v56L14 168c-8 14 0 26 16 26h140c16 0 24-12 16-26L128 70V14z"
        fill={INK}
      />
      <path
        d="M58 118h84l30 52c4 8 0 10-6 10H34c-6 0-10-2-6-10z"
        fill={WHITE}
      />
      <path d="M58 12h84" {...line(INK, 15)} />
      <circle cx="84" cy="150" r="12" fill={PINK} />
      <circle cx="118" cy="162" r="8" fill={INK} />
      <circle cx="116" cy="136" r="6" fill={INK} />
    </>
  ),
  virus: (
    <>
      <circle cx="100" cy="100" r="54" fill={INK} />
      {range(12).map((i) => (
        <g key={i} transform={`rotate(${i * 30} 100 100)`}>
          <path d="M100 50V22" {...line(INK, 8)} />
          <circle cx="100" cy="16" r="11" fill={i % 2 ? WHITE : INK} />
        </g>
      ))}
      <path d="M66 100a34 34 0 0 1 34-34" {...line(WHITE, 8)} />
    </>
  ),
  heart: (
    <>
      <path
        d="M100 192C38 146 6 108 6 66 6 32 30 12 56 12c20 0 36 12 44 30 8-18 24-30 44-30 26 0 50 20 50 54 0 42-32 80-94 126z"
        fill={INK}
      />
      <path d="M10 96h50l16-36 26 70 18-34h70" {...line(WHITE, 9)} />
    </>
  ),
  leaf: (
    <>
      <circle cx="150" cy="46" r="38" fill={WHITE} />
      <path d="M22 190C10 96 62 50 172 62 176 160 118 206 40 172z" fill={INK} />
      <path
        d="M14 200C50 150 88 118 140 92M66 146l-2-44M98 118V84M70 144l46 4M100 118h42"
        {...line(PAPER, 7)}
      />
    </>
  ),
  paw: (
    <>
      <path
        d="M100 92c-34 0-62 34-62 64 0 22 16 32 34 30 12-1 18-6 28-6s16 5 28 6c18 2 34-8 34-30 0-30-28-64-62-64z"
        fill={INK}
      />
      <ellipse
        cx="26"
        cy="92"
        rx="19"
        ry="27"
        fill={WHITE}
        transform="rotate(-24 26 92)"
      />
      <ellipse
        cx="70"
        cy="46"
        rx="21"
        ry="32"
        fill={INK}
        transform="rotate(-8 70 46)"
      />
      <ellipse
        cx="130"
        cy="46"
        rx="21"
        ry="32"
        fill={INK}
        transform="rotate(8 130 46)"
      />
      <ellipse
        cx="174"
        cy="92"
        rx="19"
        ry="27"
        fill={INK}
        transform="rotate(24 174 92)"
      />
    </>
  ),
  moon: (
    <>
      <circle cx="100" cy="104" r="88" fill={INK} />
      <path d="M100 16a88 88 0 0 1 0 176 66 88 0 0 0 0-176z" fill={WHITE} />
      <circle cx="58" cy="78" r="13" {...line(WHITE, 5)} />
      <circle cx="76" cy="138" r="20" {...line(WHITE, 5)} />
    </>
  ),
  globe: (
    <>
      <circle cx="100" cy="100" r="92" fill={INK} />
      <ellipse cx="100" cy="100" rx="40" ry="90" {...line(WHITE, 6)} />
      <path
        d="M100 8v184M10 100h180M24 54h152M24 146h152"
        {...line(WHITE, 6)}
      />
      <circle cx="140" cy="54" r="15" fill={PINK} />
    </>
  ),
  speech: (
    <>
      <path d="M8 14h122v84H62l-30 28V98H8z" fill={INK} />
      <path d="M192 82H88v80h54l28 30v-30h22z" fill={WHITE} />
      <path d="M34 44h70M34 68h46" {...line(PAPER, 10)} />
      <path d="M110 110h62M110 134h38" {...line(INK, 10)} />
    </>
  ),
  music: (
    <>
      {range(6).map((i) => (
        <path
          key={i}
          d={`M${20 + i * 32} 14V200`}
          {...line(INK, 7 - i * 0.8)}
        />
      ))}
      {[14, 60, 106, 152, 198].map((y) => (
        <path key={y} d={`M16 ${y}H184`} {...line(INK, y === 14 ? 12 : 4)} />
      ))}
      {[
        [52, 83],
        [84, 129],
        [116, 83],
        [148, 175],
      ].map(([cx, cy]) => (
        <circle
          key={cx}
          cx={cx}
          cy={cy}
          r="15"
          fill={WHITE}
          stroke={INK}
          strokeWidth="5"
        />
      ))}
    </>
  ),
  palette: (
    <>
      <path
        d="M102 10C48 10 6 48 6 100s40 92 92 92c18 0 24-12 18-24-8-18 4-32 22-32h26c18 0 30-14 30-36C194 48 154 10 102 10z"
        fill={INK}
      />
      <circle cx="58" cy="70" r="17" fill={WHITE} />
      <circle cx="104" cy="48" r="17" fill={PINK} />
      <circle cx="150" cy="74" r="17" fill={PAPER} />
      <circle cx="50" cy="122" r="17" fill={PAPER} />
      <circle cx="84" cy="156" r="11" fill={WHITE} />
    </>
  ),
  camera: (
    <>
      <path d="M58 48l16-28h52l16 28h54v132H4V48z" fill={INK} />
      <circle cx="100" cy="112" r="50" fill={WHITE} />
      <circle cx="100" cy="112" r="34" fill={INK} />
      <circle cx="100" cy="112" r="13" fill={PINK} />
      <rect x="160" y="62" width="22" height="13" fill={WHITE} />
    </>
  ),
  food: (
    <>
      <path d="M4 96h192c0 58-40 96-96 96S4 154 4 96z" fill={INK} />
      <path d="M24 118h152" {...line(PAPER, 7)} />
      <path
        d="M58 80c-18-22 18-36 0-60M100 80c-18-22 18-36 0-60M142 80c-18-22 18-36 0-60"
        {...line(WHITE, 11)}
      />
    </>
  ),
  ball: (
    <>
      <circle cx="100" cy="100" r="92" fill={INK} />
      <path
        d="M100 8v184M8 100h184M35 35c40 38 40 92 0 130M165 35c-40 38-40 92 0 130"
        {...line(WHITE, 7)}
      />
    </>
  ),
  column: (
    <>
      <path
        d="M14 8h172v22H14zM32 36h136v14H32zM48 56h104v98H48zM32 160h136v12H32zM14 176h172v20H14z"
        fill={INK}
      />
      <path d="M68 56v98M132 56v98" {...line(PAPER, 7)} />
      <path d="M100 56v98" {...line(WHITE, 13)} />
    </>
  ),
  scales: (
    <>
      <path d="M100 14v170M52 188h96M22 46h156" {...line(INK, 12)} />
      <path d="M40 48 8 118h64zM160 48l-32 70h64z" {...line(INK, 5)} />
      <path d="M4 116h72c0 24-16 38-36 38S4 140 4 116z" fill={INK} />
      <path d="M124 116h72c0 24-16 38-36 38s-36-14-36-38z" fill={WHITE} />
      <circle cx="100" cy="18" r="13" fill={PINK} />
    </>
  ),
  quill: (
    <>
      <path
        d="M190 6C104 10 44 62 40 140l-28 48 11 6 28-46c70 2 130-54 139-142z"
        fill={INK}
      />
      <path d="M150 42C110 66 74 102 50 146" {...line(PAPER, 6)} />
      <path d="M74 188h118" {...line(WHITE, 12)} />
    </>
  ),
}

export default function CoverArt({
  art,
  title,
}: {
  art: CoverArtName
  title: string
}) {
  if (art === 'letter') {
    return (
      <text
        x="0"
        y="186"
        fontSize="250"
        fontWeight="700"
        fill={INK}
        letterSpacing="-10"
      >
        {coverLetter(title)}
      </text>
    )
  }
  return DRAWINGS[art]
}
