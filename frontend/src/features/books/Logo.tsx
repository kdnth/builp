// The same outline as src/assets/logo.png, drawn so it stays sharp and can be
// stamped in one color.
const LENSES =
  'M62 261 147 245 258 856 173 871zM442 490 848 265 879 321 473 545zM203 556C225 497 277 462 347 462 460 462 528 555 528 665 528 770 455 844 354 844 310 844 275 826 247 797zM613 468C593 500 592 540 598 565 615 640 680 706 768 706 875 706 970 620 970 516 970 440 915 351 824 351z'

/** The full-color logo. Decorative: pair it with the name, or a label. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="20 225 970 660" className={className} aria-hidden="true">
      <path fill="#ff00ff" d="M36 299 53 296 150 871 133 875z" />
      <path fill="#7b00b9" d="M441 453 815 245 823 260 449 467z" />
      <g fill="#000" stroke="#000" strokeWidth="2">
        <path d={LENSES} />
        <path d="M198 473C215 405 280 368 348 380L343 407C280 392 225 415 208 476z" />
      </g>
      <g fill="#fff">
        <path d="M226 718C195 600 230 495 330 495 400 495 450 550 474 621L467 623C360 560 270 590 229 716z" />
        <path d="M687 611C660 585 647 555 647 521 647 440 715 390 787 390 850 390 905 440 907 512L904 497C800 450 690 470 685 600z" />
        <ellipse
          cx="392"
          cy="634"
          rx="53"
          ry="21"
          transform="rotate(4 392 634)"
        />
        <ellipse
          cx="829"
          cy="510"
          rx="53"
          ry="21"
          transform="rotate(4 829 510)"
        />
      </g>
    </svg>
  )
}

/** The logo pressed into a cover: one thin line, in a darker shade of it. */
export function Stamp({
  className,
  lineScale = 1,
}: {
  className?: string
  /** Thickens the line where it can't keep its weight (linkCard.tsx). */
  lineScale?: number
}) {
  // The line keeps its weight at every size.
  const thin = { vectorEffect: 'non-scaling-stroke' as const }
  return (
    <svg
      viewBox="35 218 962 680"
      className={className}
      aria-hidden="true"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path
        d={LENSES}
        fill="var(--stamp)"
        stroke="var(--stamp)"
        strokeWidth={2.5 * lineScale}
        style={thin}
      />
      <path d={LENSES} fill="var(--cover)" />
      <g fill="none" stroke="var(--stamp)" strokeWidth={1.25 * lineScale}>
        <path
          style={thin}
          d="M252 700C222 600 262 535 340 535 400 535 440 580 460 640 370 580 290 610 252 700z"
        />
        <path
          style={thin}
          d="M702 590C660 540 668 430 780 430 845 430 885 470 892 525 800 480 720 510 702 590z"
        />
        <path style={thin} d="M236 420C262 385 305 372 345 376" />
      </g>
    </svg>
  )
}
