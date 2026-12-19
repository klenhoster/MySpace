import type { MySpaceApi } from '../../shared/types'
declare global {
  interface Window { api: MySpaceApi }
}
export {}
