import { renderToStaticMarkup } from 'react-dom/server'
import { LINK_CARD_SIZE, linkCardPath } from '../../lib/linkCard'
import {
  COVER_ARTS,
  COVER_COLOR_NAMES,
  type Cover,
  type CoverColor,
} from '../../types/cover'
import { COVER_COLORS } from './cover'
import CoverArt from './coverArt'
import { Logo, Stamp } from './Logo'

// Used by the build only (linkCardsPlugin.ts).

const { width, height } = LINK_CARD_SIZE

/** There is no page here to set the variable, so this is index.css's color
 * for the dark shelf. */
function paperColor(color: CoverColor): string {
  return color === 'purple' ? '#e1a5ff' : COVER_COLORS[color].paper
}

/** A cover turned on its side, without the title: the app shows that itself.
 * The drawing is in the middle because some apps crop to a square. */
function LinkCard({ cover }: { cover: Cover }) {
  // The letter comes from the title, and a card is shared by many courses.
  const plain = cover.art === 'letter'
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <rect width={width} height={height} fill="var(--cover)" />
      <rect width="32" height={height} fill="#1c0b2b" fillOpacity="0.16" />
      {plain ? (
        <svg x="310" y="115" width="580" height="400">
          <Logo />
        </svg>
      ) : (
        <>
          <svg x="385" y="100" width="430" height="430" viewBox="-4 -4 208 208">
            <CoverArt art={cover.art} title="" />
          </svg>
          <svg x="1010" y="490" width="140" height="99">
            <Stamp lineScale={8} />
          </svg>
        </>
      )}
    </svg>
  )
}

export function linkCardSvg(cover: Cover): string {
  // What turns this into a picture doesn't read CSS variables.
  return renderToStaticMarkup(<LinkCard cover={cover} />)
    .replaceAll('var(--cover)', paperColor(cover.color))
    .replaceAll('var(--stamp)', COVER_COLORS[cover.color].stamp)
}

/** Every card there is, by its path on the site. */
export function allLinkCards(): Map<string, string> {
  const covers = COVER_ARTS.flatMap((art) =>
    COVER_COLOR_NAMES.map((color): Cover => ({ art, color })),
  )
  return new Map(
    covers.map((cover) => [linkCardPath(cover), linkCardSvg(cover)]),
  )
}
