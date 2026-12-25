import { Resvg } from '@resvg/resvg-js'
import { runnerImport, type Plugin } from 'vite'

type LinkCards = { allLinkCards(): Map<string, string> }

/** Makes /link-cards/*.png, one for each drawing and color, from the same
 * drawings the app uses. */
export function linkCardsPlugin(): Plugin {
  return {
    name: 'link-cards',
    apply: 'build',
    async generateBundle() {
      const { module } = await runnerImport<LinkCards>(
        '/src/features/books/linkCard.tsx',
      )
      for (const [path, svg] of module.allLinkCards()) {
        this.emitFile({
          type: 'asset',
          fileName: path.slice(1),
          source: new Resvg(svg).render().asPng(),
        })
      }
    },
  }
}
