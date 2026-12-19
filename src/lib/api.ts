import type { MySpaceApi } from '../../shared/types'

// window.api is provided by the secure preload script (see electron/preload.ts).
export const api: MySpaceApi = new Proxy({} as MySpaceApi, {
  get(_t, prop: string) {
    if (!window.api) throw new Error('MySpace must be opened as a desktop app (npm run dev / the installed app).')
    return (window.api as unknown as Record<string, unknown>)[prop]
  },
})
