import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { courseSkillPlugin } from './courseSkillPlugin.ts'
import { linkCardsPlugin } from './linkCardsPlugin.ts'

export default defineConfig({
  plugins: [react(), courseSkillPlugin(), linkCardsPlugin()],
  define: {
    // The sign-in proxy is a Netlify edge function, so it exists only there.
    __AUTH_PROXY__: JSON.stringify(process.env.NETLIFY === 'true'),
  },
  resolve: {
    // Sandpack and our CodeEditor both use CodeMirror. Two copies of these
    // packages break CodeMirror with "Unrecognized extension value".
    dedupe: ['@codemirror/state', '@codemirror/view', '@codemirror/language'],
  },
})
