import { OccupancyGrid } from './msgs'

export type ApiResponse<Data> =
  | {
      status: 'ok'
      data: Data
    }
  | {
      status: 'err'
      msg: string
    }

export const fetchMap = async (): Promise<OccupancyGrid> =>
  fetch('/api/map').then(async res => {
    const apiRes: ApiResponse<OccupancyGrid> = await res.json()
    switch (apiRes.status) {
      case 'ok':
        return apiRes.data
      case 'err':
        return Promise.reject(`err: ${apiRes.msg}`)
    }
  })
