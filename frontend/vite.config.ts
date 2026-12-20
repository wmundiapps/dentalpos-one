import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const PILOT_BRANCH = 'chat8-5787-integracao'
const PILOT_API =
  'https://dentalpos-one-w2pa-git-chat8-57-829f80-robsonraveloliveira-7222.vercel.app/api'
const PRODUCTION_API = 'https://dentalpos-one-w2pa-one.vercel.app/api'

// Identificador desta publicação: o ponto (celular que fica ligado o dia todo) compara com /build-id.txt e se atualiza sozinho.
const BUILD_ID = String(Date.now())
const buildIdPlugin = () => ({
  name: 'build-id',
  generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: string }) => void }) {
    this.emitFile({ type: 'asset', fileName: 'build-id.txt', source: BUILD_ID })
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const configuredApi = String(
    env.VITE_API_URL || process.env.VITE_API_URL || '',
  ).trim()

  const isVercel = Boolean(process.env.VERCEL)
  const isPilotPreview =
    isVercel &&
    process.env.VERCEL_GIT_COMMIT_REF === PILOT_BRANCH

  const fallbackApi = isVercel
    ? (isPilotPreview ? PILOT_API : PRODUCTION_API)
    : 'http://localhost:3000/api'

  return {
    base: '/',
    plugins: [react(), buildIdPlugin()],
    define: {
      __BUILD_ID__: JSON.stringify(BUILD_ID),
      'import.meta.env.VITE_API_URL': JSON.stringify(
        configuredApi && !configuredApi.includes('localhost') && !configuredApi.includes('127.0.0.1') ? configuredApi : fallbackApi,
      ),
    },
  }
})
