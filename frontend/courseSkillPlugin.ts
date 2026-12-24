import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync, type Zippable } from 'fflate'
import type { Plugin } from 'vite'

const NAME = 'builp-course'
const FILE = `${NAME}.zip`
const FOLDER = fileURLToPath(
  new URL(`../.claude/skills/${NAME}`, import.meta.url),
)
// Zip dates can't be earlier. A fixed one keeps the same skill the same file.
const DATE = new Date(1980, 0, 1)

/** The skill in the shape Claude asks for: a zip holding one folder. */
export function zipCourseSkill(): Uint8Array<ArrayBuffer> {
  const files: Zippable = {}
  const entries = readdirSync(FOLDER, { recursive: true, withFileTypes: true })
  for (const entry of entries) {
    const path = join(entry.parentPath, entry.name)
    if (!entry.isFile() || path.includes('__pycache__')) continue
    const name = relative(FOLDER, path).replaceAll('\\', '/')
    files[`${NAME}/${name}`] = [readFileSync(path), { mtime: DATE }]
  }
  return zipSync(files)
}

/** Serves /builp-course.zip, made from the skill folder in this repo. */
export function courseSkillPlugin(): Plugin {
  return {
    name: 'course-skill',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: FILE,
        source: zipCourseSkill(),
      })
    },
    configureServer(server) {
      server.middlewares.use(`/${FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/zip')
        response.end(zipCourseSkill())
      })
    },
  }
}
